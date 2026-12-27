import HealthKit
import SwiftUI

struct ConnectView: View {
  @Environment(Health.self) private var health
  @Environment(Cloud.self) private var cloud
  @State private var wiping = false
  @State private var canSave = Health.canSave

  var body: some View {
    @Bindable var health = health
    NavigationStack {
      List {
        google
        Section {
          Button { Task { await health.connect(Set(Kind.allCases)) } } label: {
            Label("Connect Apple Health", systemImage: "heart.fill").font(.headline)
          }
          .disabled(!Health.available)
          Toggle("ซิงก์ข้อมูล", isOn: $health.sync)
          if let problem = health.problem { Text(problem).foregroundStyle(.orange) }
        } footer: {
          Text("iPhone จะเปิดหน้าสิทธิ์ของ Apple ให้เลือกทีละประเภท ไม่ต้องเข้าสู่ระบบ Apple ID ในแอปนี้ ข้อมูลจาก Apple Health อยู่ในเครื่อง ยกเว้น BPM สดเมื่อคุณเชื่อม Mac ด้านบน")
        }
        Section {
          ForEach(Kind.allCases) { kind in
            Toggle(kind.title, isOn: Binding(
              get: { health.kinds.contains(kind) },
              set: { on in if on { Task { await health.connect([kind]) } } else { health.turnOff(kind) } }))
          }
        } header: { Text("เลือกข้อมูลที่อ่าน") } footer: {
          Text("ปิดสวิตช์คือแอปหยุดอ่าน หากต้องการถอนสิทธิ์ ให้เปิดแอปสุขภาพ → รูปโปรไฟล์ → แอป → Athlete Lab · Apple ไม่บอกแอปเมื่อคุณปฏิเสธสิทธิ์อ่าน")
        }
        Section("บันทึกการฝึก") {
          if canSave {
            Label("อนุญาตบันทึก Workout แล้ว", systemImage: "checkmark")
          } else {
            Button("ขอสิทธิ์บันทึก Workout") { Task { await health.allowSaving(); canSave = Health.canSave } }
          }
        }
        Section { NavigationLink("เลือกข้อมูลและส่งออก") { ExportView() } } header: { Text("ส่งไปดูบน Mac") } footer: {
          Text("by easymoneyawmsniper · Kawinthorn").frame(maxWidth: .infinity).padding(.top, 24)
        }
      }
      .navigationTitle("เชื่อมต่อ")
      .onAppear { canSave = Health.canSave }
      .confirmationDialog("ลบข้อมูลบน Google และออกจากระบบ", isPresented: $wiping, titleVisibility: .visible) {
        Button("ลบและออกจากระบบ", role: .destructive) { Task { await cloud.wipe() } }
      } message: { Text("ออกจากระบบบน Mac ด้วย ไม่เช่นนั้น Mac จะส่งชื่อท่าขึ้นไปใหม่") }
    }
  }

  private var google: some View {
    Section {
      if let email = cloud.email {
        Label(email, systemImage: "checkmark.circle.fill")
        Button("ออกจากระบบ") { cloud.signOut() }
        Button("ลบข้อมูลบน Google และออกจากระบบ", role: .destructive) { wiping = true }
      } else {
        Button { Task { await cloud.signIn() } } label: {
          Label("เข้าสู่ระบบด้วย Google", systemImage: "macbook.and.iphone").font(.headline)
        }
        .disabled(!cloud.available)
        if !cloud.available { Text("แอปชุดนี้ยังไม่มีไฟล์ตั้งค่า Google") }
      }
      if let problem = cloud.problem { Text(problem).foregroundStyle(.orange) }
    } header: { Text("เชื่อม Mac") } footer: {
      Text("ใช้บัญชีเดียวกันบนเว็บ แล้วเปิดไว้ทั้งสองเครื่อง ส่งขึ้น Google Firebase เฉพาะ BPM สด เวลา สถานะการฝึก จำนวนเซ็ต และเวลาพัก โดยเก็บค่าล่าสุดแล้วเขียนทับ ไม่ส่งประวัติสุขภาพ")
    }
    .disabled(cloud.busy)
  }
}

struct ExportView: View {
  @Environment(Health.self) private var health
  @State private var picked = Set<Kind>()
  @State private var history = false
  @State private var pulseOf: UUID?
  @State private var file: URL?
  @State private var summary = ""

  var body: some View {
    List {
      Section("ค่ารายวัน 30 วัน") {
        ForEach(Kind.daily.filter { health.metrics[$0] != nil }) { kind in
          Toggle(kind.title, isOn: Binding(
            get: { picked.contains(kind) },
            set: { if $0 { picked.insert(kind) } else { picked.remove(kind) } }))
        }
        if health.metrics.isEmpty { Text("ยังไม่มีข้อมูลให้เลือก") }
      }
      if !health.workouts.isEmpty {
        Section("การฝึก") {
          Toggle("ประวัติ \(health.workouts.count) ครั้ง", isOn: $history)
          if health.uses(.heart) {
            Picker("BPM ของการฝึก", selection: $pulseOf) {
              Text("ไม่ส่ง").tag(UUID?.none)
              ForEach(health.workouts, id: \.uuid) {
                Text("\($0.kindName) \($0.startDate.formatted(date: .abbreviated, time: .shortened))").tag(Optional($0.uuid))
              }
            }
          }
        }
      }
      Section {
        Button("เตรียมไฟล์") { Task { await prepare() } }.disabled(picked.isEmpty && !history && pulseOf == nil)
        Text(summary)
        if let file { ShareLink("ส่งด้วย AirDrop หรือบันทึกลง Files", item: file) }
      } footer: {
        Text("ไฟล์อ่านได้โดยไม่ต้องใช้รหัส ให้ AirDrop ไปยัง Mac ของคุณเท่านั้น นำเข้าที่ เว็บ → สถิติ → Health & Recovery แล้วลบไฟล์ แอปลบสำเนาของตัวเองเมื่อออกจากหน้านี้")
      }
    }
    .navigationTitle("ส่งออก")
    .onChange(of: picked) { discard() }
    .onChange(of: history) { discard() }
    .onChange(of: pulseOf) { discard() }
    .onDisappear { discard() }
  }

  private func discard() {
    if let file { try? FileManager.default.removeItem(at: file) }
    file = nil
    summary = ""
  }
  private func prepare() async {
    discard()
    do {
      var out = HealthExport(at: HealthExport.ms(.now))
      for kind in picked { out.metrics[kind.rawValue] = health.metrics[kind] }
      if history {
        out.workouts = health.workouts.reversed().map {
          .init(start: HealthExport.ms($0.startDate), end: HealthExport.ms($0.endDate), kind: $0.kindName, kcal: $0.kcal, source: $0.origin)
        }
      }
      if let one = health.workouts.first(where: { $0.uuid == pulseOf }) { out.pulse = try await health.pulse(in: one) }
      let url = FileManager.default.temporaryDirectory.appending(path: "athlete-lab-health-\(Day.key(.now)).json")
      try JSONEncoder().encode(out).write(to: url, options: [.atomic, .completeFileProtection])
      file = url
      summary = "\(out.metrics.count) ประเภทรายวัน · \(out.workouts.count) การฝึก · \(out.pulse.count) ค่า BPM"
    } catch { summary = "เตรียมไฟล์ไม่ได้: \(error.localizedDescription)" }
  }
}
