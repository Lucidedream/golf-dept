import Foundation
import XCTest
@testable import ScorecardCore

final class CaddieRoundReviewTests: XCTestCase {
    private func entry(day: Int, holes: Int = 9, filename: String? = nil) -> ArchivedRoundEntry {
        var card = round(holes: holes)
        card.dateYmd = GolfDateCodec.encode(year: 2025, month: 1, day: day)!
        return .init(filename: filename ?? "synthetic-\(day)-\(holes).json", round: card)
    }

    func testComparisonExcludesReviewedSameDayLaterUndatedMixedLengthPartialAndOtherGolfers() throws {
        let selected = entry(day: 10)
        var partial = entry(day: 3).round
        partial.players[1].score = GolfPlayerScore(holeCount: 9)
        partial.players[1].score.in100[0] = 4
        var undated = entry(day: 4).round
        undated.dateYmd = 0
        var malformed = entry(day: 5).round
        malformed.players[1].score.putts = []
        let earlier = entry(day: 2)
        let history = PlayerHistoryGroup(name: selected.round.players[1].name, rounds: [
            (selected, 1), (entry(day: 1, filename: selected.filename), 1),
            (earlier, 1), (earlier, 1), (earlier, 0), (entry(day: 10), 1),
            (entry(day: 11), 1), (entry(day: 1, holes: 18), 1),
            (.init(filename: "partial", round: partial), 1), (.init(filename: "undated", round: undated), 1),
            (.init(filename: "malformed", round: malformed), 1)
        ])
        let comparison = try XCTUnwrap(CaddieRoundComparison(entry: selected, slot: 1, history: history))
        XCTAssertEqual(comparison.baselineCards, 1)
        XCTAssertTrue(comparison.isSmallSample)
        XCTAssertEqual(comparison.metrics.first?.baselineCount, 9)
        XCTAssertEqual(comparison.metrics.first?.delta, 0)
        for value in ["Selected private golfer", "Other private golfer", "Private review course",
                      "synthetic", "2025", "private-transient-id"] {
            XCTAssertFalse(comparison.summary.contains(value))
        }
        undated = selected.round
        undated.dateYmd = 0
        let noDate = try XCTUnwrap(CaddieRoundComparison(entry: .init(filename: "undated", round: undated),
                                                       slot: 1, history: history))
        XCTAssertFalse(noDate.hasReliableDate)
        XCTAssertEqual(noDate.baselineCards, 0)
        XCTAssertTrue(noDate.metrics.allSatisfy { $0.baseline == nil && $0.delta == nil })
    }

    func testComparisonBoundaryMathUsesPerHoleRatesAndOnlyValidPuttingAndFairwayDenominators() throws {
        let prior = entry(day: 1)
        var card = entry(day: 2).round
        card.players[1].score = GolfPlayerScore(holeCount: 9)
        card.players[1].score.in100[0] = 3
        card.players[1].score.putts[0] = 1
        card.players[1].score.out100[0] = 1
        card.players[1].score.fairways[0] = .hit
        card.players[1].score.in100[1] = 1
        card.players[1].score.putts[1] = 2
        card.players[1].score.penalties[1] = [.init(field: .out100, kind: .ob)]
        card.players[1].score.in100[2] = 4
        let comparison = try XCTUnwrap(CaddieRoundComparison(entry: .init(filename: "partial", round: card), slot: 1,
            history: .init(name: card.players[1].name, rounds: [(prior, 1)])))
        XCTAssertEqual(comparison.scoredHoles, 3)
        let metrics = Dictionary(uniqueKeysWithValues: comparison.metrics.map { ($0.kind, $0) })
        XCTAssertEqual(try XCTUnwrap(metrics[.gross]?.selected), 11.0 / 3, accuracy: 0.00001)
        XCTAssertEqual(try XCTUnwrap(metrics[.penalties]?.selected), 2.0 / 3, accuracy: 0.00001)
        XCTAssertEqual(metrics[.putts]?.selectedCount, 1)
        XCTAssertEqual(metrics[.putts]?.delta, -1)
        XCTAssertEqual(metrics[.fir]?.selectedCount, 1)
        XCTAssertNil(metrics[.fir]?.baseline)
        XCTAssertEqual(metrics[.gir]?.selectedCount, 1)
        XCTAssertEqual(metrics[.gir]?.selected, 0)
        XCTAssertTrue(comparison.summary.contains("partial"))
    }

    func testComparisonConsentBudgetAndIndependentMemoryForBothCaddies() throws {
        let selected = entry(day: 10, holes: 18)
        let history = PlayerHistoryGroup(name: selected.round.players[1].name,
                                        rounds: (1...5).map { (entry(day: $0, holes: 18), 1) })
        let comparison = try XCTUnwrap(CaddieRoundComparison(entry: selected, slot: 1, history: history))
        XCTAssertFalse(comparison.isSmallSample)
        let review = try XCTUnwrap(CaddieRoundReview(round: selected.round, slot: 1))
        var memory = CaddieMemory()
        for kind in ["iron", "wood", "hybrid"] {
            for number in 1...9 { memory.learn("My \(number)-\(kind) carries \(100 + number * 10) yards.") }
        }
        for caddie in Caddie.allCases {
            XCTAssertEqual(review.context(caddie: caddie, memory: nil),
                           review.context(caddie: caddie, memory: nil, comparison: comparison))
            for consentedMemory in [nil, memory] {
                let context = review.context(caddie: caddie, memory: consentedMemory,
                                             comparison: comparison, shareComparison: true)
                XCTAssertTrue(context.contains(comparison.summary), context)
                XCTAssertLessThanOrEqual(context.unicodeScalars.count, 2000)
                XCTAssertEqual(context.contains(memory.onlineSummary), consentedMemory != nil)
            }
        }
    }

    func testX4ComparisonRebuildsAfterArchiveEditAndDeletion() throws {
        let root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: root) }
        let store = GolfLocalStore(rootURL: root)
        let earlier = try store.syncFromQR(GolfQrCodec.encodeFormat2(entry(day: 1).round), themeID: "augusta").entry
        let selected = try store.syncFromQR(GolfQrCodec.encodeFormat2(entry(day: 10).round), themeID: "augusta").entry
        func comparison() throws -> CaddieRoundComparison {
            let group = store.playerHistoryGroups(archived: store.listArchivedRounds())
                .first { $0.name == selected.round.players[1].name }
            return try XCTUnwrap(CaddieRoundComparison(entry: selected, slot: 1, history: group))
        }
        XCTAssertEqual(try comparison().baselineCards, 1)
        var edited = earlier.round
        edited.players[1].score.in100[0] += 9
        try GolfJsonCodec.encodeRoundV6(edited).write(to: store.roundsDirectory.appendingPathComponent(earlier.filename))
        XCTAssertEqual(try comparison().metrics[0].delta, -1)
        try FileManager.default.removeItem(at: store.roundsDirectory.appendingPathComponent(earlier.filename))
        XCTAssertEqual(try comparison().baselineCards, 0)
        XCTAssertNil(try comparison().metrics[0].delta)
    }

    func testComparisonAnswersStayLocalAfterDeclineRetryAndArchiveChanges() throws {
        let scope = ParChat.Scope(golfer: "Synthetic", reviewID: "card")
        var chat = try XCTUnwrap(ParChat(question: "Review", scope: scope))
        XCTAssertTrue(chat.answer("Aggregate comparison answer", turnID: chat.turns[0].id,
                                  endpoint: "https://example.test", reviewComparison: true))
        XCTAssertTrue(chat.onlineHistory(in: scope, endpoint: "https://example.test").isEmpty)
        XCTAssertTrue(chat.onlineHistory(in: scope, endpoint: "https://example.test", reviewComparison: true).isEmpty)
        let restored = try JSONDecoder().decode(ParChat.self, from: JSONEncoder().encode(chat))
        XCTAssertEqual(restored.turns.first?.answer, "Aggregate comparison answer")
        XCTAssertTrue(restored.onlineHistory(in: scope, endpoint: "https://example.test").isEmpty)
    }

    func testComparisonFutureDateAndUnknownParCannotProduceSpuriousBaselinesOrRates() throws {
        var selected = entry(day: 10).round
        let history = PlayerHistoryGroup(name: selected.players[1].name, rounds: [(entry(day: 1), 1)])
        let earlierToday = GolfDateCodec.encode(year: 2025, month: 1, day: 5)!
        let future = try XCTUnwrap(CaddieRoundComparison(entry: .init(filename: "future", round: selected),
                                                        slot: 1, history: history, today: earlierToday))
        XCTAssertFalse(future.hasReliableDate)
        XCTAssertEqual(future.baselineCards, 0)
        selected.par = Array(repeating: 0, count: 9)
        selected.players[1].score.putts = Array(repeating: 0, count: 9)
        let unknown = try XCTUnwrap(CaddieRoundComparison(entry: .init(filename: "unknown", round: selected),
                                                         slot: 1, history: history))
        for metric in unknown.metrics where [.putts, .fir, .gir].contains(metric.kind) {
            XCTAssertEqual(metric.selectedCount, 0)
            XCTAssertNil(metric.selected)
            XCTAssertNil(metric.delta)
        }
        selected.players[1].score.in100[0] = -1
        XCTAssertNil(CaddieRoundComparison(entry: .init(filename: "invalid", round: selected), slot: 1, history: history))
        XCTAssertNil(CaddieRoundReview(round: selected, slot: 1))
    }

    private func round(holes: Int = 9) -> GolfRound {
        var round = GolfRound(id: "private-transient-id", courseName: "Private review course",
                              holeCount: holes, nines: holes == 9 ? [2, GolfLimits.noNine] : [1, 0],
                              par: Array(repeating: 4, count: holes), filename: "private-card.json")
        round.players[0] = GolfPlayer(name: "Other private golfer", tee: "Other private tee", holeCount: holes)
        round.players[1] = GolfPlayer(name: "Selected private golfer", tee: "Selected private tee", holeCount: holes)
        for hole in 0..<holes {
            round.players[0].score.in100[hole] = 18
            GolfRules.seedHoleAtPar(&round.players[1].score, hole: hole, par: 4)
        }
        return round
    }

    func testSelectedNineHoleCardUsesPenaltyCostsAndValidStatDenominatorsWithoutIdentifiers() throws {
        var round = round()
        round.par[0] = 3
        round.players[1].score.out100[0] = 1
        round.players[1].score.fairways[0] = .hit
        round.players[1].score.in100[1] = 3
        round.players[1].score.putts[1] = 3
        round.players[1].score.fairways[1] = .hit
        round.players[1].score.fairways[2] = .missed
        round.players[1].score.penalties[2] = [.init(field: .out100, kind: .hazard),
                                              .init(field: .out100, kind: .ob)]
        let review = try XCTUnwrap(CaddieRoundReview(round: round, slot: 1))
        let context = review.context(caddie: .hound, memory: nil)
        for fact in ["Complete scorecard: 9/9 holes scored; 39 gross; 19 recorded putts.",
                     "Relative to par on 9/9 scored holes with known par: 4 over.",
                     "penalties on scored holes: 3 strokes (1 hazard events, 1 OB events)",
                     "FIR: 1/2 recorded answers across 8 scored holes",
                     "GIR: 8/9", "Three-putts or worse: 1 scored holes; course holes 20",
                     "hole 21: 7 gross (+3)", "hole 20: 5 gross (+1)", "Par or better: 7/9",
                     "First scheduled nine, course holes 19-27: 9/9 holes scored, 39 gross, 19 recorded putts."] {
            XCTAssertTrue(context.contains(fact), fact + "\n" + context)
        }
        for privateValue in [round.id, round.courseName, round.filename!, "Other private", "Selected private"] {
            XCTAssertFalse(context.contains(privateValue), privateValue)
            XCTAssertFalse(review.question.contains(privateValue), privateValue)
        }
        round.players[0].score.in100[0] += 20
        XCTAssertEqual(context, try XCTUnwrap(CaddieRoundReview(round: round, slot: 1))
            .context(caddie: .hound, memory: nil))
        XCTAssertNotEqual(context, try XCTUnwrap(CaddieRoundReview(round: round, slot: 0))
            .context(caddie: .hound, memory: nil))
    }

    func testEighteenHoleReviewUsesScheduledSplitsAndActualCourseHoleNumbers() throws {
        var round = round(holes: 18)
        round.players[1].score.in100[0] = 5
        round.players[1].score.in100[17] = 1
        round.players[1].score.putts[17] = 1
        let review = try XCTUnwrap(CaddieRoundReview(round: round, slot: 1))
        let context = review.context(caddie: .whippet, memory: nil)
        XCTAssertTrue(context.contains("Complete scorecard: 18/18 holes scored; 74 gross; 35 recorded putts."))
        XCTAssertTrue(context.contains("hole 10: 7 gross (+3)"))
        XCTAssertTrue(context.contains("First scheduled nine, course holes 10-18: 9/9 holes scored, 39 gross, 18 recorded putts."))
        XCTAssertTrue(context.contains("Second scheduled nine, course holes 1-9: 9/9 holes scored, 35 gross, 17 recorded putts."))
        XCTAssertTrue(context.contains("FIR unavailable: 0 recorded answers across 18"))
        XCTAssertLessThanOrEqual(context.unicodeScalars.count, 2000)
    }

    func testPartialUnknownStatsAreNotPromotedToACompleteRoundOrMissingAnswersToMisses() throws {
        var round = round(holes: 18)
        round.par = Array(repeating: 0, count: 18)
        round.par[0] = 4
        round.players[1].score = GolfPlayerScore(holeCount: 18)
        round.players[1].score.in100[0] = 3
        round.players[1].score.putts[0] = 1
        round.players[1].score.in100[5] = 4
        round.players[1].score.penalties[17] = [.init(field: .out100, kind: .ob)]
        let context = try XCTUnwrap(CaddieRoundReview(round: round, slot: 1))
            .context(caddie: .hound, memory: nil)
        XCTAssertTrue(context.contains("Partial scorecard: 2/18 holes scored; 7 gross; 1 recorded putts."))
        XCTAssertTrue(context.contains("Relative to par on 1/2 scored holes with known par: 1 under."))
        XCTAssertTrue(context.contains("penalties on scored holes: 0 strokes"))
        XCTAssertTrue(context.contains("FIR unavailable: 0 recorded answers across 1"))
        XCTAssertTrue(context.contains("GIR: 1/1"))
        XCTAssertTrue(context.contains("Missing fairway answers are not misses."))
        XCTAssertFalse(context.contains("Complete scorecard"))
        round.par[0] = 0
        let unknown = try XCTUnwrap(CaddieRoundReview(round: round, slot: 1))
            .context(caddie: .hound, memory: nil)
        XCTAssertTrue(unknown.contains("Relative to par unavailable"))
        XCTAssertTrue(unknown.contains("GIR unavailable"))
        XCTAssertFalse(unknown.contains("over par"))
    }

    func testReviewRejectsEmptyDisabledAndMalformedSelectedSlots() {
        var round = round()
        XCTAssertNil(CaddieRoundReview(round: round, slot: -1))
        XCTAssertNil(CaddieRoundReview(round: round, slot: 3))
        round.players[1].score = GolfPlayerScore(holeCount: 9)
        XCTAssertNil(CaddieRoundReview(round: round, slot: 1))
        round.players[1].score.in100[0] = 4
        round.players[1].score.putts = []
        XCTAssertNil(CaddieRoundReview(round: round, slot: 1))
    }

    func testReviewKeepsPersonaAndExplicitMemoryWithinBudgetWithoutLeakingLocalKey() throws {
        let round = round(holes: 18)
        let entry = ArchivedRoundEntry(filename: "private-card.json", round: round)
        let key = CaddieRoundReview.reviewID(for: entry, slot: 1)
        let review = try XCTUnwrap(CaddieRoundReview(round: round, slot: 1))
        var memory = CaddieMemory()
        for kind in ["iron", "wood", "hybrid"] {
            for number in 1...9 { memory.learn("My \(number)-\(kind) carries \(100 + number * 10) yards.") }
        }
        memory.learn("My usual miss is right. My goal is to break 90.")
        for caddie in Caddie.allCases {
            let without = review.context(caddie: caddie, memory: nil)
            XCTAssertFalse(without.contains("Remembered golf"))
            XCTAssertFalse(without.contains("1-iron="))
            let context = review.context(caddie: caddie, memory: memory)
            XCTAssertTrue(context.hasPrefix(CaddiePersonality.profile(caddie).contextHeader + "\n"))
            XCTAssertTrue(context.contains(memory.onlineSummary))
            XCTAssertTrue(context.contains("Complete scorecard: 18/18"))
            XCTAssertLessThanOrEqual(context.unicodeScalars.count, 2000)
            XCTAssertFalse(context.contains(key))
            XCTAssertFalse(context.contains(entry.filename))
            XCTAssertEqual(review.context(caddie: caddie, memory: nil), without)
        }
    }

    func testQRSyncAndLocalReloadPreserveFactsAndStablePerCardRevision() throws {
        let root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: root) }
        let original = round(holes: 18)
        let store = GolfLocalStore(rootURL: root)
        let entry = try store.syncFromQR(GolfQrCodec.encodeFormat2(original), themeID: "augusta").entry
        let restored = try XCTUnwrap(GolfLocalStore(rootURL: root).listArchivedRounds().first)
        let context = try XCTUnwrap(CaddieRoundReview(round: original, slot: 1)).context(caddie: .hound, memory: nil)
        XCTAssertEqual(context, try XCTUnwrap(CaddieRoundReview(round: restored.round, slot: 1))
            .context(caddie: .hound, memory: nil))
        let key = CaddieRoundReview.reviewID(for: entry, slot: 1)
        XCTAssertEqual(key, CaddieRoundReview.reviewID(for: restored, slot: 1))
        var reloaded = restored.round
        reloaded.id = UUID().uuidString
        reloaded.currentHole = 5
        reloaded.currentPlayer = 0
        XCTAssertEqual(key, CaddieRoundReview.reviewID(for: .init(filename: entry.filename, round: reloaded), slot: 1))
        XCTAssertNotEqual(key, CaddieRoundReview.reviewID(for: entry, slot: 0))
        XCTAssertNotEqual(key, CaddieRoundReview.reviewID(for: .init(filename: "another-card.json", round: original), slot: 1))
        reloaded.players[1].score.in100[0] += 1
        XCTAssertNotEqual(key, CaddieRoundReview.reviewID(for: .init(filename: entry.filename, round: reloaded), slot: 1))
    }
}
