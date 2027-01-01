import Foundation

/// A non-destructive edit in original movie seconds. Only explicitly saved timings
/// belong here; pose observations and suggested markers never go into clip.json.
public struct SwingVideoSegment: Identifiable, Codable, Equatable, Sendable {
    public let id: UUID
    public private(set) var original: ClosedRange<Double>
    public let automatic: Bool
    public private(set) var possible: Bool?
    private var activity: ClosedRange<Double>?
    public private(set) var isMyShot: Bool?
    public var range: ClosedRange<Double>
    public var timing: SwingVideoTiming?
    public var clearedTiming = false

    public static let limit = 120
    public static let minimumLength = 0.2

    public init(range: ClosedRange<Double>, id: UUID = UUID(), automatic: Bool = false) {
        self.id = id
        self.original = range
        self.range = range
        self.automatic = automatic
    }

    public var hasEdits: Bool { !automatic || range != original || timing != nil || clearedTiming || isMyShot == true }

    public static func preferred(in segments: [Self]) -> UUID? {
        segments.first { $0.isMyShot == true }?.id ?? segments.last?.id
    }

    public static func marking(_ id: UUID?, in segments: [Self]) -> [Self] {
        segments.map { segment in
            var copy = segment
            copy.isMyShot = id == segment.id ? true : nil
            return copy
        }
    }

    public static func shouldPreferShot(playing: Bool, interacted: Bool, position: Double, start: Double) -> Bool {
        !interacted && !playing && abs(position - start) <= 0.25
    }

    public static func valid(_ segments: [Self], duration: Double) -> Bool {
        guard segments.count <= limit, Set(segments.map(\.id)).count == segments.count,
              segments.filter({ $0.isMyShot == true }).count <= 1 else { return false }
        var end = 0.0
        for segment in segments {
            for bounds in [segment.range, segment.original] {
                guard bounds.lowerBound >= 0, bounds.upperBound <= duration,
                      bounds.upperBound - bounds.lowerBound >= minimumLength - 1e-9 else { return false }
            }
            guard segment.range.lowerBound >= end else { return false }
            if let activity = segment.activity {
                guard segment.automatic, activity.lowerBound >= 0, activity.upperBound <= duration,
                      activity.upperBound > activity.lowerBound else { return false }
            }
            if let timing = segment.timing {
                guard !segment.clearedTiming, segment.range.contains(timing.takeaway),
                      segment.range.contains(timing.impact) else { return false }
            }
            end = segment.range.upperBound
        }
        return true
    }

    public func available(in segments: [Self], duration: Double) -> ClosedRange<Double> {
        let before = segments.last { $0.id != id && $0.range.upperBound <= range.lowerBound }
        let after = segments.first { $0.id != id && $0.range.lowerBound >= range.upperBound }
        return (before?.range.upperBound ?? 0)...(after?.range.lowerBound ?? duration)
    }

    /// Edits constrain the handles, not the other way around. Even incomplete
    /// manual markers and a previously saved set being corrected stay reachable.
    public func trimOptions(in available: ClosedRange<Double>, protecting draft: [Double])
        -> (start: ClosedRange<Double>, end: ClosedRange<Double>, reset: ClosedRange<Double>) {
        let protected = draft + [timing?.takeaway, timing?.impact].compactMap { $0 }
        let first = protected.min() ?? range.upperBound
        let last = protected.max() ?? range.lowerBound
        let latestStart = max(range.lowerBound, min(range.upperBound - Self.minimumLength, first))
        let earliestEnd = min(range.upperBound, max(range.lowerBound + Self.minimumLength, last))
        let resetStart = max(available.lowerBound, min(original.lowerBound, protected.min() ?? original.lowerBound))
        let resetEnd = min(available.upperBound, max(original.upperBound, protected.max() ?? original.upperBound))
        let reset = resetEnd - resetStart >= Self.minimumLength - 1e-9 ? resetStart...resetEnd : range
        return (available.lowerBound...latestStart, earliestEnd...available.upperBound, reset)
    }

    // Older automatic ranges only stored playback padding. Recover its approximate
    // interior for matching; it is never used for a tempo or a marker.
    public var activityRange: ClosedRange<Double> {
        if let timing { return timing.takeaway...timing.impact }
        if let activity { return activity }
        guard automatic else { return range }
        let length = original.upperBound - original.lowerBound
        let tail = possible == true ? 1.0 : 2.5
        if length >= 1 + tail + Self.minimumLength {
            return (original.lowerBound + 1)...(original.upperBound - tail)
        }
        return (original.lowerBound + length * 0.25)...(original.upperBound - length * 0.4)
    }

    private var canRepad: Bool { automatic && range == original }

    private mutating func rememberActivity(_ motion: ClosedRange<Double>) {
        // Keep a coarse trimming envelope, not the unsaved frame measurements.
        let start = max(original.lowerBound, floor(motion.lowerBound * 10) / 10)
        let end = min(original.upperBound, ceil(motion.upperBound * 10) / 10)
        if start < end { activity = start...end }
    }

    private func occupied(_ protecting: [UUID: [Double]]) -> ClosedRange<Double> {
        guard canRepad else { return range }
        let core = activityRange.clamped(to: range)
        let values = protecting[id] ?? []
        return min(core.lowerBound, values.min() ?? core.lowerBound)...max(core.upperBound, values.max() ?? core.upperBound)
    }

    public static func manual(at time: Double, in segments: [Self], duration: Double,
                              protecting: [UUID: [Double]] = [:]) -> Self? {
        let occupied = segments.map { $0.occupied(protecting) }
        guard time >= 0, time <= duration, segments.count < limit,
              !occupied.contains(where: { $0.contains(time) }) else { return nil }
        let before = occupied.last { $0.upperBound < time }?.upperBound ?? 0
        let after = occupied.first { $0.lowerBound > time }?.lowerBound ?? duration
        let start = max(before, time - 1)
        let end = min(after, time + 3)
        guard end - start >= minimumLength else { return nil }
        return Self(range: start...end)
    }

    /// Split only playback padding, including on previously saved auto ranges.
    /// Changing the default and current range together keeps a user trim distinct.
    public static func fitted(_ segments: [Self], duration: Double,
                              protecting: [UUID: [Double]] = [:]) -> [Self]? {
        var result = segments.sorted { $0.occupied(protecting).lowerBound < $1.occupied(protecting).lowerBound }
        for i in result.indices.dropFirst() {
            let left = result[i - 1], right = result[i]
            guard left.range.upperBound > right.range.lowerBound else { continue }
            let end = left.occupied(protecting).upperBound
            let start = right.occupied(protecting).lowerBound
            guard end <= start else { return nil }
            let cut = (end + start) / 2
            if left.canRepad {
                let upper = min(left.range.upperBound, right.canRepad ? cut : start)
                if left.activity == nil { result[i - 1].rememberActivity(left.activityRange) }
                result[i - 1].range = left.range.lowerBound...upper
                result[i - 1].original = result[i - 1].range
            }
            if right.canRepad {
                let lower = max(right.range.lowerBound, left.canRepad ? cut : end)
                if right.activity == nil { result[i].rememberActivity(right.activityRange) }
                result[i].range = lower...right.range.upperBound
                result[i].original = result[i].range
            }
        }
        return valid(result, duration: duration) ? result : nil
    }

    /// Reconcile a scan with the current edits, never the state when tracking began.
    /// A saved range with more than one plausible timing cannot safely inherit either.
    public static func matching(_ detections: [SwingVideoTiming], keeping existing: [Self],
                                duration: Double, suppressEstimates: Bool = false,
                                possible: [ClosedRange<Double>] = [], dismissed: [ClosedRange<Double>] = [],
                                protecting: [UUID: [Double]] = [:])
        -> (segments: [Self], estimates: [UUID: SwingVideoTiming]) {
        var segments = existing
        var estimates: [UUID: SwingVideoTiming] = [:]
        var matched = Set<UUID>()
        let ordered = detections.sorted { $0.takeaway < $1.takeaway }
        var unique: [SwingVideoTiming] = []
        for timing in ordered where timing.impact <= duration {
            guard !dismissed.contains(where: { $0.contains(timing.top) }) else { continue }
            if let previous = unique.last, timing.takeaway <= previous.impact + 0.3 { continue }
            unique.append(timing)
        }
        for timing in unique {
            let motion = timing.takeaway...timing.impact
            if let index = segments.firstIndex(where: { $0.occupied(protecting).overlaps(motion) }) {
                let stored = segments[index]
                if !matched.insert(stored.id).inserted {
                    estimates[stored.id] = nil
                } else if stored.timing == nil,
                          stored.range.contains(timing.takeaway), stored.range.contains(timing.impact) {
                    if stored.canRepad { segments[index].rememberActivity(motion) }
                    if !suppressEstimates, !stored.clearedTiming { estimates[stored.id] = timing }
                }
                continue
            }
            // A user can clear markers and move the handles past the original
            // motion. Do not recreate that same swing when the clip reopens.
            if existing.contains(where: {
                !$0.canRepad && ($0.automatic || $0.clearedTiming) && $0.activityRange.overlaps(motion)
            }) { continue }
            guard segments.count < limit else { continue }
            let start = max(0, timing.takeaway - 1)
            let end = min(duration, timing.impact + 2.5)
            var swing = Self(range: start...end, automatic: true)
            swing.rememberActivity(motion)
            swing.clearedTiming = suppressEstimates
            segments.append(swing)
            if !suppressEstimates { estimates[swing.id] = timing }
        }
        // Reject the grip return and immediate follow-through *before* merging
        // motion reports. Otherwise a practice finish can absorb the next lift.
        var bursts: [ClosedRange<Double>] = []
        for burst in possible.sorted(by: { $0.lowerBound < $1.lowerBound }) {
            let midpoint = (burst.lowerBound + burst.upperBound) / 2
            guard burst.lowerBound >= 0, burst.upperBound <= duration,
                  (0.4...4.5).contains(burst.upperBound - burst.lowerBound),
                  !dismissed.contains(where: { $0.contains(midpoint) }),
                  !segments.contains(where: { segment in
                      let core = segment.occupied(protecting)
                      if !segment.canRepad {
                          return (burst.lowerBound < core.upperBound && burst.upperBound > core.lowerBound)
                              || (segment.automatic && segment.activityRange.contains(midpoint))
                      }
                      let tail = segment.possible == true && !matched.contains(segment.id) && segment.timing == nil ? 0.3 : 0.75
                      return (burst.lowerBound <= core.upperBound + tail && burst.upperBound >= core.lowerBound - 0.2)
                          || (segment.automatic && segment.activityRange.contains(midpoint))
                  }) else { continue }
            if let last = bursts.last, burst.lowerBound <= last.upperBound + 0.3 {
                bursts[bursts.count - 1] = last.lowerBound...max(last.upperBound, burst.upperBound)
            } else { bursts.append(burst) }
        }
        for burst in bursts where segments.count < limit && burst.upperBound - burst.lowerBound <= 4.5 {
            let start = max(0, burst.lowerBound - 1)
            let end = min(duration, burst.upperBound + 1)
            var candidate = Self(range: start...end, automatic: true)
            candidate.activity = burst
            candidate.possible = true
            candidate.clearedTiming = suppressEstimates
            segments.append(candidate)
        }
        guard let result = fitted(segments, duration: duration, protecting: protecting) else { return (existing, [:]) }
        return (result, estimates)
    }
}
