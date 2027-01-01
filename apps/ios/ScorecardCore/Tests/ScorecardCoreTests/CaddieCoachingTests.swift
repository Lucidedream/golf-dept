import Foundation
import XCTest
@testable import ScorecardCore

final class CaddieCoachingTests: XCTestCase {
    private let start = Calendar(identifier: .gregorian).date(from: DateComponents(year: 2025, month: 1, day: 2, hour: 12))!

    private func directory() throws -> URL {
        let url = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        try FileManager.default.createDirectory(at: url, withIntermediateDirectories: true)
        addTeardownBlock { try FileManager.default.removeItem(at: url) }
        return url
    }

    private func card(_ date: String, holes: Int = 9, putts: Int = 2,
                      entered: Int? = nil, name: String = "Fixture") -> ArchivedRoundEntry {
        var round = GolfRound(id: date, courseName: "Synthetic", dateYmd: GolfDateCodec.parse(date) ?? 0,
                              holeCount: holes, nines: holes == 9 ? [0, GolfLimits.noNine] : [0, 1],
                              par: Array(repeating: 4, count: holes))
        round.players[0] = GolfPlayer(name: name, tee: "Fixture tee", holeCount: holes)
        for hole in 0..<(entered ?? holes) {
            round.players[0].score.in100[hole] = putts + 1
            round.players[0].score.out100[hole] = 2
            round.players[0].score.putts[hole] = putts
            round.players[0].score.fairways[hole] = .hit
        }
        return ArchivedRoundEntry(filename: "\(date)-\(holes)", round: round)
    }

    func testReadDoesNotCreateFilesAndRoundTripKeepsAttributionPrivateTextAndPractice() throws {
        let directory = try directory()
        var store = CaddieCoachingStore(directory: directory)
        try store.load()
        XCTAssertTrue(try FileManager.default.contentsOfDirectory(atPath: directory.path).isEmpty)
        var plan = CoachingPlan(title: "Private goal", recommendation: "Private advice",
                                focus: .putting, caddie: .whippet, sourceTurn: UUID(), now: start)
        XCTAssertTrue(plan.recordPractice(minutes: 10, reflection: "Private note", now: start))
        try store.save(plan, for: "Fixture")
        var restored = CaddieCoachingStore(directory: directory)
        try restored.load()
        XCTAssertEqual(restored.plans(for: "Fixture"), [plan])
        XCTAssertEqual(restored.plans(for: "Fixture").first?.caddie, .whippet)
        XCTAssertEqual(try FileManager.default.contentsOfDirectory(atPath: directory.path), ["caddie-coaching-v1.json"])
        let file = directory.appendingPathComponent("caddie-coaching-v1.json")
        XCTAssertEqual(try file.resourceValues(forKeys: [.isExcludedFromBackupKey]).isExcludedFromBackup, true)
        XCTAssertEqual(try FileManager.default.attributesOfItem(atPath: file.path)[.posixPermissions] as? Int, 0o600)
        XCTAssertEqual(restored.namedGolfers, ["Fixture"])
        let practice = plan.practice[0]
        XCTAssertTrue(plan.editPractice(practice.id, minutes: 20, reflection: "Corrected"))
        try restored.save(plan, for: "Fixture")
        var edited = CaddieCoachingStore(directory: directory)
        try edited.load()
        let update = try XCTUnwrap(edited.plans(for: "Fixture").first?.practice.first)
        XCTAssertEqual(update.date, practice.date)
        XCTAssertEqual(update.minutes, 20)
        XCTAssertEqual(update.reflection, "Corrected")
    }

    func testExactGolferGuestAndSeparateAccountRootsNeverSharePlansOrPermitMovingIdentity() throws {
        let directory = try directory()
        var store = CaddieCoachingStore(directory: directory)
        let plan = CoachingPlan(title: "Named")
        try store.save(plan, for: "guest")
        try store.save(CoachingPlan(title: "Guest"), for: nil)
        try store.save(CoachingPlan(title: "Other"), for: "Guest")
        XCTAssertEqual(store.plans(for: nil).first?.title, "Guest")
        XCTAssertEqual(store.plans(for: "Guest").first?.title, "Other")
        XCTAssertTrue(store.plans(for: " guest").isEmpty)
        XCTAssertThrowsError(try store.save(plan, for: "Other"))
        var separate = CaddieCoachingStore(directory: try self.directory())
        try separate.load()
        XCTAssertTrue(separate.plans(for: "guest").isEmpty)
        try store.remove(plan.id, for: "Other")
        XCTAssertEqual(store.plans(for: "guest"), [plan])
    }

    func testLifecycleIsExplicitAndRemovalPersistsWithoutTouchingOtherPlans() throws {
        let directory = try directory()
        var store = CaddieCoachingStore(directory: directory)
        var plan = CoachingPlan(title: "Putting", targetSessions: 1, now: start)
        XCTAssertFalse(plan.recordPractice(minutes: 0, now: start))
        XCTAssertFalse(plan.recordPractice(minutes: 601, now: start))
        XCTAssertFalse(plan.recordPractice(minutes: 10, now: start.addingTimeInterval(-1)))
        XCTAssertTrue(plan.recordPractice(minutes: 10, now: start))
        XCTAssertEqual(plan.status, .active, "Meeting a target must not auto-complete a plan")
        try store.save(plan, for: "Fixture")
        plan.edit(title: "Revised", recommendation: "Steps", focus: .accuracy, targetSessions: 4,
                  status: .paused, reflection: "Still learning")
        XCTAssertFalse(plan.recordPractice(minutes: 10, now: start))
        plan.edit(title: "Revised", recommendation: "Steps", focus: .accuracy, targetSessions: 4,
                  status: .completed, reflection: "Finished by me")
        XCTAssertFalse(plan.recordPractice(minutes: 10, now: start))
        try store.save(plan, for: "Fixture")
        var restored = CaddieCoachingStore(directory: directory)
        try restored.load()
        XCTAssertEqual(restored.plans(for: "Fixture").first?.status, .completed)
        plan.removePractice(plan.practice[0].id)
        XCTAssertTrue(plan.practice.isEmpty)
        try restored.remove(plan.id, for: "Fixture")
        var removed = CaddieCoachingStore(directory: directory)
        try removed.load()
        XCTAssertTrue(removed.plans(for: "Fixture").isEmpty)
    }

    func testQuickPracticeSavesOnlyToCurrentActivePlanAndKeepsTheLatestEdits() throws {
        let root = try directory()
        var store = CaddieCoachingStore(directory: root)
        var plan = CoachingPlan.starter(focus: .accuracy, title: "Accuracy", steps: "Ten minutes", now: start)
        try store.save(plan, for: "Guest")
        let guest = CoachingPlan(title: "Putting", now: start)
        try store.save(guest, for: nil)
        try store.recordPractice(planID: guest.id, for: nil, now: start)
        XCTAssertThrowsError(try store.recordPractice(planID: plan.id, for: nil, now: start))
        XCTAssertThrowsError(try store.recordPractice(planID: plan.id, for: "guest", now: start))
        XCTAssertThrowsError(try store.recordPractice(planID: plan.id, for: "Guest", minutes: 0, now: start))
        plan.edit(title: "Revised", recommendation: plan.recommendation, focus: plan.focus,
                  targetSessions: plan.targetSessions, status: .active, reflection: "Keep")
        try store.save(plan, for: "Guest")
        try store.recordPractice(planID: plan.id, for: "Guest", minutes: 15, reflection: "Private", now: start)
        var restored = CaddieCoachingStore(directory: root)
        try restored.load()
        XCTAssertEqual(restored.plans(for: nil).first?.practice.map(\.minutes), [10])
        let saved = try XCTUnwrap(restored.plans(for: "Guest").first)
        XCTAssertEqual(saved.title, "Revised")
        XCTAssertEqual(saved.practice.map(\.minutes), [15])
        XCTAssertEqual(saved.practice.first?.reflection, "Private")
        XCTAssertEqual(saved.reflection, "Keep")
        plan.edit(title: "Paused", recommendation: "", focus: .accuracy,
                  targetSessions: 3, status: .paused, reflection: "")
        try restored.save(plan, for: "Guest")
        XCTAssertThrowsError(try restored.recordPractice(planID: plan.id, for: "Guest", now: start))
        try restored.remove(plan.id, for: "Guest")
        XCTAssertThrowsError(try restored.recordPractice(planID: plan.id, for: "Guest", now: start))
        XCTAssertTrue(restored.plans(for: "Guest").isEmpty)
    }

    func testDraftsDoNotWriteAndFailedWriteDoesNotChangeInMemoryPlan() throws {
        let directory = try directory()
        var store = CaddieCoachingStore(directory: directory)
        var plan = CoachingPlan(title: "Original", now: start)
        try store.save(plan, for: nil)
        XCTAssertTrue(plan.recordPractice(minutes: 10, now: start))
        XCTAssertTrue(store.plans(for: nil)[0].practice.isEmpty)
        let file = directory.appendingPathComponent("caddie-coaching-v1.json")
        try FileManager.default.removeItem(at: file)
        try FileManager.default.createDirectory(at: file, withIntermediateDirectories: false)
        XCTAssertThrowsError(try store.save(plan, for: nil))
        XCTAssertTrue(store.plans(for: nil)[0].practice.isEmpty)
    }

    func testCorruptOrUnknownArchivesAreNotOverwritten() throws {
        for content in ["broken", #"{"version":99,"plans":{},"dismissed":{}}"#] {
            let directory = try directory()
            let file = directory.appendingPathComponent("caddie-coaching-v1.json")
            try Data(content.utf8).write(to: file)
            var store = CaddieCoachingStore(directory: directory)
            XCTAssertThrowsError(try store.load())
            XCTAssertThrowsError(try store.save(CoachingPlan(title: "New"), for: nil))
            XCTAssertEqual(try String(contentsOf: file, encoding: .utf8), content)
        }
    }

    func testPromptsAreRelevantDismissiblePersistentAndNeverWriteOnRead() throws {
        let directory = try directory()
        var store = CaddieCoachingStore(directory: directory)
        var plan = CoachingPlan(title: "Putting", now: start)
        try store.save(plan, for: "Fixture")
        XCTAssertNil(store.prompt(for: "Other", moment: .beforeRound, now: start))
        XCTAssertNil(store.prompt(for: "Fixture", moment: .afterRound, now: start))
        XCTAssertNil(store.prompt(for: "Fixture", moment: .betweenRounds, now: start))
        let prompt = try XCTUnwrap(store.prompt(for: "Fixture", moment: .beforeRound, now: start))
        let file = directory.appendingPathComponent("caddie-coaching-v1.json")
        let oldData = try Data(contentsOf: file)
        _ = store.prompt(for: "Fixture", moment: .betweenRounds, now: start.addingTimeInterval(4 * 86400))
        XCTAssertEqual(try Data(contentsOf: file), oldData)
        try store.dismiss(prompt, for: "Fixture")
        var restored = CaddieCoachingStore(directory: directory)
        try restored.load()
        XCTAssertNil(restored.prompt(for: "Fixture", moment: .beforeRound, now: start))
        XCTAssertTrue(plan.recordPractice(minutes: 10, now: start))
        try restored.save(plan, for: "Fixture")
        for day in [0, 1, 2, 6] {
            XCTAssertNil(restored.prompt(for: "Fixture", moment: .afterRound,
                                         reviewedDay: GolfDateCodec.encode(year: 2025, month: 1, day: day),
                                         now: start.addingTimeInterval(3 * 86400)))
        }
        XCTAssertNotNil(restored.prompt(for: "Fixture", moment: .afterRound, reviewedDay: GolfDateCodec.parse("2025-01-03"),
                                        now: start.addingTimeInterval(3 * 86400)))
        XCTAssertNotNil(restored.prompt(for: "Fixture", moment: .beforeRound, now: start))
        plan.edit(title: plan.title, recommendation: "", focus: .putting, targetSessions: 3,
                  status: .paused, reflection: "")
        try restored.save(plan, for: "Fixture")
        XCTAssertNil(restored.prompt(for: "Fixture", moment: .beforeRound, now: start))
    }

    func testQRRescanEditAndDeletionRefreshTheSameGoalAndBoundedProgress() throws {
        let store = GolfLocalStore(rootURL: try directory())
        let plans = (0...10).map { CoachingPlan(title: "PRIVATE_\($0)", targetSessions: $0 + 1, now: start) }
        let plan = plans.last!
        let link = try GolfQrCodec.encodeFormat2(card("2025-01-04").round)
        let sync = try store.syncFromQR(link, themeID: "augusta")
        func evidence() -> CoachingEvidence {
            let history = store.playerHistoryGroups().first { $0.name == "Fixture" }
            return CoachingEvidence(plan: plan, golfer: "Fixture", profile: history.map(GolfPerformanceProfile.init(history:)),
                                    now: start.addingTimeInterval(10 * 86400))
        }
        XCTAssertEqual(evidence().after.average9, 45)
        var edited = sync.entry.round
        edited.players[0].score.in100[0] = 1
        try store.archiveRound(edited, replacingFilename: sync.entry.filename)
        XCTAssertTrue(try store.syncFromQR(link, themeID: "augusta").alreadySynced)
        let window = evidence()
        XCTAssertEqual(window.after.cards, 1)
        XCTAssertEqual(window.after.average9, 43)
        XCTAssertEqual(window.after.puttingHoles, 8)
        XCTAssertEqual(window.after.greensEligible, 8)
        let progress = CoachingProgress(plans: plans, evidence: Dictionary(uniqueKeysWithValues: plans.map { ($0.id, window) }))
        let tools = CaddieGolfTools(caddie: .hound, question: "How is practice going?", coaching: progress)
        let result = try XCTUnwrap(tools.results.first)
        XCTAssertTrue(result.facts[0].contains("practice sessions=0/11"))
        XCTAssertTrue(result.facts[0].contains("9-hole n=1 avg 43.0"))
        XCTAssertFalse(result.facts.joined().contains("PRIVATE"))
        XCTAssertLessThanOrEqual(try JSONEncoder().encode(result).count, 8192)
        try store.deleteArchivedRound(filename: sync.entry.filename)
        XCTAssertEqual(evidence().after.cards, 0)
    }

    func testEvidenceUsesExactGolferReliableDatesAndSeparateLengthsAndUpdatesAfterEditsOrDeletion() throws {
        let plan = CoachingPlan(title: "Putting", now: start)
        let cards = [card("2025-01-01"), card("2025-01-02"), card("2025-01-03", putts: 1),
                     card("2025-01-04", holes: 18), card("2025-01-05", entered: 2),
                     card("2025-01-06", name: "Other"), card("2030-01-01"), card("invalid")]
        let history = PlayerHistoryGroup(name: "Fixture", rounds: cards.map { ($0, 0) })
        let now = start.addingTimeInterval(10 * 86400)
        let evidence = CoachingEvidence(plan: plan, golfer: "Fixture", history: history, now: now)
        XCTAssertEqual(evidence.before.cards, 1)
        XCTAssertEqual(evidence.after.cards, 3)
        XCTAssertEqual(evidence.after.holes, 29)
        XCTAssertEqual(evidence.after.complete9, 1)
        XCTAssertEqual(evidence.after.complete18, 1)
        XCTAssertEqual(evidence.after.average9, 36)
        XCTAssertEqual(evidence.after.average18, 90)
        XCTAssertEqual(evidence.after.putts, 49)
        XCTAssertEqual(CoachingEvidence(plan: plan, golfer: "Other", history: history, now: now).after.cards, 0)
        let edited = PlayerHistoryGroup(name: "Fixture", rounds: [(card("2025-01-03", putts: 3), 0)])
        XCTAssertEqual(CoachingEvidence(plan: plan, golfer: "Fixture", history: edited, now: now).after.putts, 27)
        XCTAssertEqual(CoachingEvidence(plan: plan, golfer: "Fixture", history: nil, now: now).after.cards, 0)
    }

    func testConsentIsSeparateAndProgressCannotSerializePrivateTextOrAttribution() throws {
        var plan = CoachingPlan(title: "PRIVATE_GOAL", recommendation: "PRIVATE_ADVICE",
                                focus: .putting, caddie: .hound, sourceTurn: UUID(), now: start)
        plan.edit(title: plan.title, recommendation: plan.recommendation, focus: .putting,
                  targetSessions: 3, status: .active, reflection: "PRIVATE_REFLECTION")
        XCTAssertTrue(plan.recordPractice(minutes: 12, reflection: "PRIVATE_NOTE", now: start))
        let denied = CaddieGolfTools(caddie: .hound, question: "")
        XCTAssertNil(denied.exchange)
        let progress = CoachingProgress(plans: [plan])
        for caddie in Caddie.allCases {
            let tools = CaddieGolfTools(caddie: caddie, question: "", coaching: progress)
            XCTAssertEqual(tools.results.map(\.name), [.coachingProgress])
            let text = String(decoding: try JSONEncoder().encode(tools.results), as: UTF8.self)
            XCTAssertTrue(text.contains("practice minutes=12"))
            XCTAssertFalse(text.contains("PRIVATE"))
            XCTAssertFalse(text.contains(plan.id.uuidString))
            XCTAssertFalse(text.contains("Hound"))
        }
    }
}
