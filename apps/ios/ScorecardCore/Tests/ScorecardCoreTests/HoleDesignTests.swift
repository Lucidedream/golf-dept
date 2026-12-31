import Foundation
import XCTest
@testable import ScorecardCore

final class HoleDesignTests: XCTestCase {
    private func painted(_ tile: HoleDesign.Tile, _ spots: [(Int, Int)], on hole: HoleDesign = HoleDesign()) -> HoleDesign {
        var hole = hole
        for (column, row) in spots { XCTAssertTrue(hole.paint(tile, at: HoleDesign.Spot(column, row))) }
        return hole
    }

    private var island: HoleDesign {
        painted(.pond, [(3, 1), (4, 1), (5, 1), (2, 2), (2, 3), (2, 4), (6, 2), (6, 3), (6, 4), (3, 5), (4, 5), (5, 5)])
    }

    private var avenue: HoleDesign { painted(.pine, (6...10).flatMap { [(1, $0), (7, $0)] }) }

    private func golfer(_ member: BellwickMember) -> HoleDesign.Golfer {
        let player = LivingBellwick().resident(member)
        return .init(carry: player.carry, control: player.control, putting: player.putting)
    }

    func testStartingHoleAndEditingRules() {
        let start = HoleDesign()
        XCTAssertTrue(start.valid)
        XCTAssertEqual([start.par, start.yards, start.fee, start.upkeep], [4, 330, 1, 5])
        XCTAssertEqual(start.combos, [])

        var plan = start
        XCTAssertFalse(plan.paint(.pond, at: plan.tee))
        XCTAssertFalse(plan.paint(.pond, at: plan.cup))
        XCTAssertFalse(plan.paint(.pond, at: HoleDesign.Spot(9, 0)))
        XCTAssertFalse(plan.moveCup(to: HoleDesign.Spot(0, 0)))
        XCTAssertFalse(plan.moveTee(to: HoleDesign.Spot(4, 5)))
        XCTAssertEqual(plan, start)

        XCTAssertTrue(plan.paint(.pond, at: HoleDesign.Spot(0, 0)))
        XCTAssertTrue(plan.moveTee(to: HoleDesign.Spot(4, 9)))
        XCTAssertEqual(plan.par, 3)
        XCTAssertEqual(plan.cost(from: start), 5 + 4)
        XCTAssertTrue(plan.paint(.rough, at: HoleDesign.Spot(0, 0)))
        XCTAssertEqual(plan.cost(from: start), 4)
        XCTAssertTrue(plan.valid)
    }

    func testFeaturesCombine() {
        XCTAssertEqual(island.combos, [.islandGreen])
        XCTAssertEqual(avenue.combos, [.pineAvenue])
        XCTAssertGreaterThan(island.difficulty, HoleDesign().difficulty)
        XCTAssertGreaterThan(avenue.scenery, HoleDesign().scenery)

        let sand = painted(.bunker, [(2, 1), (2, 2), (2, 3)])
        XCTAssertEqual(sand.combos, [])
        let dune = painted(.bunker, [(2, 4)], on: sand)
        XCTAssertEqual(dune.combos, [.greatDune])
        XCTAssertEqual(painted(.heather, [(1, 1), (1, 2), (1, 3)], on: dune).combos, [.greatDune, .heatherDunes])
    }

    func testEveryStrokeLeadsToTheScore() throws {
        for hole in [HoleDesign(), island, avenue] {
            for member in BellwickMember.allCases {
                for seed in UInt64(1)...40 {
                    let visit = hole.play(golfer(member), seed: seed)
                    XCTAssertEqual(visit, hole.play(golfer(member), seed: seed))
                    XCTAssertTrue((2...hole.par * 2).contains(visit.score))
                    var ball = hole.tee.center
                    for stroke in visit.strokes {
                        XCTAssertEqual(stroke.from, ball)
                        if stroke.kind != .splash { ball = stroke.to }
                    }
                    if visit.holed { XCTAssertEqual(try XCTUnwrap(visit.strokes.last).to, hole.cup.center) }
                }
            }
        }
    }

    func testWaterCostsStrokesAndAnUnplayableHoleEndsAtDoublePar() {
        func total(_ hole: HoleDesign) -> Int {
            BellwickMember.allCases.reduce(0) { sum, member in
                sum + (1...200).reduce(0) { $0 + hole.play(golfer(member), seed: UInt64($1 * 100 + member.hole)).score }
            }
        }
        XCTAssertGreaterThan(total(island), total(HoleDesign()))

        let sea = painted(.pond, (5...13).flatMap { row in (0..<HoleDesign.columns).map { ($0, row) } })
        let visit = sea.play(golfer(.par), seed: 1)
        XCTAssertFalse(visit.holed)
        XCTAssertEqual(visit.score, 8)
        XCTAssertEqual(HoleDesign.hearts(for: sea.enjoyment(of: golfer(.par), visit: visit)), 0)
    }

    func testPlansAreFreeUntilBuiltAndOneGroupPaysEachDay() throws {
        var game = LivingBellwick()
        let dues = game.ledger.dues
        game.sketch(avenue)
        XCTAssertEqual(game.ledger.dues, dues)
        XCTAssertEqual(game.workshop.built, HoleDesign())
        XCTAssertEqual(game.workshop.cost, 30)
        let before = game
        _ = game.tryPlan(.hound, attempt: 1)
        XCTAssertEqual(game, before)

        XCTAssertTrue(game.buildPlan())
        XCTAssertFalse(game.buildPlan())
        XCTAssertEqual(game.ledger.dues, dues - 30)
        XCTAssertEqual(game.workshop.built, avenue)
        game.sketch(island)
        XCTAssertFalse(game.buildPlan(), "The island costs more than the club has left")

        let ledger = game.ledger
        let outing = try XCTUnwrap(game.host())
        XCTAssertEqual(outing.guests.map(\.member), game.visitors)
        XCTAssertEqual(outing.upkeep, avenue.upkeep)
        XCTAssertEqual(game.ledger.dues, max(0, ledger.dues + outing.fees - outing.upkeep))
        XCTAssertEqual(game.ledger.goodwill, ledger.goodwill + outing.goodwill)
        XCTAssertNil(game.host())
        for _ in LivingBellwick.Phase.allCases { game.advance(season: .summer) }
        XCTAssertTrue(game.canHost)
    }

    func testUnhappyGuestsAreRefunded() {
        let visit = HoleDesign().play(golfer(.par), seed: 1)
        let outing = LivingBellwick.Outing(guests: [
            .init(member: .par, visit: visit, enjoyment: 10), .init(member: .hound, visit: visit, enjoyment: 60)
        ], fee: 4, upkeep: 5)
        XCTAssertEqual(outing.fees, 4)
        XCTAssertEqual(outing.goodwill, 2)
    }

    func testEstatesSavedBeforeTheWorkshopStillLoad() throws {
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: folder) }
        let store = BellwickStore(support: folder)
        var game = LivingBellwick()
        try store.save(game)
        let file = folder.appendingPathComponent("bellwick-living.json")
        XCTAssertFalse(String(decoding: try Data(contentsOf: file), as: UTF8.self).contains("drawingBoard"))
        XCTAssertEqual(try store.load().workshop, LivingBellwick.Workshop())

        game.sketch(island)
        _ = game.host()
        try store.save(game)
        XCTAssertEqual(try store.load(), game)
    }
}
