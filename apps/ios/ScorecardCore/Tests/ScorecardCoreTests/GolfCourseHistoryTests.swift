import Foundation
import XCTest
@testable import ScorecardCore

final class GolfCourseHistoryTests: XCTestCase {
    private let golfer = "Private golfer"
    private let venue = "Private venue"

    private func card(_ filename: String, nines: [UInt8] = [0, 1], played: Int? = nil,
                      tee: String = "Private tee") -> ArchivedRoundEntry {
        let count = nines[1] == GolfLimits.noNine ? 9 : 18
        var round = GolfRound(id: "PRIVATE_ID", courseName: venue, dateYmd: GolfDateCodec.parse("2025-01-03")!,
                              holeCount: count, nines: nines,
                              par: Array(repeating: 4, count: count))
        round.players[1] = GolfPlayer(name: golfer, tee: tee, yards: Array(repeating: 350, count: count),
                                      holeCount: count)
        round.players[0] = GolfPlayer(name: "Other private golfer", tee: "Other tee", holeCount: count)
        for hole in 0..<(played ?? count) {
            GolfRules.seedHoleAtPar(&round.players[1].score, hole: hole, par: 4)
            round.players[0].score.in100[hole] = 99
        }
        return ArchivedRoundEntry(filename: filename, round: round)
    }

    private func history(_ entries: [ArchivedRoundEntry]) -> GolfCourseHistory {
        GolfCourseHistory(history: .init(name: golfer, rounds: entries.map { ($0, 1) }))
    }

    private func revised(_ entry: ArchivedRoundEntry, _ edit: (inout GolfRound) -> Void) -> ArchivedRoundEntry {
        var round = entry.round
        edit(&round)
        return ArchivedRoundEntry(filename: entry.filename, round: round)
    }

    func testReorderedNinesMergeComparableLayoutsAndActualHolesButNineCardTotalsStaySeparate() throws {
        let eighteen = card("18")
        let reversed = card("reverse", nines: [1, 0])
        let back = card("9", nines: [1, GolfLimits.noNine])
        let course = try XCTUnwrap(history([eighteen, reversed, back]).courses.first)
        XCTAssertEqual(course.visits, 3)
        XCTAssertEqual(course.holes.count, 18)
        XCTAssertEqual(course.holes.first { $0.key.number == 10 }?.measures.holes, 3)
        XCTAssertEqual(course.holes.first { $0.key.number == 1 }?.measures.holes, 2)
        XCTAssertEqual(course.layouts.count, 2)
        let layout18 = try XCTUnwrap(course.layouts.first { $0.configuration.holeCount == 18 })
        XCTAssertEqual(layout18.comparableCards, 2)
        XCTAssertEqual(layout18.averageToPar, 0)
        XCTAssertEqual(layout18.bestToPar, 0)
        XCTAssertEqual(course.layouts.first { $0.configuration.holeCount == 9 }?.comparableCards, 1)
        XCTAssertEqual(history([back, reversed, eighteen]).evidence(for: "course history"),
                       history([eighteen, reversed, back]).evidence(for: "course history"))
    }

    func testPartialCardsKnownParDenominatorsAndPenaltyStrokeCosts() throws {
        let partial = revised(card("partial", nines: [2, GolfLimits.noNine], played: 3)) {
            $0.par[1] = 0
            $0.players[1].score.in100[0] += 1
            $0.players[1].score.penalties[0] = [.init(field: .out100, kind: .hazard),
                                              .init(field: .out100, kind: .ob)]
            $0.players[1].score.penalties[8] = [.init(field: .out100, kind: .ob)]
        }

        let course = try XCTUnwrap(history([partial]).courses.first)
        XCTAssertEqual(course.partialCards, 1)
        XCTAssertEqual(course.measures.holes, 3)
        XCTAssertEqual(course.measures.knownParHoles, 2)
        XCTAssertEqual(course.measures.penaltyStrokes, 3)
        XCTAssertEqual(course.measures.withPenalty.count, 1)
        XCTAssertEqual(course.measures.withPenalty.denominator, 3)
        XCTAssertEqual(course.measures.parsOrBetter.count, 1)
        XCTAssertEqual(course.measures.parsOrBetter.percent, 50)
        XCTAssertEqual(course.measures.distribution, [0, 0, 1, 0, 0, 1])
        XCTAssertEqual(course.measures.averageToPar, 2)
        XCTAssertEqual(course.measures.gross, GolfStats.score(partial.round, partial.round.players[1].score))
        XCTAssertEqual(course.layouts.first?.comparableCards, 0)
        XCTAssertNil(course.layouts.first?.averageToPar)
        XCTAssertEqual(Set(course.holes.map(\.key.number)), [19, 20, 21])
    }

    func testReorderingDistinctNineMetadataAndScoresPreservesTheirActualCourseHoles() throws {
        let forward = revised(card("forward")) {
            $0.par[0] = 3
            $0.par[9] = 5
            $0.players[1].yards[0] = 150
            $0.players[1].yards[9] = 500
            $0.players[1].score.in100[0] = 2
            $0.players[1].score.out100[0] = 1
            $0.players[1].score.in100[9] = 2
            $0.players[1].score.out100[9] = 3
        }
        func swap<T>(_ values: [T]) -> [T] { Array(values.suffix(9)) + values.prefix(9) }
        let reversed = revised(ArchivedRoundEntry(filename: "reverse", round: forward.round)) {
            $0.nines = [1, 0]
            $0.par = swap($0.par)
            $0.players[1].yards = swap($0.players[1].yards)
            $0.players[1].score.in100 = swap($0.players[1].score.in100)
            $0.players[1].score.out100 = swap($0.players[1].score.out100)
        }
        let course = try XCTUnwrap(history([forward, reversed]).courses.first)
        XCTAssertEqual(course.layouts.count, 1)
        XCTAssertEqual(course.layouts[0].comparableCards, 2)
        XCTAssertEqual(course.holes.count, 18)
        XCTAssertEqual(course.holes.first { $0.key.number == 1 }?.measures.gross, 6)
        XCTAssertEqual(course.holes.first { $0.key.number == 10 }?.measures.gross, 10)
        XCTAssertTrue(course.holes.allSatisfy { $0.measures.averageToPar == 0 })
    }

    func testUnknownParNeverCreatesRelativeScoresOrPercentagesAndDoesNotFabricateFullRoundBest() throws {
        let unknown = revised(card("unknown", played: 1)) {
            $0.par = Array(repeating: 0, count: 18)
            $0.players[1].yards = []
        }
        let course = try XCTUnwrap(history([unknown]).courses.first)
        XCTAssertEqual(course.measures.holes, 1)
        XCTAssertNil(course.measures.averageToPar)
        XCTAssertNil(course.measures.bestToPar)
        XCTAssertNil(course.measures.parsOrBetter.percent)
        XCTAssertNil(course.measures.doubleOrWorse.percent)
        XCTAssertEqual(course.measures.withPenalty.percent, 0)
        XCTAssertFalse(try XCTUnwrap(course.layouts.first).configuration.hasCompleteMetadata)
        XCTAssertEqual(course.layouts.first?.comparableCards, 0)
        XCTAssertTrue(try XCTUnwrap(history([unknown]).evidence(for: "hole 1", limit: 1800)).contains("0/0 (unavailable)"))
    }

    func testTeeParYardageAndNineDifferencesNeverPoolHoleObservations() throws {
        let original = card("one", played: 1)
        let tee = card("tee", played: 1, tee: "Another private tee")
        let par = revised(card("par", played: 1)) { $0.par[0] = 5 }
        let yardage = revised(card("yards", played: 1)) { $0.players[1].yards[8] += 1 }
        let missing = revised(card("missing", played: 1)) { $0.players[1].yards = [] }
        let nine = card("nine", nines: [2, 1], played: 1)
        let model = history([original, tee, par, yardage, missing, nine])
        let course = try XCTUnwrap(model.courses.first)
        XCTAssertEqual(course.layouts.count, 6)
        XCTAssertEqual(course.holes.count, 6)
        XCTAssertTrue(course.holes.allSatisfy { $0.measures.holes == 1 })
        let evidence = try XCTUnwrap(model.evidence(for: "this hole", currentRound: original.round, slot: 1, limit: 1800))
        XCTAssertTrue(evidence.contains("Course hole 1, separate variant 1: n=1"))
        XCTAssertFalse(evidence.contains("variant 2: n="))
    }

    func testInconsistentOrRepeatedNinesRetainVisitsButCannotInventHoleNumbersOrComparableLayouts() throws {
        var entries = [card("duplicate", nines: [0, 0], played: 1),
                       card("sentinel", nines: [0, GolfLimits.noNine], played: 1),
                       card("out-of-range", nines: [7, 1], played: 1)]
        entries[1] = revised(entries[1]) { $0.nines = [0, 1] }
        let course = try XCTUnwrap(history(entries).courses.first)
        XCTAssertEqual(course.visits, 3)
        XCTAssertEqual(course.unmappedCards, 3)
        XCTAssertEqual(course.measures.holes, 3)
        XCTAssertTrue(course.layouts.isEmpty)
        XCTAssertTrue(course.holes.isEmpty)
        XCTAssertTrue(try XCTUnwrap(history(entries).evidence(for: "hole 1")).contains("no compatible mapped"))
    }

    func testGolferIsolationMalformedOtherPlayersAndSameNameSlots() throws {
        let original = card("one")
        let otherMalformed = revised(original) {
            $0.players[0].score.in100 = []
            $0.players[0].score.penalties = []
            $0.players[0].yards = []
        }
        XCTAssertEqual(history([original]).evidence(for: "course"), history([otherMalformed]).evidence(for: "course"))
        let foreign = revised(card("foreign")) { $0.players[1].name = "Different golfer" }
        let disabled = revised(card("disabled")) { $0.players[1].tee = "" }
        let duplicateName = revised(card("duplicate")) { $0.players[0].name = golfer }
        let malformed = revised(card("malformed")) { $0.players[1].score.in100 = [-1] }
        let model = history([original, foreign, disabled, duplicateName, malformed])
        XCTAssertEqual(model.courses.first?.visits, 1)
        XCTAssertEqual(model.excludedCards, 4)
        let ambiguousProfile = GolfPerformanceProfile(history: .init(name: golfer, rounds: [(duplicateName, 0), (duplicateName, 1)]))
        XCTAssertEqual(ambiguousProfile.roundCount, 0)
        XCTAssertTrue(ambiguousProfile.courseHistory.courses.isEmpty)
        let invalid = GolfCourseHistory(history: .init(name: golfer, rounds: [(original, -1), (original, 0)]))
        XCTAssertTrue(invalid.courses.isEmpty)
        XCTAssertFalse(try XCTUnwrap(model.evidence(for: "this hole", currentRound: foreign.round, slot: 1)).contains("Course hole"))
    }

    func testDuplicateSnapshotsDoNotCountTwiceAndConflictingRevisionsNeverChooseByOrder() {
        let original = card("one")
        XCTAssertEqual(history([original, original]).courses.first?.visits, 1)
        let edited = revised(original) { $0.players[1].score.in100[0] += 1 }
        XCTAssertTrue(history([original, edited]).courses.isEmpty)
        XCTAssertTrue(history([edited, original]).courses.isEmpty)
    }

    func testSmallSamplesAreExplicitAndRankingsNeedRepeatedComparableObservations() throws {
        let one = revised(card("one", played: 1)) { $0.players[1].score.in100[0] += 3 }
        let two = ArchivedRoundEntry(filename: "two", round: one.round)
        let three = ArchivedRoundEntry(filename: "three", round: one.round)
        XCTAssertTrue(try XCTUnwrap(history([one, two]).courses.first).troubleHoles.isEmpty)
        let course = try XCTUnwrap(history([one, two, three]).courses.first)
        XCTAssertEqual(course.troubleHoles.count, 1)
        XCTAssertTrue(course.isSmallSample)
        XCTAssertTrue(course.troubleHoles[0].isSmallSample)
        XCTAssertEqual(course.troubleHoles[0].measures.doubleOrWorse.count, 3)
        XCTAssertEqual(course.troubleHoles[0].measures.doubleOrWorse.percent, 100)
        let pars = history((1...3).map { card("par-\($0)", played: 1) }).courses[0]
        XCTAssertEqual(pars.opportunityHoles.count, 1)
        XCTAssertEqual(pars.opportunityHoles[0].measures.parsOrBetter.denominator, 3)
    }

    func testExactLocalCourseSelectionDoesNotGuessAmongAmbiguousNamesOrUseCurrentOtherCourse() throws {
        let first = card("first", played: 1)
        let second = revised(card("second", played: 1)) { $0.courseName = venue + " East" }
        let model = history([first, second])
        XCTAssertTrue(try XCTUnwrap(model.evidence(for: "my course")).contains("no unambiguous"))
        XCTAssertTrue(try XCTUnwrap(model.evidence(for: "course " + second.round.courseName)).contains("more than one"))
        XCTAssertTrue(try XCTUnwrap(model.evidence(for: "hole 1", courseName: venue)).contains("Course hole 1"))
        XCTAssertTrue(try XCTUnwrap(model.evidence(for: "my best score", courseName: venue)).contains("Separate layout"))
        let unknown = revised(first) { $0.courseName = "Unsaved venue" }
        XCTAssertTrue(try XCTUnwrap(history([first]).evidence(for: "this hole", currentRound: unknown.round, slot: 1)).contains("no unambiguous"))
        XCTAssertTrue(try XCTUnwrap(history([first]).evidence(for: "course", courseName: "Unsaved venue")).contains("no unambiguous"))
        XCTAssertNil(model.evidence(for: "putting practice"))
    }

    func testEnglishAndChineseHoleQuestionsUseActualBackNineNumbers() throws {
        let back = card("back", nines: [1, GolfLimits.noNine], played: 1)
        for question in ["hole 10", "第10洞的成绩", "第 10 號洞如何", "10号洞"] {
            let evidence = try XCTUnwrap(history([back]).evidence(for: question))
            XCTAssertTrue(evidence.contains("Course hole 10"), evidence)
        }
        let evidence = try XCTUnwrap(history([back]).evidence(for: "this hole", currentRound: back.round, slot: 1))
        XCTAssertTrue(evidence.contains("Course hole 10"), evidence)
    }

    func testOnlineEvidenceIsAnonymousBoundedConsentControlledAndIndependentFromReviews() throws {
        let entry = card("PRIVATE_FILENAME", nines: [1, GolfLimits.noNine], played: 1)
        let group = PlayerHistoryGroup(name: golfer, rounds: [(entry, 1)])
        let profile = GolfPerformanceProfile(history: group)
        let advice = ParAdvice(round: entry.round, slot: 1)
        var memory = CaddieMemory()
        memory.learn("My driver carries 200 yards.")
        for caddie in Caddie.allCases {
            for includedMemory in [false, true] {
                let context = advice.context(caddie: caddie, memory: includedMemory ? memory : nil,
                                             performance: profile, question: "this hole PRIVATE_QUESTION", pastRound: false)
                XCTAssertTrue(context.contains("Course hole 10"), context)
                XCTAssertTrue(context.contains("Samples <5"), context)
                XCTAssertTrue(context.hasPrefix(CaddiePersonality.profile(caddie).contextHeader))
                XCTAssertLessThanOrEqual(context.unicodeScalars.count, 2000)
                for privateText in [golfer, venue, "Private tee", entry.filename, "PRIVATE_ID", "PRIVATE_QUESTION", "2025-01-03"] {
                    XCTAssertFalse(context.contains(privateText), privateText)
                }

            }
            let unshared = advice.context(caddie: caddie, memory: nil, performance: nil, question: "this hole", pastRound: false)
            XCTAssertFalse(unshared.contains("Course history"))
            let review = try XCTUnwrap(CaddieRoundReview(round: entry.round, slot: 1))
            XCTAssertFalse(review.context(caddie: caddie, memory: nil).contains("Course history"))
        }
        for limit in [0, 1, 50, 150, 400, 600, 850, 1200, 1800] {
            let evidence = try XCTUnwrap(profile.courseHistory.evidence(for: "hole 10", limit: limit))
            XCTAssertLessThanOrEqual(evidence.unicodeScalars.count, limit)
            XCTAssertTrue(evidence.isEmpty || evidence.hasSuffix("."), evidence)
            if evidence.contains("separate variant") { XCTAssertTrue(evidence.contains("Samples <5"), evidence) }
        }
    }

    func testTopicSelectionKeepsCourseBestTroubleAndOpportunityEvidenceWithinDefaultBudget() throws {
        let entries = (1...3).map { index in
            revised(card("card-\(index)")) { $0.players[1].score.in100[0] += 2 }
        }
        let model = history(entries)
        for (question, expected) in [
            ("best and average at this course", "complete known-par cards n=3, best to-par 2, average to-par 2.00"),
            ("which course holes are trouble", "Observed trouble candidate, course hole 1"),
            ("par opportunities on this course", "Observed par-or-better opportunity")
        ] {
            let evidence = try XCTUnwrap(model.evidence(for: question))
            XCTAssertTrue(evidence.contains(expected), evidence)
            XCTAssertTrue(evidence.contains("Samples <5"), evidence)
            XCTAssertLessThanOrEqual(evidence.unicodeScalars.count, 1200)
        }
        let liveCourse = try XCTUnwrap(model.evidence(for: "best and average at this course",
                                                     currentRound: entries[0].round, slot: 1))
        XCTAssertTrue(liveCourse.contains("complete known-par cards n=3, best to-par 2"), liveCourse)
        XCTAssertFalse(liveCourse.contains("Course hole 1, separate variant"), liveCourse)
        var memory = CaddieMemory()
        for kind in ["iron", "wood", "hybrid"] {
            for number in 1...9 { memory.learn("My \(number)-\(kind) carries \(100 + number * 10) yards.") }
        }
        XCTAssertGreaterThan(memory.onlineSummary.unicodeScalars.count, 550)
        let profile = GolfPerformanceProfile(history: .init(name: golfer, rounds: entries.map { ($0, 1) }))
        for caddie in Caddie.allCases {
            let context = ParAdvice(round: entries[0].round, slot: 1).context(
                caddie: caddie, memory: memory, performance: profile, question: "this hole", pastRound: false)
            XCTAssertTrue(context.contains("Course hole 1"), context)
            XCTAssertTrue(context.contains(memory.onlineSummary), context)
            XCTAssertLessThanOrEqual(context.unicodeScalars.count, 2000)
        }
    }

    func testPhoneAndX4LifecycleRebuildReflectsImportsEditsPlayerRemovalAndDeletedArchives() throws {
        let root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: root) }
        let store = GolfLocalStore(rootURL: root)
        let phone = card("phone", nines: [1, 0])
        let x4 = card("x4", nines: [1, GolfLimits.noNine])
        _ = try store.archiveRound(phone.round)
        let link = try GolfQrCodec.encodeFormat2(x4.round)
        let imported = try store.syncFromQR(link, themeID: "augusta")
        XCTAssertTrue(try store.syncFromQR(link, themeID: "augusta").alreadySynced)
        func model() throws -> GolfCourseHistory {
            let reloaded = GolfLocalStore(rootURL: root)
            return GolfCourseHistory(history: try XCTUnwrap(reloaded.playerHistoryGroups().first { $0.name == golfer }))
        }
        let initial = try model()
        XCTAssertEqual(initial.courses[0].visits, 2)
        XCTAssertEqual(initial.courses[0].holes.first { $0.key.number == 10 }?.measures.holes, 2)
        var edited = imported.entry.round
        edited.players[1].score.penalties[0] = [.init(field: .out100, kind: .ob)]
        _ = try store.archiveRound(edited, replacingFilename: imported.entry.filename)
        XCTAssertEqual(try model().courses[0].measures.penaltyStrokes, 2)
        XCTAssertEqual(try model().courses[0].visits, 2)
        try store.removePlayer(slot: 1, from: imported.entry.filename)
        XCTAssertEqual(try model().courses[0].visits, 1)
        XCTAssertEqual(try model().courses[0].measures.penaltyStrokes, 0)
        let remaining = try XCTUnwrap(store.listArchivedRounds().first { $0.round.holeCount == 18 })
        try store.deleteArchivedRound(filename: remaining.filename)
        XCTAssertNil(store.playerHistoryGroups().first { $0.name == golfer })
        XCTAssertEqual(initial.courses[0].visits, 2)
    }
}
