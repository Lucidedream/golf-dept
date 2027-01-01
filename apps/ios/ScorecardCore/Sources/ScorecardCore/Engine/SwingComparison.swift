import Foundation

public struct SwingComparison: Sendable {
    /// Media checks apply to a particular revision, never just a movie ID.
    public struct Recording: Sendable {
        public enum Status: Sendable { case available, retimed, unavailable }
        public let clip: SwingVideo
        public let status: Status

        public init(_ clip: SwingVideo, status: Status) {
            self.clip = clip
            self.status = status
        }
    }

    public struct Swing: Identifiable, Equatable, Sendable {
        public struct ID: Hashable, Sendable {
            let video: UUID
            let segment: UUID
        }

        public let clip: SwingVideo
        public let segment: SwingVideoSegment
        public let number: Int
        public let practice: Bool
        public var id: ID { ID(video: clip.id, segment: segment.id) }

        public init?(clip: SwingVideo, segment: SwingVideoSegment, golfer: String?) {
            guard owns(clip, golfer: golfer),
                  let index = clip.reviewSegments.firstIndex(of: segment) else { return nil }
            self.init(clip: clip, index: index)
        }

        fileprivate init(clip: SwingVideo, index: Int) {
            self.clip = clip
            let segments = clip.reviewSegments
            segment = segments[index]
            number = index + 1
            practice = segment.isMyShot != true && segments.contains { $0.isMyShot == true }
        }
    }

    public static func owns(_ clip: SwingVideo, golfer: String?) -> Bool {
        clip.context.golfer.map { Data($0.utf8) } == golfer.map { Data($0.utf8) }
    }

    public let choices: [Swing]
    public let suggested: Swing?

    public init?(current: Swing, recordings: [Recording], golfer: String?) {
        let library = Self.library(recordings, golfer: golfer)
        guard library.contains(where: { $0.clip == current.clip && $0.status != .unavailable }),
              Self.owns(current.clip, golfer: golfer) else { return nil }
        var options: [Swing] = []
        var timed: Swing?
        var fallback: Swing?
        for recording in library where recording.status != .unavailable {
            let clip = recording.clip
            let swings = clip.reviewSegments.indices.reversed().map { Swing(clip: clip, index: $0) }
            options += swings.filter { $0.id != current.id }
            guard recording.status == .available, let angle = current.clip.context.angle,
                  angle == clip.context.angle, clip.context.date < current.clip.context.date else { continue }
            let shots = swings.filter { !$0.practice }
            timed = timed ?? shots.first { $0.segment.timing != nil }
            fallback = fallback ?? shots.first { $0.segment.isMyShot == true || $0.segment.possible != true }
        }
        choices = options
        suggested = timed ?? fallback
    }

    fileprivate static func library(_ recordings: [Recording], golfer: String?) -> [Recording] {
        let owned = recordings.filter { owns($0.clip, golfer: golfer) }
        // Conflicting snapshots can't identify the live revision.
        let groups = Dictionary(grouping: owned, by: { $0.clip.id })
        return owned.filter { groups[$0.clip.id]?.count == 1 }.sorted {
            let left = $0.clip, right = $1.clip
            if left.context.date == right.context.date { return left.id.uuidString < right.id.uuidString }
            return left.context.date > right.context.date
        }
    }

    /// A common clock whose intervals are as long as the slower side's phase.
    /// A marker on a trim boundary may hold one side still for the other's padding.
    public struct Timeline: Sendable {
        private let left: [Double]
        private let right: [Double]
        private let positions: [Double]
        public let duration: Double
        public var markers: (takeaway: Double, top: Double, impact: Double)? {
            positions.count == 5 ? (positions[1], positions[2], positions[3]) : nil
        }

        public init(current: SwingVideoSegment, timing: SwingVideoTiming?, reference: SwingVideoSegment) {
            func anchors(_ range: ClosedRange<Double>, _ timing: SwingVideoTiming?) -> [Double]? {
                guard let timing, range.contains(timing.takeaway), range.contains(timing.impact) else { return nil }
                return [range.lowerBound, timing.takeaway, timing.top, timing.impact, range.upperBound]
            }
            if let a = anchors(current.range, timing), let b = anchors(reference.range, reference.timing) {
                left = a
                right = b
            } else {
                left = [current.range.lowerBound, current.range.upperBound]
                right = [reference.range.lowerBound, reference.range.upperBound]
            }
            var elapsed = [0.0]
            var total = 0.0
            for i in left.indices.dropFirst() {
                total += max(left[i] - left[i - 1], right[i] - right[i - 1])
                elapsed.append(total)
            }
            duration = total
            positions = elapsed.map { total > 0 ? $0 / total : 0 }
        }

        public func times(at progress: Double) -> (current: Double, reference: Double) {
            let p = progress.isFinite ? max(0, min(1, progress)) : 0
            guard let i = positions.firstIndex(where: { $0 > p }) else {
                return (left[left.count - 1], right[right.count - 1])
            }
            let fraction = (p - positions[i - 1]) / (positions[i] - positions[i - 1])
            func interpolate(_ times: [Double]) -> Double {
                times[i - 1] + (times[i] - times[i - 1]) * fraction
            }
            return (interpolate(left), interpolate(right))
        }
    }
}

public struct SwingTrends: Sendable {
    public struct Sample: Identifiable, Sendable {
        public let swing: SwingComparison.Swing
        public let timing: SwingVideoTiming
        public var id: UUID { swing.clip.id }
        public var added: Date { swing.clip.context.date }
    }

    public enum Metric: CaseIterable, Sendable {
        case tempo, backswing, downswing

        public func value(_ sample: Sample) -> Double {
            switch self {
            case .tempo: sample.timing.ratio
            case .backswing: sample.timing.backswing
            case .downswing: sample.timing.downswing
            }
        }
    }

    public private(set) var unavailable = 0
    public private(set) var retimed = 0
    public private(set) var unspecified = 0
    public private(set) var incomplete = 0
    public private(set) var practice = 0
    public private(set) var samples: [Sample] = []

    /// Newest addition first. Count a recording only once, even if it has several
    /// saved marker sets. An untimed pin must never fall back to a practice swing.
    public init(recordings: [SwingComparison.Recording], golfer: String?) {
        for recording in SwingComparison.library(recordings, golfer: golfer) {
            let clip = recording.clip
            if recording.status == .unavailable { unavailable += 1; continue }
            if recording.status == .retimed { retimed += 1; continue }
            guard clip.context.angle != nil else { unspecified += 1; continue }
            let segments = clip.reviewSegments
            let pinned = segments.firstIndex { $0.isMyShot == true }
            if pinned != nil { practice += segments.count - 1 }
            guard let index = pinned ?? segments.lastIndex(where: { $0.timing != nil }),
                  let timing = segments[index].timing else { incomplete += 1; continue }
            samples.append(Sample(swing: .init(clip: clip, index: index), timing: timing))
        }
    }

    public func series(for angle: SwingVideoAngle) -> [Sample] {
        samples.filter { $0.swing.clip.context.angle == angle }
    }

    public func change(_ metric: Metric, for angle: SwingVideoAngle) -> Double? {
        let values = series(for: angle)
        guard values.count > 1, values[0].added > values[1].added,
              values.count == 2 || values[1].added > values[2].added else { return nil }
        return metric.value(values[0]) - metric.value(values[1])
    }
}
