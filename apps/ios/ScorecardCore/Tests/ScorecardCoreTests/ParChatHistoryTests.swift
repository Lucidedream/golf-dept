import Foundation
import XCTest
@testable import ScorecardCore

final class ParChatHistoryTests: XCTestCase {
    private let home = ParChat.Scope(golfer: "Alex")
    private let service = "https://chat.invalid/v1/caddie"

    func testReviewLabelPersistsLocallyWhileReplayKeepsFullInstructionAndLegacyLoads() throws {
        let scope = ParChat.Scope(golfer: "Alex", course: "Bellwick", reviewID: "review")
        var chat = try XCTUnwrap(ParChat(question: CaddieRoundReview.instruction, scope: scope,
                                       displayQuestion: "Review my round at Bellwick"))
        chat.answer("Practice putting.", turnID: chat.turns[0].id, endpoint: service)
        let restored = try JSONDecoder().decode(ParChat.self, from: JSONEncoder().encode(chat))
        XCTAssertEqual(restored.title, "Review round")
        XCTAssertTrue(restored.hasDefaultReviewTitle)
        XCTAssertEqual(restored.turns[0].displayQuestion, "Review my round at Bellwick")
        let replay = restored.onlineHistory(in: scope, endpoint: service)
        XCTAssertEqual(replay.first?.content, CaddieRoundReview.instruction)
        XCTAssertFalse(replay.contains { $0.content.contains("Bellwick") })
        var json = try XCTUnwrap(JSONSerialization.jsonObject(with: JSONEncoder().encode(chat)) as? [String: Any])
        var turns = try XCTUnwrap(json["turns"] as? [[String: Any]])
        turns[0].removeValue(forKey: "displayQuestion")
        json["turns"] = turns
        json["title"] = String(CaddieRoundReview.instruction.prefix(59)) + "…"
        var legacy = try JSONDecoder().decode(ParChat.self, from: JSONSerialization.data(withJSONObject: json))
        XCTAssertNil(legacy.turns[0].displayQuestion)
        XCTAssertEqual(legacy.turns[0].question, CaddieRoundReview.instruction)
        XCTAssertEqual(legacy.turns[0].answer, "Practice putting.")
        XCTAssertTrue(legacy.hasDefaultReviewTitle)
        legacy.rename("Review this selected scorecard: my putting")
        XCTAssertFalse(legacy.hasDefaultReviewTitle)
    }

    func testSharedEvidenceAndUnclassifiedLegacyAnswersNeverReplayAfterPermissionChanges() throws {
        var chat = try XCTUnwrap(ParChat(question: "Assess my saved stats", scope: home))
        chat.answer("Private bounded assessment", turnID: chat.turns[0].id, endpoint: service,
                    sharedGolfEvidence: true)
        chat.ask("General golf question", in: home)
        XCTAssertTrue(chat.onlineHistory(in: home, endpoint: service).isEmpty)
        chat.answer("General model answer", turnID: chat.turns.last!.id, endpoint: service)
        XCTAssertEqual(chat.onlineHistory(in: home, endpoint: service).map(\.content),
                       ["General golf question", "General model answer"])
        var json = try XCTUnwrap(JSONSerialization.jsonObject(with: JSONEncoder().encode(chat)) as? [String: Any])
        var turns = try XCTUnwrap(json["turns"] as? [[String: Any]])
        for index in turns.indices { turns[index].removeValue(forKey: "sharedGolfEvidence") }
        json["turns"] = turns
        let legacy = try JSONDecoder().decode(ParChat.self, from: JSONSerialization.data(withJSONObject: json))
        XCTAssertEqual(legacy.turns.last?.answer, "General model answer")
        XCTAssertTrue(legacy.onlineHistory(in: home, endpoint: service).isEmpty)
    }

    func testRestartSearchPinRenameAndRemove() throws {
        let root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: root) }
        var archive = ParChatHistory(directory: root)
        XCTAssertNil(ParChat(question: " \n ", scope: home))
        let earlier = Date(timeIntervalSince1970: 100)
        var first = try XCTUnwrap(ParChat(question: "Which wedge?", scope: home, now: earlier))
        first.pinned = true
        first.rename("Greenside play")
        let turn = try XCTUnwrap(first.turns.last)
        first.answer("Aim for a landing spot.", turnID: turn.id, endpoint: service, now: earlier)
        try archive.save(first)
        let second = try XCTUnwrap(ParChat(question: "Putting drills", scope: home))
        try archive.save(second)
        var restored = ParChatHistory(directory: root)
        try restored.load()
        XCTAssertEqual(restored.sessions(in: home).map(\.id), [second.id, first.id])
        XCTAssertEqual(restored.sessions(in: home, pinsFirst: true).map(\.id), [first.id, second.id])
        for query in [" greenside ", "WEDGE", "landing"] {
            let found = try XCTUnwrap(restored.sessions(in: home, search: query).first)
            XCTAssertEqual(found.id, first.id)
            XCTAssertEqual(found.onlineHistory(in: home, endpoint: service).last?.content, "Aim for a landing spot.")
        }
        var continued = try XCTUnwrap(restored.sessions(in: home, search: "greenside").first)
        continued.ask("From deep rough?", in: home, now: second.updated.addingTimeInterval(1))
        continued.pinned = false
        try restored.save(continued)
        XCTAssertEqual(restored.sessions(in: home).map(\.id), [first.id, second.id])
        try restored.remove(first.id)
        var final = ParChatHistory(directory: root)
        try final.load()
        XCTAssertEqual(final.sessions(in: home).map(\.id), [second.id])
    }

    func testLiveRoundIdentitySurvivesReloadAndSeparatesGolfersAndHoles() throws {
        let root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: root) }
        let store = GolfLocalStore(rootURL: root)
        let round = GolfRules.makeRound(course: GolfBuiltInCourses.all[0], frontNineIndex: 0, backNineIndex: nil,
                                        playerConfigs: [("Alex", "Blue")])
        try store.saveActiveRound(round)
        let sidecar = ParRoundStore(directory: root, active: store.activeRoundURL)
        let par = try XCTUnwrap(ParRound(round, options: ParOptions()))
        sidecar.save(par)
        let live = ParChat.Scope(golfer: "Alex", roundID: par.id, course: round.courseName, hole: 1)
        var chat = try XCTUnwrap(ParChat(question: "Lay up?", scope: live))
        chat.answer("Check the landing area", turnID: chat.turns[0].id, endpoint: service)
        var archive = ParChatHistory(directory: root)
        try archive.save(chat)
        var restored = ParChatHistory(directory: root)
        try restored.load()
        let resumed = try XCTUnwrap(sidecar.load(for: XCTUnwrap(store.loadActiveRound())))
        let next = ParChat.Scope(golfer: "Alex", roundID: resumed.id, course: round.courseName, hole: 2)
        XCTAssertEqual(restored.sessions(in: next).first?.id, chat.id)
        XCTAssertEqual(restored.sessions(in: home).first?.origin.hole, 1)
        XCTAssertTrue(restored.sessions(in: .init(golfer: "Robin")).isEmpty)
        XCTAssertTrue(restored.sessions(in: .init(golfer: "Alex", roundID: UUID())).isEmpty)
        XCTAssertTrue(restored.sessions(in: .init(golfer: nil)).isEmpty)
        XCTAssertTrue(chat.onlineHistory(in: next, endpoint: service).isEmpty)
        XCTAssertEqual(chat.onlineHistory(in: live, endpoint: service).count, 2)
    }

    func testChatPortraitUsesEachTurnsParAndDoesNotGuessFromLegacyHoleNumbers() throws {
        let id = UUID()
        let legacy = ParChat.Scope(golfer: "Alex", roundID: id, hole: 4)
        let first = try XCTUnwrap(ParChat(question: "Old question", scope: legacy))
        let data = try JSONEncoder().encode(first)
        XCTAssertFalse(String(decoding: data, as: UTF8.self).contains("holePar"))
        var chat = try JSONDecoder().decode(ParChat.self, from: data)
        chat.ask("Tee plan?", in: .init(golfer: "Alex", roundID: id, hole: 5, holePar: 4))
        chat.ask("Next tee?", in: .init(golfer: "Alex", roundID: id, hole: 6, holePar: 5))
        chat.ask("Off course", in: home)
        let restored = try JSONDecoder().decode(ParChat.self, from: JSONEncoder().encode(chat))
        XCTAssertEqual(restored.turns.map { ParCharacter(par: $0.holePar) }, [.three, .four, .five, .three])
    }

    func testOnlySuccessfulPairsFromCurrentDestinationAreReplayedAndLateRepliesAreDropped() throws {
        var chat = try XCTUnwrap(ParChat(question: "Private score?", scope: home))
        let stale = chat.turns[0].id
        chat.answer("Local only", turnID: stale)
        for index in 1...4 {
            chat.ask("Online \(index)", in: home)
            chat.answer("Reply \(index)", turnID: try XCTUnwrap(chat.turns.last?.id), endpoint: service)
        }
        chat.ask("Cancelled", in: home)
        let cancelled = try XCTUnwrap(chat.turns.last?.id)
        chat.ask("New question", in: home)
        XCTAssertFalse(chat.answer("Too late", turnID: cancelled, endpoint: service))
        XCTAssertEqual(chat.onlineHistory(in: home, endpoint: service).map(\.content),
                       ["Online 2", "Reply 2", "Online 3", "Reply 3", "Online 4", "Reply 4"])
        XCTAssertTrue(chat.onlineHistory(in: home, endpoint: "https://other.invalid").isEmpty)
        XCTAssertTrue(chat.onlineHistory(in: .init(golfer: "Robin"), endpoint: service).isEmpty)
        XCTAssertFalse(String(decoding: try JSONEncoder().encode(chat), as: UTF8.self).contains(service))
    }

    func testReviewScopesIsolateSavedChatsFollowUpsAndReplayButShareGolferMemory() throws {
        let root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: root) }
        let review = ParChat.Scope(golfer: "Alex", reviewID: "selected-card-slot-0-revision-1")
        let otherCard = ParChat.Scope(golfer: "Alex", reviewID: "other-card-slot-0-revision-1")
        let otherSlot = ParChat.Scope(golfer: "Alex", reviewID: "selected-card-slot-1-revision-1")
        let edited = ParChat.Scope(golfer: "Alex", reviewID: "selected-card-slot-0-revision-2")
        let otherGolfer = ParChat.Scope(golfer: "Robin", reviewID: review.reviewID)
        let live = ParChat.Scope(golfer: "Alex", roundID: UUID(), hole: 1)
        var chat = try XCTUnwrap(ParChat(question: "My 7-iron carries 150 yards.", scope: review))
        chat.answer("Provider review", turnID: chat.turns[0].id, endpoint: service)
        for unrelated in [home, live, otherCard, otherSlot, edited, otherGolfer] {
            XCTAssertFalse(chat.visible(in: unrelated))
            chat.ask("Must not append", in: unrelated)
            XCTAssertEqual(chat.turns.count, 1)
            XCTAssertTrue(chat.onlineHistory(in: unrelated, endpoint: service).isEmpty)
        }
        chat.ask("What should I practice?", in: review)
        chat.answer("Provider practice", turnID: chat.turns[1].id, endpoint: service)
        XCTAssertEqual(chat.onlineHistory(in: review, endpoint: service).map(\.content),
                       ["My 7-iron carries 150 yards.", "Provider review", "What should I practice?", "Provider practice"])
        XCTAssertTrue(chat.onlineHistory(in: review, endpoint: "https://other.invalid").isEmpty)
        var history = ParChatHistory(directory: root)
        try history.save(chat)
        let normal = try XCTUnwrap(ParChat(question: "Normal question", scope: home))
        let liveChat = try XCTUnwrap(ParChat(question: "Live question", scope: live))
        let another = try XCTUnwrap(ParChat(question: "Another card", scope: otherCard))
        for session in [normal, liveChat, another] { try history.save(session) }
        var restored = ParChatHistory(directory: root)
        try restored.load()
        XCTAssertEqual(restored.sessions(in: review).map(\.id), [chat.id])
        XCTAssertEqual(Set(restored.sessions(in: home).map(\.id)), [normal.id, liveChat.id])
        XCTAssertEqual(restored.sessions(in: live).map(\.id), [liveChat.id])
        XCTAssertEqual(restored.sessions(in: otherCard).map(\.id), [another.id])
        XCTAssertTrue(restored.sessions(in: otherSlot).isEmpty)
        XCTAssertTrue(restored.sessions(in: otherGolfer).isEmpty)
        XCTAssertEqual(restored.memory(for: "Alex").carries["7-iron"], 150)
        XCTAssertTrue(restored.memory(for: "Robin").facts.isEmpty)
        let resumed = try XCTUnwrap(restored.sessions(in: review).first)
        XCTAssertEqual(resumed.origin.reviewID, review.reviewID)
        XCTAssertEqual(resumed.onlineHistory(in: review, endpoint: service).count, 4)
    }

    func testLegacyScopeWithoutReviewIDRetainsOrdinaryVisibility() throws {
        let old = try JSONDecoder().decode(ParChat.Scope.self, from: Data(#"{"golfer":"Alex"}"#.utf8))
        XCTAssertNil(old.reviewID)
        let chat = try XCTUnwrap(ParChat(question: "Old saved question", scope: old))
        XCTAssertTrue(chat.visible(in: home))
        XCTAssertFalse(chat.visible(in: .init(golfer: "Alex", reviewID: "new-review")))
    }

    func testLiveFactsAndSelectedCourseChatsDoNotReplayInUnrelatedScopes() throws {
        let first = ParChat.Scope(golfer: "Alex", course: "North")
        let other = ParChat.Scope(golfer: "Alex", course: "South")
        let live = ParChat.Scope(golfer: "Alex", roundID: UUID(), course: "North", hole: 2)
        var chat = try XCTUnwrap(ParChat(question: "Score?", scope: live))
        chat.answer("Live score", turnID: chat.turns[0].id, endpoint: service, liveContext: "4 gross")
        XCTAssertEqual(chat.onlineHistory(in: live, endpoint: service, liveContext: "4 gross").count, 2)
        XCTAssertTrue(chat.onlineHistory(in: live, endpoint: service, liveContext: "5 gross").isEmpty)
        XCTAssertTrue(chat.visible(in: home))
        XCTAssertTrue(chat.onlineHistory(in: home, endpoint: service).isEmpty)
        XCTAssertFalse(chat.visible(in: first))
        var course = try XCTUnwrap(ParChat(question: "Plan?", scope: first))
        course.answer("Plan", turnID: course.turns[0].id, endpoint: service)
        XCTAssertTrue(course.onlineHistory(in: other, endpoint: service).isEmpty)
        XCTAssertEqual(course.onlineHistory(in: first, endpoint: service).count, 2)
    }
}
