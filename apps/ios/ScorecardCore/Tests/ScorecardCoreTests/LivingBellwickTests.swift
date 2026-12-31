import Foundation
import XCTest
@testable import ScorecardCore

final class LivingBellwickTests: XCTestCase {
    func testGreenPlaybackMatchesTheScoredPutts() throws {
        let shot = Pendulum.swing(route: .direct, carry: 144, wind: 0, grounds: LivingBellwick().layout(17))
        var member = Pendulum.Visit(shot: shot)
        let strokes = member.finish(putting: 50)
        XCTAssertEqual(strokes.map(\.distance), [18, 3])
        XCTAssertEqual(strokes.map(\.roll), [15, 3])
        XCTAssertEqual(strokes.map(\.remaining), [3, 0])
        XCTAssertEqual(member.strokes, 1 + strokes.count)
        XCTAssertTrue(member.finish(putting: 50).isEmpty)

        var customer = Pendulum.Visit(shot: shot)
        let long = try XCTUnwrap(customer.putt(feet: 23))
        XCTAssertGreaterThan(long.roll, long.distance)
        XCTAssertEqual(long.remaining, 5)
        let tapIn = try XCTUnwrap(customer.putt(feet: 4))
        XCTAssertEqual(tapIn.distance, long.remaining)
        XCTAssertEqual(tapIn.remaining, 0)
        XCTAssertTrue(customer.finished)
        XCTAssertNil(customer.putt(feet: 1))
    }

    func testCrescentPracticeRespondsToCourseCare() {
        var game = LivingBellwick()
        func practice(_ member: BellwickMember) -> Pendulum.Shot {
            Pendulum.practiceShot(for: member, grounds: game.layout(17), wind: -7, drift: 2)
        }
        let first = practice(.whippet)
        let low = practice(.hound)
        XCTAssertTrue(first.bunker)
        XCTAssertFalse(low.bunker)
        game.prepare(17, rolled: true, raked: true, pin: .front)
        XCTAssertEqual(practice(.whippet).yards, first.yards)
        XCTAssertLessThan(practice(.whippet).feet, first.feet)
        XCTAssertLessThan(practice(.hound).feet, low.feet)
    }

    func testDayRotatesGroupsRewardsAndRoomVisits() {
        var game = LivingBellwick()
        var seen = Set<BellwickMember>()
        game.upgrade(.puttingGreen, .capacity)
        game.upgrade(.lounge, .quality)
        XCTAssertEqual(game.facility(.lounge).quality, 1)
        let putting = game.resident(.hound).putting
        let dues = game.ledger.dues
        for day in 1...3 {
            XCTAssertEqual(game.day, day)
            seen.formUnion(game.visitors)
            for phase in LivingBellwick.Phase.allCases {
                XCTAssertEqual(game.phase, phase)
                game.advance(season: .summer)
            }
            XCTAssertTrue(game.visitors.allSatisfy { !game.resident($0).inForm })
        }
        XCTAssertEqual(seen, Set(BellwickMember.allCases))
        XCTAssertGreaterThan(game.ledger.dues, dues)
        XCTAssertGreaterThan(game.resident(.hound).putting, putting)
        XCTAssertEqual(game.facility(.puttingGreen).visits, 9)
        XCTAssertEqual(game.facility(.lounge).visits, 6)
    }

    func testScenicSlotsAndWishesRequireTheRightHomeHole() throws {
        var game = LivingBellwick()
        for _ in 0..<4 { _ = game.coach(.hound, route: .running, season: .summer) }
        let wish = try XCTUnwrap(game.resident(.hound).wish)
        game.place(wish, at: 17)
        game.grantWish(.hound)
        XCTAssertEqual(game.resident(.hound).standing, 0)
        game.place(wish, at: 9)
        game.grantWish(.hound)
        game.grantWish(.hound)
        XCTAssertEqual(game.resident(.hound).standing, 1)
        game.place(.heather, at: 17)
        game.place(.bell, at: 17)
        XCTAssertTrue(game.layout(17).paired)
        let before = game.ledger
        game.place(.bell, at: 17)
        XCTAssertEqual(game.ledger, before)
        game.place(.pines, at: 17)
        XCTAssertFalse(game.layout(17).paired)
        XCTAssertFalse(game.layout(17).has(.heather))
    }

    func testPendulumRoutesWindRecoveryAndPutting() {
        var game = LivingBellwick()
        XCTAssertEqual(Pendulum.preferredRoute(for: .hound, wind: 6), .running)
        XCTAssertEqual(Pendulum.preferredRoute(for: .whippet, wind: -6), .direct)
        func swing(_ route: Pendulum.Route, _ yards: Int) -> Pendulum.Shot {
            Pendulum.swing(route: route, carry: yards, wind: -4, grounds: game.layout(17))
        }
        XCTAssertTrue(swing(.direct, 144).bunker)
        XCTAssertFalse(swing(.direct, 145).bunker)
        XCTAssertEqual(swing(.running, 130).miss, -4)
        game.prepare(17, rolled: true, raked: true, pin: .front)
        XCTAssertEqual(swing(.running, 130).miss, 0)
        var visit = Pendulum.Visit(shot: swing(.direct, 144))
        XCTAssertEqual(visit.strokes, 2)
        XCTAssertEqual(visit.remaining, 6)
        visit.putt(feet: 9)
        XCTAssertEqual(visit.remaining, 3)
        visit.putt(feet: 3)
        visit.putt(feet: 1)
        XCTAssertTrue(visit.finished)
        XCTAssertEqual(visit.strokes, 4)
        game.prepare(17, rolled: true, raked: true, pin: .back)
        XCTAssertEqual(swing(.running, 130).miss, -8)
    }

    func testPrivateSaveRestoresProgressAndRejectsBadData() throws {
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: folder) }
        let store = BellwickStore(support: folder)
        var game = try store.load()
        var identity = game.identity
        identity.name = "  Salt Bay  "
        identity.emblem = .crest
        game.rename(identity)
        game.advance(season: .frost)
        game.place(.pines, at: 3)
        try store.save(game)
        XCTAssertEqual(try store.load(), game)
        XCTAssertEqual(game.identity.name, "Salt Bay")
        XCTAssertEqual(try FileManager.default.contentsOfDirectory(atPath: folder.path), ["bellwick-living.json"])
        try Data("{}".utf8).write(to: folder.appendingPathComponent("bellwick-living.json"))
        XCTAssertThrowsError(try store.load())
    }

    func testCrosswindCompensationAndCoaching() {
        var game = LivingBellwick()
        let ground = game.layout(17)
        let drift = game.crosswind(in: .theOpen)
        let miss = Pendulum.swing(route: .direct, carry: 150, wind: 0, grounds: ground, crosswind: drift)
        let saved = Pendulum.swing(route: .direct, carry: 150, wind: 0, grounds: ground, aim: -drift, crosswind: drift)
        XCTAssertGreaterThan(miss.feet, saved.feet)
        var visitor = Pendulum.Visit(shot: saved)
        visitor.finish(putting: 50)
        XCTAssertEqual(visitor.strokes, 2)
        let before = game.resident(.whippet)
        _ = game.coach(.whippet, route: .direct, season: .theOpen)
        XCTAssertGreaterThan(game.resident(.whippet).carry, before.carry)
        XCTAssertEqual(game.resident(.whippet).control, before.control)
    }
}
