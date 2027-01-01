import AVFoundation
import CoreImage
import ScorecardCore
import SwiftUI
import Vision

struct SwingPositionsView: View {
    @Environment(\.clubPalette) private var palette
    @Environment(\.scenePhase) private var phase
    @State private var expanded = false
    private let source: PositionSource
    private let poses: PositionPoses
    private let onInspect: () -> Void
    private let seek: (Double) -> Void

    init(url: URL, range: ClosedRange<Double>, angle: SwingVideoAngle, poses: [SwingPoseFrame],
         takeaway: Double?, top: Double?, impact: Double?, onInspect: @escaping () -> Void = {},
         seek: @escaping (Double) -> Void) {
        source = PositionSource(url: url, range: range, angle: angle,
                                takeaway: takeaway.flatMap { range.contains($0) ? $0 : nil },
                                top: top.flatMap { range.contains($0) ? $0 : nil },
                                impact: impact.flatMap { range.contains($0) ? $0 : nil })
        self.poses = PositionPoses(frames: poses)
        self.onInspect = onInspect
        self.seek = seek
    }

    var body: some View {
        DisclosureGroup("Swing positions", isExpanded: $expanded) {
            if expanded, phase == .active {
                PositionStrip(source: source, poses: poses, seek: seek)
                    .id(source)
            }
        }
        .padding(.horizontal, 14).padding(.vertical, 6).golfSurface(palette)
        .onChange(of: expanded) { if expanded { onInspect() } }
    }
}

private struct PositionPoses: Equatable, Sendable {
    let frames: [SwingPoseFrame]

    static func == (lhs: Self, rhs: Self) -> Bool {
        lhs.frames.elementsEqual(rhs.frames) { $0.time == $1.time && $0.joints == $1.joints }
    }
}

private struct PositionFrame: Identifiable, Sendable {
    let target: SwingPositions.Target
    let time: Double
    let image: CGImage
    var reading: SwingPositions.Reading?
    var id: Double { time }

    var title: LocalizedStringKey {
        switch target.phase {
        case .address: "Address"
        case .takeaway: "Takeaway"
        case .backswing: "Backswing"
        case .top: "Top of swing"
        case .downswing: "Downswing"
        case .impact: "Approx. impact"
        case .followThrough: "Follow-through"
        case .sample: "Range sample"
        }
    }

    var origin: LocalizedStringKey {
        if target.phase.isMarker {
            return abs(time - target.time) < 0.0005 ? "At marker" : "Near marker"
        }
        return target.phase == .sample ? "Unmarked" : "Representative"
    }

    var timestamp: String {
        String(format: "%.3f s", locale: Locale(identifier: "en_US_POSIX"), time)
    }
}

private struct PositionSource: Hashable, Sendable {
    let url: URL
    let range: ClosedRange<Double>
    let angle: SwingVideoAngle
    let takeaway: Double?
    let top: Double?
    let impact: Double?

    func load(_ poses: PositionPoses) async throws -> [PositionFrame] {
        try Task.checkCancellation()
        let asset = try SwingVideoStore.localAsset(url)
        let duration = try await asset.load(.duration).seconds
        guard duration.isFinite, duration > 0, range.lowerBound >= 0, range.upperBound <= duration,
              let track = try await asset.loadTracks(withMediaType: .video).first
        else { throw AVError(.invalidSourceMedia) }
        let (size, transform) = try await track.load(.naturalSize, .preferredTransform)
        let uprightSize = CGRect(origin: .zero, size: size).applying(transform).standardized.size
        guard let orientation = SwingVideoAnalyzer.orientation(for: transform),
              uprightSize.width > 0, uprightSize.height > 0 else { throw AVError(.invalidSourceMedia) }
        var observations: [SwingVideoTiming.Pose] = poses.frames.filter { range.contains($0.time) }.map { ($0.time, $0.joints) }
        let plan = SwingPositions(range: range, poses: observations,
                                  takeaway: takeaway, top: top, impact: impact)
        let generator = AVAssetImageGenerator(asset: asset)
        generator.apertureMode = .cleanAperture
        generator.maximumSize = CGSize(width: 960, height: 960)
        generator.requestedTimeToleranceBefore = .zero
        generator.requestedTimeToleranceAfter = .zero
        // As in the analyzer, decode in encoded space. Apply all eight upright
        // orientations (including mirrored rotations) exactly once.
        generator.appliesPreferredTrackTransform = false
        defer { generator.cancelAllCGImageGeneration() }
        let context = CIContext(options: [.cacheIntermediates: false])
        let request = VNDetectHumanBodyPoseRequest()
        func observe(_ image: CGImage, time: Double) {
            guard range.contains(time), !observations.contains(where: { abs($0.time - time) < 0.0005 }) else { return }
            if let body = try? SwingVideoAnalyzer.observe(image, orientation: orientation, request: request),
               !body.joints.isEmpty { observations.append((time, body.joints)) }
        }
        var frames: [PositionFrame] = []
        for target in plan.targets {
            try Task.checkCancellation()
            guard let requested = sampleTime(for: target, track: track),
                  let decoded = try? await generator.image(at: requested) else { continue }
            try Task.checkCancellation()
            let time = decoded.actualTime.seconds
            guard time < duration, target.accepts(time) else { continue }
            // A manually stepped frame in a high-FPS movie can fall between the
            // 30 Hz observations. Track that exact image, never a nearby pose.
            observe(decoded.image, time: time)
            if target.phase.isMarker || target.phase == .address,
               observations.filter({ abs($0.time - time) <= 0.085 }).count < 3 {
                for direction in [-1, 1] {
                    try Task.checkCancellation()
                    guard let cursor = track.makeSampleCursor(presentationTimeStamp: decoded.actualTime),
                          cursor.stepInPresentationOrder(byCount: Int64(direction)) != 0 else { continue }
                    let neighbor = cursor.presentationTimeStamp
                    guard range.contains(neighbor.seconds), abs(neighbor.seconds - time) <= 0.085,
                          let sample = try? await generator.image(at: neighbor),
                          abs(sample.actualTime.seconds - neighbor.seconds) < 0.0005 else { continue }
                    observe(sample.image, time: sample.actualTime.seconds)
                }
            }
            if let index = frames.firstIndex(where: { $0.time == time }) {
                guard target.phase.isMarker || frames[index].target.phase == .sample else { continue }
                frames[index] = PositionFrame(target: target, time: time, image: frames[index].image)
                continue
            }
            let upright = CIImage(cgImage: decoded.image).oriented(orientation)
            guard let image = context.createCGImage(upright, from: upright.extent) else { continue }
            frames.append(PositionFrame(target: target, time: time, image: image))
        }
        try Task.checkCancellation()
        let measured = SwingPositions(range: range, poses: observations,
                                      takeaway: takeaway, top: top, impact: impact)
        let readings = measured.readings(for: frames.map { ($0.target, $0.time) }, angle: angle,
                                          aspectRatio: uprightSize.width / uprightSize.height)
        for i in frames.indices { frames[i].reading = readings[frames[i].time] }
        return frames.sorted { $0.time < $1.time }
    }

    // Find the closest *presentation* sample, including across a trim edge.
    // Never assume a constant frame rate or subtract the beginning of the range.
    private func sampleTime(for target: SwingPositions.Target, track: AVAssetTrack) -> CMTime? {
        let time = CMTime(value: Int64((target.time * 600_000).rounded()), timescale: 600_000)
        guard let cursor = track.makeSampleCursor(presentationTimeStamp: time) else { return nil }
        let first = cursor.presentationTimeStamp
        var choices = [first]
        if cursor.stepInPresentationOrder(byCount: first.seconds < target.time ? 1 : -1) != 0 {
            choices.append(cursor.presentationTimeStamp)
        }
        return choices.filter { target.accepts($0.seconds) }
            .min { abs($0.seconds - target.time) < abs($1.seconds - target.time) }
    }
}

private struct PositionStrip: View {
    @Environment(\.clubPalette) private var palette
    @Environment(\.locale) private var locale
    @ScaledMetric(relativeTo: .footnote) private var tileWidth = 108.0
    let source: PositionSource
    let poses: PositionPoses
    let seek: (Double) -> Void
    @State private var frames: [PositionFrame]?
    @State private var selected: Double?
    @State private var guides = true

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            if let frames {
                if frames.isEmpty {
                    note("Couldn’t load frames in this range. You can still use replay.")
                } else {
                    note("Tap a frame to inspect it and jump to that time in replay.")
                    ScrollView(.horizontal) {
                        HStack(alignment: .top, spacing: 10) {
                            ForEach(frames) { frame in tile(frame) }
                        }
                        .scrollTargetLayout()
                    }
                    .scrollTargetBehavior(.viewAligned)
                    if let frame = frames.first(where: { $0.time == selected }) {
                        detail(frame)
                    }
                    summary(frames)
                    note("Markers may be estimated. Other frames are samples, not detected positions. Impact is a return near address, not confirmed contact.")
                    if frames.contains(where: { $0.reading != nil }) {
                        note(source.angle == .downTheLine
                             ? "Torso angle is measured from vertical. Positive leans to screen right."
                             : "Shoulder tilt is measured from horizontal. Positive rises to screen right.")
                        if frames.contains(where: { $0.reading?.hipShift != nil }) {
                            note("Shifts are percentages of hip-to-neck length at address. Positive moves to screen right.")
                        }
                        note("2D estimates only. Camera motion, perspective and tracking errors can change the numbers.")
                    }
                }
            } else {
                ProgressView("Loading swing frames…")
            }
        }
        .task(id: poses) {
            frames = nil
            selected = nil
            let worker = Task.detached(priority: .utility) { [source, poses] in try await source.load(poses) }
            let result = try? await withTaskCancellationHandler {
                try await worker.value
            } onCancel: {
                worker.cancel()
            }
            if !Task.isCancelled { frames = result ?? [] }
        }
        .onDisappear { frames = nil }
    }

    private func note(_ key: LocalizedStringKey) -> some View {
        Text(key).font(.footnote).foregroundStyle(palette.graphite)
            .fixedSize(horizontal: false, vertical: true)
    }

    private func tile(_ frame: PositionFrame) -> some View {
        let active = frame.time == selected
        return Button {
            selected = frame.time
            seek(frame.time)
        } label: {
            VStack(alignment: .leading, spacing: 3) {
                Image(decorative: frame.image, scale: 1)
                    .resizable().scaledToFit()
                    .frame(maxWidth: .infinity).frame(height: 106)
                    .background(.black, in: RoundedRectangle(cornerRadius: 8))
                    .clipShape(RoundedRectangle(cornerRadius: 8))
                    .overlay {
                        if active { RoundedRectangle(cornerRadius: 8).strokeBorder(palette.accent, lineWidth: 3) }
                    }
                Text(frame.title).font(.footnote.weight(.semibold))
                    .foregroundStyle(active ? palette.accent : palette.ink)
                Text(frame.origin).font(.caption).foregroundStyle(palette.graphite)
                Text(verbatim: frame.timestamp).font(.caption.monospacedDigit())
            }
            .multilineTextAlignment(.leading).fixedSize(horizontal: false, vertical: true)
            .frame(width: min(tileWidth, 190), alignment: .leading)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(active ? .isSelected : [])
        .accessibilityHint("Inspects this frame and moves replay to it.")
    }

    @ViewBuilder private func detail(_ frame: PositionFrame) -> some View {
        Divider()
        CaddieValue(title: frame.title, value: frame.timestamp)
        Image(decorative: frame.image, scale: 1)
            .resizable().scaledToFit()
            .overlay {
                if guides, let line = frame.reading?.line {
                    PositionGuides(line: line, angle: source.angle)
                }
            }
            .frame(maxWidth: .infinity, maxHeight: 380)
            .accessibilityHidden(true)
        if let reading = frame.reading,
           reading.degrees != nil || (frame.target.phase != .address && reading.hipShift != nil) {
            if let degrees = reading.degrees {
                CaddieToggle(title: "Show angle guides", isOn: $guides)
                CaddieValue(title: source.angle == .downTheLine ? "Torso angle" : "Shoulder tilt",
                            value: signed(degrees) + "°")
            }
            if frame.target.phase != .address {
                if let hip = reading.hipShift {
                    CaddieValue(title: "Hip shift from address", value: signed(hip) + "%")
                }
                if let nose = reading.noseShift {
                    CaddieValue(title: "Head shift (nose) from address", value: signed(nose) + "%")
                }
            }
        } else {
            note("No reliable pose measurement for this frame.")
        }
    }

    @ViewBuilder private func summary(_ frames: [PositionFrame]) -> some View {
        let changes = frames.filter {
            ($0.target.phase == .top || $0.target.phase == .impact) && $0.reading?.hipShift != nil
        }
        if !changes.isEmpty {
            Divider()
            CaddieHeading(title: "Change from address")
            ForEach(changes) { frame in
                let top = frame.target.phase == .top
                if let change = frame.reading?.degreeChange {
                    if source.angle == .downTheLine {
                        CaddieValue(title: top ? "Top · torso angle" : "Return · torso angle", value: signed(change) + "°")
                    } else {
                        CaddieValue(title: top ? "Top · shoulder tilt" : "Return · shoulder tilt", value: signed(change) + "°")
                    }
                } else if let hip = frame.reading?.hipShift {
                    CaddieValue(title: top ? "Top · hip shift" : "Return · hip shift", value: signed(hip) + "%")
                }
            }
        }
    }

    private func signed(_ value: Double) -> String {
        value.rounded().formatted(.number.sign(strategy: .always(includingZero: false)).locale(locale))
    }
}

private struct PositionGuides: View {
    let line: (CGPoint, CGPoint)
    let angle: SwingVideoAngle

    var body: some View {
        Canvas { context, size in
            func point(_ p: CGPoint) -> CGPoint { CGPoint(x: p.x * size.width, y: p.y * size.height) }
            let start = point(line.0), end = point(line.1)
            var reference = Path()
            reference.move(to: start)
            reference.addLine(to: angle == .downTheLine
                              ? CGPoint(x: start.x, y: end.y) : CGPoint(x: end.x, y: start.y))
            context.stroke(reference, with: .color(.white), style: StrokeStyle(lineWidth: 2, dash: [4, 3]))
            var axis = Path()
            axis.move(to: start)
            axis.addLine(to: end)
            context.stroke(axis, with: .color(.black.opacity(0.7)), lineWidth: 5)
            context.stroke(axis, with: .color(.yellow), lineWidth: 3)
        }
    }
}
