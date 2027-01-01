import Foundation
import CoreMedia

/// Markers in movie presentation seconds. Impact denotes a return near address, not detected contact.
public struct SwingVideoTiming: Codable, Equatable, Sendable {
    public let takeaway: Double
    public let top: Double
    public let impact: Double

    public var backswing: Double { top - takeaway }
    public var downswing: Double { impact - top }
    public var ratio: Double { backswing / downswing }

    public init?(takeaway: Double, top: Double, impact: Double, duration: Double) {
        guard duration.isFinite, takeaway.isFinite, top.isFinite, impact.isFinite,
              takeaway >= 0, takeaway < top, top < impact, impact <= duration,
              top - takeaway >= 0.1 - 1e-9, impact - top >= 0.1 - 1e-9,
              ((top - takeaway) / (impact - top)).isFinite else { return nil }
        self.takeaway = takeaway
        self.top = top
        self.impact = impact
    }

    /// Reapply the failable initializer with the actual movie duration when opening a saved clip.
    public init(from decoder: Decoder) throws {
        let values = try decoder.container(keyedBy: CodingKeys.self)
        let impact = try values.decode(Double.self, forKey: .impact)
        guard let timing = try Self(takeaway: values.decode(Double.self, forKey: .takeaway),
                                    top: values.decode(Double.self, forKey: .top),
                                    impact: impact, duration: impact) else {
            throw DecodingError.dataCorruptedError(forKey: .impact, in: values, debugDescription: "Invalid swing markers")
        }
        self = timing
    }

    public typealias Pose = (time: Double, joints: [String: CGPoint])

    /// Legacy callers expect exactly one swing.
    public static func estimate(poses: [Pose],
                                aspectRatio: Double, duration: Double, angle: SwingVideoAngle) -> Self? {
        let swings = estimates(poses: poses, aspectRatio: aspectRatio, duration: duration, angle: angle)
        return swings.count == 1 ? swings[0] : nil
    }

    /// The survey only locates elevated grips. Never use its sparse samples for timing.
    public static func surveyTimes(duration: Double) -> [Double] {
        guard duration > 0, duration <= 180 else { return [] }
        return (0..<Int(ceil(duration * 4))).map { Double($0) / 4 }
    }

    /// Empty edits shift the start of a track, not its speed. Allow one timescale
    /// tick of rounding when the movie and media use different time bases.
    public static func hasSpeedChanges(_ mappings: [CMTimeMapping]) -> Bool {
        mappings.contains { mapping in
            let source = mapping.source.duration, target = mapping.target.duration
            guard source.isNumeric, target.isNumeric, source.seconds > 0, target.seconds > 0 else { return false }
            let tolerance = min(0.002, 1 / Double(min(source.timescale, target.timescale)))
            return abs(source.seconds - target.seconds) > tolerance + 1e-9
        }
    }

    public static let focusLimit = 12.0

    public static func focusTimes(in range: ClosedRange<Double>, duration: Double) -> [Double] {
        let length = range.upperBound - range.lowerBound
        guard duration <= 180, range.lowerBound >= 0, range.upperBound <= duration,
              length >= SwingVideoSegment.minimumLength - 1e-9, length <= focusLimit else { return [] }
        return (0..<Int(ceil(length * 30))).map { range.lowerBound + Double($0) / 30 }
    }

    /// A coherent grip lift and return relative to a steady torso can locate a
    /// range even if an occluded wrist makes the precise return frame unknowable.
    public static func likelyMotion(poses: [Pose], aspectRatio: Double) -> [ClosedRange<Double>] {
        var ranges: [ClosedRange<Double>] = []
        var low: Sample?
        var high: Sample?
        var previous = -Double.infinity
        for pose in poses {
            guard pose.time.isFinite, pose.time >= 0, pose.time > previous,
                  let sample = Sample(time: pose.time, joints: pose.joints, aspect: aspectRatio) else { continue }
            if pose.time - previous > 0.72 { low = nil; high = nil }
            previous = pose.time
            if let base = low, sample.root.distance(to: base.root) > base.scale * 0.45 ||
                !(0.72...1.35).contains(sample.scale / base.scale) || sample.time - base.time > 3.5 {
                low = nil
                high = nil
            }
            if let base = low, sample.hand.y <= -0.5, base.hand.y - sample.hand.y > 0.75 {
                if high == nil || sample.hand.y < (high?.hand.y ?? 0) { high = sample }
            }
            if (-0.35...0.85).contains(sample.hand.y), abs(sample.hand.x) < 1.1 {
                if let base = low, let peak = high, sample.time - base.time >= 0.45,
                   sample.time - peak.time <= 1.2, peak.time - base.time >= 0.18,
                   sample.hand.distance(to: base.hand) < 0.65 {
                    ranges.append(base.time...sample.time)
                }
                low = sample
                high = nil
            }
        }
        return ranges
    }

    /// Plan one union of original-time 30 Hz frame indices, so overlapping windows
    /// cannot duplicate a swing or require another decode. Short movies skip the survey.
    public static func detailPlan(survey: [Pose], aspectRatio: Double, duration: Double,
                                  motion: [ClosedRange<Double>] = [], hasActivity: Bool = false) throws
        -> (times: [Double], limited: Bool) {
        try Task.checkCancellation()
        guard duration > 0, duration <= 180, aspectRatio > 0, aspectRatio.isFinite else { return ([], false) }
        let count = Int(ceil(duration * 30))
        if duration <= 10 { return ((0..<count).map { Double($0) / 30 }, false) }
        var windows: [Range<Int>] = []
        for interval in motion where interval.lowerBound >= 0 && interval.upperBound <= duration {
            let start = max(0, Int(floor((interval.lowerBound - 1.5) * 30)))
            let end = min(count, Int(ceil((interval.upperBound + 1.5) * 30)))
            windows.append(start..<end)
        }
        var low: Sample?
        for pose in survey {
            try Task.checkCancellation()
            guard pose.time >= 0, pose.time < duration,
                  let sample = Sample(time: pose.time, joints: pose.joints, aspect: aspectRatio) else { continue }
            if (-0.35...0.85).contains(sample.hand.y), abs(sample.hand.x) < 1.1 {
                low = sample
            } else if let low, sample.time - low.time <= 3.5, sample.hand.y < -0.35,
                      low.hand.y - sample.hand.y >= 0.35 {
                // Cover a quiet address before lift and a fast return after the top.
                let start = max(0, Int(floor((low.time - 1.8) * 30)))
                let end = min(count, Int(ceil((sample.time + 1.9) * 30)))
                if start < end { windows.append(start..<end) }
            }
        }
        // With nearly continuous movement, prefer candidates furthest in *time*
        // from covered regions. Dense early noise must not crowd out a quiet tail.
        let limit = 1_620
        // An early clean practice swing says nothing about the rest of the clip.
        // Cover all of it when it fits, even if the survey found a strong candidate.
        let sawBody = survey.contains { $0.joints["root"] != nil || $0.joints["neck"] != nil }
        if count <= limit, !windows.isEmpty || hasActivity || sawBody {
            return ((0..<count).map { Double($0) / 30 }, false)
        }
        var frames = Set<Int>()
        var limited = false
        var pending = windows.map { (window: $0, distance: Int.max) }
        while let index = pending.indices.max(by: { pending[$0].distance < pending[$1].distance }) {
            try Task.checkCancellation()
            let window = pending.remove(at: index).window
            let extra = window.lazy.filter { !frames.contains($0) }.count
            guard frames.count + extra <= limit else {
                limited = true
                continue
            }
            frames.formUnion(window)
            for i in pending.indices {
                let distance = abs(window.upperBound - pending[i].window.upperBound)
                pending[i].distance = min(pending[i].distance, distance)
            }
        }
        return (frames.sorted().map { Double($0) / 30 }, limited)
    }

    /// Confidence-filtered joints, normalized to an upright movie with a top-left origin.
    /// All markers remain in original movie presentation time.
    public static func estimates(poses: [Pose], aspectRatio: Double, duration: Double,
                                 angle: SwingVideoAngle) -> [Self] {
        guard aspectRatio.isFinite, aspectRatio > 0, duration > 0, duration <= 180 else { return [] }
        var previous = -Double.infinity
        var runs: [[Sample]] = []
        for (time, joints) in poses {
            guard time.isFinite, time > previous, time >= 0, time <= duration else { return [] }
            previous = time
            guard let sample = Sample(time: time, joints: joints, aspect: aspectRatio) else { continue }
            if let last = runs.last?.last, sample.follows(last) {
                runs[runs.count - 1].append(sample)
            } else {
                runs.append([sample])
            }
        }

        var result: [Self] = []
        for run in runs where run.count >= 16 {
            var samples = run
            for i in 1..<(run.count - 1) {
                let a = run[i - 1].hand, b = run[i].hand, c = run[i + 1].hand
                samples[i].hand = CGPoint(x: (a.x + 2 * b.x + c.x) / 4, y: (a.y + 2 * b.y + c.y) / 4)
            }
            var i = 4
            while i < samples.count - 1 {
                guard let address = address(in: samples, endingAt: i),
                      let swing = excursion(in: samples, from: i, address: address, duration: duration, angle: angle)
                else { i += 1; continue }
                result.append(swing)
                // A follow-through is not a fresh address. Require another quiet setup.
                while i < samples.count && samples[i].time <= swing.impact + 0.3 { i += 1 }
            }
        }
        return result
    }

    private struct Sample {
        let time: Double
        let root: CGPoint
        let scale: Double
        var hand: CGPoint

        init?(time: Double, joints: [String: CGPoint], aspect: Double, elbow: String? = nil) {
            func point(_ name: String) -> CGPoint? {
                guard let p = joints[name], (0...1).contains(p.x), (0...1).contains(p.y) else { return nil }
                return CGPoint(x: p.x * aspect, y: p.y)
            }
            func midpoint(_ a: CGPoint?, _ b: CGPoint?) -> CGPoint? {
                guard let a, let b else { return nil }
                return CGPoint(x: (a.x + b.x) / 2, y: (a.y + b.y) / 2)
            }
            guard let hip = point("root") ?? midpoint(point("leftHip"), point("rightHip")),
                  let neck = point("neck") ?? midpoint(point("leftShoulder"), point("rightShoulder")),
                  hip.y - neck.y > 0.07 else { return nil }
            let torso = hip.distance(to: neck)
            let joint: CGPoint
            if let elbow {
                guard let arm = point(elbow) else { return nil }
                joint = arm
            } else {
                let left = point("leftWrist"), right = point("rightWrist")
                guard let wrist = midpoint(left, right) ?? left ?? right else { return nil }
                if let left, let right, left.distance(to: right) > 0.55 * torso { return nil }
                joint = wrist
            }
            self.time = time
            root = hip
            scale = torso
            hand = CGPoint(x: (joint.x - hip.x) / torso, y: (joint.y - hip.y) / torso)
        }

        func follows(_ last: Sample) -> Bool {
            time - last.time <= 0.085 && root.distance(to: last.root) < 0.35 * scale
                && (0.7...1.4).contains(scale / last.scale) && hand.distance(to: last.hand) < 0.85
        }
    }

    // A quiet low grip immediately before sustained departure, not the start of the clip.
    private static func address(in samples: [Sample], endingAt i: Int) -> CGPoint? {
        let end = samples[i]
        guard (-0.35...0.85).contains(end.hand.y), abs(end.hand.x) < 1 else { return nil }
        var start = i - 4
        while start > 0 && end.time - samples[start].time < 0.16 { start -= 1 }
        guard (0.16...0.26).contains(end.time - samples[start].time) else { return nil }
        let window = samples[start...i]
        let count = Double(window.count)
        let center = CGPoint(x: window.reduce(0) { $0 + $1.hand.x } / count,
                             y: window.reduce(0) { $0 + $1.hand.y } / count)
        guard window.allSatisfy({ $0.hand.distance(to: center) <= 0.1 }),
              samples[i + 1].hand.distance(to: center) > 0.1 else { return nil }
        return center
    }

    private static func excursion(in samples: [Sample], from start: Int, address: CGPoint,
                                  duration: Double, angle: SwingVideoAngle) -> Self? {
        func distance(_ i: Int) -> Double { samples[i].hand.distance(to: address) }
        func height(_ i: Int) -> Double { address.y - samples[i].hand.y }
        let first = samples[start]
        var peak = start
        var side = 0.0
        var returned: Int?
        for i in (start + 1)..<samples.count {
            guard samples[i].time - first.time <= 3.5 else { return nil }
            // A wide arc may reach maximum radial extension well before the high point.
            if height(i) > height(peak) { peak = i }
            let dx = samples[i].hand.x - address.x
            if abs(dx) > abs(side) { side = dx }
            if height(peak) >= 0.8, distance(i) <= 0.36 { returned = i; break }
            if distance(i) < 0.08 { return nil }
        }
        guard let returned, peak - start >= 6, samples[peak].time - first.time >= 0.32,
              distance(peak) >= 1, samples[peak].hand.y < -0.55,
              distance(peak - 1) > 0.75 * distance(peak),
              distance(peak + 1) > 0.75 * distance(peak) else { return nil }

        // Pick the nearest observed return, requiring motion through it, not just lowering the hands.
        var impact = returned
        for i in (returned + 1)..<samples.count {
            if samples[i].time - samples[returned].time > 0.13 || distance(i) > distance(impact) { break }
            impact = i
        }
        let down = samples[impact].time - samples[peak].time
        guard impact - peak >= 4, (0.13...1.2).contains(down),
              down < samples[peak].time - first.time, distance(impact) <= 0.30,
              throughMotion(in: samples, peak: peak, impact: impact, address: address, side: side, angle: angle)
        else { return nil }

        // Reject repeated reversals, broad holds and gaps disguised as dense samples.
        for (a, b) in [(start, peak), (peak, impact)] {
            var travel = 0.0
            for i in (a + 1)...b { travel += abs(distance(i) - distance(i - 1)) }
            guard travel < 1.45 * distance(peak),
                  (samples[b].time - samples[a].time) / Double(b - a) <= 0.055 else { return nil }
        }
        let nearTop = (start...impact).filter { height($0) >= height(peak) * 0.97 }
        guard let entry = nearTop.first, let exit = nearTop.last,
              samples[exit].time - samples[entry].time < 0.32 else { return nil }
        return Self(takeaway: first.time, top: samples[peak].time, impact: samples[impact].time, duration: duration)
    }

    private static func throughMotion(in samples: [Sample], peak: Int, impact: Int, address: CGPoint,
                                      side: Double, angle: SwingVideoAngle) -> Bool {
        func distance(_ i: Int) -> Double { samples[i].hand.distance(to: address) }
        func height(_ i: Int) -> Double { address.y - samples[i].hand.y }
        let through = ((impact + 1)..<samples.count).prefix { samples[$0].time - samples[impact].time <= 0.3 }
        switch angle {
        case .faceOn:
            guard abs(side) >= 0.2, through.contains(where: {
                let dx = samples[$0].hand.x - address.x
                return distance($0) >= 0.4 && dx * side < 0
            }) else { return false }
        case .downTheLine:
            // Depth is foreshortened. Require a substantial lift and a continuous, fast
            // pass through the low point into a rising finish, not a change of x sign.
            guard height(peak) >= 1,
                  let entry = (peak..<impact).last(where: { height($0) >= 0.4 }),
                  let exit = through.first(where: {
                      $0 - impact >= 3 && height($0 - 1) >= 0.4 && height($0) >= 0.5
                  }),
                  samples[exit].time - samples[entry].time <= 0.34,
                  height(exit) - height(impact) >= 0.4 else { return false }
            var reversal = 0.0
            for i in (entry + 1)...exit {
                guard samples[i].time - samples[i - 1].time <= 0.06 else { return false }
                let rise = height(i) - height(i - 1)
                reversal += max(0, i <= impact ? rise : -rise)
            }
            guard reversal <= 0.12 else { return false }
        }
        return true
    }
}

extension SwingVideoTiming {
    /// This second pass is confined to an already located swing. Unlike library
    /// detection, a lost observation in one phase need not invalidate the others.
    public static func recover(poses: [Pose], aspectRatio: Double, duration: Double,
                               focus: SwingMarkerFocus, retimed: Bool, ambiguous: Bool) -> SwingMarkerReport {
        guard !retimed else { return SwingMarkerReport(issue: .retimed) }
        guard !ambiguous else { return SwingMarkerReport(issue: .multiplePeople) }
        let local = poses.filter { focus.window.contains($0.time) }
        guard aspectRatio.isFinite, aspectRatio > 0,
              zip(local, local.dropFirst()).allSatisfy({ $0.time < $1.time }) else {
            return SwingMarkerReport(issue: .uncertain)
        }
        let strict = estimates(poses: local, aspectRatio: aspectRatio, duration: duration, angle: focus.angle)
            .filter { focus.selection.contains($0.top) }
        guard strict.count <= 1 else { return SwingMarkerReport(issue: .multipleSwings) }
        func track(_ elbow: String? = nil) -> [Sample] {
            local.compactMap { Sample(time: $0.time, joints: $0.joints, aspect: aspectRatio, elbow: elbow) }
        }
        let wrists = track()
        let lifts = localizedLifts(in: wrists, angle: focus.angle, selection: focus.selection)
        guard lifts.count <= 1 else { return SwingMarkerReport(issue: .multipleSwings) }
        if let strict = strict.first {
            return SwingMarkerReport(strict.markers.filter { focus.selection.contains($0.value) })
        }

        var values = lifts.first?.values ?? [:]
        if values[.top] == nil {
            // An elbow alone isn't a grip. Accept an observed arm reversal only
            // when supported by the other arm or a bracketing wrist excursion.
            let arms = ["leftElbow", "rightElbow"].compactMap { name -> Double? in
                let arcs = localizedLifts(in: track(name), angle: focus.angle, selection: focus.selection, elbow: true)
                return arcs.count == 1 ? arcs[0].values[.top] : nil
            }
            if let top = arms.first, arms.allSatisfy({ abs($0 - top) <= 0.1 }) {
                if let wrist = lifts.first {
                    if abs(wrist.crest - top) <= 0.16 { values[.top] = top }
                } else if arms.count == 2 {
                    values[.top] = top
                }
            }
        }
        values = values.filter { focus.selection.contains($0.value) }
        if values.isEmpty { return SwingMarkerReport(issue: wrists.count < 8 ? .missingPose : .uncertain) }
        return SwingMarkerReport(values)
    }

    private struct Lift {
        let crest: Double
        var values: [SwingMark: Double] = [:]
    }

    private static func localizedLifts(in raw: [Sample], angle: SwingVideoAngle,
                                       selection: ClosedRange<Double>, elbow: Bool = false) -> [Lift] {
        guard raw.count >= 10 else { return [] }
        var s = raw
        for i in 1..<(raw.count - 1) where raw[i].follows(raw[i - 1]) && raw[i + 1].follows(raw[i]) {
            let a = raw[i - 1].hand, b = raw[i].hand, c = raw[i + 1].hand
            s[i].hand = CGPoint(x: (a.x + 2 * b.x + c.x) / 4, y: (a.y + 2 * b.y + c.y) / 4)
        }
        func dense(_ a: Int, _ b: Int) -> Bool {
            guard a >= 0, b < s.count, a < b else { return false }
            return ((a + 1)...b).allSatisfy {
                s[$0].follows(s[$0 - 1]) && s[$0].time - s[$0 - 1].time <= 0.06
            }
        }
        var lifts: [Lift] = []
        let high = elbow ? -0.85 : -0.5
        let low = elbow ? -0.65 : -0.3
        var i = 1
        while i < s.count - 2 {
            defer { i += 1 }
            guard s[i].hand.y < high, s[i - 1].hand.y >= high else { continue }
            var begin = i
            while begin > 0, s[i].time - s[begin - 1].time <= 2.4,
                  s[begin].time - s[begin - 1].time <= 0.30,
                  s[begin - 1].root.distance(to: s[i].root) < s[i].scale * 0.5 { begin -= 1 }
            guard let base = (begin..<i).last(where: { s[$0].hand.y >= low }) else { continue }
            var peak = i, fall = i
            while fall + 1 < s.count, s[fall + 1].time - s[i].time <= 2.2,
                  s[fall + 1].time - s[fall].time <= 0.30 {
                fall += 1
                if s[fall].hand.y < s[peak].hand.y { peak = fall }
                if s[fall].hand.y - s[peak].hand.y >= (elbow ? 0.25 : 0.45) { break }
            }
            let crest = s[peak].time
            guard selection.contains(crest),
                  s[base].hand.y - s[peak].hand.y >= (elbow ? 0.38 : 0.7),
                  s[fall].hand.y - s[peak].hand.y >= (elbow ? 0.25 : 0.45),
                  s[fall].time - crest <= 0.65, fall - base >= 7,
                  (s[fall].time - s[base].time) / Double(fall - base) <= 0.065,
                  (base...fall).allSatisfy({
                      s[$0].root.distance(to: s[base].root) < 0.48 * s[base].scale &&
                          (0.75...1.3).contains(s[$0].scale / s[base].scale)
                  }) else { continue }

            var lift = Lift(crest: crest)
            let before = (begin..<peak).first { crest - s[$0].time <= 0.23 } ?? peak
            let after = (peak...fall).last { s[$0].time - crest <= 0.23 } ?? peak
            if peak - before >= 3, after - peak >= 2, dense(before, after),
               abs(s[peak - 1].hand.y - s[peak].hand.y) < 0.16,
               abs(s[peak + 1].hand.y - s[peak].hand.y) < 0.16,
               s[before].hand.y - s[peak].hand.y >= (elbow ? 0.065 : 0.12),
               s[after].hand.y - s[peak].hand.y >= (elbow ? 0.12 : 0.2) {
                lift.values[.top] = crest
            }
            i = fall
            if elbow {
                if lifts.isEmpty || crest - (lifts.last?.crest ?? 0) > 1.3 { lifts.append(lift) }
                continue
            }

            // A through-swing may itself rise and fall. Only a new, quiet low
            // grip can initiate another candidate in this selection.
            let quiet = (begin..<peak).last { j in
                guard j >= 4, j + 3 <= peak, (0.28...2.4).contains(crest - s[j].time),
                      dense(j - 4, j + 3), let center = address(in: s, endingAt: j) else { return false }
                return (1...3).allSatisfy { s[j + $0].hand.distance(to: center) > 0.1 }
                    && s[j + 3].hand.distance(to: center) >= 0.19
            }
            guard let quiet, let center = address(in: s, endingAt: quiet) else {
                if lifts.isEmpty { lifts.append(lift) }
                continue
            }
            if let previous = lifts.last, s[quiet].time <= previous.crest + 0.3 { continue }
            let side = (quiet...peak).map { s[$0].hand.x - center.x }.max { abs($0) < abs($1) } ?? 0
            guard angle == .downTheLine || abs(side) >= 0.2 else { continue }
            let rise = center.y - s[peak].hand.y
            let travel = ((quiet + 1)...peak).reduce(0.0) { $0 + abs(s[$1].hand.y - s[$1 - 1].hand.y) }
            guard rise >= 0.85, travel <= rise * 1.45,
                  (quiet...peak).allSatisfy({ s[$0].hand.y <= center.y + 0.18 }) else { continue }
            // On a foreshortened path the displacement threshold can be late.
            // Use the last observed frame still centered on the quiet grip.
            let departure = ((quiet - 3)...quiet).last { s[$0].hand.distance(to: center) <= 0.04 } ?? quiet
            lift.values[.takeaway] = s[departure].time
            // Require an actual wrist observation tightly bracketed on both
            // sides of the low point. Never bridge a gap to assign impact.
            if let near = (fall..<s.count).first(where: {
                s[$0].time - crest <= 1.2 && s[$0].hand.distance(to: center) <= 0.34
            }) {
                let end = (near..<s.count).prefix { s[$0].time - s[near].time <= 0.13 }
                if let hit = end.min(by: { s[$0].hand.distance(to: center) < s[$1].hand.distance(to: center) }),
                   hit > fall, dense(fall, hit), dense(hit - 3, hit + 2),
                   (0.13...1.2).contains(s[hit].time - crest),
                   s[hit].time - crest < crest - s[quiet].time,
                   raw[hit].hand.distance(to: center) <= 0.25,
                   s[hit - 3].hand.distance(to: center) > s[hit].hand.distance(to: center) + 0.15,
                   throughMotion(in: s, peak: peak, impact: hit, address: center, side: side, angle: angle) {
                    lift.values[.impact] = s[hit].time
                }
            }
            lifts.append(lift)
        }
        return lifts
    }
}

private extension CGPoint {
    func distance(to point: CGPoint) -> Double { hypot(x - point.x, y - point.y) }
}
