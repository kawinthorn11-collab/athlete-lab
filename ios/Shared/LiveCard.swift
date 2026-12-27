import ActivityKit
import Foundation

struct WorkoutCard: ActivityAttributes {
  struct ContentState: Codable, Hashable {
    var bpm: Int?
    var measured: Date?
    /// Start shifted by paused time, so the system can count without waking the app.
    var clockStart: Date
    var paused: Bool
    var restEnd: Date?
  }
  var name: String
}
