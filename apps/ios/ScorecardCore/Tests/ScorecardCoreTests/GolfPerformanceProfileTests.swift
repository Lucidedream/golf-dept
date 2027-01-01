import Foundation
import XCTest
@testable import ScorecardCore

final class GolfPerformanceProfileTests: XCTestCase {
    private struct Fixture {
        var filename: String
        var round: GolfRound
        var entry: ArchivedRoundEntry { ArchivedRoundEntry(filename: filename, round: round) }
    }

    private let golfer = "Selected fixture"
    private var today: UInt16 { GolfDateCodec.encode(year: 2026, month: 12, day: 30)! }

    private func card(day: Int, holes: Int = 18, adjustment: Int = 0, played: Int? = nil) -> Fixture {
        var round = GolfRound(id: "local-private-id-\(day)", courseName: "Synthetic private course",
                              holeCount: holes, nines: holes == 18 ? [1, 0] : [2, GolfLimits.noNine],
                              par: Array(repeating: 4, count: holes))
        round.dateYmd = GolfDateCodec.encode(year: 2025, month: 1, day: day)!
        round.players[0] = GolfPlayer(name: "Other synthetic golfer", tee: "Other private tee", holeCount: holes)
        round.players[1] = GolfPlayer(name: golfer, tee: "Selected private tee",
                                      yards: Array(repeating: 350, count: holes), holeCount: holes)
        for hole in 0..<(played ?? holes) {
            GolfRules.seedHoleAtPar(&round.players[1].score, hole: hole, par: 4)
            round.players[0].score.in100[hole] = 99
        }
        round.players[1].score.in100[0] += adjustment
        round.players[1].score.fairways[0] = .hit
        return Fixture(filename: "local-private-card-\(day).json", round: round)
    }

    private func group(_ entries: [Fixture]) -> PlayerHistoryGroup {
        PlayerHistoryGroup(name: golfer, rounds: entries.map { ($0.entry, 1) })
    }

    private func entries() -> [Fixture] {
        (1...21).map { card(day: $0, adjustment: 22 - $0) } +
            [card(day: 22, holes: 9), card(day: 23, holes: 9, adjustment: 9), card(day: 24, played: 3)]
    }

    func testFormUsesActualSamplesOfLatestLengthAndExcludesUnreliableDatesFromRecentWindows() {
        var undated = card(day: 1, holes: 9)
        undated.round.dateYmd = 0
        var future = card(day: 2, holes: 9)
        future.round.dateYmd = today + 1
        var cards = [undated, future, card(day: 3)] + (4...7).map { card(day: $0, holes: 9) }
        let limited = GolfPerformanceProfile(history: group(cards), today: today)
        XCTAssertEqual(limited.latestHoleCount, 9)
        XCTAssertEqual(limited.defaultFormWindow, .lifetime)
        XCTAssertEqual(limited.recentForm(window: .lifetime, holes: 9).totals.cards, 6)
        XCTAssertEqual(limited.recentForm(window: .last10, holes: 9).scores.count, 4)
        cards.append(card(day: 8, holes: 9, played: 3))
        let profile = GolfPerformanceProfile(history: group(cards), today: today)
        XCTAssertEqual(profile.defaultFormWindow, .last5)
        let form = profile.recentForm(window: .last5, holes: 9)
        XCTAssertEqual(form.totals.cards, 5)
        XCTAssertEqual(form.totals.holes, 39)
        XCTAssertEqual(form.scores.count, 4)
        XCTAssertEqual(form.scores.average, 36)
        XCTAssertNil(form.grossChange)
        XCTAssertNil(form.puttingChange)
    }

    func testFormDeltasRequireTwoOrderedComparableWindowsAndValidCounters() {
        let cards = (1...11).map { day in
            var item = card(day: day, holes: 9, adjustment: day > 6 ? 0 : 2)
            item.round.players[1].score.fairways = Array(repeating: day > 6 ? .hit : .missed, count: 9)
            item.round.players[1].score.putts = Array(repeating: day > 6 ? 1 : 2, count: 9)
            return item
        }
        func form(_ entries: [Fixture], _ window: GolfPerformanceProfile.FormWindow = .last5)
            -> GolfPerformanceProfile.RecentForm {
            GolfPerformanceProfile(history: group(entries), today: today).recentForm(window: window, holes: 9)
        }
        let valid = form(cards)
        XCTAssertEqual(valid.grossChange, -2)
        XCTAssertEqual(valid.puttingChange, -1)
        XCTAssertEqual(valid.fairwayChange, 1)
        for window in [GolfPerformanceProfile.FormWindow.last10, .lifetime] {
            XCTAssertNil(form(cards, window).grossChange)
            XCTAssertNil(form(cards, window).puttingChange)
            XCTAssertNil(form(cards, window).fairwayChange)
        }
        for boundary in [0, 5] {
            var tied = cards
            tied[boundary].round.dateYmd = cards[boundary + 1].round.dateYmd
            let result = form(tied)
            XCTAssertNil(result.grossChange)
            XCTAssertNil(result.puttingChange)
            XCTAssertNil(result.fairwayChange)
        }
        var incomplete = cards
        incomplete[3].round.players[1].score.putts[1] = 0
        incomplete[8].round.players[1].score.fairways[1] = .none
        XCTAssertEqual(form(incomplete).grossChange, -2)
        XCTAssertNil(form(incomplete).puttingChange)
        XCTAssertNil(form(incomplete).fairwayChange)
        incomplete[10] = card(day: 11, holes: 9, played: 8)
        XCTAssertNil(form(incomplete).grossChange, "Do not substitute an older complete card for a partial one")
    }

    func testEveryCardContributesAndComparableScoringWindowsNeverMixNineEighteenOrPartialCards() throws {
        let profile = GolfPerformanceProfile(history: group(entries()), today: today)
        XCTAssertEqual(profile.roundCount, 24)
        XCTAssertEqual(profile.lifetime.holes, 399)
        XCTAssertEqual(profile.lifetime.scheduledHoles, 414)
        XCTAssertEqual(profile.lifetime.partialCards, 1)
        XCTAssertEqual(profile.scoring18.lifetime.count, 21)
        XCTAssertEqual(profile.scoring18.lifetime.average, 83)
        XCTAssertEqual(profile.scoring18.lifetime.best, 73)
        XCTAssertEqual(profile.scoring18.lifetime.worst, 93)
        XCTAssertEqual(try XCTUnwrap(profile.scoring18.lifetime.standardDeviation), sqrt(440.0 / 12), accuracy: 0.0001)
        XCTAssertEqual(profile.scoring18.last10.count, 10)
        XCTAssertEqual(profile.scoring18.last10.average, 77.5)
        XCTAssertEqual(profile.scoring18.last5.average, 75)
        XCTAssertEqual(profile.scoring18.previous5.average, 80)
        XCTAssertEqual(profile.scoring9.lifetime.count, 2)
        XCTAssertEqual(profile.scoring9.lifetime.average, 40.5)
        XCTAssertEqual(profile.scoring9.last10.count, 2)
        XCTAssertEqual(profile.scoring9.last5.count, 2)
        XCTAssertEqual(profile.scoring9.previous5.count, 0)
        XCTAssertEqual(profile.last10.cards, 10)
        XCTAssertEqual(profile.last10.holes, 147)
        XCTAssertEqual(profile.last5.cards, 5)
        XCTAssertEqual(profile.last5.holes, 57)
        XCTAssertEqual(profile.firstNine.count, 21)
        XCTAssertEqual(profile.firstNine.average, 47)
        XCTAssertEqual(profile.secondNine.average, 36)
        let summary = profile.summary(for: "How have my scores improved?")
        XCTAssertTrue(summary.contains("lifetime n=21 avg 83.0, best 73"))
        XCTAssertTrue(summary.contains("last10 n=10 avg 77.5; last5 n=5 avg 75.0"))
        XCTAssertTrue(summary.contains("Previous5 n=5 avg 80.0; change -5.0 strokes"))
        XCTAssertTrue(summary.contains("lifetime n=2 avg 40.5"))
        XCTAssertTrue(summary.contains("1 partial"))
    }

    func testRecordedHoleMetricsUseCanonicalArithmeticAndExplicitValidDenominators() {
        var entry = card(day: 1, holes: 9)
        entry.round.par = [3, 4, 5, 0, 4, 6, 4, 4, 4]
        var score = GolfPlayerScore(holeCount: 9)
        score.in100 = [2, 4, 2, 2, 3, 2, 1, 0, 0]
        score.out100 = [1, 2, 3, 2, 2, 3, 4, 0, 0]
        score.putts = [2, 3, 2, 0, 1, 2, 3, 0, 0]
        score.fairways = [.hit, .hit, .missed, .hit, .none, .hit, .hit, .none, .none]
        score.penalties[4] = [.init(field: .out100, kind: .hazard), .init(field: .out100, kind: .ob)]
        score.penalties[8] = [.init(field: .out100, kind: .ob)]
        entry.round.players[1].score = score
        let profile = GolfPerformanceProfile(history: group([entry]), today: today)
        let all = profile.lifetime
        XCTAssertEqual(all.holes, 7)
        XCTAssertEqual(all.gross, 36)
        XCTAssertEqual(all.gross, GolfStats.score(entry.round, score))
        XCTAssertEqual(all.putts, GolfStats.puttsTotal(entry.round, score))
        XCTAssertEqual(all.putts, 13)
        XCTAssertEqual(all.zeroPuttHoles, 1)
        XCTAssertEqual(all.puttingHoles, 6)
        XCTAssertEqual(all.threePutts, GolfStats.threePutts(entry.round, score))
        XCTAssertEqual(all.threePutts, 2)
        XCTAssertEqual(all.firHit, 2)
        XCTAssertEqual(all.firAnswered, 3)
        XCTAssertEqual(all.firEligible, 4)
        XCTAssertEqual(all.girHit, 2)
        XCTAssertEqual(all.girEligible, 4)
        XCTAssertEqual(all.penaltyStrokes, 3)
        XCTAssertEqual(all.obs, 1)
        XCTAssertEqual(all.hazards, 1)
        XCTAssertEqual(all.knownParHoles, 6)
        XCTAssertEqual(all.toPar, 6)
        XCTAssertEqual(all.distribution, [0, 1, 2, 1, 1, 1])
        XCTAssertEqual(all.parPerformance.map(\.holes), [1, 3, 1])
        XCTAssertEqual(all.parPerformance.map(\.gross), [3, 19, 5])
        XCTAssertEqual(all.zoneHoles, 5)
        XCTAssertEqual(all.inside100ExcludingPutts, 3)
        XCTAssertEqual(all.outside100, 11)
        XCTAssertEqual(all.zonePutts, 10)
        XCTAssertEqual(all.recoveryChances, 2)
        XCTAssertEqual(all.recoveredToBogeyOrBetter, 2)
        XCTAssertEqual(all.nextHoleToPar, -1)
        XCTAssertEqual(profile.scoring9.lifetime.count, 0)
        XCTAssertTrue(profile.summary(for: "approaches").contains("GIR 2/4"))
        XCTAssertTrue(profile.summary(for: "driving").contains("FIR 2/3 answers (4 eligible holes)"))
        XCTAssertTrue(profile.summary(for: "short game").contains("inside100 excluding putts 3, outside100 11, putts 10"))
        XCTAssertTrue(profile.summary(for: "latest round").contains("partial 7/9, 36 gross"))
        XCTAssertTrue(profile.summary(for: "double bogeys").contains("bogey-or-better 2/2"))
    }

    func testRecoveryNeverBridgesAnUnscoredHoleOrRoundBoundary() {
        var first = card(day: 1, holes: 9, adjustment: 2, played: 1)
        GolfRules.seedHoleAtPar(&first.round.players[1].score, hole: 2, par: 4)
        let second = card(day: 2, holes: 9, played: 1)
        let profile = GolfPerformanceProfile(history: group([first, second]), today: today)
        XCTAssertEqual(profile.lifetime.recoveryChances, 0)
        XCTAssertEqual(profile.lifetime.recoveredToBogeyOrBetter, 0)
    }

    func testOnlyEnabledMatchingSlotsAndValidScoredCardsContribute() {
        let valid = card(day: 1)
        var disabled = card(day: 2)
        disabled.round.players[1].tee = ""
        var malformed = card(day: 3)
        malformed.round.players[1].score.fairways = []
        var negative = card(day: 4)
        negative.round.players[1].score.in100[0] = -1
        var empty = card(day: 5)
        empty.round.players[1].score = GolfPlayerScore(holeCount: 18)
        empty.round.players[1].score.putts[0] = 3
        empty.round.players[1].score.penalties[0] = [.init(field: .out100, kind: .ob)]
        var foreign = card(day: 6)
        foreign.round.players[1].name = "Different synthetic golfer"
        var invalidLength = card(day: 7)
        invalidLength.round.holeCount = 10
        var history = group([valid, disabled, malformed, negative, empty, foreign, invalidLength])
        history = PlayerHistoryGroup(name: golfer, rounds: history.rounds + [(valid.entry, -1), (valid.entry, 0), (valid.entry, 4)])
        let profile = GolfPerformanceProfile(history: history, today: today)
        XCTAssertEqual(profile.roundCount, 1)
        XCTAssertEqual(profile.lifetime.gross, 72)
        XCTAssertEqual(profile.summary(for: ""), GolfPerformanceProfile(history: group([valid]), today: today).summary(for: ""))
    }

    func testOtherPlayersMalformedArraysAndMutationsCannotAffectSelectedGolferOrCrashAnalysis() {
        var entry = card(day: 1)
        let original = GolfPerformanceProfile(history: group([entry]), today: today).summary(for: "")
        entry.round.players[0].score.fairways = []
        entry.round.players[0].score.bunkers = []
        entry.round.players[0].score.penalties = []
        entry.round.players[0].score.in100 = [-999]
        XCTAssertEqual(GolfPerformanceProfile(history: group([entry]), today: today).summary(for: ""), original)
    }

    func testDatesAndInputOrderingDoNotFabricateRecentComparisons() {
        let early = card(day: 1, adjustment: 2)
        let later = card(day: 10, adjustment: 4)
        var undated = card(day: 2, adjustment: 6)
        undated.round.dateYmd = 0
        var invalidDate = card(day: 3, adjustment: 8)
        invalidDate.round.dateYmd = UInt16((25 << 9) | (15 << 5) | 31)
        var future = card(day: 4, adjustment: 10)
        future.round.dateYmd = GolfDateCodec.encode(year: 2127, month: 1, day: 1)!
        let entries = [future, undated, later, invalidDate, early]
        let profile = GolfPerformanceProfile(history: group(entries), today: today)
        XCTAssertEqual(profile.roundCount, 5)
        XCTAssertEqual(profile.undatedCards, 2)
        XCTAssertEqual(profile.futureDatedCards, 1)
        XCTAssertEqual(profile.datedCards, 2)
        XCTAssertEqual(profile.scoring18.lifetime.average, 78)
        XCTAssertEqual(profile.scoring18.last10.count, 2)
        XCTAssertEqual(profile.scoring18.last5.average, 75)
        XCTAssertEqual(profile.scoring18.previous5.count, 0)
        XCTAssertTrue(profile.summary(for: "latest round").contains("Latest dated card: complete 18/18, 76 gross"))
        XCTAssertTrue(profile.summary(for: "").contains("Recent excludes undated/future"))
        XCTAssertFalse(profile.summary(for: "score trend").contains("change "))
        XCTAssertEqual(profile.summary(for: ""), GolfPerformanceProfile(history: group(entries.reversed()), today: today).summary(for: ""))
        let noRecent = GolfPerformanceProfile(history: group([undated, future]), today: today)
        XCTAssertEqual(noRecent.last5.cards, 0)
        XCTAssertTrue(noRecent.summary(for: "latest round").contains("Latest dated card unavailable"))
    }

    func testDuplicateCardSlotsAreNotCountedTwiceAndDateTiesHaveDeterministicEvidence() {
        let original = card(day: 1, adjustment: 2)
        var edited = original
        edited.round.players[1].score.in100[0] += 1
        var sameDay = card(day: 2, adjustment: 4)
        sameDay.round.dateYmd = original.round.dateYmd
        let history = [original, edited, original, sameDay]
        let forward = GolfPerformanceProfile(history: group(history), today: today)
        let reverse = GolfPerformanceProfile(history: group(history.reversed()), today: today)
        XCTAssertEqual(forward.roundCount, 2)
        XCTAssertEqual(forward.summary(for: ""), reverse.summary(for: ""))
        XCTAssertTrue(forward.summary(for: "").contains("Same-day order unknown"))
    }

    func testSameDayBoundaryDoesNotImplyOrderedImprovement() {
        var cards = (1...10).map { card(day: $0, adjustment: $0) }
        cards[4].round.dateYmd = cards[5].round.dateYmd
        let profile = GolfPerformanceProfile(history: group(cards), today: today)
        XCTAssertEqual(profile.scoring18.last10.count, 10)
        XCTAssertFalse(profile.summary(for: "score trend").contains("change "))
        XCTAssertTrue(profile.summary(for: "putting").contains("Comparable putting windows unavailable"))
    }

    func testUnknownStatsStayUnavailableAndPartialCoverageIsNotACompletedScoreAverage() {
        var entry = card(day: 1, played: 1)
        entry.round.par = Array(repeating: 0, count: 18)
        entry.round.players[1].score.putts[0] = 0
        let profile = GolfPerformanceProfile(history: group([entry]), today: today)
        XCTAssertEqual(profile.lifetime.knownParHoles, 0)
        XCTAssertEqual(profile.lifetime.girEligible, 0)
        XCTAssertEqual(profile.lifetime.firEligible, 0)
        XCTAssertEqual(profile.lifetime.puttingHoles, 0)
        XCTAssertNil(profile.scoring18.lifetime.average)
        XCTAssertTrue(profile.summary(for: "driving").contains("FIR unavailable (n=0)"))
        XCTAssertTrue(profile.summary(for: "putting").contains("three-putt+ unavailable (n=0)"))
        XCTAssertTrue(profile.summary(for: "approaches").contains("to-par unknown over 0 known-par holes"))
        XCTAssertTrue(profile.summary(for: "latest round").contains("partial 1/18, 4 gross"))
        let empty = GolfPerformanceProfile(history: group([]), today: today)
        XCTAssertEqual(empty.roundCount, 0)
        XCTAssertEqual(empty.summary(for: ""), "Saved history: no valid scored cards for this golfer.")
    }

    func testExactDatesRemainLocalForGeneralAndLatestQuestionsEvenWithHistoryConsent() {
        let saved = entries()
        let profile = GolfPerformanceProfile(history: group(saved), today: today)
        for question in ["", "How well do you know my golf game?", "How was my last round?"] {
            for caddie in Caddie.allCases {
                let summary = profile.summary(for: question)
                let context = ParAdvice().context(caddie: caddie, memory: nil, performance: profile,
                                                   question: question, pastRound: false)
                XCTAssertTrue(context.contains("Saved history: 24 scored cards"))
                for entry in saved {
                    let date = GolfDateCodec.format(entry.round.dateYmd)!
                    XCTAssertFalse(summary.contains(date))
                    XCTAssertFalse(context.contains(date))
                }
                XCTAssertNil(summary.range(of: #"\b\d{4}-\d{2}-\d{2}\b"#, options: .regularExpression))
                XCTAssertNil(context.range(of: #"\b\d{4}-\d{2}-\d{2}\b"#, options: .regularExpression))
            }
        }
    }

    func testTopicSelectionChoosesOnlyFactualEvidenceWithoutEchoingTheQuestionOrGeneratingAdvice() {
        let profile = GolfPerformanceProfile(history: group(entries()), today: today)
        XCTAssertEqual(profile.summary(for: ""), profile.summary(for: "How well do you know my golf game?"))
        for (question, firstFact) in [
            ("putting", "recorded putts"), ("driving", "FIR"),
            ("short game", "Zone counters"), ("approach game", "GIR"),
            ("score trend", "Complete 18-hole"), ("bounce back", "After double-or-worse"),
            ("latest round", "Latest dated card"), ("first nine versus second nine", "Complete 18-hole"),
        ] {
            let summary = profile.summary(for: question + " PRIVATE_ARBITRARY_INPUT")
            XCTAssertTrue(summary.split(separator: "\n")[1].contains(firstFact), summary)
            XCTAssertFalse(summary.contains("PRIVATE_ARBITRARY_INPUT"))
            XCTAssertFalse(summary.contains("Synthetic"))
            XCTAssertFalse(summary.contains("local-private"))
            XCTAssertLessThanOrEqual(summary.unicodeScalars.count, 1500)
        }
        let combined = profile.summary(for: "Compare my putting and driving")
        XCTAssertTrue(combined.contains("recorded putts"))
        XCTAssertTrue(combined.contains("FIR"))
        for limit in [0, 1, 50, 100, 300, 500, 700, 1100, 1500] {
            let summary = profile.summary(for: "score", limit: limit)
            XCTAssertLessThanOrEqual(summary.unicodeScalars.count, limit)
            XCTAssertTrue(summary.isEmpty || summary.hasSuffix("."), summary)
        }
    }

    func testConsentAndBudgetPreserveCurrentFactsMemoryAndBothIdentitiesWithoutLeakingRawHistory() {
        let history = group(entries())
        let profile = GolfPerformanceProfile(history: history, today: today)
        let advice = ParAdvice(round: card(day: 25, holes: 9, adjustment: 1).round, slot: 1, history: history)
        var memory = CaddieMemory()
        for kind in ["iron", "wood", "hybrid"] {
            for number in 1...9 { memory.learn("My \(number)-\(kind) carries \(100 + number * 10) yards.") }
        }
        for club in ["driver", "pitching wedge", "sand wedge", "gap wedge", "lob wedge"] {
            memory.learn("My \(club) carries 100 yards.")
        }
        memory.learn("I am left-handed. My handicap is 12.5. I prefer conservative play. I prefer walking.")
        memory.learn("My usual miss is right. My goal is to break 90.")
        XCTAssertGreaterThan(memory.onlineSummary.unicodeScalars.count, 550)
        for caddie in Caddie.allCases {
            for included in [false, true] {
                let context = advice.context(caddie: caddie, memory: included ? memory : nil,
                                             performance: profile, question: "Putting PRIVATE_QUESTION", pastRound: false)
                XCTAssertTrue(context.hasPrefix(CaddiePersonality.profile(caddie).contextHeader + "\n"))
                XCTAssertTrue(context.contains(advice.context))
                XCTAssertTrue(context.contains("Saved history: 24 scored cards"))
                XCTAssertTrue(context.contains("recorded putts"))
                XCTAssertTrue(context.contains("positive-putt holes"))
                XCTAssertEqual(context.contains(memory.onlineSummary), included)
                XCTAssertFalse(context.contains("PRIVATE_QUESTION"))
                XCTAssertFalse(context.contains("Synthetic"))
                XCTAssertFalse(context.contains("local-private"))
                XCTAssertLessThanOrEqual(context.unicodeScalars.count, 2000, context)
            }
            let excluded = advice.context(caddie: caddie, memory: nil, performance: nil, question: "my history", pastRound: false)
            XCTAssertEqual(excluded, advice.context(caddie: caddie, memory: nil))
            XCTAssertFalse(excluded.contains("Saved history"))
            XCTAssertTrue(advice.context(caddie: caddie, memory: nil, performance: profile,
                                          question: "", pastRound: true).contains("past round, not current conditions"))
        }
    }

    func testQRImportEditAndDeletionRebuildAllHistoryWithoutPersistentProfileOrDuplicateImports() throws {
        let root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: root) }
        let store = GolfLocalStore(rootURL: root)
        for entry in entries().prefix(21) { try store.archiveRound(entry.round) }
        func profile() throws -> GolfPerformanceProfile {
            let restored = GolfLocalStore(rootURL: root)
            let selected = try XCTUnwrap(restored.playerHistoryGroups().first { $0.name == golfer })
            return GolfPerformanceProfile(history: selected, today: today)
        }
        let original = try profile()
        XCTAssertEqual(original.roundCount, 21)
        let imported = card(day: 22)
        let link = try GolfQrCodec.encodeFormat2(imported.round)
        let synced = try store.syncFromQR(link, themeID: "augusta")
        XCTAssertFalse(synced.alreadySynced)
        XCTAssertEqual(try profile().roundCount, 22)
        XCTAssertEqual(try profile().lifetime.gross, original.lifetime.gross + 72)
        XCTAssertTrue(try store.syncFromQR(link, themeID: "augusta").alreadySynced)
        XCTAssertEqual(try profile().roundCount, 22)
        var edited = synced.entry.round
        edited.players[1].score.in100[0] += 4
        try store.archiveRound(edited, replacingFilename: synced.entry.filename)
        XCTAssertEqual(try profile().roundCount, 22)
        XCTAssertEqual(try profile().lifetime.gross, original.lifetime.gross + 76)
        XCTAssertEqual(original.lifetime.gross, 1743)
        let other = try XCTUnwrap(store.playerHistoryGroups().first { $0.name == "Other synthetic golfer" })
        XCTAssertNotEqual(GolfPerformanceProfile(history: other, today: today).lifetime.gross, try profile().lifetime.gross)
        try store.deleteArchivedRound(filename: synced.entry.filename)
        XCTAssertEqual(try profile().roundCount, 21)
        XCTAssertEqual(try profile().summary(for: ""), original.summary(for: ""))
    }
}
