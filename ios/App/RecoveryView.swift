import Charts
import HealthKit
import SwiftUI

struct RecoveryView: View {
  @Environment(Health.self) private var health
  @State private var span = 7

  var body: some View {
    NavigationStack {
      List {
        Section {
          Picker("ช่วงเวลา", selection: $span) { Text("7 วัน").tag(7); Text("30 วัน").tag(30) }.pickerStyle(.segmented)
          Text("ข้อมูลย้อนหลังรายวันจาก Apple Health ไม่ใช่ค่าสด").font(.footnote).foregroundStyle(.secondary)
          if let date = health.refreshed {
            Text("อ่านล่าสุด \(date.formatted(date: .abbreviated, time: .shortened))").font(.footnote)
          }
          if let problem = health.problem { Text(problem).foregroundStyle(.orange) }
          if !health.sync { Text("การซิงก์ปิดอยู่ เปิดได้ในแท็บเชื่อมต่อ") }
        }
        ForEach(Kind.daily.filter(health.uses)) { kind in
          Section(kind.title) { MetricView(kind: kind, metric: health.metrics[kind], span: span) }
        }
        if health.uses(.workouts) {
          Section("ประวัติการออกกำลังกาย") {
            let list = health.workouts.filter { $0.endDate >= start }
            if list.isEmpty { Text(emptyText).foregroundStyle(.secondary) }
            ForEach(list, id: \.uuid) { item in
              VStack(alignment: .leading) {
                Text("\(item.kindName) · \(Duration.seconds(item.duration).formatted(.time(pattern: .hourMinute)))").bold()
                Text("\(item.startDate.formatted(date: .abbreviated, time: .shortened)) · \(item.kcal.map { "\(Int($0)) kcal" } ?? "ไม่มีค่าพลังงาน") · \(item.origin)")
                  .font(.footnote).foregroundStyle(.secondary)
              }
            }
          }
        }
      }
      .navigationTitle("Health & Recovery")
      .refreshable { await health.refresh() }
    }
  }
  private var start: Date { firstDay(span) }
}

/// Apple hides read refusals, so an empty result cannot say which one it is.
let emptyText = "ไม่พบข้อมูลในช่วงนี้ อาจไม่มีการวัด หรือยังไม่ได้อนุญาตใน Apple Health"

func firstDay(_ span: Int) -> Date {
  let c = Day.calendar()
  return c.date(byAdding: .day, value: 1 - span, to: c.startOfDay(for: .now))!
}

private struct MetricView: View {
  let kind: Kind
  let metric: HealthExport.Metric?
  let span: Int

  var body: some View {
    let from = Day.key(firstDay(span)), today = Day.key(.now)
    let days = metric?.days.filter { $0.date >= from } ?? []
    // Today is still running, so its total would drag the average down.
    let full = kind.isTotal ? days.filter { $0.date < today } : days
    if let metric, let last = days.last {
      VStack(alignment: .leading, spacing: 8) {
        HStack(alignment: .firstTextBaseline) {
          Text(last.value.formatted()).font(.title.bold()).monospacedDigit()
          Text(kind.unitName)
          Spacer()
          Text(last.date).font(.footnote).foregroundStyle(.secondary)
        }
        Chart(days, id: \.date) { day in
          if kind.isBar {
            BarMark(x: .value("วัน", day.date), y: .value(kind.unitName, day.value))
          } else {
            PointMark(x: .value("วัน", day.date), y: .value(kind.unitName, day.value))
          }
        }
        .chartXScale(domain: axis)
        .chartXAxis { AxisMarks(values: [axis.first!, axis.last!]) }
        .chartYScale(domain: .automatic(includesZero: kind.isBar))
        .foregroundStyle(.lime)
        .frame(height: 110)
        if !full.isEmpty {
          Text("เฉลี่ย \(tenth(full.reduce(0) { $0 + $1.value } / Double(full.count)).formatted()) \(kind.unitName) จาก \(full.count) วันที่มีข้อมูล")
        }
        Text("ค่าล่าสุดจาก \(metric.source) · \(Date(timeIntervalSince1970: Double(metric.at) / 1000).formatted(date: .abbreviated, time: .shortened))")
          .foregroundStyle(.secondary)
      }
      .font(.footnote)
    } else {
      Text(emptyText).foregroundStyle(.secondary)
    }
  }
  /// Every day in the span, so missing days show as gaps.
  private var axis: [String] {
    (0..<span).map { Day.key(Day.calendar().date(byAdding: .day, value: $0, to: firstDay(span))!) }
  }
}
