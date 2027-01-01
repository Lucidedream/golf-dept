import Charts
import ScorecardCore
import SwiftUI

struct SwingTrendsView: View {
    @Environment(\.clubPalette) private var palette
    @Environment(\.locale) private var locale
    let store: SwingVideoStore
    let golfer: String?
    let openSwing: (SwingVideo, UUID) -> Void
    @State private var reload = 0
    @State private var angle: SwingVideoAngle?
    @State private var metric = SwingTrends.Metric.tempo

    var body: some View {
        SwingLibraryPage(store: store, golfer: golfer) { library in
            Text(verbatim: golfer ?? String(localized: "Guest · separate profile", locale: locale))
                .font(palette.displayFont(.title2)).accessibilityAddTraits(.isHeader)
            if reload > 0 {
                Text("This swing changed or is unavailable. Open it again from Swing Videos.")
                    .font(.footnote).foregroundStyle(palette.claret)
            }
            let trends = SwingTrends(recordings: library.recordings, golfer: golfer)
            let selected = Binding(get: { angle ?? trends.samples.first?.swing.clip.context.angle ?? .downTheLine },
                                   set: { angle = $0 })
            SwingTrendSeries(trends: trends, angle: selected, metric: $metric) { swing in
                do {
                    _ = try library.checkedURL(swing.clip)
                    openSwing(swing.clip, swing.segment.id)
                } catch {
                    reload += 1
                }
            }
        }
        .id(golfer.map { Data($0.utf8) })
        .id(ObjectIdentifier(store))
        .id(reload)
        .navigationTitle("Swing trends")
    }
}

private extension SwingTrends.Metric {
    var title: LocalizedStringKey {
        switch self {
        case .tempo: "Tempo"
        case .backswing: "Backswing"
        case .downswing: "Downswing"
        }
    }

    func formatted(_ number: Double, change: Bool = false) -> String {
        let rounded = (number * 100).rounded() / 100
        let prefix = change && rounded > 0 ? "+" : ""
        let unit = self == .tempo ? (change ? "" : ":1") : " s"
        return prefix + String(format: "%.2f", rounded == 0 ? 0 : rounded) + unit
    }
}

private struct SwingTrendSeries: View {
    @Environment(\.clubPalette) private var palette
    let trends: SwingTrends
    @Binding var angle: SwingVideoAngle
    @Binding var metric: SwingTrends.Metric
    let review: (SwingComparison.Swing) -> Void

    var body: some View {
        let samples = trends.series(for: angle)
        if !trends.samples.isEmpty {
            CaddieChoice(title: "Camera angle", selection: $angle) {
                Text(angle.title)
            } choices: {
                ForEach(SwingVideoAngle.allCases, id: \.self) { view in
                    Text(view.title).tag(view)
                }
            }
        }
        if let latest = samples.first {
            CaddieSection(title: "Videos with saved timing: \(samples.count)") {
                CaddieChoice(title: "Measurement", selection: $metric) {
                    Text(metric.title)
                } choices: {
                    ForEach(SwingTrends.Metric.allCases, id: \.self) { item in Text(item.title).tag(item) }
                }
                if samples.count > 1 {
                    chart(samples)
                }
                CaddieValue(title: "Most recently added", value: metric.formatted(metric.value(latest)))
                if let change = trends.change(metric, for: angle) {
                    CaddieValue(title: "Change from previous video", value: metric.formatted(change, change: true))
                }
                if samples.count < 3 {
                    Text("Small sample. Save more swings from this angle before drawing conclusions.")
                        .font(.footnote).foregroundStyle(palette.graphite)
                }
                Text("Dates show when you added each video, not when it was filmed.")
                    .font(.footnote).foregroundStyle(palette.graphite)
            }
        } else {
            Text("No comparable timings yet. Choose a camera angle and save all three markers in replay.")
        }
        coverage
        if !samples.isEmpty {
            CaddieHeading(title: "Review a swing with Caddie")
            Text("Open one replay, then choose Ask Caddie. Only that swing’s three timing values can be sent, and only if you tap Send measurements. Trends stay on this device.")
                .font(.footnote).foregroundStyle(palette.graphite)
            LazyVStack(spacing: 12) {
                ForEach(samples) { sample in
                    Button { review(sample.swing) } label: {
                        VStack(alignment: .leading, spacing: 6) {
                            HStack {
                                sample.swing.addedLabel.font(palette.displayFont(.headline))
                                Spacer()
                                Image(systemName: "chevron.forward").accessibilityHidden(true)
                            }
                            sample.swing.reviewTitle.foregroundStyle(palette.saddle)
                            sample.swing.clip.context.location
                            ForEach(SwingTrends.Metric.allCases, id: \.self) { item in
                                CaddieValue(title: item.title, value: item.formatted(item.value(sample)))
                            }
                        }
                        .font(.subheadline).padding(14).golfSurface(palette).contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .accessibilityHint("Open this swing in replay to ask Caddie.")
                }
            }
        }
    }

    private func chart(_ samples: [SwingTrends.Sample]) -> some View {
        let distinctDates = Set(samples.map(\.added)).count == samples.count
        return Chart(samples.reversed()) { sample in
            if distinctDates {
                LineMark(x: .value("Date added", sample.added), y: .value(metric.title, metric.value(sample)))
            }
            PointMark(x: .value("Date added", sample.added), y: .value(metric.title, metric.value(sample)))
                .accessibilityLabel(sample.swing.addedLabel)
                .accessibilityValue(Text(verbatim: metric.formatted(metric.value(sample))))
        }
        .chartXAxis { AxisMarks(values: .automatic(desiredCount: 3)) }
        .foregroundStyle(palette.accent).frame(height: 150)
        .accessibilityLabel(Text(metric.title))
    }

    private var coverage: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text("One saved timing per video: My shot if marked, otherwise the last timed swing. Slow-motion footage can distort the measurements.")
            if trends.practice > 0 { Text("Practice swings skipped: \(trends.practice)") }
            if trends.incomplete > 0 { Text("Videos without complete saved timing: \(trends.incomplete)") }
            if trends.unspecified > 0 { Text("Videos without a camera angle: \(trends.unspecified)") }
            if trends.retimed > 0 { Text("Videos with edited speed excluded: \(trends.retimed)") }
            if trends.unavailable > 0 { Text("Missing or unreadable videos: \(trends.unavailable)") }
        }
        .font(.footnote).foregroundStyle(palette.graphite)
    }
}
