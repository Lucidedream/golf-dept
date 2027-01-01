import AVFoundation
import ScorecardCore
import Vision

struct SwingPoseFrame: Sendable {
    let time: Double
    /// Normalized points with origin at the top left of the visually upright movie.
    let joints: [String: CGPoint]
}

struct SwingVideoAnalysis: Sendable {
    let poses: [SwingPoseFrame]
    /// Upright full-resolution movie geometry, not the thumbnail or player surface.
    let aspectRatio: Double
    let timings: [SwingVideoAngle: [SwingVideoTiming]]
    let possible: [ClosedRange<Double>]
    let markerReport: SwingMarkerReport?
    let multiplePeople: [Double]
    let limited: Bool
    let retimed: Bool
}

enum SwingVideoAnalyzer {
    typealias Progress = @MainActor @Sendable (Double) -> Void

    static func analyze(url: URL, focus: SwingMarkerFocus? = nil,
                        progress: @escaping Progress) async throws -> SwingVideoAnalysis {
        try Task.checkCancellation()
        let work = Task.detached(priority: .utility) { try await read(url, focus: focus, progress: progress) }
        return try await withTaskCancellationHandler {
            try await work.value
        } onCancel: {
            work.cancel()
        }
    }

    private static func read(_ url: URL, focus: SwingMarkerFocus?,
                             progress: @escaping Progress) async throws -> SwingVideoAnalysis {
        let asset = try SwingVideoStore.localAsset(url)
        let duration = try await asset.load(.duration).seconds
        guard duration > 0, duration <= 180,
              let track = try await asset.loadTracks(withMediaType: .video).first
        else { throw AVError(.invalidSourceMedia) }
        let (size, transform) = try await track.load(.naturalSize, .preferredTransform)
        let upright = CGRect(origin: .zero, size: size).applying(transform).standardized
        guard let orientation = orientation(for: transform), upright.width > 0, upright.height > 0
        else { throw AVError(.invalidSourceMedia) }
        let aspectRatio = upright.width / upright.height
        let range = focus?.window

        // Keep generator output in encoded space; Vision applies rotation and reflection once.
        let generator = AVAssetImageGenerator(asset: asset)
        generator.appliesPreferredTrackTransform = false
        generator.apertureMode = .cleanAperture
        generator.requestedTimeToleranceBefore = .zero
        generator.requestedTimeToleranceAfter = .zero
        defer { generator.cancelAllCGImageGeneration() }

        var decoded = false
        let segments = try await track.load(.segments)
        let canEstimate = !SwingVideoTiming.hasSpeedChanges(segments.filter { !$0.isEmpty }.map(\.timeMapping))
        var motion = SwingVideoMotion()
        var incomplete = false
        var ambiguous: [Double] = []
        let request = VNDetectHumanBodyPoseRequest()
        func sample(_ times: [Double], size: CGFloat, portion: ClosedRange<Double>) async throws -> [SwingPoseFrame] {
            generator.maximumSize = CGSize(width: size, height: size)
            var poses: [SwingPoseFrame] = []
            var lastTime = -Double.infinity
            for start in stride(from: 0, to: times.count, by: 8) {
                try Task.checkCancellation()
                let end = min(start + 8, times.count)
                // Round once to the requested tick. Truncating fractional seconds
                // can put a zero-tolerance request just before its frame boundary.
                let batch = times[start..<end].map {
                    CMTime(value: Int64(($0 * 60_000).rounded()), timescale: 60_000)
                }
                var frames: [(Double, CGImage)] = []
                for await result in generator.images(for: batch) {
                    try Task.checkCancellation()
                    guard case let .success(_, image, actualTime) = result,
                          actualTime.seconds >= 0, actualTime.seconds < duration else { continue }
                    frames.append((actualTime.seconds, image))
                }
                if frames.count != batch.count { incomplete = true }
                for (time, image) in frames.sorted(by: { $0.0 < $1.0 }) where time > lastTime {
                    try Task.checkCancellation()
                    lastTime = time
                    if let range, !range.contains(time) { continue }
                    decoded = true
                    autoreleasepool {
                        motion.observe(image, orientation: orientation, at: time)
                        do {
                            let body = try observe(image, orientation: orientation, request: request)
                            if body.multiple { ambiguous.append(time) }
                            if !body.joints.isEmpty { poses.append(SwingPoseFrame(time: time, joints: body.joints)) }
                        } catch { incomplete = true }
                    }
                }
                let fraction = Double(end) / Double(times.count)
                await progress(portion.lowerBound + fraction * (portion.upperBound - portion.lowerBound))
            }
            return poses
        }

        let surveyWeight = range != nil || (duration <= 10 && canEstimate) ? 0.0 : (canEstimate ? 0.35 : 1)
        var survey: [SwingPoseFrame] = []
        if surveyWeight > 0 {
            survey = try await sample(SwingVideoTiming.surveyTimes(duration: duration),
                                      size: 384, portion: 0...surveyWeight)
            guard decoded else { throw AVError(.invalidSourceMedia) }
        }
        var detail: [SwingPoseFrame] = []
        var timings: [SwingVideoAngle: [SwingVideoTiming]] = [:]
        var possible = motion.candidates
        let hints = motion.detailHints
        let hasActivity = motion.hasActivity
        // Reuse the detail frames for a faster motion survey, independent of
        // wrist visibility. A four-Hz survey can undersample the second swing.
        motion = SwingVideoMotion(detailed: true)
        if let range {
            let times = SwingVideoTiming.focusTimes(in: range, duration: duration)
            guard !times.isEmpty else { throw AVError(.invalidSourceMedia) }
            detail = try await sample(times, size: 1024, portion: 0...1)
        } else if canEstimate {
            let plan = try SwingVideoTiming.detailPlan(survey: survey.map { ($0.time, $0.joints) },
                                                       aspectRatio: aspectRatio, duration: duration,
                                                       motion: possible + hints, hasActivity: hasActivity)
            incomplete = incomplete || plan.limited
            detail = try await sample(plan.times, size: 640, portion: surveyWeight...1)
        }
        guard decoded else { throw AVError(.invalidSourceMedia) }
        try Task.checkCancellation()
        if let focus {
            let report = SwingVideoTiming.recover(poses: detail.map { ($0.time, $0.joints) },
                                                  aspectRatio: aspectRatio, duration: duration, focus: focus,
                                                  retimed: !canEstimate, ambiguous: !ambiguous.isEmpty)
            return SwingVideoAnalysis(poses: detail, aspectRatio: aspectRatio, timings: [:], possible: [],
                                      markerReport: report, multiplePeople: ambiguous,
                                      limited: incomplete, retimed: !canEstimate)
        }
        possible += motion.candidates
        if canEstimate {
            let points = detail.map { ($0.time, $0.joints) }
            possible += SwingVideoTiming.likelyMotion(poses: points, aspectRatio: aspectRatio)
            possible += SwingVideoTiming.likelyMotion(poses: survey.map { ($0.time, $0.joints) }, aspectRatio: aspectRatio)
            for angle in SwingVideoAngle.allCases {
                try Task.checkCancellation()
                timings[angle] = SwingVideoTiming.estimates(
                    poses: points, aspectRatio: aspectRatio, duration: duration, angle: angle
                ).filter { swing in
                    !ambiguous.contains { $0 >= swing.takeaway - 0.26 && $0 <= swing.impact + 0.3 }
                }
            }
        }
        try Task.checkCancellation()
        // Sparse points remain useful for the full-video overlay, never for timing.
        let denseTimes = Set(detail.map(\.time))
        let poses = (detail + survey.filter { !denseTimes.contains($0.time) }).sorted { $0.time < $1.time }
        possible.removeAll { burst in
            if ambiguous.contains(where: burst.contains) { return true }
            let hips = poses.filter { burst.contains($0.time) }.compactMap { $0.joints["root"] }
            guard let first = hips.first, let last = hips.last else { return false }
            return hypot((first.x - last.x) * aspectRatio, first.y - last.y) > 0.16
        }
        return SwingVideoAnalysis(poses: poses, aspectRatio: aspectRatio, timings: timings, possible: possible,
                                  markerReport: nil, multiplePeople: ambiguous,
                                  limited: incomplete, retimed: !canEstimate)
    }

    static func orientation(for transform: CGAffineTransform) -> CGImagePropertyOrientation? {
        // Ignore translation and positive scale. Do not approximate arbitrary edits as upright.
        let x = hypot(transform.a, transform.b)
        let y = hypot(transform.c, transform.d)
        guard x > 0, y > 0 else { return nil }
        let axis = [transform.a / x, transform.b / x, transform.c / y, transform.d / y]
        guard axis.allSatisfy({ abs($0 - $0.rounded()) < 0.001 }) else { return nil }
        switch axis.map({ Int($0.rounded()) }) {
        case [1, 0, 0, 1]: return .up
        case [-1, 0, 0, 1]: return .upMirrored
        case [-1, 0, 0, -1]: return .down
        case [1, 0, 0, -1]: return .downMirrored
        case [0, 1, 1, 0]: return .leftMirrored
        case [0, 1, -1, 0]: return .right
        case [0, -1, -1, 0]: return .rightMirrored
        case [0, -1, 1, 0]: return .left
        default: return nil
        }
    }

    static func observe(_ image: CGImage, orientation: CGImagePropertyOrientation,
                        request: VNDetectHumanBodyPoseRequest) throws -> (joints: [String: CGPoint], multiple: Bool) {
        try VNImageRequestHandler(cgImage: image, orientation: orientation).perform([request])
        guard let bodies = request.results, bodies.count == 1, let body = bodies.first else {
            return ([:], (request.results?.count ?? 0) > 1)
        }
        let keys: [(VNHumanBodyPoseObservation.JointName, String)] = [
            (.nose, "nose"), (.neck, "neck"), (.root, "root"),
            (.leftShoulder, "leftShoulder"), (.rightShoulder, "rightShoulder"),
            (.leftElbow, "leftElbow"), (.rightElbow, "rightElbow"),
            (.leftWrist, "leftWrist"), (.rightWrist, "rightWrist"),
            (.leftHip, "leftHip"), (.rightHip, "rightHip"),
            (.leftKnee, "leftKnee"), (.rightKnee, "rightKnee"),
            (.leftAnkle, "leftAnkle"), (.rightAnkle, "rightAnkle")
        ]
        var joints: [String: CGPoint] = [:]
        for (key, name) in keys {
            guard let point = try? body.recognizedPoint(key), point.confidence >= 0.5,
                  (0...1).contains(point.x), (0...1).contains(point.y) else { continue }
            joints[name] = CGPoint(x: point.x, y: 1 - point.y)
        }
        return (joints, false)
    }
}
