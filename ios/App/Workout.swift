import ActivityKit
import HealthKit
import Observation

struct Beat: Identifiable, Equatable {
  let at: Date
  let bpm: Int
  var id: Date { at }
}

@MainActor @Observable
final class Workout: NSObject {
  enum Phase { case idle, starting, running, paused, ending }
  enum Sport: String, CaseIterable, Identifiable {
    case strength = "เวท", walk = "เดิน", basketball = "บาส"
    var id: Self { self }
    var type: HKWorkoutActivityType {
      switch self {
      case .strength: .traditionalStrengthTraining
      case .walk: .walking
      case .basketball: .basketball
      }
    }
  }
  /// What the builder reported in one callback.
  struct Update: Sendable {
    var beat: (at: Date, bpm: Int)?
    var average: Int?, highest: Int?, kcal: Double?
    var received = Date.now
  }

  private(set) var phase = Phase.idle
  private(set) var beats: [Beat] = []
  private(set) var average: Int?
  private(set) var highest: Int?
  private(set) var kcal: Double?
  private(set) var origin: String?
  private(set) var cadence = Cadence()
  private(set) var sets = 0
  private(set) var rest: Rest?
  /// The Mac started this rest and speaks for it.
  private var quietRest = false
  private(set) var note: String?
  /// Whether this workout collects BPM, which `turnOnHeart` can change midway.
  private(set) var readsHeart = false
  let coach = Coach()

  private var session: HKWorkoutSession?
  private var builder: HKLiveWorkoutBuilder?
  private var card: Activity<WorkoutCard>?
  private var ticker: Task<Void, Never>?
  private var saveWhenStopped: Bool?
  private var closing = false

  var active: Bool { phase != .idle }
  var elapsed: TimeInterval { builder?.elapsedTime ?? 0 }
  func signal(_ now: Date) -> Signal { .at(beats.last?.at, now: now) }

  func start(_ sport: Sport, health: Health) async {
    guard phase == .idle else { return }
    phase = .starting
    note = nil
    let reads = [Kind.heart, .energy].filter(health.uses)
    do {
      // Apple asks only about types that have no answer yet.
      try await Health.store.requestAuthorization(toShare: [.workoutType()], read: Set(reads.map(\.type)))
      let setup = HKWorkoutConfiguration()
      setup.activityType = sport.type
      setup.locationType = sport == .walk ? .unknown : .indoor
      let session = try HKWorkoutSession(healthStore: Health.store, configuration: setup)
      attach(session, setup, reads: reads)
      reset()
      session.prepare()
      // Apple advises a short countdown so an external sensor can wake up.
      try await Task.sleep(for: .seconds(3))
      let now = Date.now
      session.startActivity(with: now)
      try await builder?.beginCollection(at: now)
      phase = .running
      showCard(sport.rawValue)
      tick()
    } catch {
      session?.end()
      clear()
      note = "เริ่มไม่ได้: \(error.localizedDescription) ตรวจว่าอนุญาตบันทึก Workout ใน Apple Health แล้ว"
    }
  }

  /// The system can relaunch the app during a workout, for example after a crash.
  func recover(health: Health) async {
    guard phase == .idle else { return }
    guard Health.available, let old = try? await Health.store.recoverActiveWorkoutSession() else {
      for stale in Activity<WorkoutCard>.activities { await stale.end(nil, dismissalPolicy: .immediate) }
      return
    }
    attach(old, old.workoutConfiguration, reads: [Kind.heart, .energy].filter(health.uses))
    reset()
    note = "กู้การฝึกที่ค้างอยู่กลับมาแล้ว"
    card = Activity<WorkoutCard>.activities.first
    phase = old.state == .paused ? .paused : .running
    if old.state == .stopped || old.state == .ended { await close(at: old.endDate ?? .now) } else { tick() }
  }

  private func attach(_ session: HKWorkoutSession, _ setup: HKWorkoutConfiguration, reads: [Kind]) {
    let builder = session.associatedWorkoutBuilder()
    let source = HKLiveWorkoutDataSource(healthStore: Health.store, workoutConfiguration: setup)
    for kind in [Kind.heart, .energy] where !reads.contains(kind) {
      source.disableCollection(for: kind.type as! HKQuantityType)
    }
    builder.dataSource = source
    readsHeart = reads.contains(.heart)
    session.delegate = self
    builder.delegate = self
    self.session = session
    self.builder = builder
  }
  private func reset() {
    beats = []; average = nil; highest = nil; kcal = nil; origin = nil
    cadence = Cadence(); sets = 0; rest = nil; saveWhenStopped = nil; closing = false
  }
  private func clear() {
    ticker?.cancel(); ticker = nil
    session = nil; builder = nil; rest = nil
    phase = .idle
    coach.stop()
    let old = card
    card = nil
    Task { await old?.end(nil, dismissalPolicy: .immediate) }
  }

  /// Starts reading BPM in a workout that began without it.
  func turnOnHeart(health: Health) async {
    await health.connect([.heart, .energy])
    guard health.uses(.heart), let source = builder?.dataSource else { return }
    for kind in [Kind.heart, .energy] { source.enableCollection(for: kind.type as! HKQuantityType, predicate: nil) }
    readsHeart = true
  }

  func pause() { session?.pause() }
  func resume() { session?.resume() }
  func end(save: Bool) {
    guard phase == .running || phase == .paused else { return }
    phase = .ending
    saveWhenStopped = save
    session?.stopActivity(with: .now)
  }

  /// A late event from a finished session must not touch the next one.
  fileprivate func changed(_ id: ObjectIdentifier, to state: HKWorkoutSessionState, at date: Date) async {
    guard let session, ObjectIdentifier(session) == id else { return }
    switch state {
    case .running where phase == .paused:
      phase = .running
      rest?.resume(.now)
      await updateCard()
    case .paused where phase == .running:
      phase = .paused
      cadence.pause()
      rest?.pause(.now)
      coach.say("pause")
      await updateCard()
    case .stopped, .ended:
      await close(at: date)
    default: break
    }
  }
  fileprivate func failed(_ message: String) { note = "ระบบหยุดการฝึก: \(message)" }

  /// Also reached when the system stops the workout. Data is then kept unless the user chose otherwise.
  private func close(at date: Date) async {
    guard !closing, let builder else { return }
    closing = true
    let stoppedBySystem = saveWhenStopped == nil
    do {
      try await builder.endCollection(at: date)
      if saveWhenStopped ?? Health.canSave {
        let saved = try await builder.finishWorkout()
        note = saved == nil
          ? "ส่งให้ Apple Health แล้ว จะเห็นหลังปลดล็อกเครื่อง"
          : "บันทึกลง Apple Health แล้ว" + (stoppedBySystem ? " · ระบบเป็นผู้หยุดการฝึก" : "")
      } else {
        builder.discardWorkout()
        note = "ไม่ได้บันทึก Workout · ค่าชีพจรที่ระบบวัดไปแล้วยังอยู่ใน Apple Health"
      }
    } catch { note = "บันทึกไม่สำเร็จ: \(error.localizedDescription)" }
    session?.end()
    clear()
  }

  fileprivate func collect(_ id: ObjectIdentifier, _ update: Update) async {
    guard let builder, ObjectIdentifier(builder) == id else { return }
    average = update.average ?? average
    highest = update.highest ?? highest
    kcal = update.kcal ?? kcal
    guard let beat = update.beat, beat.at > beats.last?.at ?? .distantPast else { return }
    beats.append(Beat(at: beat.at, bpm: beat.bpm))
    cadence.add(measured: beat.at, received: update.received)
    await updateCard()
    origin = await source(of: beat.at)
  }
  /// Names the device only when a stored sample covers this exact reading.
  private func source(of date: Date) async -> String? {
    let found = try? await HKSampleQueryDescriptor(
      predicates: [.quantitySample(
        type: HKQuantityType(.heartRate),
        predicate: HKQuery.predicateForSamples(withStart: date - 1, end: date + 1))],
      sortDescriptors: [SortDescriptor(\.endDate, order: .reverse)]
    ).result(for: Health.store)
    let names = Set((found ?? []).map(\.origin))
    return names.isEmpty ? nil : names.sorted().joined(separator: " / ")
  }

  // MARK: Sets and rest

  func finishSet(rest seconds: Int) {
    guard phase == .running, rest == nil else { return }
    sets += 1
    rest = Rest(seconds: TimeInterval(seconds), now: .now)
    quietRest = false
    coach.say("rest\(seconds)")
    Task { await updateCard() }
  }
  func macRest(until end: Date?) {
    rest = end.map { Rest(seconds: $0.timeIntervalSinceNow, now: .now) }
    quietRest = true
    Task { await updateCard() }
  }
  func moreRest() {
    rest?.add(30)
    coach.say("plus")
    Task { await updateCard() }
  }
  func skipRest() {
    rest = nil
    coach.say("go")
    Task { await updateCard() }
  }
  /// Symptoms stop the clock at once. The app never decides that it is safe to go on.
  func symptoms() {
    rest = nil
    coach.stop()
    if phase == .running { pause() }
  }
  private func tick() {
    ticker = Task { [weak self] in
      while !Task.isCancelled {
        try? await Task.sleep(for: .milliseconds(500))
        guard let self, !Task.isCancelled else { return }
        switch self.rest?.tick(.now) {
        case .ten: if !self.quietRest { self.coach.say("ten") }
        case .go: if self.quietRest { self.macRest(until: nil) } else { self.skipRest() }
        case nil: break
        }
      }
    }
  }

  // MARK: Lock Screen

  private var cardState: ActivityContent<WorkoutCard.ContentState> {
    let last = beats.last
    let state = WorkoutCard.ContentState(
      bpm: last?.bpm, measured: last?.at, clockStart: .now - elapsed, paused: phase == .paused,
      restEnd: phase == .running ? rest?.end : nil)
    // Once stale, the card hides the number by itself even if the app gets no more data.
    return .init(state: state, staleDate: last.map { $0.at + Signal.liveLimit })
  }
  private func showCard(_ name: String) {
    guard ActivityAuthorizationInfo().areActivitiesEnabled else { return }
    card = try? Activity.request(attributes: WorkoutCard(name: name), content: cardState)
  }
  private func updateCard() async { await card?.update(cardState) }
}

extension Workout: HKWorkoutSessionDelegate {
  nonisolated func workoutSession(
    _ workoutSession: HKWorkoutSession, didChangeTo toState: HKWorkoutSessionState,
    from fromState: HKWorkoutSessionState, date: Date
  ) {
    let id = ObjectIdentifier(workoutSession)
    Task { await changed(id, to: toState, at: date) }
  }
  nonisolated func workoutSession(_ workoutSession: HKWorkoutSession, didFailWithError error: any Error) {
    let message = error.localizedDescription
    Task { await failed(message) }
  }
}

extension Workout: HKLiveWorkoutBuilderDelegate {
  nonisolated func workoutBuilder(_ builder: HKLiveWorkoutBuilder, didCollectDataOf types: Set<HKSampleType>) {
    var update = Update()
    let perMinute = HKUnit.count().unitDivided(by: .minute())
    if types.contains(HKQuantityType(.heartRate)), let heart = builder.statistics(for: HKQuantityType(.heartRate)) {
      if let q = heart.mostRecentQuantity(), let when = heart.mostRecentQuantityDateInterval() {
        update.beat = (when.end, Int(q.doubleValue(for: perMinute).rounded()))
      }
      update.average = heart.averageQuantity().map { Int($0.doubleValue(for: perMinute).rounded()) }
      update.highest = heart.maximumQuantity().map { Int($0.doubleValue(for: perMinute).rounded()) }
    }
    update.kcal = builder.statistics(for: HKQuantityType(.activeEnergyBurned))?.sumQuantity()?.doubleValue(for: .kilocalorie())
    let ready = update, id = ObjectIdentifier(builder)
    Task { await collect(id, ready) }
  }
  nonisolated func workoutBuilderDidCollectEvent(_ workoutBuilder: HKLiveWorkoutBuilder) {}
}
