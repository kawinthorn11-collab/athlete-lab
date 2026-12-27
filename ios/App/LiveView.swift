import Charts
import SwiftUI

struct LiveView: View {
  @Environment(Health.self) private var health
  @Environment(Workout.self) private var workout
  @Environment(Cloud.self) private var cloud
  @State private var sport = Workout.Sport.strength
  @State private var ending = false
  @State private var unwell = false
  @State private var talk: Talk?

  var body: some View {
    NavigationStack {
      ScrollView {
        VStack(alignment: .leading, spacing: 20) {
          #if targetEnvironment(simulator)
          // The Simulator invents heart rates during a workout.
          Label("Simulator · BPM เป็นค่าจำลอง ไม่ใช่ค่าจากเซ็นเซอร์", systemImage: "exclamationmark.triangle.fill")
            .foregroundStyle(.orange)
          #endif
          mac
          if workout.active { session } else { intro }
          if let note = workout.note { Text(note).font(.callout).foregroundStyle(.orange) }
          if !workout.active, workout.cadence.median != nil { measured }
          Text(Advice.limits).font(.footnote).foregroundStyle(.secondary)
        }
        .padding()
      }
      .safeAreaInset(edge: .bottom) {
        if workout.active { controls.padding().background(.bar) }
      }
      .navigationTitle("ฝึกสด")
      .confirmationDialog("จบการฝึก", isPresented: $ending, titleVisibility: .visible) {
        if Health.canSave { Button("จบและบันทึกลง Apple Health") { workout.end(save: true) } }
        Button("จบโดยไม่บันทึก", role: .destructive) { workout.end(save: false) }
        Button("ฝึกต่อ", role: .cancel) {}
      } message: {
        if !Health.canSave { Text("ยังไม่ได้อนุญาตให้บันทึก Workout") }
      }
      .sheet(isPresented: $unwell) { StopView(ending: $ending) }
    }
  }

  /// The exercise and the camera count, as the Mac last sent them.
  private var mac: some View {
    TimelineView(.periodic(from: .now, by: 1)) { clock in
      if let mac = cloud.mac, mac.on(clock.date) {
        HStack(alignment: .firstTextBaseline) {
          VStack(alignment: .leading) {
            Text("จาก Mac · \(macLabel(mac))").font(.footnote).foregroundStyle(.secondary)
            Text(mac.name).font(.title2.bold())
          }
          Spacer()
          if let reps = mac.reps {
            Text("\(reps)").font(.system(size: 44, weight: .black)).monospacedDigit().foregroundStyle(.lime)
            Text("ครั้ง")
          }
        }
        .accessibilityElement(children: .combine)
      }
    }
  }
  private func macLabel(_ mac: MacState) -> String {
    switch mac.state {
    case "warm": "วอร์มอัป"
    case "cool": "คูลดาวน์"
    case "paused": "หยุดชั่วคราว"
    case "scan": "ลองสแกน"
    case "rest": "พัก · ทำแล้ว \(mac.set)/\(mac.sets) เซ็ต"
    default: "เซ็ต \(mac.set)/\(mac.sets)"
    }
  }

  private var intro: some View {
    VStack(alignment: .leading, spacing: 14) {
      Text("ใส่ AirPods Pro 3 หรือเซ็นเซอร์หัวใจให้กระชับก่อนเริ่ม iPhone ไม่มีเซ็นเซอร์หัวใจในตัว")
      Picker("ประเภท", selection: $sport) {
        ForEach(Workout.Sport.allCases) { Text($0.rawValue).tag($0) }
      }
      .pickerStyle(.segmented)
      if !health.uses(.heart) {
        Text("ยังไม่ได้เปิดอ่าน BPM ถ้าเริ่มตอนนี้แอปจะจับเวลาอย่างเดียว")
        Button { Task { await health.connect([.heart, .energy]) } } label: {
          Label("เปิดอ่าน BPM จาก Apple Health", systemImage: "heart.fill").frame(maxWidth: .infinity)
        }
        .buttonStyle(.bordered).controlSize(.large)
        .disabled(!Health.available)
        if let problem = health.problem { Text(problem).foregroundStyle(.orange) }
      }
      Button { Task { await workout.start(sport, health: health) } } label: {
        Label("เริ่มฝึก", systemImage: "play.fill").frame(maxWidth: .infinity)
      }
      .buttonStyle(.borderedProminent).controlSize(.large).foregroundStyle(.black)
      .disabled(!Health.available)
      if !Health.available { Text("อุปกรณ์นี้ไม่มี Apple Health").foregroundStyle(.orange) }
    }
  }

  private var session: some View {
    TimelineView(.periodic(from: .now, by: 1)) { clock in
      VStack(alignment: .leading, spacing: 20) {
        heart(clock.date)
        if !workout.beats.isEmpty { plot }
        Grid(alignment: .leading, horizontalSpacing: 24, verticalSpacing: 12) {
          GridRow {
            stat("เวลา", Duration.seconds(workout.elapsed).formatted(.time(pattern: .hourMinuteSecond)))
            stat("พลังงาน", workout.kcal.map { "\(Int($0)) kcal" })
          }
          GridRow {
            stat("เฉลี่ย", workout.average.map { "\($0) BPM" })
            stat("สูงสุด", workout.highest.map { "\($0) BPM" })
          }
        }
        coach(clock.date)
      }
    }
  }

  private func heart(_ now: Date) -> some View {
    let signal = workout.signal(now)
    let last = workout.beats.last
    return VStack(alignment: .leading, spacing: 4) {
      HStack(alignment: .firstTextBaseline) {
        // An old value is never shown in place of a current one.
        Text(signal == .live || signal == .delayed ? "\(last!.bpm)" : "—")
          .font(.system(size: 76, weight: signal == .live || signal == .delayed ? .black : .light)).monospacedDigit()
          .foregroundStyle(signal == .live ? Color.lime : .secondary)
        Text("BPM").font(.title3)
        Spacer()
        Text(label(signal)).font(.headline).foregroundStyle(signal == .live ? Color.lime : .orange)
      }
      .accessibilityElement(children: .combine)
      if let last {
        Text("วัดล่าสุด \(last.at.formatted(date: .omitted, time: .standard)) · \(max(0, Int(now.timeIntervalSince(last.at)))) วินาทีก่อน")
        Text("ที่มา: \(workout.origin ?? "ระบบไม่ระบุ")")
      }
      if !readsHeart {
        Button { Task { await workout.turnOnHeart(health: health) } } label: {
          Label("เปิดอ่าน BPM ตอนนี้", systemImage: "heart.fill").font(.headline).frame(maxWidth: .infinity)
        }
        .buttonStyle(.borderedProminent).controlSize(.large).foregroundStyle(.black)
        .disabled(workout.phase == .starting || workout.phase == .ending)
        if let problem = health.problem { Text(problem).foregroundStyle(.orange) }
      } else if signal == .lost || signal == .waiting, workout.phase == .running {
        Text("ตรวจว่าใส่หูฟังกระชับ เชื่อมต่อกับ iPhone และเปิดเซ็นเซอร์หัวใจไว้")
      }
    }
    .font(.footnote)
  }
  private var readsHeart: Bool { workout.readsHeart && health.uses(.heart) }
  private func label(_ signal: Signal) -> String {
    if !readsHeart { return "BPM ปิดอยู่" }
    if workout.phase == .paused { return "หยุดพัก" }
    return switch signal {
    case .waiting: "รอสัญญาณ"
    case .live: "สด"
    case .delayed: "ข้อมูลล่าช้า"
    case .lost: "ไม่มีสัญญาณ"
    }
  }

  // Points only: gaps in the signal stay visible.
  private var plot: some View {
    Chart(workout.beats) { PointMark(x: .value("เวลา", $0.at), y: .value("BPM", $0.bpm)).symbolSize(16) }
      .chartYScale(domain: .automatic(includesZero: false))
      .foregroundStyle(.lime)
      .frame(height: 160)
  }
  private func stat(_ name: String, _ value: String?) -> some View {
    VStack(alignment: .leading) {
      Text(name).font(.footnote).foregroundStyle(.secondary)
      Text(value ?? "—").font(.title2.bold()).monospacedDigit()
    }
  }

  @ViewBuilder private func coach(_ now: Date) -> some View {
    @Bindable var voice = workout.coach
    VStack(alignment: .leading, spacing: 12) {
      Toggle("เสียง US Coach", isOn: Binding(get: { !voice.muted }, set: { voice.muted = !$0 }))
      if let rest = workout.rest {
        Text("พัก \(Duration.seconds(rest.left(now).rounded(.up)).formatted(.time(pattern: .minuteSecond)))")
          .font(.largeTitle.bold()).monospacedDigit()
        Text(Advice.breathe)
        Text("Talk Test · ลองพูดประโยคยาว ๆ").font(.headline)
        ForEach(Talk.allCases) { choice in
          Button(choice.rawValue) {
            talk = choice
            if choice == .hard { workout.moreRest() }
          }
          .buttonStyle(.bordered).tint(talk == choice ? .lime : .gray)
        }
        if let talk {
          Text(talk == .hard
            ? "เพิ่มเวลาพัก 30 วินาทีแล้ว พักต่อจนพูดได้สบายขึ้น"
            : "เริ่มเมื่อคุณรู้สึกพร้อมเอง ยังเหนื่อยให้พักเพิ่มได้เสมอ")
        }
        HStack {
          Button("เหนื่อย พักเพิ่ม 30 วิ") { workout.moreRest() }.buttonStyle(.borderedProminent).foregroundStyle(.black)
          Button("ข้ามพัก") { workout.skipRest() }.buttonStyle(.bordered)
        }
        .disabled(workout.phase != .running)
      } else {
        Text("จบแล้ว \(workout.sets) เซ็ต").font(.headline)
        Text(Advice.lift)
        HStack {
          ForEach([75, 90], id: \.self) { seconds in
            Button("จบเซ็ต พัก \(seconds) วิ") { talk = nil; workout.finishSet(rest: seconds) }.buttonStyle(.bordered)
          }
        }
        .disabled(workout.phase != .running)
      }
    }
  }

  private var controls: some View {
    VStack(spacing: 12) {
      HStack {
        Button(workout.phase == .paused ? "เล่นต่อ" : "หยุดพัก") {
          workout.phase == .paused ? workout.resume() : workout.pause()
        }
        .buttonStyle(.borderedProminent).foregroundStyle(.black)
        Button("จบการฝึก") { ending = true }.buttonStyle(.bordered)
      }
      .controlSize(.large)
      .disabled(workout.phase == .starting || workout.phase == .ending)
      Button("เจ็บหน้าอก หน้ามืด หรือหอบผิดปกติ", role: .destructive) {
        workout.symptoms()
        unwell = true
      }
      .buttonStyle(.bordered).tint(.red)
    }
    .frame(maxWidth: .infinity)
  }

  private var measured: some View {
    VStack(alignment: .leading) {
      Text("ช่วงอัปเดต BPM ที่วัดได้จริงครั้งล่าสุด").font(.headline)
      Text("\(workout.cadence.gaps.count + 1) ค่า · ค่ากลาง \(seconds(workout.cadence.median)) · ห่างสุด \(seconds(workout.cadence.longest)) · ส่งถึงแอปช้าสุด \(seconds(workout.cadence.slowestDelivery))")
    }
  }
  private func seconds(_ value: TimeInterval?) -> String { String(format: "%.1f วินาที", value ?? 0) }
}

private struct StopView: View {
  @Binding var ending: Bool
  @Environment(\.dismiss) private var dismiss
  var body: some View {
    VStack(alignment: .leading, spacing: 20) {
      Text("หยุดฝึก").font(.largeTitle.bold())
      Text(Advice.stop).font(.title3)
      Link(destination: URL(string: "tel:1669")!) {
        Label("โทร 1669", systemImage: "phone.fill").frame(maxWidth: .infinity)
      }
      .buttonStyle(.borderedProminent).tint(.red).controlSize(.large)
      Button("จบการฝึก") { dismiss(); ending = true }.controlSize(.large)
      Button("ปิด") { dismiss() }
    }
    .padding()
  }
}
