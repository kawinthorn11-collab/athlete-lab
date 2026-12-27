import Foundation
// Runs on a Mac without Xcode: ios/check.sh
let t = Date(timeIntervalSince1970: 1_798_000_000)

precondition(Signal.at(nil, now: t) == .waiting)
precondition(Signal.at(t - 15, now: t) == .live)
precondition(Signal.at(t - 16, now: t) == .delayed)
precondition(Signal.at(t - 61, now: t) == .lost)

var c = Cadence()
for s in [0.0, 5, 9, 30] { c.add(measured: t + s, received: t + s + 2) }
precondition(c.gaps == [5, 4, 21] && c.median == 5 && c.longest == 21 && c.slowestDelivery == 2)
c.pause()
c.add(measured: t + 300, received: t + 301)
precondition(c.longest == 21, "a pause is not a gap")

var r = Rest(seconds: 75, now: t)
precondition(r.tick(t + 60) == nil && r.tick(t + 65) == .ten && r.tick(t + 66) == nil)
r.add(30)
precondition(r.tick(t + 76) == nil && r.tick(t + 95.5) == .ten && r.tick(t + 105) == .go)
r = Rest(seconds: 60, now: t)
r.pause(t + 20)
precondition(r.tick(t + 500) == nil && r.left(t + 500) == 40)
r.resume(t + 500)
precondition(r.tick(t + 539) == nil, "one second left is too late to say ten")
precondition(r.tick(t + 540) == .go)

let bangkok = Day.calendar(TimeZone(identifier: "Asia/Bangkok")!)
func at(_ d: Int, _ h: Int, _ m: Int = 0) -> Date {
  bangkok.date(from: DateComponents(year: 2026, month: 12, day: d, hour: h, minute: m))!
}
precondition(Day.key(at(27, 0, 5), bangkok) == "2026-12-27", "never 2569")
let nights = sleepHours([
  DateInterval(start: at(25, 23), end: at(26, 3)),
  DateInterval(start: at(26, 2), end: at(26, 5)),  // overlaps, second source
  DateInterval(start: at(26, 5, 30), end: at(26, 6, 30)),
  DateInterval(start: at(26, 22), end: at(27, 5)),
], bangkok)
precondition(nights == [.init(date: "2026-12-26", value: 7), .init(date: "2026-12-27", value: 7)])

let rows = HealthExport.pulseRows([(t + 5, 121.6), (t, 118), (t, 119), (t + 9, 0)])
precondition(rows.map(\.bpm) == [118, 122])

var out = Outbox()
precondition(out.due("a", active: true, now: t) && !out.due("b", active: true, now: t + 0.5))
precondition(out.due("b", active: true, now: t + 1) && !out.due("b", active: true, now: t + 30))
precondition(out.due("b", active: true, now: t + 31) && !out.due("b", active: false, now: t + 90))
let ms = HealthExport.ms(t), restEnd = ms + 75000
var link = RestLink()
precondition(link.step(0, now: ms) == nil && link.step(restEnd, now: ms) == restEnd)
precondition(link.step(restEnd + 40, now: ms + 500) == nil && link.step(restEnd + 30000, now: ms) == restEnd + 30000)
precondition(link.step(nil, now: ms) == nil && link.step(0, now: ms + 5000) == 0)
link.adopt(restEnd)
precondition(link.step(restEnd, now: ms) == nil && link.step(0, now: restEnd) == nil, "no echo, and running out is not news")
let mac = MacState(["name": "Goblet Squat", "reps": 7, "set": 1, "sets": 3, "state": "set", "at": ms])!
precondition(mac.reps == 7 && mac.on(t + 60) && !mac.on(t + 91) && MacState(["name": "x"]) == nil)

// Hand the encoded file to the website's own validator.
var file = HealthExport(at: HealthExport.ms(t))
file.metrics["rhr"] = .init(source: "ตัวอย่างทดสอบ <b>", at: HealthExport.ms(t), days: [.init(date: "2026-12-20", value: 61)])
file.metrics["sleep"] = .init(source: "ตัวอย่างทดสอบ", at: HealthExport.ms(t), days: nights)
file.workouts = [
  .init(start: HealthExport.ms(t - 3600), end: HealthExport.ms(t), kind: "เวท", kcal: nil, source: "ทดสอบ"),
  .init(start: HealthExport.ms(t - 9000), end: HealthExport.ms(t - 8000), kind: "เดิน", kcal: 80.5, source: "ทดสอบ"),
]
file.pulse = rows
FileHandle.standardOutput.write(try JSONEncoder().encode(file))
FileHandle.standardError.write(Data("Core checks passed\n".utf8))
