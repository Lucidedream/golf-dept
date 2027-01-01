import CoreGraphics
import Foundation
import ImageIO

/// A low-resolution motion survey independent of Vision. Only the previous
/// thumbnail and summaries of localized changes survive a call to observe.
public struct SwingVideoMotion {
    private static let side = 64
    private var previous: (time: Double, pixels: [UInt8])?
    private var changes: [Change] = []
    private var discontinuity = false
    private let interval: Double

    private struct Change {
        let start: Double
        let end: Double
        let x: Double
        let y: Double
        let top: Double
        let bottom: Double
        let count: Int
        let separated: Bool
    }

    public init(detailed: Bool = false) { interval = detailed ? 0.115 : 0.19 }

    public var hasActivity: Bool { changes.count >= 2 }

    /// Weak, localized activity warrants another look, not a listed swing. Space
    /// the requests out in continuously busy scenes; the planner caps their union.
    public var detailHints: [ClosedRange<Double>] {
        var hints: [ClosedRange<Double>] = []
        for (a, b) in zip(changes, changes.dropFirst()) where !b.separated && b.start - a.end <= 0.4 {
            guard b.end - (hints.last?.upperBound ?? -.infinity) >= 1.25,
                  min(a.top, b.top) < 0.5, max(a.bottom, b.bottom) - min(a.top, b.top) > 0.1 else { continue }
            hints.append(a.start...b.end)
        }
        return hints
    }

    public mutating func observe(_ image: CGImage, orientation: CGImagePropertyOrientation, at time: Double) {
        guard time.isFinite, time >= 0, time - (previous?.time ?? -.infinity) >= interval else { return }
        let n = Self.side
        var pixels = [UInt8](repeating: 0, count: n * n)
        let drawn = pixels.withUnsafeMutableBytes { buffer -> Bool in
            guard let context = CGContext(data: buffer.baseAddress, width: n, height: n, bitsPerComponent: 8,
                                          bytesPerRow: n, space: CGColorSpaceCreateDeviceGray(),
                                          bitmapInfo: CGImageAlphaInfo.none.rawValue) else { return false }
            context.interpolationQuality = .medium
            context.draw(image, in: CGRect(x: 0, y: 0, width: n, height: n))
            return true
        }
        guard drawn else { return }
        defer { previous = (time, pixels) }
        guard let previous, time - previous.time <= 0.4 else { discontinuity = true; return }
        var count = 0, border = 0, feet = 0, sumX = 0, sumY = 0
        var rows = [Int](repeating: 0, count: n)
        for i in pixels.indices where abs(Int(pixels[i]) - Int(previous.pixels[i])) >= 20 {
            let u = i % n, v = i / n
            // Horizontal reflection is immaterial; normalize the vertical axis
            // before judging the background, upper-body movement and foot travel.
            let x: Int, y: Int
            switch orientation {
            case .left, .rightMirrored: (x, y) = (v, n - 1 - u)
            case .right, .leftMirrored: (x, y) = (v, u)
            case .down, .downMirrored: (x, y) = (u, n - 1 - v)
            default: (x, y) = (u, v)
            }
            count += 1
            sumX += x
            sumY += y
            rows[y] += 1
            if min(x, y, n - 1 - x, n - 1 - y) < 5 { border += 1 }
            if y >= 51 { feet += 1 }
        }
        // Ignore sensor noise; split bursts on cuts, exposure changes or camera movement.
        guard count >= 18 else { return }
        guard count < n * n / 4, border * 6 < count, feet * 5 < count else {
            discontinuity = true
            return
        }
        let inset = count / 16
        func edge(_ order: [Int]) -> Double {
            var total = 0
            for i in order {
                total += rows[i]
                if total > inset { return Double(i) / Double(n) }
            }
            return 0
        }
        changes.append(Change(start: previous.time, end: time,
                              x: Double(sumX) / Double(count * n), y: Double(sumY) / Double(count * n),
                              top: edge(Array(rows.indices)), bottom: edge(Array(rows.indices.reversed())),
                              count: count, separated: discontinuity))
        discontinuity = false
    }

    /// A brief, localized rise and return can justify a *possible* range, never markers.
    public var candidates: [ClosedRange<Double>] {
        var result: [ClosedRange<Double>] = []
        var first = 0
        while first < changes.count {
            var last = first
            while last + 1 < changes.count, !changes[last + 1].separated,
                  changes[last + 1].start - changes[last].end <= 0.32 { last += 1 }
            let burst = changes[first...last]
            first = last + 1
            if let range = candidate(burst) { result.append(range) }
            // Setup, rehearsal and walking away can form one long run. Look for
            // distinct low–high–low cycles rather than dropping the entire run.
            guard changes[last].end - burst[burst.startIndex].start > 2.6 else { continue }
            var base: Int?
            var raised = false
            var resume = -Double.infinity
            for index in burst.indices {
                let sample = changes[index]
                guard sample.start >= resume else { continue }
                if let low = base, sample.end - changes[low].start > 2.8 {
                    base = nil
                    raised = false
                }
                if let low = base, sample.y < changes[low].y - 0.16 {
                    raised = true
                } else if sample.y > 0.41 {
                    if raised, let low = base, sample.y > changes[low].y - 0.1,
                       let range = candidate(changes[low...index]) {
                        result.append(range)
                        resume = sample.end + 0.8
                    }
                    base = index
                    raised = false
                }
            }
        }
        return result
    }

    private func candidate(_ burst: ArraySlice<Change>) -> ClosedRange<Double>? {
        guard let first = burst.first, let last = burst.last, burst.count >= 3,
              (0.45...4.0).contains(last.end - first.start),
              let top = burst.map(\.top).min(), let bottom = burst.map(\.bottom).max(),
              top < 0.48, bottom - top > 0.17, burst.contains(where: { $0.count >= 30 }),
              abs(first.x - last.x) < 0.32 else { return nil }
        func reverses(_ values: [Double], minimum: Double) -> Bool {
            let travel = zip(values, values.dropFirst()).reduce(0.0) { $0 + abs($1.1 - $1.0) }
            let reversal = travel - abs(values[0] - values[values.count - 1])
            let amplitude = (values.max() ?? 0) - (values.min() ?? 0)
            return amplitude > minimum && reversal > minimum
        }
        guard reverses(burst.map(\.y), minimum: 0.085)
                || reverses(burst.map(\.top), minimum: 0.16) else { return nil }
        return first.start...last.end
    }
}
