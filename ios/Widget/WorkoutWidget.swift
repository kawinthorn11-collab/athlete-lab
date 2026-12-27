import ActivityKit
import SwiftUI
import WidgetKit

@main
struct WorkoutWidget: Widget {
  var body: some WidgetConfiguration {
    ActivityConfiguration(for: WorkoutCard.self) { context in
      HStack {
        Beat(context: context)
        Spacer()
        Clock(state: context.state).font(.title2.bold())
      }
      .padding()
      .activityBackgroundTint(.black)
      .activitySystemActionForegroundColor(.white)
      .foregroundStyle(.white)
    } dynamicIsland: { context in
      DynamicIsland {
        DynamicIslandExpandedRegion(.leading) { Beat(context: context) }
        DynamicIslandExpandedRegion(.trailing) { Clock(state: context.state).font(.title3) }
      } compactLeading: {
        Image(systemName: "heart.fill")
      } compactTrailing: {
        Text(current(context).map(String.init) ?? "—")
      } minimal: {
        Image(systemName: "heart.fill")
      }
    }
  }
}

/// The number disappears once the system marks the card stale.
private func current(_ context: ActivityViewContext<WorkoutCard>) -> Int? {
  context.isStale || context.state.paused ? nil : context.state.bpm
}

private struct Beat: View {
  let context: ActivityViewContext<WorkoutCard>
  var body: some View {
    VStack(alignment: .leading) {
      Text("\(current(context).map(String.init) ?? "—") BPM").font(.title.bold()).monospacedDigit()
      Group {
        if context.state.paused {
          Text("หยุดพัก")
        } else if let measured = context.state.measured {
          Text("\(context.isStale ? "ข้อมูลล่าช้า · " : "")วัด \(measured, style: .time)")
        } else {
          Text("รอสัญญาณ")
        }
      }
      .font(.caption)
    }
  }
}

private struct Clock: View {
  let state: WorkoutCard.ContentState
  var body: some View {
    VStack(alignment: .trailing) {
      if state.paused {
        Text(Duration.seconds(Date.now.timeIntervalSince(state.clockStart)).formatted(.time(pattern: .minuteSecond)))
      } else if let rest = state.restEnd, rest > .now {
        Text("พัก").font(.caption)
        Text(timerInterval: Date.now...rest, countsDown: true)
      } else {
        Text(state.clockStart, style: .timer)
      }
    }
    .monospacedDigit()
    .multilineTextAlignment(.trailing)
  }
}
