import Foundation

/// Original presentation seconds throughout. The replay owns automatic timing and
/// manual edits; never re-detect a marker the golfer removed or rejected.
public struct SwingPositions: Sendable {
    public enum Phase: Sendable {
        case address, takeaway, backswing, top, downswing, impact, followThrough, sample

        public var isMarker: Bool { self == .takeaway || self == .top || self == .impact }
    }

    public struct Target: Sendable {
        public let phase: Phase
        public let time: Double
        fileprivate let bounds: ClosedRange<Double>

        /// Reject distant keyframes, edit-list gaps and frames across a phase boundary.
        public func accepts(_ actualTime: Double) -> Bool {
            bounds.contains(actualTime) && (phase == .sample || abs(time - actualTime) <= 0.05)
        }
    }

    public struct Reading: Sendable {
        /// Upright, top-left normalized endpoints for the measured line.
        public let line: (CGPoint, CGPoint)?
        /// Signed from vertical (DTL) or horizontal (Face On).
        public let degrees: Double?
        public let degreeChange: Double?
        /// Horizontal displacement as a percentage of the projected address torso length.
        public let hipShift: Double?
        public let noseShift: Double?
    }

    public let targets: [Target]
    private let poses: [SwingVideoTiming.Pose]

    public init(range: ClosedRange<Double>, poses: [SwingVideoTiming.Pose],
                takeaway: Double?, top: Double?, impact: Double?) {
        guard range.lowerBound >= 0, range.upperBound.isFinite, range.upperBound > range.lowerBound else {
            self.poses = []
            targets = []
            return
        }
        let observations = poses.filter { range.contains($0.time) }.sorted { $0.time < $1.time }
        self.poses = observations.indices.compactMap { i in
            // Ambiguous duplicates are not independent supporting observations.
            if i > 0 && observations[i - 1].time == observations[i].time { return nil }
            if i + 1 < observations.count && observations[i + 1].time == observations[i].time { return nil }
            return observations[i]
        }
        func valid(_ time: Double?) -> Double? { time.flatMap { range.contains($0) ? $0 : nil } }
        let start = valid(takeaway), peak = valid(top), end = valid(impact)
        let anchors = [start, peak, end].compactMap { $0 }
        var plan: [Target] = []
        func add(_ phase: Phase, _ time: Double, in bounds: ClosedRange<Double>) {
            guard bounds.contains(time) else { return }
            var request = time
            if !phase.isMarker {
                // Favor a frame actually observed by Vision, without moving the markers.
                let nearby = observations.filter { bounds.contains($0.time) && abs($0.time - time) <= 0.035 }
                request = nearby.min { abs($0.time - time) < abs($1.time - time) }?.time ?? time
            }
            plan.append(Target(phase: phase, time: request, bounds: bounds))
        }
        let ordered = zip(anchors, anchors.dropFirst()).allSatisfy { $1 - $0 >= 0.1 - 1e-9 }
        if ordered {
            if let start {
                if start - range.lowerBound >= 0.08 {
                    add(.address, max(range.lowerBound, start - 0.16), in: range.lowerBound...(start - 0.05))
                }
                add(.takeaway, start, in: range)
                if let peak, peak - start <= 3.5 {
                    add(.backswing, (start + peak) / 2, in: (start + 0.025)...(peak - 0.025))
                }
            }
            if let peak {
                add(.top, peak, in: range)
                if let end, end - peak <= 1.2 {
                    add(.downswing, (peak + end) / 2, in: (peak + 0.025)...(end - 0.025))
                }
            }
            if let end {
                add(.impact, end, in: range)
                if range.upperBound - end >= 0.08 {
                    add(.followThrough, min(end + 0.32, range.upperBound - 0.025),
                        in: (end + 0.05)...range.upperBound)
                }
            }
        }
        // Fill unmarked spans with neutral samples, not guessed golf positions.
        if !ordered || anchors.count < 3 {
            let span = range.upperBound - range.lowerBound
            let count = min(6, 7 - plan.count)
            for i in 0..<count {
                let from = range.lowerBound + Double(i) / Double(count) * span
                let to = min(range.upperBound, from + span / Double(count))
                let time = (from + to) / 2
                if plan.allSatisfy({ abs($0.time - time) >= min(0.12, span / 12) }) {
                    add(.sample, time, in: from...to)
                }
            }
        }
        targets = plan.sorted { $0.time < $1.time }
    }

    /// Use only decoded presentation times, never requested times. Input joints
    /// have already passed the analyzer's confidence and single-person filters.
    public func readings(for frames: [(target: Target, time: Double)], angle: SwingVideoAngle,
                         aspectRatio: Double) -> [Double: Reading] {
        guard aspectRatio.isFinite, aspectRatio > 0 else { return [:] }
        let samples = poses.compactMap { Sample($0, aspect: aspectRatio, angle: angle) }
        var matches: [Double: Sample] = [:]
        var address: Sample?
        for (target, time) in frames where target.accepts(time) {
            guard let sample = samples.first(where: { abs($0.time - time) < 0.0005 }) else { continue }
            let neighbors = samples.filter { abs($0.time - sample.time) <= 0.085 && $0.time != sample.time }
            let stable = neighbors.filter { sample.agrees(with: $0, tolerance: target.phase == .address ? 0.08 : 0.2) }
            guard stable.count >= 2 else { continue }
            var matched = sample
            if let degrees = sample.degrees {
                let corroborated = stable.filter { abs(($0.degrees ?? .infinity) - degrees) <= 12 }
                if corroborated.count < 2 { matched.degrees = nil; matched.line = nil }
            }
            if let nose = sample.nose {
                let corroborated = stable.filter {
                    guard let other = $0.nose else { return false }
                    return sample.distance(nose, other) < 0.2 * sample.scale
                }
                if corroborated.count < 2 { matched.nose = nil }
            }
            matches[time] = matched
            if target.phase == .address, sample.lowHands,
               stable.filter({ $0.lowHands }).count >= 2 {
                address = matched
            }
        }
        var result: [Double: Reading] = [:]
        for (time, current) in matches {
            var hip: Double?, nose: Double?, change: Double?
            if let base = address, current.time >= base.time, current.time - base.time <= 4.5 {
                let interval = samples.filter { $0.time >= base.time && $0.time <= current.time }
                let continuous = zip(interval, interval.dropFirst()).allSatisfy {
                    $1.time - $0.time <= 0.15 && $0.agrees(with: $1, tolerance: 0.35)
                }
                if continuous, (0.72...1.35).contains(current.scale / base.scale) {
                    let factor = 100 * aspectRatio / base.scale
                    hip = (current.hip.x - base.hip.x) * factor
                    if let a = base.nose, let b = current.nose { nose = (b.x - a.x) * factor }
                    if let a = base.degrees, let b = current.degrees { change = b - a }
                }
            }
            result[time] = Reading(line: current.line, degrees: current.degrees, degreeChange: change,
                                   hipShift: hip, noseShift: nose)
        }
        return result
    }

    private struct Sample {
        let time: Double
        let aspect: Double
        let hip: CGPoint
        let neck: CGPoint
        let scale: Double
        let lowHands: Bool
        var nose: CGPoint?
        var line: (CGPoint, CGPoint)?
        var degrees: Double?

        init?(_ pose: SwingVideoTiming.Pose, aspect: Double, angle: SwingVideoAngle) {
            func point(_ key: String) -> CGPoint? {
                guard let p = pose.joints[key], (0...1).contains(p.x), (0...1).contains(p.y) else { return nil }
                return p
            }
            func midpoint(_ a: CGPoint?, _ b: CGPoint?) -> CGPoint? {
                guard let a, let b else { return nil }
                return CGPoint(x: (a.x + b.x) / 2, y: (a.y + b.y) / 2)
            }
            let left = point("leftShoulder"), right = point("rightShoulder")
            guard let hip = point("root") ?? midpoint(point("leftHip"), point("rightHip")),
                  let neck = point("neck") ?? midpoint(left, right),
                  hip.y - neck.y > 0.07 else { return nil }
            let dx = (neck.x - hip.x) * aspect
            let dy = hip.y - neck.y
            let scale = hypot(dx, dy)
            guard scale.isFinite, abs(dx) < 1.75 * dy else { return nil }
            self.time = pose.time
            self.aspect = aspect
            self.hip = hip
            self.neck = neck
            self.scale = scale
            let wrists = [point("leftWrist"), point("rightWrist")].compactMap { $0 }
            lowHands = !wrists.isEmpty && wrists.allSatisfy { (-0.35...0.85).contains(($0.y - hip.y) / scale) }
            if let nose = point("nose"), nose.y < neck.y, distance(nose, neck) < 0.85 * scale {
                self.nose = nose
            }
            switch angle {
            case .downTheLine:
                degrees = atan2(dx, dy) * 180 / .pi
                line = (hip, neck)
            case .faceOn:
                guard let left, let right, let center = midpoint(left, right),
                      distance(center, neck) < 0.2 * scale,
                      abs(left.x - right.x) * aspect >= 0.32 * scale,
                      distance(left, right) <= 1.45 * scale else { return }
                let (a, b) = left.x < right.x ? (left, right) : (right, left)
                degrees = atan2(a.y - b.y, (b.x - a.x) * aspect) * 180 / .pi
                line = (a, b)
            }
        }

        func distance(_ a: CGPoint, _ b: CGPoint) -> Double {
            hypot((a.x - b.x) * aspect, a.y - b.y)
        }

        func agrees(with other: Self, tolerance: Double) -> Bool {
            let limit = tolerance * min(scale, other.scale)
            return distance(hip, other.hip) <= limit && distance(neck, other.neck) <= limit
        }
    }
}
