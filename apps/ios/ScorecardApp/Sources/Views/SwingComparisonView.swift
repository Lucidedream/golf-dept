import AVFoundation
import ScorecardCore
import SwiftUI

/// Snapshot of the library while a review is visible. Don't keep movie URLs or
/// assets for the whole library. Detect file replacement even at the same size.
@MainActor
struct SwingLibrarySnapshot {
    private struct File: Equatable {
        let number: UInt64
        let modified: Date

        init(_ url: URL) throws {
            let info = try FileManager.default.attributesOfItem(atPath: url.path)
            guard let number = info[.systemFileNumber] as? NSNumber, let modified = info[.modificationDate] as? Date
            else { throw SwingVideoStore.Failure.missingOrChanged }
            self.number = number.uint64Value
            self.modified = modified
        }
    }

    private var files: [UUID: File] = [:]
    private(set) var recordings: [SwingComparison.Recording] = []
    let store: SwingVideoStore
    let golfer: String?

    init(store: SwingVideoStore, golfer: String?) async throws {
        self.store = store
        self.golfer = golfer
        let clips = try await store.videos(for: golfer)
        for clip in clips where SwingComparison.owns(clip, golfer: golfer) {
            try Task.checkCancellation()
            do {
                let url = try store.url(for: clip, golfer: golfer)
                files[clip.id] = try File(url)
                let asset = try SwingVideoStore.localAsset(url)
                let track = try await Self.track(asset, clip: clip)
                let mappings = try await track.load(.segments).filter { !$0.isEmpty }.map(\.timeMapping)
                let retimed = SwingVideoTiming.hasSpeedChanges(mappings)
                _ = try checkedURL(clip)
                recordings.append(.init(clip, status: retimed ? .retimed : .available))
            } catch {
                files[clip.id] = nil
                recordings.append(.init(clip, status: .unavailable))
            }
        }
        try Task.checkCancellation()
    }

    static func track(_ asset: AVURLAsset, clip: SwingVideo) async throws -> AVAssetTrack {
        let tracks = try await asset.loadTracks(withMediaType: .video)
        guard tracks.count == 1, let track = tracks.first,
              try await asset.load(.duration).seconds == clip.duration,
              try await asset.load(.isPlayable),
              try await track.load(.isSelfContained), try await track.load(.isDecodable)
        else { throw SwingVideoStore.Failure.invalidMovie }
        return track
    }

    func checkedURL(_ clip: SwingVideo) throws -> URL {
        let url = try store.url(for: clip, golfer: golfer)
        guard try File(url) == files[clip.id] else { throw SwingVideoStore.Failure.missingOrChanged }
        return url
    }
}

struct SwingLibraryPage<Content: View>: View {
    @Environment(\.scenePhase) private var phase
    let store: SwingVideoStore
    let golfer: String?
    @ViewBuilder let content: (SwingLibrarySnapshot) -> Content
    @State private var library: SwingLibrarySnapshot?
    @State private var failed = false
    @State private var retry = 0

    var body: some View {
        CaddiePage {
            if let library, phase == .active {
                content(library)
            } else if failed {
                Text("Couldn’t load these videos.")
                CaddieAction(title: "Retry", symbol: "arrow.clockwise") { retry += 1 }
            } else {
                ProgressView("Checking saved swings…").frame(maxWidth: .infinity)
            }
        }
        .task(id: phase == .active ? retry : nil) {
            failed = false
            library = nil
            guard phase == .active else { return }
            do {
                let snapshot = try await SwingLibrarySnapshot(store: store, golfer: golfer)
                try Task.checkCancellation()
                library = snapshot
            } catch {
                if !Task.isCancelled { failed = true }
            }
        }
        .onDisappear { library = nil }
    }
}

struct SwingComparisonView: View {
    let store: SwingVideoStore
    let golfer: String?
    let clip: SwingVideo
    let segment: SwingVideoSegment
    let timing: SwingVideoTiming?

    var body: some View {
        SwingLibraryPage(store: store, golfer: golfer) { library in
            if let current = SwingComparison.Swing(clip: clip, segment: segment, golfer: golfer),
               let comparison = SwingComparison(current: current, recordings: library.recordings, golfer: golfer) {
                if comparison.choices.isEmpty {
                    Text("No other swings available. Save another swing from this angle or isolate another range in this video.")
                } else {
                    SwingComparisonSession(library: library, current: current, timing: timing, comparison: comparison)
                        .id(current.id)
                }
                if library.recordings.contains(where: { $0.status == .unavailable }) {
                    Text("Some videos are missing or unreadable.").font(.footnote)
                }
            } else {
                Text("This swing changed or is unavailable. Open it again from Swing Videos.")
            }
        }
        .id(golfer.map { Data($0.utf8) })
        .id(ObjectIdentifier(store))
        .navigationTitle("Compare swings")
    }
}

extension SwingComparison.Swing {
    var addedLabel: Text {
        Text("Added \(clip.context.date, format: .dateTime.year().month().day().hour().minute().second())")
    }

    var reviewTitle: Text {
        let range = segment.range
        let times = String(format: "%.2f–%.2f s", range.lowerBound, range.upperBound)
        let count = clip.reviewSegments.count
        if segment.isMyShot == true { return Text("My shot · \(number) of \(count) · \(times)") }
        if practice { return Text("Practice · \(number) of \(count) · \(times)") }
        if segment.possible == true, segment.timing == nil { return Text("Possible swing \(number) of \(count) · \(times)") }
        return Text("Swing \(number) of \(count) · \(times)")
    }
}

private struct SwingComparisonSession: View {
    @Environment(\.clubPalette) private var palette
    let library: SwingLibrarySnapshot
    let current: SwingComparison.Swing
    let timing: SwingVideoTiming?
    let comparison: SwingComparison
    @State private var chosen: SwingComparison.Swing?
    @State private var choosing = false

    private var reference: SwingComparison.Swing? { chosen ?? comparison.suggested }

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            CaddieAction(title: "Choose reference swing", symbol: "rectangle.split.2x1", disclosure: true) {
                choosing = true
            }
            if let reference {
                if current.clip.context.angle == nil || current.clip.context.angle != reference.clip.context.angle {
                    Text("Different or unknown angles. Don’t compare body positions or club paths.")
                        .font(.footnote).foregroundStyle(palette.claret)
                }
                if library.recordings.contains(where: {
                    $0.status == .retimed && ($0.clip.id == current.clip.id || $0.clip.id == reference.clip.id)
                }) {
                    Text("Edited playback speed detected. Times reflect the video, not real swing speed.")
                        .font(.footnote).foregroundStyle(palette.claret)
                }
                if !choosing {
                    SwingPairView(library: library, current: current, reference: reference, timing: timing)
                        .id(reference.id)
                        .id(timing.map { [$0.takeaway, $0.top, $0.impact] })
                }
            } else {
                Text("No earlier match from this angle. Choose a swing to review alongside yours.")
            }
        }
        .sheet(isPresented: $choosing) {
            NavigationStack {
                List(comparison.choices) { option in
                    Button {
                        chosen = option
                        choosing = false
                    } label: {
                        VStack(alignment: .leading, spacing: 5) {
                            if option.clip.id == current.clip.id {
                                Text("Same video").font(.headline)
                            } else {
                                option.addedLabel.font(.headline)
                            }
                            option.reviewTitle
                            Text(option.clip.context.angle?.title ?? "Angle not set")
                            option.clip.context.location
                            if option.segment.timing == nil { Text("No saved timing").foregroundStyle(palette.saddle) }
                        }.font(.subheadline)
                    }
                    .buttonStyle(.plain)
                    .accessibilityAddTraits(option.id == reference?.id ? .isSelected : [])
                }
                .navigationTitle("Choose reference swing")
                .navigationBarTitleDisplayMode(.inline)
                .toolbar {
                    ToolbarItem(placement: .cancellationAction) { Button("Cancel") { choosing = false } }
                }
            }
        }
    }
}

/// Decode only a single upright, aspect-fit frame per side. No AVPlayer,
/// audio output, playback routes or background media session.
@MainActor
private final class SwingFrameReader {
    struct Frame {
        let image: CGImage
        let seconds: Double
    }

    private let generator: AVAssetImageGenerator
    private let track: AVAssetTrack
    private let swing: SwingComparison.Swing
    private let library: SwingLibrarySnapshot

    init(_ swing: SwingComparison.Swing, library: SwingLibrarySnapshot) async throws {
        self.swing = swing
        self.library = library
        let asset = try SwingVideoStore.localAsset(library.checkedURL(swing.clip))
        track = try await SwingLibrarySnapshot.track(asset, clip: swing.clip)
        generator = AVAssetImageGenerator(asset: asset)
        generator.appliesPreferredTrackTransform = true
        generator.apertureMode = .cleanAperture
        generator.maximumSize = CGSize(width: 720, height: 720)
        generator.requestedTimeToleranceBefore = .zero
        generator.requestedTimeToleranceAfter = .zero
    }

    func cancel() { generator.cancelAllCGImageGeneration() }

    func frame(at seconds: Double) async throws -> Frame {
        try Task.checkCancellation()
        _ = try library.checkedURL(swing.clip)
        let bounds = swing.segment.range
        // A fractional tick before a saved timestamp can seek to the preceding sample.
        let target = CMTime(value: Int64(ceil(seconds * 600_000)), timescale: 600_000)
        guard let stamp = SwingMarkers.sampleTime(in: track, at: target, bounds: bounds, duration: swing.clip.duration) else {
            throw SwingVideoStore.Failure.invalidMovie
        }
        for await output in generator.images(for: [stamp]) {
            try Task.checkCancellation()
            if case let .success(_, image, actual) = output, bounds.contains(actual.seconds),
               abs(actual.seconds - stamp.seconds) < 0.0005 {
                return Frame(image: image, seconds: actual.seconds)
            }
        }
        throw SwingVideoStore.Failure.invalidMovie
    }
}

private struct SwingPairView: View {
    @Environment(\.clubPalette) private var palette
    let library: SwingLibrarySnapshot
    let current: SwingComparison.Swing
    let reference: SwingComparison.Swing
    let timing: SwingVideoTiming?
    @State private var frames: (SwingFrameReader.Frame, SwingFrameReader.Frame)?
    @State private var position = 0.0
    @State private var playing = false
    @State private var failed = false
    @State private var requests: AsyncStream<Double>.Continuation?
    @State private var readers: [SwingFrameReader] = []

    private var timeline: SwingComparison.Timeline {
        .init(current: current.segment, timing: timing, reference: reference.segment)
    }

    var body: some View {
        VStack(spacing: 8) {
            if failed {
                Text("This swing changed or is unavailable. Open it again from Swing Videos.")
                    .foregroundStyle(palette.claret)
            } else {
                HStack(spacing: 8) {
                    Text("This swing").frame(maxWidth: .infinity)
                    Text("Reference").frame(maxWidth: .infinity)
                }
                .font(palette.displayFont(.headline))
                .accessibilityHidden(true)
                HStack(spacing: 8) {
                    picture(frames?.0)
                    picture(frames?.1)
                }
                .aspectRatio(1.34, contentMode: .fit).frame(maxHeight: 340)
                .accessibilityHidden(true)
                HStack(alignment: .top, spacing: 8) {
                    panel("This swing", current, frame: frames?.0, timing: timing)
                    panel("Reference", reference, frame: frames?.1, timing: reference.segment.timing)
                }
                Slider(value: Binding(get: { position }, set: { seek($0) })) { Text("Linked video position") }
                    .labelsHidden()
                HStack {
                    Button {
                        playing.toggle()
                        if playing {
                            if position >= 1 { position = 0 }
                            requests?.yield(position)
                        }
                    } label: {
                        Label(playing ? LocalizedStringKey("Pause") : "Play in slow motion",
                              systemImage: playing ? "pause.fill" : "play.fill")
                            .frame(minHeight: GolfSpace.target)
                    }.disabled(frames == nil)
                }
                if let markers = timeline.markers {
                    HStack(spacing: 6) {
                        jump("Takeaway", markers.takeaway)
                        jump("Top of swing", markers.top)
                        jump("Approx. impact", markers.impact)
                    }
                    DisclosureGroup("About this comparison") {
                        Text("Aligned by markers. Each phase stretches to match the slower swing.")
                    }.font(.subheadline).foregroundStyle(palette.graphite)
                    if timing != current.segment.timing {
                        Text("This swing uses unsaved markers. Check them in replay.").font(.footnote)
                    }
                } else {
                    Text("Normalized ranges · Same percentage of each trim, not matching swing phases. Both swings need complete markers to align.")
                        .font(.footnote).foregroundStyle(palette.graphite)
                }
            }
        }
        .task { await decode() }
        .onDisappear {
            playing = false
            requests?.finish()
            requests = nil
            readers.forEach { $0.cancel() }
            readers = []
            frames = nil
        }
    }

    private func jump(_ title: LocalizedStringKey, _ target: Double) -> some View {
        Button { seek(target) } label: {
            Text(title).font(.footnote.weight(.medium))
                .fixedSize(horizontal: false, vertical: true)
                .frame(maxWidth: .infinity, minHeight: GolfSpace.target)
                .background(palette.wash, in: RoundedRectangle(cornerRadius: 8))
        }.buttonStyle(.plain)
    }

    private func picture(_ frame: SwingFrameReader.Frame?) -> some View {
        Color.black.overlay {
            if let frame {
                Image(decorative: frame.image, scale: 1).resizable().scaledToFit()
            } else {
                ProgressView().tint(.white)
            }
        }.clipShape(RoundedRectangle(cornerRadius: 9))
    }

    private func panel(_ label: LocalizedStringKey, _ swing: SwingComparison.Swing,
                       frame: SwingFrameReader.Frame?, timing: SwingVideoTiming?) -> some View {
        VStack(spacing: 5) {
            if let frame {
                Text(verbatim: String(format: "%.3f s", frame.seconds)).monospacedDigit()
                    .accessibilityLabel(Text(label))
                    .accessibilityValue(Text(verbatim: String(format: "%.3f s", frame.seconds)))
            }
            Text(swing.clip.context.angle?.title ?? "Angle not set")
            swing.addedLabel
            swing.reviewTitle
            if let timing {
                Text("Tempo").foregroundStyle(palette.graphite)
                Text(verbatim: String(format: "%.2f:1", timing.ratio)).font(.headline.monospacedDigit())
            }
        }
        .font(.caption).frame(maxWidth: .infinity)
        .accessibilityElement(children: .combine)
    }

    private func seek(_ value: Double) {
        playing = false
        position = value
        requests?.yield(value)
    }

    private func decode() async {
        do {
            let left = try await SwingFrameReader(current, library: library)
            defer { left.cancel() }
            try Task.checkCancellation()
            let right = try await SwingFrameReader(reference, library: library)
            defer { right.cancel() }
            try Task.checkCancellation()
            readers = [left, right]
            let clock = timeline
            let (stream, continuation) = AsyncStream<Double>.makeStream(bufferingPolicy: .bufferingNewest(1))
            requests = continuation
            continuation.yield(position)
            // Keep one pair in flight. Scrubbing replaces pending work rather
            // than queuing seeks; publish both sides together or neither.
            for await target in stream {
                try Task.checkCancellation()
                let times = clock.times(at: target)
                let a = try await left.frame(at: times.current)
                guard target == position else { continue }
                let b = try await right.frame(at: times.reference)
                try Task.checkCancellation()
                guard target == position else { continue }
                _ = try library.checkedURL(current.clip)
                _ = try library.checkedURL(reference.clip)
                frames = (a, b)
                if target >= 1 { playing = false }
                if playing {
                    try await Task.sleep(for: .milliseconds(66))
                    guard playing, position == target else { continue }
                    position = min(1, target + 1 / (60 * clock.duration))
                    continuation.yield(position)
                }
            }
        } catch {
            guard !Task.isCancelled else { return }
            frames = nil
            playing = false
            failed = true
        }
    }
}
