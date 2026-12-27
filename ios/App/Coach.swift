import AVFoundation
import Observation

/// Plays the website's own US Coach recordings from assets/coach.
@MainActor @Observable
final class Coach: NSObject, AVAudioPlayerDelegate {
  var muted = UserDefaults.standard.bool(forKey: "muted") {
    didSet { UserDefaults.standard.set(muted, forKey: "muted"); if muted { stop() } }
  }
  private var player: AVAudioPlayer?
  private var queue: [String] = []

  func say(_ clips: String...) {
    guard !muted else { return }
    player?.stop()
    queue = clips
    try? AVAudioSession.sharedInstance().setCategory(.playback, mode: .spokenAudio, options: .duckOthers)
    next()
  }
  func stop() {
    queue = []
    player?.stop()
    player = nil
    try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
  }
  private func next() {
    guard !queue.isEmpty, let url = Bundle.main.url(forResource: queue.removeFirst(), withExtension: "mp3") else { return stop() }
    try? AVAudioSession.sharedInstance().setActive(true)
    player = try? AVAudioPlayer(contentsOf: url)
    player?.delegate = self
    player?.play()
  }
  nonisolated func audioPlayerDidFinishPlaying(_ player: AVAudioPlayer, successfully flag: Bool) {
    Task { @MainActor in next() }
  }
}
