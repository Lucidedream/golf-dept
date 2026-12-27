import Foundation
import XCTest
@testable import ScorecardCore

final class ParChatHistoryTests: XCTestCase {
    private let home = ParChat.Scope(golfer: "Alex")
    private let service = "https://chat.invalid/v1/caddie"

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
}
