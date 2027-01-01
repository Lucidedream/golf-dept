import AVFoundation
import Foundation

public enum SwingMark: Int, CaseIterable, Sendable {
    case takeaway, top, impact
}

/// One local analysis attempt, identified by its selection rather than just
/// the movie URL. Context can support address/finish, never an out-of-trim mark.
public struct SwingMarkerFocus: Hashable, Sendable {
    public let id: UUID
    public let angle: SwingVideoAngle
    public let selection: ClosedRange<Double>
    public let window: ClosedRange<Double>

    public init?(swing: SwingVideoSegment, angle: SwingVideoAngle, in segments: [SwingVideoSegment],
                 duration: Double) {
        let spare = SwingVideoTiming.focusLimit - (swing.range.upperBound - swing.range.lowerBound)
        guard spare >= 0 else { return nil }
        id = swing.id
        self.angle = angle
        selection = swing.range
        let room = swing.available(in: segments, duration: duration)
        let extra = min(0.32, spare / 2)
        let start = max(room.lowerBound, selection.lowerBound - extra)
        window = start...min(room.upperBound, selection.upperBound + extra, start + SwingVideoTiming.focusLimit)
    }

    public func needsAutomaticPass(swing: SwingVideoSegment, draft: SwingMarkers,
                                   previous: [Self], retimed: Bool) -> Bool {
        guard !retimed, swing.id == id, swing.range == selection, swing.automatic, swing.range == swing.original,
              swing.timing == nil, !swing.clearedTiming, !draft.edited, draft.missing != nil,
              previous.count < 12, !previous.contains(where: { $0.angle == angle && $0.selection == selection })
        else { return false }
        let total = (previous + [self]).reduce(0.0) { $0 + $1.window.upperBound - $1.window.lowerBound }
        return total <= 54
    }
}

public struct SwingMarkerReport: Sendable {
    public enum Issue: Equatable, Sendable {
        case retimed, multiplePeople, multipleSwings, missingPose, uncertain
    }

    public let values: [SwingMark: Double]
    public let issue: Issue?

    init(_ values: [SwingMark: Double] = [:], issue: Issue? = nil) {
        self.values = values
        self.issue = issue
    }
}

/// In-memory draft for one swing. Only a complete, checked timing is persisted.
public struct SwingMarkers: Equatable, Sendable {
    public let saved: SwingVideoTiming?
    public private(set) var edited: Bool
    public private(set) var values: [SwingMark: Double] = [:]
    public private(set) var estimated: Set<SwingMark> = []

    public var manualValues: [Double] {
        values.compactMap { estimated.contains($0.key) ? nil : $0.value }
    }

    public var missing: SwingMark? { SwingMark.allCases.first { values[$0] == nil } }
    public var cleared: Bool { edited && values.isEmpty }

    public init(saved: SwingVideoTiming?, edited: Bool) {
        self.saved = saved
        self.edited = edited
        if let saved { values = saved.markers }
    }

    public mutating func set(_ mark: SwingMark, time: Double) {
        edited = true
        values[mark] = time
        estimated.remove(mark)
    }

    /// AVSampleCursor may initially point just before a non-frame-aligned trim.
    /// Choose a real neighboring sample; don't manufacture a timestamp at the cut.
    public static func sampleTime(in track: AVAssetTrack, at position: CMTime,
                                  bounds: ClosedRange<Double>, duration: Double) -> CMTime? {
        guard position.isNumeric, let cursor = track.makeSampleCursor(presentationTimeStamp: position) else { return nil }
        let first = cursor.presentationTimeStamp.seconds
        guard first.isFinite else { return nil }
        if first < bounds.lowerBound {
            guard cursor.stepInPresentationOrder(byCount: 1) == 1 else { return nil }
        } else if first > bounds.upperBound || first >= duration {
            guard cursor.stepInPresentationOrder(byCount: -1) == -1 else { return nil }
        }
        let frame = cursor.presentationTimeStamp
        return frame.isNumeric && bounds.contains(frame.seconds) && frame.seconds < duration ? frame : nil
    }

    public mutating func discardEstimates(outside range: ClosedRange<Double>? = nil) {
        for mark in estimated {
            if let range, let time = values[mark], range.contains(time) { continue }
            values[mark] = nil
            estimated.remove(mark)
        }
    }

    /// Only fill holes. A failed retry, a differently ordered manual edit or
    /// a clear must not destroy previous work or manufacture a complete set.
    public mutating func suggest(_ proposals: [SwingMark: Double], in range: ClosedRange<Double>) {
        guard saved == nil, !cleared else { return }
        for mark in SwingMark.allCases where values[mark] == nil {
            guard let time = proposals[mark], range.contains(time),
                  values.allSatisfy({ other, value in
                      let steps = mark.rawValue - other.rawValue
                      return (steps > 0 ? time - value : value - time) >= Double(abs(steps)) * 0.1 - 1e-9
                  }) else { continue }
            values[mark] = time
            estimated.insert(mark)
        }
    }

    public func validated(duration: Double) -> SwingVideoTiming? {
        guard let start = values[.takeaway], let top = values[.top], let end = values[.impact] else { return nil }
        return SwingVideoTiming(takeaway: start, top: top, impact: end, duration: duration)
    }
}

public extension SwingVideoTiming {
    var markers: [SwingMark: Double] { [.takeaway: takeaway, .top: top, .impact: impact] }
}
