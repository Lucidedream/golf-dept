import XCTest
@testable import ScorecardCore

final class OpeningPolicyTests: XCTestCase {
    func testFirstActivationAndInactiveOnlyReturns() {
        var opening = OpeningPolicy.launch
        opening.activate(hasRound: false)
        XCTAssertEqual(opening, .playing)
        opening = .finished
        opening.activate(hasRound: false, at: .now + .seconds(600))
        XCTAssertEqual(opening, .finished)
    }

    func testBackgroundThroughInactiveIsConsumedOnceAtActivation() {
        let start = ContinuousClock.now
        for seconds in [299, 300, 301] {
            var opening = OpeningPolicy.finished
            opening.enterBackground(at: start)
            // A second background notification before activation must not reset the clock.
            opening.enterBackground(at: start + .seconds(10))
            opening.activate(hasRound: false, at: start + .seconds(seconds))
            XCTAssertEqual(opening, seconds >= 300 ? .playing : .finished)
            opening = .finished
            opening.activate(hasRound: false, at: start + .seconds(600))
            XCTAssertEqual(opening, .finished)
        }
    }

    func testRoundSuppressesAndConsumesLaunchAndLongReturn() {
        let start = ContinuousClock.now
        var opening = OpeningPolicy.launch
        opening.activate(hasRound: true)
        XCTAssertEqual(opening, .finished)
        opening.enterBackground(at: start)
        opening.activate(hasRound: true, at: start + .seconds(300))
        XCTAssertEqual(opening, .finished)
        opening.activate(hasRound: false, at: start + .seconds(301))
        XCTAssertEqual(opening, .finished)
    }

    func testBackgroundInterruptsPlaybackAndFade() {
        let start = ContinuousClock.now
        for phase in [OpeningPolicy.playing, .fading] {
            var opening = phase
            opening.enterBackground(at: start)
            opening.activate(hasRound: false, at: start + .seconds(1))
            XCTAssertEqual(opening, .finished)
            opening = phase
            opening.enterBackground(at: start)
            opening.activate(hasRound: false, at: start + .seconds(300))
            XCTAssertEqual(opening, .playing)
        }
    }
}
