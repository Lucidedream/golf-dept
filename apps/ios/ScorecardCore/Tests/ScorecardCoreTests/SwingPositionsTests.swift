import XCTest
@testable import ScorecardCore

final class SwingPositionsTests: XCTestCase {
    private typealias Pose = SwingVideoTiming.Pose
    private let range = 21.0...23.0

    private func poses(aspect: Double = 1, mirrored: Bool = false, offset: Double = 21) -> [Pose] {
        // Same physical screen geometry across portrait, landscape and reflection.
        (0...60).map { index in
            let time = Double(index) / 30
            let progress = max(0, min((time - 0.4) / 0.8, (1.6 - time) / 0.4))
            let x = 0.04 * progress
            let tilt = 0.02 * progress
            func point(_ dx: Double, _ y: Double) -> CGPoint {
                CGPoint(x: 0.5 + (mirrored ? -dx : dx) / aspect, y: y)
            }
            return (time + offset, [
                "root": point(x, 0.6), "neck": point(x + tilt, 0.4),
                "nose": point(x + tilt, 0.32),
                "rightShoulder": point(x + tilt - 0.08, 0.4 + tilt),
                "leftShoulder": point(x + tilt + 0.08, 0.4 - tilt),
                "leftWrist": point(0, 0.65 - progress * 0.31)
            ])
        }
    }

    private func plan(_ poses: [Pose]) -> SwingPositions {
        SwingPositions(range: range, poses: poses, takeaway: 21.4, top: 22.2, impact: 22.6)
    }

    private func readings(_ positions: SwingPositions, _ angle: SwingVideoAngle = .downTheLine,
                          aspect: Double = 1) -> [Double: SwingPositions.Reading] {
        positions.readings(for: positions.targets.map { ($0, $0.time) }, angle: angle, aspectRatio: aspect)
    }

    func testLateSwingIn27SecondMovieKeepsOnlySelectedAbsoluteTimes() throws {
        let earlier = poses(mirrored: true, offset: 4)
        let movie: [Pose] = [(0, [:])] + earlier + poses() + [(27, [:])]
        let positions = plan(movie)
        XCTAssertEqual(positions.targets.map(\.phase),
                       [.address, .takeaway, .backswing, .top, .downswing, .impact, .followThrough])
        XCTAssertTrue(positions.targets.allSatisfy { range.contains($0.time) })
        XCTAssertEqual(positions.targets.filter(\.phase.isMarker).map(\.time), [21.4, 22.2, 22.6])
        let values = readings(positions)
        let top = try XCTUnwrap(values[22.2])
        XCTAssertEqual(try XCTUnwrap(top.degrees), atan(0.1) * 180 / .pi, accuracy: 0.001)
        XCTAssertEqual(try XCTUnwrap(top.degreeChange), try XCTUnwrap(top.degrees), accuracy: 0.001)
        XCTAssertEqual(try XCTUnwrap(top.hipShift), 20, accuracy: 0.001)
        XCTAssertEqual(try XCTUnwrap(top.noseShift), 30, accuracy: 0.001)
        XCTAssertEqual(try XCTUnwrap(values[22.6]?.degreeChange), 0, accuracy: 0.001)
        XCTAssertTrue(readings(plan(earlier)).isEmpty)
    }

    func testUprightPortraitLandscapeAndMirrorUseScreenDirections() throws {
        for aspect in [9.0 / 16, 16.0 / 9] {
            for mirror in [true, false] {
                let sign = mirror ? -1.0 : 1.0
                let positions = plan(poses(aspect: aspect, mirrored: mirror))
                let face = try XCTUnwrap(readings(positions, .faceOn, aspect: aspect)[22.2])
                XCTAssertEqual(try XCTUnwrap(face.degrees), sign * atan(0.25) * 180 / .pi, accuracy: 0.001)
                XCTAssertEqual(try XCTUnwrap(face.hipShift), sign * 20, accuracy: 0.001)
                XCTAssertEqual(try XCTUnwrap(face.noseShift), sign * 30, accuracy: 0.001)
                let line = try XCTUnwrap(readings(positions, aspect: aspect)[22.2])
                XCTAssertEqual(try XCTUnwrap(line.degrees), sign * atan(0.1) * 180 / .pi, accuracy: 0.001)
            }
        }
    }

    func testPartialAndUncertainTimingNeverInventsMissingMarkers() throws {
        let partial = SwingPositions(range: range, poses: poses(), takeaway: 4, top: 22.2, impact: 22.6)
        XCTAssertEqual(partial.targets.filter(\.phase.isMarker).map(\.phase), [.top, .impact])
        XCTAssertTrue(partial.targets.contains { $0.phase == .downswing })
        XCTAssertFalse(partial.targets.contains { $0.phase == .address })
        XCTAssertNotNil(readings(partial)[22.2]?.degrees)
        XCTAssertNil(readings(partial)[22.2]?.hipShift)
        for uncertain in [
            SwingPositions(range: range, poses: [], takeaway: nil, top: nil, impact: nil),
            SwingPositions(range: range, poses: poses(), takeaway: 22.5, top: 22, impact: .nan)
        ] {
            XCTAssertGreaterThan(uncertain.targets.count, 1)
            XCTAssertTrue(uncertain.targets.allSatisfy { $0.phase == .sample && range.contains($0.time) })
        }
        let edge = SwingPositions(range: range, poses: poses(), takeaway: 21, top: 22.2, impact: 23)
        XCTAssertFalse(try XCTUnwrap(edge.targets.first).accepts(20.999))
        XCTAssertFalse(try XCTUnwrap(edge.targets.last).accepts(23.001))
        XCTAssertNil(readings(edge)[22.2]?.degreeChange)
    }

    func testActualVFRTimeMustMatchPoseRatherThanRequestedTime() throws {
        let positions = plan(poses())
        let top = try XCTUnwrap(positions.targets.first { $0.phase == .top })
        XCTAssertFalse(top.accepts(22.07))
        let matches = positions.readings(for: [(top, 22.21), (top, 22.2 + 1.0 / 30)],
                                         angle: .downTheLine, aspectRatio: 1)
        XCTAssertNil(matches[22.21])
        XCTAssertNotNil(matches[22.2 + 1.0 / 30]?.degrees)
    }

    func testPartialDTLManual120HzPeakNeedsItsOwnObservation() throws {
        let marker = 22.2 + 1.0 / 120
        var observations = poses()
        let partial = SwingPositions(range: range, poses: observations, takeaway: 21.4, top: marker, impact: nil)
        let peak = try XCTUnwrap(partial.targets.first { $0.phase == .top })
        XCTAssertEqual(peak.time, marker)
        XCTAssertFalse(partial.targets.contains { $0.phase == .impact || $0.phase == .downswing })
        XCTAssertNil(readings(partial)[marker])
        var exact = observations[36].joints
        exact["neck"]?.x += 0.012
        observations.append((marker, exact))
        let updated = SwingPositions(range: range, poses: observations, takeaway: 21.4, top: marker, impact: nil)
        let value = try XCTUnwrap(readings(updated)[marker])
        XCTAssertEqual(try XCTUnwrap(value.degrees), atan(0.16) * 180 / .pi, accuracy: 0.001)
        XCTAssertEqual(try XCTUnwrap(value.hipShift), 20, accuracy: 0.001)
    }

    func testMissingWristsCannotEstablishAddressForNormalizedShifts() throws {
        var frames = poses()
        for i in 0..<12 { frames[i].joints.removeValue(forKey: "leftWrist") }
        let top = try XCTUnwrap(readings(plan(frames))[22.2])
        XCTAssertNotNil(top.degrees)
        XCTAssertNil(top.degreeChange)
        XCTAssertNil(top.hipShift)
        XCTAssertNil(top.noseShift)
    }

    func testHighGripAtSetupDoesNotCreateAnAddressBaseline() throws {
        var frames = poses()
        for i in 0..<12 {
            frames[i].joints["leftWrist"] = CGPoint(x: 0.4, y: 0.25)
        }
        let top = try XCTUnwrap(readings(plan(frames))[22.2])
        XCTAssertNotNil(top.degrees)
        XCTAssertNil(top.degreeChange)
        XCTAssertNil(top.hipShift)
        XCTAssertNil(top.noseShift)
    }

    func testOcclusionAndForeshorteningOnlySuppressAffectedReadings() throws {
        var frames = poses()
        frames[36].joints["nose"] = nil
        frames[36].joints["leftShoulder"] = frames[36].joints["rightShoulder"]
        let face = try XCTUnwrap(readings(plan(frames), .faceOn)[22.2])
        XCTAssertNil(face.degrees)
        XCTAssertNil(face.noseShift)
        XCTAssertNotNil(face.hipShift)
        XCTAssertNotNil(readings(plan(frames))[22.2]?.degrees)
        frames[36].joints["root"] = nil
        frames[36].joints["leftHip"] = CGPoint(x: 0.49, y: 0.6)
        frames[36].joints["rightHip"] = CGPoint(x: 0.59, y: 0.6)
        XCTAssertEqual(try XCTUnwrap(readings(plan(frames))[22.2]?.hipShift), 20, accuracy: 0.001)
    }

    func testNoisyGappedSparseAndDegenerateObservationsAreNotMeasurements() throws {
        var frames = poses()
        let gap = frames.filter { !(21.6...21.9).contains($0.time) }
        let top = try XCTUnwrap(readings(plan(gap))[22.2])
        XCTAssertNotNil(top.degrees)
        XCTAssertNil(top.degreeChange)
        XCTAssertNil(top.hipShift)
        XCTAssertTrue(readings(plan([frames[36]])).isEmpty)
        XCTAssertTrue(readings(plan(frames), aspect: .nan).isEmpty)
        XCTAssertTrue(readings(plan(frames), aspect: 0).isEmpty)
        frames[36].joints["nose"] = CGPoint(x: 0.67, y: 0.32)
        XCTAssertNil(readings(plan(frames))[22.2]?.noseShift)
        frames[36].joints["neck"] = CGPoint(x: 0.78, y: 0.4)
        XCTAssertNil(readings(plan(frames))[22.2])
        frames[36].joints["neck"] = frames[36].joints["root"]
        XCTAssertNil(readings(plan(frames))[22.2])
    }
}
