import Foundation
import CoreMedia
import CoreGraphics
import ImageIO
import XCTest
@testable import ScorecardCore

final class SwingVideoTimingTests: XCTestCase {
    private typealias Pose = (time: Double, joints: [String: CGPoint])

    func testValidationAndDecoding() throws {
        let timing = try XCTUnwrap(SwingVideoTiming(takeaway: 0, top: 0.3, impact: 0.4, duration: 0.4))
        XCTAssertEqual(timing.ratio, 3, accuracy: 1e-8)
        let data = try JSONEncoder().encode(timing)
        XCTAssertEqual(try JSONDecoder().decode(SwingVideoTiming.self, from: data), timing)
        XCTAssertThrowsError(try JSONDecoder().decode(
            SwingVideoTiming.self, from: Data(#"{"takeaway":0,"top":0.6,"impact":0.5}"#.utf8)))
        for (a, b, c, duration) in [
            (-0.1, 0.2, 0.5, 1.0), (0, 0.05, 0.6, 1), (0, 0.4, 0.45, 1), (0, 0.4, 0.6, 0.5),
            (0, 0.5, 0.4, 1), (0, 0.5, 0.5, 1), (.nan, 0.4, 0.6, 1), (0, .nan, 0.6, 1),
            (0, 0.4, .infinity, 1), (0, 0.4, 0.6, .infinity)
        ] {
            XCTAssertNil(SwingVideoTiming(takeaway: a, top: b, impact: c, duration: duration))
        }
    }

    // Stationary address, curved rising grip path, faster return and opposite-side follow-through.
    private func motion(fps: Int = 30, aspect: Double = 1, direction: Double = 1,
                        amplitude: Double = 1, backswing: Double = 0.8, downswing: Double = 0.26) -> [Pose] {
        let top = 0.5 + backswing, impact = top + downswing
        return (0...Int((impact + 0.5) * Double(fps))).map { i in
            let t = Double(i) / Double(fps)
            let progress: Double
            if t < top {
                progress = max(0, (t - 0.5) / backswing)
            } else {
                progress = max(-1, (impact - t) / downswing)
            }
            let dx = 0.14 * sin(progress * 2.25) * amplitude
            let dy = 0.28 * pow(sin(progress * .pi / 2), 2) * amplitude
            let x = 0.5 + direction * dx / aspect + 0.001 * sin(80 * t)
            return (t, ["root": CGPoint(x: 0.5, y: 0.6), "neck": CGPoint(x: 0.5, y: 0.4),
                        "leftWrist": CGPoint(x: x - 0.008, y: 0.64 - dy),
                        "rightWrist": CGPoint(x: x + 0.008, y: 0.64 - dy)])
        }
    }

    private func estimate(_ frames: [Pose], aspect: Double = 1, angle: SwingVideoAngle = .faceOn) -> SwingVideoTiming? {
        SwingVideoTiming.estimate(poses: frames, aspectRatio: aspect, duration: 10, angle: angle)
    }

    // Project the same swing along the target line: both arcs can appear on one side.
    private func downLine(fps: Int = 30, projection: Double = 0.08) -> [Pose] {
        motion(fps: fps).map { time, joints in
            var joints = joints
            let wrist = joints["leftWrist"]!
            let x = 0.5 + projection * abs(wrist.x + 0.008 - 0.5)
            joints["leftWrist"] = CGPoint(x: x - 0.008, y: wrist.y)
            joints["rightWrist"] = CGPoint(x: x + 0.008, y: wrist.y)
            return (time, joints)
        }
    }

    func testDownLineVerticalAndSameSideThroughWithOneWrist() throws {
        for (fps, projection) in [(24, 0.0), (30, 0.08), (30, 0.75), (60, -0.75)] {
            var frames = downLine(fps: fps, projection: projection)
            let hidden = projection < 0 ? "leftWrist" : "rightWrist"
            for i in frames.indices { frames[i].joints.removeValue(forKey: hidden) }
            XCTAssertNil(estimate(frames, angle: .faceOn))
            let timing = try XCTUnwrap(estimate(frames, angle: .downTheLine))
            XCTAssertEqual(timing.takeaway, 0.5, accuracy: 0.16)
            XCTAssertEqual(timing.top, 1.3, accuracy: 0.06)
            XCTAssertEqual(timing.impact, 1.56, accuracy: 0.04)
        }
    }

    func testDownLineRequiresContinuousSingleSwingAndRisingFinish() {
        let frames = downLine()
        let rest = frames[0].joints
        let lowerAndStop = frames.map { ($0.time, $0.time >= 1.56 ? rest : $0.joints) }
        let pauseThenLift = lowerAndStop + frames.filter { $0.time > 1.56 }.map { ($0.time + 0.5, $0.joints) }
        var glitch = rest
        glitch["leftWrist"]?.y = 0.49
        glitch["rightWrist"]?.y = 0.49
        let isolatedJump = lowerAndStop.filter { $0.0 < 1.7 } + [(1.7, glitch)]
        let missingWrists = frames.map { pose in
            (pose.time, pose.joints.filter { !($0.key.contains("Wrist") && (1.2...1.45).contains(pose.time)) })
        }
        for invalid in [frames.map { ($0.time, rest) }, frames.filter { $0.time <= 1.3 }, lowerAndStop,
                        pauseThenLift, isolatedJump, missingWrists, downLine(fps: 12),
                        frames.filter { !(1.54...1.58).contains($0.time) },
                        frames + frames.map { ($0.time + 3, $0.joints) }] {
            XCTAssertNil(estimate(invalid, angle: .downTheLine))
        }
        XCTAssertNil(SwingVideoTiming.estimate(poses: frames, aspectRatio: 1, duration: 181, angle: .downTheLine))
    }

    // Sample a continuous synthetic recording at exactly the times requested by each pass.
    private func scan(duration: Double, offsets: [Double], angle: SwingVideoAngle,
                      gap: ClosedRange<Double>? = nil) throws -> [SwingVideoTiming] {
        let stroke = angle == .faceOn ? motion(direction: -1) : downLine(projection: -0.05)
        func observe(_ time: Double) -> Pose {
            if gap?.contains(time) == true { return (time, [:]) }
            let offset = offsets.last(where: { $0 <= time }) ?? -10
            let index = Int(((time - offset) * 30).rounded())
            var joints = stroke[stroke.indices.contains(index) ? index : 0].joints
            joints["leftWrist"] = nil
            return (time, joints)
        }
        let survey = duration > 10 ? SwingVideoTiming.surveyTimes(duration: duration).map(observe) : []
        let plan = try SwingVideoTiming.detailPlan(survey: survey, aspectRatio: 1, duration: duration)
        XCTAssertFalse(plan.limited)
        XCTAssertEqual(Set(plan.times).count, plan.times.count)
        if duration > 54 { XCTAssertLessThan(plan.times.count, Int(duration * 30)) }
        return SwingVideoTiming.estimates(poses: plan.times.map(observe), aspectRatio: 1, duration: duration, angle: angle)
    }

    func testLongDownLineScanIsolatesSwingInSourceTime() throws {
        let found = try scan(duration: 20, offsets: [7.5], angle: .downTheLine)
        XCTAssertEqual(found.count, 1)
        let timing = try XCTUnwrap(found.first)
        XCTAssertEqual(timing.top, 8.8, accuracy: 0.05)
        XCTAssertEqual(timing.impact, 9.06, accuracy: 0.04)
        let matches = SwingVideoSegment.matching(found + found, keeping: [], duration: 20)
        XCTAssertEqual(matches.segments.count, 1)
        let segment = try XCTUnwrap(matches.segments.first)
        XCTAssertEqual(segment.range.lowerBound, 7, accuracy: 0.2)
        XCTAssertEqual(segment.range.upperBound, 11.56, accuracy: 0.05)
        XCTAssertNil(segment.timing)
        XCTAssertEqual(matches.estimates[segment.id], timing)
    }

    private func surveyImage(x: Int = 29, y: Int = 34, background: UInt8 = 32) throws -> CGImage {
        var pixels = [UInt8](repeating: background, count: 64 * 64)
        for row in y..<(y + 6) {
            for column in x..<(x + 6) { pixels[row * 64 + column] = 225 }
        }
        let provider = try XCTUnwrap(CGDataProvider(data: Data(pixels) as CFData))
        return try XCTUnwrap(CGImage(width: 64, height: 64, bitsPerComponent: 8, bitsPerPixel: 8,
                                     bytesPerRow: 64, space: CGColorSpaceCreateDeviceGray(), bitmapInfo: [],
                                     provider: provider, decode: nil, shouldInterpolate: false, intent: .defaultIntent))
    }

    func testLateDownLineMotionSurvivesMissingSurveyWristsWithoutInventingTempo() throws {
        let times = SwingVideoTiming.surveyTimes(duration: 27)
        let noWrists = times.map { ($0, ["root": CGPoint(x: 0.5, y: 0.6), "neck": CGPoint(x: 0.5, y: 0.4)]) }
        XCTAssertTrue(SwingVideoTiming.estimates(poses: noWrists, aspectRatio: 1, duration: 27, angle: .downTheLine).isEmpty)
        XCTAssertEqual(try SwingVideoTiming.detailPlan(survey: noWrists, aspectRatio: 1, duration: 27).times.count, 810)
        let path = [34, 31, 24, 16, 10, 22, 34, 22, 10]
        for orientation in [CGImagePropertyOrientation.up, .upMirrored, .right] {
            var motion = SwingVideoMotion()
            for time in times {
                let y = path[max(0, min(path.count - 1, Int((time - 21) * 4)))]
                let image = try orientation == .right ? surveyImage(x: y, y: 29) : surveyImage(y: y)
                motion.observe(image, orientation: orientation, at: time)
            }
            let burst = try XCTUnwrap(motion.candidates.first)
            XCTAssertEqual(burst, 21...23)
            let plan = try SwingVideoTiming.detailPlan(survey: noWrists, aspectRatio: 1, duration: 27,
                                                       motion: motion.candidates, hasActivity: motion.hasActivity)
            XCTAssertTrue(plan.times.contains(22))
            let result = SwingVideoSegment.matching([], keeping: [], duration: 27, possible: [burst, burst])
            XCTAssertEqual(result.segments.count, 1)
            XCTAssertEqual(result.segments.first?.range, 20...24)
            XCTAssertEqual(result.segments.first?.possible, true)
            XCTAssertTrue(result.estimates.isEmpty)
            let timing = try XCTUnwrap(scan(duration: 27, offsets: [20.5], angle: .downTheLine).first)
            let confirmed = SwingVideoSegment.matching([timing], keeping: [], duration: 27, possible: [burst])
            XCTAssertEqual(confirmed.segments.count, 1)
            XCTAssertEqual(confirmed.estimates.values.first, timing)
        }
        let fallback = try SwingVideoTiming.detailPlan(survey: noWrists, aspectRatio: 1, duration: 27, hasActivity: true)
        XCTAssertEqual(fallback.times.count, 810)
    }

    func testNoMotionRangesForIdleNoiseCameraChangesAndWalking() throws {
        var still = SwingVideoMotion(), exposure = SwingVideoMotion(), walking = SwingVideoMotion(), wobble = SwingVideoMotion()
        for i in 0..<16 {
            let time = Double(i) / 4
            still.observe(try surveyImage(background: UInt8(32 + i % 3)), orientation: .up, at: time)
            exposure.observe(try surveyImage(background: i.isMultiple(of: 2) ? 150 : 20), orientation: .up, at: time)
            walking.observe(try surveyImage(x: 8 + i * 3, y: 25 + i % 3), orientation: .up, at: time)
            wobble.observe(try surveyImage(x: 28 + i % 4, y: 22 + i % 3), orientation: .up, at: time)
        }
        XCTAssertTrue(still.candidates.isEmpty)
        XCTAssertTrue(exposure.candidates.isEmpty)
        XCTAssertTrue(walking.candidates.isEmpty)
        XCTAssertTrue(wobble.candidates.isEmpty)
    }

    func testOccludedReturnProducesOnlyLocationAndFocusedPassKeepsSourceTimes() throws {
        let stroke = downLine(projection: 0).map { ($0.time + 20.5, $0.joints) }
        let interrupted = stroke.filter { !(21.95...22.02).contains($0.0) }
        XCTAssertTrue(SwingVideoTiming.estimates(poses: interrupted, aspectRatio: 1, duration: 27,
                                                 angle: .downTheLine).isEmpty)
        XCTAssertFalse(SwingVideoTiming.likelyMotion(poses: interrupted, aspectRatio: 1).isEmpty)
        let trim = try XCTUnwrap(SwingVideoSegment.manual(at: 21, in: [], duration: 27))
        let times = SwingVideoTiming.focusTimes(in: trim.range, duration: 27)
        XCTAssertEqual(times.first, 20)
        XCTAssertEqual(times.count, 120)
        XCTAssertLessThan(try XCTUnwrap(times.last), 24)
        XCTAssertTrue(SwingVideoTiming.focusTimes(in: 0...27, duration: 27).isEmpty)
        let dense = times.map { t in (t, stroke[min(stroke.count - 1, max(0, Int(((t - 20.5) * 30).rounded())))].1) }
        let found = SwingVideoTiming.estimates(poses: dense, aspectRatio: 1, duration: 27, angle: .downTheLine)
        XCTAssertEqual(try XCTUnwrap(found.first).impact, 22.06, accuracy: 0.04)
        XCTAssertTrue(SwingVideoSegment.shouldPreferShot(playing: false, interacted: false, position: 0.033, start: 0))
        XCTAssertFalse(SwingVideoSegment.shouldPreferShot(playing: true, interacted: false, position: 0, start: 0))
        XCTAssertFalse(SwingVideoSegment.shouldPreferShot(playing: false, interacted: true, position: 0, start: 0))
    }

    func testCleanPracticeDoesNotHideLaterMotionOnlyShotOnFreshOrSavedClip() throws {
        let practice = try XCTUnwrap(scan(duration: 27, offsets: [17.6], angle: .downTheLine).first)
        let survey = downLine().map { ($0.time + 17.6, $0.joints) }
        let plan = try SwingVideoTiming.detailPlan(survey: survey, aspectRatio: 1, duration: 27,
                                                   motion: [18...20], hasActivity: true)
        XCTAssertEqual(plan.times.count, 810)
        var detail = SwingVideoMotion(detailed: true)
        for time in plan.times {
            let phase = min(1, max(0, (time - 21) / 2))
            let y = 34 - Int(23 * pow(sin(phase * .pi * 1.5), 2))
            detail.observe(try surveyImage(y: y), orientation: .upMirrored, at: time)
        }
        let shot = try XCTUnwrap(detail.candidates.first)
        let onlyPractice = SwingVideoSegment.matching([practice], keeping: [], duration: 27).segments
        let original = try XCTUnwrap(onlyPractice.first)
        XCTAssertTrue(original.range.contains(shot.lowerBound))
        for existing in [[], onlyPractice] {
            let result = SwingVideoSegment.matching([practice], keeping: existing, duration: 27,
                                                     possible: [18...20.9, shot, 21...23])
            XCTAssertEqual(result.segments.count, 2)
            guard let first = result.segments.first, let last = result.segments.last else { return XCTFail() }
            if !existing.isEmpty { XCTAssertEqual(first.id, original.id) }
            XCTAssertEqual(result.estimates, [first.id: practice])
            XCTAssertTrue(first.range.contains(practice.impact))
            XCTAssertLessThanOrEqual(first.range.upperBound, last.range.lowerBound)
            XCTAssertTrue(last.range.contains(21) && last.range.contains(23))
            XCTAssertEqual(last.possible, true)
            XCTAssertEqual(SwingVideoSegment.preferred(in: result.segments), last.id)
            let again = SwingVideoSegment.matching([practice], keeping: result.segments, duration: 27,
                                                   possible: [18...20.9, shot, 21...23])
            XCTAssertEqual(again.segments, result.segments)
            XCTAssertEqual(again.estimates, result.estimates)
        }
    }

    func testPracticePaddingEdgesFollowThroughAndProtectedTrims() throws {
        let first = try XCTUnwrap(SwingVideoTiming(takeaway: 17.4, top: 18.2, impact: 18.5, duration: 27))
        let legacy = SwingVideoSegment(range: 16.4...21, automatic: true)
        for start in [20.25, 21.0, 21.03] {
            let result = SwingVideoSegment.matching([first], keeping: [legacy], duration: 27,
                                                     possible: [18.6...19.9, start...23])
            XCTAssertEqual(result.segments.count, 2)
            XCTAssertEqual(result.segments.first?.id, legacy.id)
            XCTAssertEqual(result.estimates, [legacy.id: first])
            XCTAssertTrue(SwingVideoSegment.valid(result.segments, duration: 27))
        }
        let single = SwingVideoSegment.matching([first], keeping: [], duration: 27,
                                                 possible: [17.3...19.4, 18.85...20, 19.1...20.3])
        XCTAssertEqual(single.segments.count, 1)
        var edited = legacy
        edited.range = 16...22.5
        edited.timing = first
        let protected = SwingVideoSegment.matching([first], keeping: [edited], duration: 27, possible: [21...23])
        XCTAssertEqual(protected.segments, [edited])
        XCTAssertTrue(protected.estimates.isEmpty)
        let dismissed = SwingVideoSegment.matching([first], keeping: [legacy], duration: 27,
                                                   possible: [21...23], dismissed: [20...24])
        XCTAssertEqual(dismissed.segments.count, 1)
        XCTAssertEqual(dismissed.segments.first?.id, legacy.id)
    }

    func testManualIsolationReclaimsOnlyAutomaticPadding() throws {
        let practice = try XCTUnwrap(SwingVideoTiming(takeaway: 18.2, top: 19, impact: 19.3, duration: 27))
        var saved = try XCTUnwrap(SwingVideoSegment.matching([practice], keeping: [], duration: 27).segments.first)
        saved.timing = practice
        let manual = try XCTUnwrap(SwingVideoSegment.manual(at: 21, in: [saved], duration: 27))
        let result = try XCTUnwrap(SwingVideoSegment.fitted([saved, manual], duration: 27))
        XCTAssertEqual(result.last?.range, 20...24)
        XCTAssertEqual(result.first?.range.upperBound, 20)
        XCTAssertEqual(result.first?.timing, practice)
        XCTAssertEqual(result.first?.id, saved.id)
        XCTAssertNil(SwingVideoSegment.fitted([saved, manual], duration: 27, protecting: [saved.id: [20.75]]))
        saved.range = 17...21
        XCTAssertNil(SwingVideoSegment.fitted([saved, manual], duration: 27))
    }

    private func focusedShot(angle: SwingVideoAngle, hidden: ClosedRange<Double>?, elbow: Bool = false)
        throws -> (poses: [Pose], focus: SwingMarkerFocus) {
        let practice = SwingVideoSegment(range: 16...20.2, automatic: true)
        let shot = SwingVideoSegment(range: 20.2...24, automatic: true)
        let request = try XCTUnwrap(SwingMarkerFocus(swing: shot, angle: angle, in: [practice, shot], duration: 27))
        let stroke = angle == .downTheLine ? downLine(projection: -0.05) : motion(direction: -1)
        let first: [Pose] = stroke.map { ($0.time + 17.5, $0.joints) }
        let second: [Pose] = stroke.map { t, points in
            var joints = points
            let time = 20.5 + t
            joints["leftWrist"] = nil
            if elbow, let grip = joints["rightWrist"] {
                joints["rightElbow"] = CGPoint(x: 0.52, y: 0.52 + (grip.y - 0.64) * 0.6)
            }
            if hidden?.contains(time) == true { joints["rightWrist"] = nil }
            return (time, joints)
        }
        return (first + second, request)
    }

    func testOccludedLaterSwingRecoversOnlyObservedPhases() throws {
        for angle in SwingVideoAngle.allCases {
            let (poses, focus) = try focusedShot(angle: angle, hidden: 21.99...22.15)
            let strict = SwingVideoTiming.estimates(poses: poses, aspectRatio: 1, duration: 27, angle: angle)
            XCTAssertEqual(strict.count, 1)
            XCTAssertLessThan(try XCTUnwrap(strict.first).impact, 20)
            XCTAssertEqual(focus.window.lowerBound, focus.selection.lowerBound)
            let report = SwingVideoTiming.recover(poses: poses, aspectRatio: 1, duration: 27, focus: focus,
                                                  retimed: false, ambiguous: false)
            XCTAssertEqual(try XCTUnwrap(report.values[.takeaway]), 21, accuracy: 0.16)
            XCTAssertEqual(try XCTUnwrap(report.values[.top]), 21.8, accuracy: 0.07)
            XCTAssertNil(report.values[.impact])
            var draft = SwingMarkers(saved: nil, edited: false)
            draft.suggest(report.values, in: focus.selection)
            XCTAssertNil(draft.validated(duration: 27))
            XCTAssertEqual(draft.missing, .impact)
            draft.set(.impact, time: 22.1)
            XCTAssertEqual(draft.validated(duration: 27)?.impact, 22.1)
            XCTAssertEqual(draft.estimated, [.takeaway, .top])
        }
    }

    func testArmReversalCorroboratesLostGripAtTopButCannotInferImpact() throws {
        for elbow in [false, true] {
            let (poses, focus) = try focusedShot(angle: .downTheLine, hidden: 21.73...21.87, elbow: elbow)
            let report = SwingVideoTiming.recover(poses: poses, aspectRatio: 1, duration: 27, focus: focus,
                                                  retimed: false, ambiguous: false)
            if elbow {
                let top = try XCTUnwrap(report.values[.top])
                XCTAssertEqual(top, 21.8, accuracy: 0.07)
                XCTAssertTrue(poses.contains { $0.time == top && $0.joints["rightElbow"] != nil })
            } else { XCTAssertNil(report.values[.top]) }
            XCTAssertEqual(try XCTUnwrap(report.values[.impact]), 22.06, accuracy: 0.04)
        }
        let (poses, focus) = try focusedShot(angle: .downTheLine, hidden: 21.99...22.15, elbow: true)
        XCTAssertNil(SwingVideoTiming.recover(poses: poses, aspectRatio: 1, duration: 27, focus: focus,
                                             retimed: false, ambiguous: false).values[.impact])
    }

    func testMidRiseTrackingGapDoesNotEraseThreeSeparatelyObservedEvents() throws {
        let (poses, focus) = try focusedShot(angle: .downTheLine, hidden: 21.33...21.43)
        let local = poses.filter { focus.selection.contains($0.time) }
        XCTAssertTrue(SwingVideoTiming.estimates(poses: local, aspectRatio: 1, duration: 27, angle: .downTheLine).isEmpty)
        let report = SwingVideoTiming.recover(poses: poses, aspectRatio: 1, duration: 27, focus: focus,
                                              retimed: false, ambiguous: false)
        XCTAssertEqual(report.values.count, 3)
        for time in report.values.values {
            XCTAssertTrue(local.contains { $0.time == time && $0.joints["rightWrist"] != nil })
        }
        XCTAssertEqual(try XCTUnwrap(report.values[.impact]), 22.06, accuracy: 0.04)
    }

    func testFocusedRecoveryRejectsSparseAmbiguousRetimedAndUnrelatedMotion() throws {
        let (poses, focus) = try focusedShot(angle: .downTheLine, hidden: nil)
        func recover(_ frames: [Pose], retimed: Bool = false, ambiguous: Bool = false) -> SwingMarkerReport {
            SwingVideoTiming.recover(poses: frames, aspectRatio: 1, duration: 27, focus: focus,
                                     retimed: retimed, ambiguous: ambiguous)
        }
        XCTAssertEqual(recover(poses).values.count, 3)
        XCTAssertEqual(recover(poses, retimed: true).issue, .retimed)
        XCTAssertEqual(recover(poses, ambiguous: true).issue, .multiplePeople)
        XCTAssertTrue(recover(poses.filter { $0.time < 20 }).values.isEmpty)
        XCTAssertTrue(recover(poses.enumerated().compactMap { $0.offset.isMultiple(of: 4) ? $0.element : nil }).values.isEmpty)
        XCTAssertTrue(recover(poses.map { ($0.time, poses[0].joints) }).values.isEmpty)
        let noisy = motion(amplitude: 0.12).map { ($0.time + 20.5, $0.joints) }
        XCTAssertTrue(recover(noisy).values.isEmpty)
        let multiple = SwingVideoSegment(range: 17...24)
        let both = try XCTUnwrap(SwingMarkerFocus(swing: multiple, angle: .downTheLine, in: [multiple], duration: 27))
        XCTAssertEqual(SwingVideoTiming.recover(poses: poses, aspectRatio: 1, duration: 27, focus: both,
                                               retimed: false, ambiguous: false).issue, .multipleSwings)
    }

    func testAutomaticFocusOnlyOnceAndRetriesPreserveDraftAndClear() throws {
        let swing = SwingVideoSegment(range: 20...24, automatic: true)
        let focus = try XCTUnwrap(SwingMarkerFocus(swing: swing, angle: .downTheLine, in: [swing], duration: 27))
        var draft = SwingMarkers(saved: nil, edited: false)
        XCTAssertTrue(focus.needsAutomaticPass(swing: swing, draft: draft, previous: [], retimed: false))
        XCTAssertFalse(focus.needsAutomaticPass(swing: swing, draft: draft, previous: [focus], retimed: false))
        XCTAssertFalse(focus.needsAutomaticPass(swing: swing, draft: draft, previous: [], retimed: true))
        draft.set(.top, time: 21.87)
        XCTAssertFalse(focus.needsAutomaticPass(swing: swing, draft: draft, previous: [], retimed: false))
        draft.suggest([.takeaway: 21, .top: 21.8, .impact: 21.9], in: swing.range)
        XCTAssertEqual(draft.values, [.takeaway: 21, .top: 21.87])
        draft.suggest([:], in: swing.range)
        XCTAssertEqual(draft.estimated, [.takeaway])
        draft.suggest([.takeaway: 20.9, .impact: 22.2], in: swing.range)
        let timing = try XCTUnwrap(draft.validated(duration: 27))
        XCTAssertEqual(timing.top, 21.87)
        XCTAssertEqual(timing.takeaway, 21)
        draft.discardEstimates()
        XCTAssertEqual(draft.values, [.top: 21.87])
        var cleared = SwingMarkers(saved: nil, edited: true)
        cleared.suggest(timing.markers, in: swing.range)
        XCTAssertTrue(cleared.values.isEmpty)
        var saved = SwingMarkers(saved: timing, edited: false)
        saved.suggest([.impact: 22.4], in: swing.range)
        XCTAssertEqual(saved.validated(duration: 27), timing)
        XCTAssertFalse(focus.needsAutomaticPass(swing: swing, draft: saved, previous: [], retimed: false))
    }

    func testOverlappingSurveysAndLongWrapUpLeaveOnlyDistinctBursts() throws {
        let weak = SwingVideoSegment.matching([], keeping: [], duration: 27,
                                              possible: [18...20, 21...23, 18.1...19.97, 21.03...22.9])
        XCTAssertEqual(weak.segments.map(\.range), [17...20.5, 20.5...24])
        XCTAssertTrue(weak.estimates.isEmpty)
        var motion = SwingVideoMotion(detailed: true)
        for i in 0..<65 {
            let time = 17 + Double(i) / 8
            let phase = max(0, min(1, (time - 21) / 2))
            let y = 34 - Int(23 * pow(sin(.pi * phase), 2))
            motion.observe(try surveyImage(x: i.isMultiple(of: 2) ? 26 : 30, y: y), orientation: .up, at: time)
        }
        XCTAssertTrue(motion.candidates.contains { $0.contains(22) })
    }

    func testAlignmentEditsAndTimeBaseRoundingAreNotSpeedChanges() {
        let source = CMTimeRange(start: .zero, duration: CMTime(value: 810_001, timescale: 30_000))
        let target = CMTimeRange(start: CMTime(value: 1, timescale: 600), duration: CMTime(value: 16200, timescale: 600))
        let gap = CMTimeMapping(source: .invalid, target: CMTimeRange(start: .zero, duration: target.start))
        XCTAssertFalse(SwingVideoTiming.hasSpeedChanges([]))
        XCTAssertFalse(SwingVideoTiming.hasSpeedChanges([gap, CMTimeMapping(source: source, target: target)]))
        let slow = CMTimeRange(start: .zero, duration: CMTime(value: 54, timescale: 1))
        XCTAssertTrue(SwingVideoTiming.hasSpeedChanges([gap, CMTimeMapping(source: source, target: slow)]))
    }

    func testMultipleSwingsBothAnglesShortAndLongWithSharedDetailWindows() throws {
        for angle in SwingVideoAngle.allCases {
            for (duration, offsets) in [(60.0, [0.0, 8.0, 10.4, 35.3, 58.1]), (6.0, [0.0, 2.3, 4.2]),
                                        (180.0, [0.0, 87.0, 178.1])] {
                let found = try scan(duration: duration, offsets: offsets, angle: angle)
                XCTAssertEqual(found.count, offsets.count, "\(duration), \(angle)")
                for (swing, offset) in zip(found, offsets) {
                    XCTAssertEqual(swing.impact, offset + 1.56, accuracy: 0.04)
                }
                let segments = SwingVideoSegment.matching(found, keeping: [], duration: duration).segments
                XCTAssertTrue(SwingVideoSegment.valid(segments, duration: duration))
                XCTAssertEqual(segments.first?.range.lowerBound, 0)
                XCTAssertEqual(segments.last?.range.upperBound, duration)
                for (swing, range) in zip(found, segments.map(\.range)) {
                    XCTAssertTrue(range.contains(swing.takeaway) && range.contains(swing.impact))
                }
            }
        }
    }

    func testIdleMissingAndInterruptedSwingsDoNotHideLaterSwing() throws {
        XCTAssertTrue(try scan(duration: 60, offsets: [], angle: .faceOn).isEmpty)
        let found = try scan(duration: 60, offsets: [12, 45], angle: .downTheLine, gap: 13.45...13.62)
        XCTAssertEqual(found.count, 1)
        XCTAssertEqual(try XCTUnwrap(found.first).impact, 46.56, accuracy: 0.04)
        XCTAssertTrue(try scan(duration: 20, offsets: [10], angle: .faceOn, gap: 0...20).isEmpty)
    }

    func testResetAndTrimCannotCrossNeighborOrRebaseManualMarkers() throws {
        var middle = SwingVideoSegment(range: 7...12)
        middle.range = 5...14
        middle.timing = try XCTUnwrap(SwingVideoTiming(takeaway: 6, top: 8, impact: 9, duration: 20))
        let options = middle.trimOptions(in: 4...15, protecting: [7, 8.2, 13])
        XCTAssertEqual(options.start, 4...6)
        XCTAssertEqual(options.end, 13...15)
        XCTAssertEqual(options.reset, 6...13)
        middle.range = 7...11
        middle.timing = nil
        XCTAssertEqual(middle.trimOptions(in: 6...11.5, protecting: []).reset, 7...11.5)
    }

    func testLegacyClearAndAmbiguousManualRangeDoNotAcquireEstimates() throws {
        let swings = try scan(duration: 20, offsets: [5, 9], angle: .downTheLine)
        let cleared = SwingVideoSegment.matching(swings, keeping: [], duration: 20, suppressEstimates: true)
        XCTAssertTrue(cleared.estimates.isEmpty)
        XCTAssertTrue(cleared.segments.allSatisfy(\.clearedTiming))
        var moved = cleared.segments
        moved[0].range = 2...3
        let reopened = SwingVideoSegment.matching(swings, keeping: moved, duration: 20)
        XCTAssertEqual(reopened.segments, moved)
        XCTAssertTrue(reopened.estimates.isEmpty)
        let manual = SwingVideoSegment(range: 4...12)
        let ambiguous = SwingVideoSegment.matching(swings, keeping: [manual], duration: 20)
        XCTAssertEqual(ambiguous.segments, [manual])
        XCTAssertTrue(ambiguous.estimates.isEmpty)
    }

    func testSurveyBudgetCoversBothEndsAndCancellation() async throws {
        let frames = motion()
        let noisy = SwingVideoTiming.surveyTimes(duration: 180).enumerated().map { i, time in
            (time, frames[i.isMultiple(of: 2) ? 0 : 39].joints)
        }
        let plan = try SwingVideoTiming.detailPlan(survey: noisy, aspectRatio: 1, duration: 180)
        XCTAssertTrue(plan.limited)
        XCTAssertLessThanOrEqual(plan.times.count, 1620)
        XCTAssertEqual(plan.times.first, 0)
        XCTAssertGreaterThan(try XCTUnwrap(plan.times.last), 179)
        let noisyStart = noisy.filter { $0.0 < 93 || (124...125).contains($0.0) || $0.0 > 179 }
        let distributed = try SwingVideoTiming.detailPlan(survey: noisyStart, aspectRatio: 1, duration: 180)
        XCTAssertTrue(distributed.limited)
        XCTAssertTrue(distributed.times.contains(124))
        XCTAssertTrue(distributed.times.contains(179))
        let task = Task {
            withUnsafeCurrentTask { $0?.cancel() }
            return try SwingVideoTiming.detailPlan(survey: noisy, aspectRatio: 1, duration: 180)
        }
        do { _ = try await task.value; XCTFail("Cancelled scan returned work") }
        catch is CancellationError {}
    }

    func testMirroringAspectRateAndPlaybackTime() throws {
        for (fps, aspect, direction) in [(24, 0.5625, -1.0), (30, 1.0, 1.0), (60, 1.7778, -1.0)] {
            var poses = motion(fps: fps, aspect: aspect, direction: direction)
            poses[8].joints.removeValue(forKey: "rightWrist")
            let timing = try XCTUnwrap(estimate(poses, aspect: aspect))
            XCTAssertEqual(timing.takeaway, 0.5, accuracy: 0.08)
            XCTAssertEqual(timing.top, 1.3, accuracy: 0.07)
            XCTAssertEqual(timing.impact, 1.56, accuracy: 0.035)
            XCTAssertEqual(timing.ratio, 0.8 / 0.26, accuracy: 0.75)
        }
        let stretched = motion(fps: 60).map { ($0.time * 2 + 0.25, $0.joints) }
        let timing = try XCTUnwrap(estimate(stretched))
        XCTAssertEqual(timing.impact, 3.37, accuracy: 0.05)
        XCTAssertEqual(timing.downswing, 0.52, accuracy: 0.1)
    }

    func testRejectsUnreliableTimelines() {
        let frames = motion()
        XCTAssertNil(estimate(motion(fps: 12)))
        XCTAssertNil(estimate(frames.filter { !(1.15...1.42).contains($0.time) }))
        XCTAssertNil(estimate(frames.filter { !(1.46...1.6).contains($0.time) }))
        for time in [Double.nan, -Double.infinity, -1, frames[29].time, frames[28].time] {
            var invalid = frames
            invalid[30].time = time
            XCTAssertNil(estimate(invalid))
        }
        XCTAssertNil(estimate(frames + frames.map { ($0.time + 3, $0.joints) }))
    }

    func testGripReversesAboveShoulderAfterWideArc() throws {
        var frames = motion()
        for i in frames.indices {
            let time = frames[i].time
            let progress = time < 1.3 ? max(0, (time - 0.5) / 0.8) : max(-1, (1.56 - time) / 0.26)
            let x = 0.5 + 0.22 * sin(progress * 2.95)
            frames[i].joints["leftWrist"]?.x = x - 0.008
            frames[i].joints["rightWrist"]?.x = x + 0.008
        }
        let timing = try XCTUnwrap(estimate(frames))
        XCTAssertEqual(timing.top, 1.3, accuracy: 0.05)
        XCTAssertEqual(timing.impact, 1.56, accuracy: 0.04)
    }

    func testRejectsMissingBodyWaggleAndIncompleteMotion() {
        let frames = motion()
        XCTAssertNil(estimate([]))
        XCTAssertNil(estimate(frames.map { ($0.time, [:]) }))
        XCTAssertNil(estimate(motion(amplitude: 0)))
        XCTAssertNil(estimate(motion(amplitude: 0.2)))
        XCTAssertNil(estimate(frames.filter { $0.time > 0.5 }))
        XCTAssertNil(estimate(frames.filter { $0.time < 1.56 }))
        XCTAssertNil(estimate(frames.map { ($0.time, $0.joints.filter { !$0.key.contains("Wrist") }) }))
        var broken = frames
        for i in 36...42 {
            broken[i].joints["leftWrist"] = CGPoint(x: 0.02, y: 0.8)
        }
        XCTAssertNil(estimate(broken))
    }
}
