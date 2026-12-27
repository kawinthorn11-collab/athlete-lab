import GoogleSignIn
import SwiftUI

@main
struct AthleteLabApp: App {
  @State private var health = Health()
  @State private var workout = Workout()
  @State private var cloud = Cloud()
  @Environment(\.scenePhase) private var scene

  var body: some Scene {
    WindowGroup {
      TabView {
        Tab("ฝึกสด", systemImage: "waveform.path.ecg") { LiveView() }
        Tab("ฟื้นตัว", systemImage: "chart.bar.xaxis") { RecoveryView() }
        Tab("เชื่อมต่อ", systemImage: "heart.text.square") { ConnectView() }
      }
      .tint(.lime)
      .preferredColorScheme(.dark)
      .environment(health)
      .environment(workout)
      .environment(cloud)
      .onOpenURL { GIDSignIn.sharedInstance.handle($0) }
      .task { cloud.open(workout) }
      .task { await workout.recover(health: health) }
      .onChange(of: scene, initial: true) {
        if scene == .active { Task { await health.refresh() } }
      }
    }
  }
}

extension Color {
  static let lime = Color(red: 0.75, green: 0.98, blue: 0.29)
}
extension ShapeStyle where Self == Color {
  static var lime: Color { .lime }
}
