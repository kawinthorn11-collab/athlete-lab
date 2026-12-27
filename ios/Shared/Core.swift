import Foundation

/// State of the last measured heart rate. Only `.live` may be labelled as live.
enum Signal: Equatable {
  case waiting, live, delayed, lost

  // shortcut: limits are a first guess, set them from the measured gaps once tested with AirPods Pro 3.
  static let liveLimit: TimeInterval = 15
  static let lostLimit: TimeInterval = 60

  static func at(_ measured: Date?, now: Date) -> Signal {
    guard let measured else { return .waiting }
    let age = now.timeIntervalSince(measured)
    return age <= liveLimit ? .live : age <= lostLimit ? .delayed : .lost
  }
}

/// Real spacing between measured samples. No target rate is assumed.
struct Cadence {
  private(set) var gaps: [TimeInterval] = []
  private(set) var slowestDelivery: TimeInterval = 0
  private var last: Date?

  mutating func add(measured: Date, received: Date) {
    if let last { gaps.append(measured.timeIntervalSince(last)) }
    last = measured
    slowestDelivery = max(slowestDelivery, received.timeIntervalSince(measured))
  }
  /// A pause is not a lost signal.
  mutating func pause() { last = nil }

  var median: TimeInterval? {
    gaps.isEmpty ? nil : gaps.sorted()[gaps.count / 2]
  }
  var longest: TimeInterval? { gaps.max() }
}

struct Rest {
  enum Cue { case ten, go }
  private(set) var end: Date
  private var warned = false
  private var pausedLeft: TimeInterval?

  init(seconds: TimeInterval, now: Date) { end = now + seconds }

  func left(_ now: Date) -> TimeInterval { max(0, pausedLeft ?? end.timeIntervalSince(now)) }
  mutating func add(_ seconds: TimeInterval) {
    end += seconds
    if let left = pausedLeft { pausedLeft = left + seconds }
    warned = false
  }
  mutating func pause(_ now: Date) { pausedLeft = pausedLeft ?? left(now) }
  mutating func resume(_ now: Date) {
    guard let left = pausedLeft else { return }
    end = now + left
    pausedLeft = nil
  }
  mutating func tick(_ now: Date) -> Cue? {
    guard pausedLeft == nil else { return nil }
    let left = left(now)
    if left <= 0 { return .go }
    guard left <= 10, !warned else { return nil }
    warned = true
    // Same rule as the web coach: a late wake-up must not say "ten seconds".
    return left > 8.8 ? .ten : nil
  }
}

/// Health days are always Gregorian, also on a phone set to the Buddhist calendar.
enum Day {
  static func calendar(_ zone: TimeZone = .current) -> Calendar {
    var c = Calendar(identifier: .gregorian)
    c.timeZone = zone
    return c
  }
  static func key(_ date: Date, _ calendar: Calendar = calendar()) -> String {
    let c = calendar.dateComponents([.year, .month, .day], from: date)
    return String(format: "%04d-%02d-%02d", c.year!, c.month!, c.day!)
  }
}

/// Hours asleep per night. Overlapping sources count once and a night belongs to the morning it ends.
func sleepHours(_ asleep: [DateInterval], _ calendar: Calendar = Day.calendar()) -> [HealthExport.Day] {
  var merged: [DateInterval] = []
  for next in asleep.sorted(by: { $0.start < $1.start }) {
    if let last = merged.last, next.start <= last.end {
      merged[merged.count - 1] = DateInterval(start: last.start, end: max(last.end, next.end))
    } else {
      merged.append(next)
    }
  }
  // Sleep that starts after 18:00 counts toward the next day.
  let nights = Dictionary(grouping: merged) { Day.key($0.start + 6 * 3600, calendar) }
  return nights.map { key, parts in
    HealthExport.Day(date: key, value: tenth(min(24, parts.reduce(0) { $0 + $1.duration } / 3600)))
  }.sorted { $0.date < $1.date }
}

func tenth(_ value: Double) -> Double { (value * 10).rounded() / 10 }

/// The only file that leaves the app. `parseHealth` in src/store.js checks the same shape.
struct HealthExport: Codable, Equatable {
  struct Day: Codable, Equatable { var date: String; var value: Double }
  struct Metric: Codable, Equatable { var source: String; var at: Int; var days: [Day] }
  struct Workout: Codable, Equatable {
    var start: Int; var end: Int; var kind: String; var kcal: Double?; var source: String
  }
  struct Pulse: Codable, Equatable { var at: Int; var bpm: Int }

  var format = "athlete-lab-health-1"
  var at: Int
  var metrics: [String: Metric] = [:]
  var workouts: [Workout] = []
  var pulse: [Pulse] = []

  static func ms(_ date: Date) -> Int { Int((date.timeIntervalSince1970 * 1000).rounded(.down)) }

  /// The journal takes one ordered value per timestamp and at most 5,000 of them.
  static func pulseRows(_ samples: [(Date, Double)]) -> [Pulse] {
    var seen = Set<Int>()
    return samples.sorted { $0.0 < $1.0 }
      .map { Pulse(at: ms($0.0), bpm: Int($0.1.rounded())) }
      .filter { (20...260).contains($0.bpm) && seen.insert($0.at).inserted }
      .prefix(5000).map { $0 }
  }
}

enum Talk: String, CaseIterable, Identifiable {
  case easy = "พูดและร้องเพลงได้"
  case medium = "พูดเป็นประโยคได้ ร้องเพลงลำบาก"
  case hard = "พูดได้ทีละไม่กี่คำ"
  var id: Self { self }
}

enum Advice {
  static let breathe = "หายใจเข้าสบาย ๆ แล้วผ่อนออกให้ยาวกว่าเข้า ไม่ต้องกลั้น ถ้าอึดอัดให้กลับไปหายใจตามปกติ"
  static let lift = "หายใจออกตอนออกแรง หายใจเข้าตอนผ่อนแรง"
  static let stop = "หยุดฝึกทันทีถ้าเจ็บหน้าอก หน้ามืด หรือหอบผิดปกติ และขอความช่วยเหลือ โทร 1669 เมื่อเจ็บหน้าอก หายใจลำบากมาก หรือใกล้หมดสติ"
  static let limits = "BPM เป็นข้อมูลประกอบเท่านั้น ไม่ใช้ตัดสินว่าฝึกต่อได้ปลอดภัย ไม่ใช่การวินิจฉัยหรือประเมินหัวใจ"
}

// MARK: Live link with the website. Same rules as src/live.js.

/// What the Mac last said about itself.
struct MacState: Equatable {
  var name: String, reps: Int?, set: Int, sets: Int, state: String, at: Date

  init?(_ d: [String: Any]) {
    guard let name = d["name"] as? String, let state = d["state"] as? String, let at = d["at"] as? Int else { return nil }
    self.name = name
    self.state = state
    self.at = Date(timeIntervalSince1970: Double(at) / 1000)
    reps = d["reps"] as? Int
    set = d["set"] as? Int ?? 0
    sets = d["sets"] as? Int ?? 0
  }
  func on(_ now: Date) -> Bool { state != "idle" && now.timeIntervalSince(at) <= 3 * Outbox.heartbeat }
}

/// Sends on a change, and now and then while active so the other side knows it is still there.
struct Outbox {
  static let heartbeat: TimeInterval = 30
  private var sent: String?
  private var at = Date.distantPast

  mutating func due(_ key: String, active: Bool, now: Date) -> Bool {
    let age = now.timeIntervalSince(at)
    guard age >= 1, key != sent || (active && age >= Self.heartbeat) else { return false }
    sent = key
    at = now
    return true
  }
}

/// Decides when a local rest change is news for the other device. `end` is epoch ms, 0 is no rest.
struct RestLink {
  private var known = 0

  /// nil while paused, when the end time is not fixed.
  mutating func step(_ end: Int?, now: Int) -> Int? {
    guard let end else { return nil }
    let changed = abs(end - known) > 1500, ranOut = end == 0 && known <= now + 1500
    if changed { known = end }
    return changed && !ranOut ? end : nil
  }
  mutating func adopt(_ end: Int) { known = end }
}
