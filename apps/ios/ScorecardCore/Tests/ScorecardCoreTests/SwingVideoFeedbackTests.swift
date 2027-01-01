import XCTest
@testable import ScorecardCore

final class SwingVideoFeedbackTests: XCTestCase {
    func testOnlyRoundedDurationsAndTempoVaryWithTheSwing() throws {
        func preview(_ start: Double, _ caddie: Caddie) throws -> SwingVideoFeedback {
            let timing = try XCTUnwrap(SwingVideoTiming(takeaway: start, top: start + 0.8246,
                                                        impact: start + 1.1, duration: start + 2))
            return try XCTUnwrap(SwingVideoFeedback(timing: timing, caddie: caddie))
        }
        let first = try preview(0, .hound)
        let shifted = try preview(15.789, .hound)
        let whippet = try preview(1, .whippet)
        XCTAssertEqual(first, shifted)
        XCTAssertEqual(first.message.content, whippet.message.content)
        XCTAssertEqual(first.context, CaddiePersonality.profile(.hound).contextHeader)
        XCTAssertEqual(whippet.context, CaddiePersonality.profile(.whippet).contextHeader)
        XCTAssertEqual(first.message.role, "user")
        let lines = first.message.content.split(separator: "\n")
        XCTAssertEqual(lines.count, 4)
        XCTAssertFalse(lines[0].contains(where: \.isNumber))
        XCTAssertEqual(lines.suffix(3), ["Backswing: 0.825 s", "Downswing: 0.275 s", "Backswing:downswing: 2.99:1"])
        XCTAssertEqual([first.backswingSeconds, first.downswingSeconds, first.tempo], ["0.825", "0.275", "2.99:1"])
    }

    func testExtremeMeasurementsAreNotSentOrClamped() throws {
        for (back, down) in [(61.0, 10.0), (10, 61), (30, 0.2), (0.2, 30)] {
            let timing = try XCTUnwrap(SwingVideoTiming(takeaway: 0, top: back, impact: back + down, duration: 100))
            XCTAssertNil(SwingVideoFeedback(timing: timing, caddie: .hound))
        }
    }
}
