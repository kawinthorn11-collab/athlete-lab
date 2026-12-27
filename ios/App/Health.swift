import HealthKit
import Observation

/// One switch, one Apple permission.
enum Kind: String, CaseIterable, Identifiable {
  case heart, energy, rhr, hrv, resp, steps, sleep, weight, workouts
  var id: Self { self }

  /// Everything the recovery screen draws. Keys match `healthInfo` on the website.
  static let daily: [Kind] = [.rhr, .hrv, .resp, .sleep, .steps, .energy, .weight]

  var title: String {
    switch self {
    case .heart: "BPM ระหว่างฝึก"
    case .energy: "พลังงานจากการเคลื่อนไหว"
    case .rhr: "ชีพจรขณะพัก (RHR)"
    case .hrv: "HRV (SDNN)"
    case .resp: "อัตราการหายใจ"
    case .steps: "จำนวนก้าว"
    case .sleep: "การนอน"
    case .weight: "น้ำหนัก"
    case .workouts: "ประวัติการออกกำลังกาย"
    }
  }
  var unitName: String {
    switch self {
    case .heart, .rhr: "BPM"
    case .energy: "kcal"
    case .hrv: "ms"
    case .resp: "ครั้ง/นาที"
    case .steps: "ก้าว"
    case .sleep: "ชม."
    case .weight: "กก."
    case .workouts: ""
    }
  }
  var type: HKSampleType {
    switch self {
    case .heart: HKQuantityType(.heartRate)
    case .energy: HKQuantityType(.activeEnergyBurned)
    case .rhr: HKQuantityType(.restingHeartRate)
    case .hrv: HKQuantityType(.heartRateVariabilitySDNN)
    case .resp: HKQuantityType(.respiratoryRate)
    case .steps: HKQuantityType(.stepCount)
    case .sleep: HKCategoryType(.sleepAnalysis)
    case .weight: HKQuantityType(.bodyMass)
    case .workouts: .workoutType()
    }
  }
  var unit: HKUnit {
    switch self {
    case .heart, .rhr, .resp: .count().unitDivided(by: .minute())
    case .energy: .kilocalorie()
    case .hrv: .secondUnit(with: .milli)
    case .weight: .gramUnit(with: .kilo)
    default: .count()
    }
  }
  /// Daily totals. The rest are daily averages.
  var isTotal: Bool { self == .steps || self == .energy }
  var isBar: Bool { isTotal || self == .sleep }
}

extension HKSample {
  /// Only what HealthKit states. Never guess a headphone model.
  var origin: String { device?.name ?? sourceRevision.source.name }
}

@MainActor @Observable
final class Health {
  static let store = HKHealthStore()
  static var available: Bool { HKHealthStore.isHealthDataAvailable() }

  /// Off stops every read. The chosen kinds stay remembered.
  var sync = UserDefaults.standard.bool(forKey: "sync") {
    didSet {
      UserDefaults.standard.set(sync, forKey: "sync")
      if !sync { metrics = [:]; workouts = []; refreshed = nil }
    }
  }
  private(set) var kinds = Set((UserDefaults.standard.stringArray(forKey: "kinds") ?? []).compactMap(Kind.init)) {
    didSet { UserDefaults.standard.set(kinds.map(\.rawValue), forKey: "kinds") }
  }
  private(set) var metrics: [Kind: HealthExport.Metric] = [:]
  private(set) var workouts: [HKWorkout] = []
  private(set) var refreshed: Date?
  private(set) var loading = false
  var problem: String?

  func uses(_ kind: Kind) -> Bool { sync && kinds.contains(kind) }

  /// Apple shows its own sheet. Read refusals are never revealed to apps, so none is reported here.
  func connect(_ wanted: Set<Kind>) async {
    guard Self.available else { problem = "อุปกรณ์นี้ไม่มี Apple Health"; return }
    do {
      try await Self.store.requestAuthorization(toShare: [], read: Set(wanted.map(\.type)))
      kinds.formUnion(wanted)
      sync = true
      await refresh()
    } catch { problem = "ขอสิทธิ์ไม่สำเร็จ: \(error.localizedDescription)" }
  }
  func turnOff(_ kind: Kind) {
    kinds.remove(kind)
    metrics[kind] = nil
    if kind == .workouts { workouts = [] }
  }

  /// Write permission is separate, and unlike reading its answer is visible to the app.
  static var canSave: Bool { store.authorizationStatus(for: .workoutType()) == .sharingAuthorized }
  func allowSaving() async {
    do { try await Self.store.requestAuthorization(toShare: [.workoutType()], read: []) }
    catch { problem = "ขอสิทธิ์บันทึกไม่สำเร็จ: \(error.localizedDescription)" }
  }

  func refresh() async {
    guard sync, !loading else { return }
    loading = true
    defer { loading = false }
    let today = Day.calendar().startOfDay(for: .now)
    let from = Day.calendar().date(byAdding: .day, value: -29, to: today)!
    do {
      var fresh: [Kind: HealthExport.Metric] = [:]
      for kind in Kind.daily where kinds.contains(kind) { fresh[kind] = try await daily(kind, from: from) }
      let list = kinds.contains(.workouts) ? try await recentWorkouts(from: from) : []
      guard sync else { return }
      metrics = fresh.filter { kinds.contains($0.key) }
      workouts = kinds.contains(.workouts) ? list : []
      refreshed = .now
      problem = nil
    } catch { problem = "อ่าน Apple Health ไม่ได้ ปลดล็อกเครื่องแล้วลองใหม่ (\(error.localizedDescription))" }
  }

  private func daily(_ kind: Kind, from: Date) async throws -> HealthExport.Metric? {
    let latest = try await HKSampleQueryDescriptor(
      predicates: [.sample(type: kind.type, predicate: HKQuery.predicateForSamples(withStart: from, end: nil))],
      sortDescriptors: [SortDescriptor(\.endDate, order: .reverse)], limit: 1
    ).result(for: Self.store).first
    guard let latest else { return nil }
    let days = kind == .sleep ? try await sleep(from: from) : try await totals(kind, from: from)
    guard !days.isEmpty else { return nil }
    return .init(source: latest.origin, at: HealthExport.ms(min(latest.endDate, .now)), days: days)
  }

  private func totals(_ kind: Kind, from: Date) async throws -> [HealthExport.Day] {
    let result = try await HKStatisticsCollectionQueryDescriptor(
      predicate: .quantitySample(
        type: kind.type as! HKQuantityType, predicate: HKQuery.predicateForSamples(withStart: from, end: nil)),
      options: kind.isTotal ? .cumulativeSum : .discreteAverage,
      anchorDate: from, intervalComponents: DateComponents(day: 1)
    ).result(for: Self.store)
    // Days without samples are absent rather than zero.
    return result.statistics().compactMap { day in
      guard day.startDate >= from, let q = kind.isTotal ? day.sumQuantity() : day.averageQuantity() else { return nil }
      return .init(date: Day.key(day.startDate), value: tenth(q.doubleValue(for: kind.unit)))
    }
  }

  private func sleep(from: Date) async throws -> [HealthExport.Day] {
    let asleep = Set(HKCategoryValueSleepAnalysis.allAsleepValues.map(\.rawValue))
    let samples = try await HKSampleQueryDescriptor(
      predicates: [.categorySample(
        type: HKCategoryType(.sleepAnalysis),
        predicate: HKQuery.predicateForSamples(withStart: from - 6 * 3600, end: nil))],
      sortDescriptors: [SortDescriptor(\.startDate)]
    ).result(for: Self.store)
    return sleepHours(samples.filter { asleep.contains($0.value) }.map { DateInterval(start: $0.startDate, end: $0.endDate) })
      .filter { $0.date >= Day.key(from) }
  }

  private func recentWorkouts(from: Date) async throws -> [HKWorkout] {
    try await HKSampleQueryDescriptor(
      predicates: [.workout(HKQuery.predicateForSamples(withStart: from, end: nil))],
      sortDescriptors: [SortDescriptor(\.endDate, order: .reverse)]
    ).result(for: Self.store)
  }

  /// Every measured value in one workout, including values Health packed into a series.
  func pulse(in workout: HKWorkout) async throws -> [HealthExport.Pulse] {
    let query = HKQuantitySeriesSampleQueryDescriptor(
      predicate: .quantitySample(
        type: HKQuantityType(.heartRate),
        predicate: HKQuery.predicateForSamples(withStart: workout.startDate, end: workout.endDate)))
    var rows: [(Date, Double)] = []
    for try await value in query.results(for: Self.store) {
      rows.append((value.dateInterval.start, value.quantity.doubleValue(for: Kind.heart.unit)))
    }
    return HealthExport.pulseRows(rows)
  }
}

extension HKWorkout {
  var kindName: String {
    switch workoutActivityType {
    case .traditionalStrengthTraining, .functionalStrengthTraining: "เวท"
    case .basketball: "บาส"
    case .walking: "เดิน"
    case .running: "วิ่ง"
    case .cycling: "ปั่นจักรยาน"
    default: "ออกกำลังกาย"
    }
  }
  var kcal: Double? {
    statistics(for: HKQuantityType(.activeEnergyBurned))?.sumQuantity().map { tenth($0.doubleValue(for: .kilocalorie())) }
  }
}
