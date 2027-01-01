import Foundation
import XCTest
@testable import ScorecardCore

final class SwingComparisonTests: XCTestCase {
    private typealias Recording = SwingComparison.Recording

    private func segment(_ start: Double = 1, back: Double = 0.9, timed: Bool = true,
                         id: UUID = UUID()) -> SwingVideoSegment {
        var result = SwingVideoSegment(range: start...(start + 3), id: id)
        if timed {
            result.timing = SwingVideoTiming(takeaway: start + 0.5, top: start + 0.5 + back,
                                             impact: start + 0.8 + back, duration: 60)
        }
        return result
    }

    private func clip(_ added: Double, golfer: String? = "Sam", angle: SwingVideoAngle? = .faceOn,
                      id: UUID = UUID(), segments: [SwingVideoSegment]? = nil) throws -> SwingVideo {
        struct Fixture: Encodable {
            struct Context: Encodable {
                let golfer: String?
                let date: Date
                let angle: SwingVideoAngle?
            }
            let id: UUID
            let context: Context
            let segments: [SwingVideoSegment]
            let revision = UUID()
            let duration = 60
            let fileExtension = "mov"
            let bytes = 100
        }
        let context = Fixture.Context(golfer: golfer, date: Date(timeIntervalSince1970: added), angle: angle)
        let fixture = Fixture(id: id, context: context, segments: segments ?? [segment()])
        return try JSONDecoder().decode(SwingVideo.self, from: JSONEncoder().encode(fixture))
    }

    private func available(_ clips: [SwingVideo]) -> [Recording] {
        clips.map { Recording($0, status: .available) }
    }

    private func swing(_ video: SwingVideo) throws -> SwingComparison.Swing {
        try XCTUnwrap(.init(clip: video, segment: XCTUnwrap(video.reviewSegments.first), golfer: video.context.golfer))
    }

    func testGuestNamedGuestAndUnicodeOwnersAreNeverCombined() throws {
        let owners: [String?] = [nil, "Guest", "guest", "é", "e\u{301}"]
        let clips = try owners.map { try clip(10, golfer: $0) }
        for video in clips {
            let owner = video.context.golfer
            let library = available(clips)
            XCTAssertEqual(SwingTrends(recordings: library, golfer: owner).samples.map(\.id), [video.id])
            let current = try swing(video)
            let choices = try XCTUnwrap(SwingComparison(current: current, recordings: library, golfer: owner))
            XCTAssertTrue(choices.choices.isEmpty)
            XCTAssertNil(SwingComparison(current: current, recordings: library, golfer: "Other"))
        }
    }

    func testSuggestsOlderSameAngleShotAndAllowsOtherRangesOfCurrentClip() throws {
        let shared = UUID()
        let current = try clip(5, segments: [segment(id: shared), segment(8)])
        let shot = segment(id: shared)
        let prior = try clip(2, segments: SwingVideoSegment.marking(shot.id, in: [shot, segment(7)]))
        let other = try clip(4, angle: .downTheLine)
        let newer = try clip(6)
        let notTimed = try clip(3, segments: [segment(timed: false)])
        let unavailable = try clip(4)
        let library = available([newer, other, prior, current, notTimed]) + [Recording(unavailable, status: .unavailable)]
        let selected = try swing(current)
        let result = try XCTUnwrap(SwingComparison(current: selected, recordings: library, golfer: "Sam"))
        XCTAssertEqual(result.suggested?.clip, prior)
        XCTAssertEqual(result.suggested?.segment.id, shot.id)
        XCTAssertEqual(result.choices.filter { $0.clip == current }.map(\.number), [2])
        XCTAssertEqual(result.choices.filter(\.practice).map(\.number), [2])
        XCTAssertFalse(result.choices.contains(selected))
        XCTAssertFalse(result.choices.contains { $0.clip == unavailable })
        XCTAssertTrue(result.choices.contains { $0.clip == other })
        let noMatch = SwingComparison(current: selected, recordings: available([newer, other, current]), golfer: "Sam")
        XCTAssertNil(noMatch?.suggested)
    }

    func testMissingEditedAndDeletedSnapshotsCannotBeReused() throws {
        let original = try clip(1)
        let selected = try swing(original)
        let edited = try clip(1, id: original.id, segments: original.reviewSegments)
        for library in [[], [Recording(original, status: .unavailable)], available([edited]), available([edited, original])] {
            XCTAssertNil(SwingComparison(current: selected, recordings: library, golfer: "Sam"))
        }
        var modified = selected.segment
        modified.range = 0...4
        XCTAssertNil(SwingComparison.Swing(clip: original, segment: modified, golfer: "Sam"))
    }

    func testTrendUsesOneSavedShotPerClipAndSeparatesAnglesByAdditionDate() throws {
        let shot = segment(9, back: 0.6)
        let early = try clip(10, segments: SwingVideoSegment.marking(shot.id, in: [segment(), shot, segment(15)]))
        let late = try clip(30, segments: [segment(), segment(6, back: 1.2), segment(13, timed: false)])
        let other = try clip(20, angle: .downTheLine)
        let trends = SwingTrends(recordings: available([early, late, other]), golfer: "Sam")
        let face = trends.series(for: .faceOn)
        XCTAssertEqual(face.map(\.id), [late.id, early.id])
        XCTAssertEqual(face.map(\.swing.number), [2, 2])
        XCTAssertEqual(face.last?.swing.segment.id, shot.id)
        XCTAssertEqual(trends.practice, 2)
        XCTAssertEqual(try XCTUnwrap(trends.change(.tempo, for: .faceOn)), 2, accuracy: 1e-9)
        XCTAssertEqual(try XCTUnwrap(trends.change(.backswing, for: .faceOn)), 0.6, accuracy: 1e-9)
        XCTAssertEqual(try XCTUnwrap(trends.change(.downswing, for: .faceOn)), 0, accuracy: 1e-9)
        XCTAssertNil(trends.change(.tempo, for: .downTheLine))
        let tied = try SwingTrends(recordings: available([late, clip(30), early]), golfer: "Sam")
        XCTAssertNil(tied.change(.tempo, for: .faceOn))
    }

    func testNoReliableSamplesDoesNotSubstitutePracticeOrAnEstimate() throws {
        let pin = segment(5, timed: false)
        let practice = try clip(1, segments: SwingVideoSegment.marking(pin.id, in: [segment(), pin]))
        let library = try available([practice, clip(2, angle: nil), clip(3, segments: [])])
            + [Recording(clip(4), status: .retimed), Recording(clip(5), status: .unavailable)]
        let trends = SwingTrends(recordings: library, golfer: "Sam")
        XCTAssertTrue(trends.samples.isEmpty)
        XCTAssertNil(trends.change(.backswing, for: .faceOn))
        XCTAssertEqual(trends.practice, 1)
        XCTAssertEqual(trends.incomplete, 2)
        XCTAssertEqual(trends.retimed, 1)
        XCTAssertEqual(trends.unspecified, 1)
        XCTAssertEqual(trends.unavailable, 1)
    }

    func testPhaseAlignmentUsesAbsoluteDraftTimesAndHandlesZeroPadding() throws {
        let left = segment(4)
        let draft = SwingVideoTiming(takeaway: 4, top: 5, impact: 7, duration: 60)
        var right = segment(30)
        right.timing = SwingVideoTiming(takeaway: 30.5, top: 32, impact: 33, duration: 60)
        let timeline = SwingComparison.Timeline(current: left, timing: draft, reference: right)
        let markers = try XCTUnwrap(timeline.markers)
        let checks = [(-1.0, 4.0, 30.0), (markers.takeaway, 4, 30.5), (markers.top, 5, 32),
                      ((markers.top + markers.impact) / 2, 6, 32.5), (markers.impact, 7, 33), (2, 7, 33)]
        for (position, a, b) in checks {
            let times = timeline.times(at: position)
            XCTAssertEqual(times.current, a, accuracy: 1e-9)
            XCTAssertEqual(times.reference, b, accuracy: 1e-9)
        }
    }

    func testMissingOrOutOfRangeTimingOnlyMapsTrimFractions() {
        let left = segment(8)
        var right = segment(30)
        right.range = 30...36
        for timing in [nil, segment(1).timing] {
            let timeline = SwingComparison.Timeline(current: left, timing: timing, reference: right)
            XCTAssertNil(timeline.markers)
            XCTAssertEqual(timeline.times(at: 0.25).current, 8.75)
            XCTAssertEqual(timeline.times(at: 0.25).reference, 31.5)
        }
        right.timing = nil
        XCTAssertNil(SwingComparison.Timeline(current: left, timing: left.timing, reference: right).markers)
    }
}
