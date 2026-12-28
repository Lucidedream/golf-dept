import Foundation
import XCTest
@testable import ScorecardCore

final class ParTests: XCTestCase {
    private func round() -> GolfRound {
        var round = GolfRound(courseName: "Private course", holeCount: 9,
                              nines: [1, GolfLimits.noNine], par: Array(repeating: 4, count: 9))
        round.players[0] = GolfPlayer(name: "Alex", tee: "Blue", yards: Array(repeating: 400, count: 9), holeCount: 9)
        round.players[1] = GolfPlayer(name: "Sam", tee: "White", yards: Array(repeating: 350, count: 9), holeCount: 9)
        return round
    }

    func testParCharactersFollowTheActualHoleAndCompletedRecap() throws {
        var r = round()
        r.par[0] = 5
        r.par[1] = 4
        var session = try XCTUnwrap(ParRound(r, options: ParOptions()))
        GolfRules.seedHoleAtPar(&r.players[0].score, hole: 0, par: 3)
        XCTAssertEqual(r.courseHoleNumber(for: 0), 10)
        XCTAssertEqual(ParCharacter(par: r.currentPar), .five)
        r.currentHole = 1
        let finished = try XCTUnwrap(session.moved(from: 0, to: r)?.recap)
        XCTAssertEqual(ParCharacter(par: r.holePar(at: finished)), .five)
        XCTAssertEqual(ParCharacter(par: r.currentPar), .four)
        for par in [3, 0, -1, 2, 6, nil] {
            XCTAssertEqual(ParCharacter(par: par), .three)
        }
        XCTAssertNil(r.holePar(at: -1))
        XCTAssertNil(r.holePar(at: r.holeCount))
    }

    func testScoreReactionsUseGrossAndGiveDoubleParPriority() throws {
        var r = round()
        let cases: [(Int, Int, ScoreReaction.Character, String)] = [
            (5, 2, .albatross, "Albatross"), (3, 1, .eagle, "Hole in One"), (4, 3, .birdie, "Birdie"),
            (3, 3, .par, "Par"), (4, 4, .par, "Par"), (5, 5, .par, "Par"),
            (4, 5, .bogey, "Bogey"), (4, 6, .doubleBogey, "Double Bogey"),
            (4, 7, .tripleBogey, "Triple Bogey"), (3, 6, .doublePar, "Double Par"),
            (4, 8, .doublePar, "Double Par"), (5, 10, .doublePar, "Double Par"),
            (5, 9, .quadrupleBogey, "Quadruple Bogey"), (3, 7, .quadrupleBogey, "Quadruple Bogey")
        ]
        for (par, gross, character, title) in cases {
            var history = ScoreReaction.History()
            r.par[0] = par
            r.players[0].score.in100[0] = gross
            let reaction = try XCTUnwrap(history.leaving(r, slot: 0))
            XCTAssertEqual(reaction.character, character)
            XCTAssertEqual(reaction.title, title)
            XCTAssertEqual(reaction.par, par)
        }
    }

    func testScoreReactionsOnlyConsumePlaybackPerPlayerAndHole() throws {
        var r = round()
        var history = ScoreReaction.History()
        XCTAssertNil(history.leaving(r, slot: 0))
        r.players[1].score.in100[0] = 3
        XCTAssertNil(history.leaving(r, slot: 3))
        r.par[0] = 2
        XCTAssertNil(history.leaving(r, slot: 1))
        r.par[0] = 0
        XCTAssertNil(history.leaving(r, slot: 1))
        r.par[0] = 4
        let first = try XCTUnwrap(history.leaving(r, slot: 1))
        XCTAssertEqual(first.holeNumber, 10)
        XCTAssertEqual(first.playerName, "Sam")
        XCTAssertTrue(history.playbackStarted(first))
        XCTAssertFalse(history.playbackStarted(first))
        XCTAssertNil(history.leaving(r, slot: 1))
        r.players[0].score.in100[0] = 3
        let other = try XCTUnwrap(history.leaving(r, slot: 0))
        XCTAssertEqual(other.character, .birdie)
        XCTAssertTrue(history.playbackStarted(other))
        r.players[1].score.penalties[0] = [GolfPenaltyEvent(field: .out100, kind: .ob)]
        XCTAssertNil(history.leaving(r, slot: 1))
        r.currentHole = 8
        r.players[1].score.in100[8] = 3
        r.players[1].score.penalties[8] = [GolfPenaltyEvent(field: .out100, kind: .ob)]
        let last = try XCTUnwrap(history.leaving(r, slot: 1))
        XCTAssertEqual(last.holeNumber, 18)
        XCTAssertEqual(last.character, .bogey)
        XCTAssertTrue(history.playbackStarted(last))
        r.currentHole = 0
        r.players[1].score.penalties[0] = []
        r.players[1].score.in100[0] = 0
        XCTAssertNil(history.leaving(r, slot: 1))
        r.players[1].score.in100[0] = 4
        XCTAssertNil(history.leaving(r, slot: 1))
    }

    func testScoreReactionsRejectCancelledAndSupersededStarts() throws {
        var r = round()
        r.players[0].score.in100[0] = 3
        var history = ScoreReaction.History()
        let cancelled = try XCTUnwrap(history.leaving(r, slot: 0))
        history.cancelPending()
        XCTAssertFalse(history.playbackStarted(cancelled))

        let superseded = try XCTUnwrap(history.leaving(r, slot: 0))
        r.currentHole = 1
        XCTAssertNil(history.leaving(r, slot: 0))
        XCTAssertFalse(history.playbackStarted(superseded))

        r.currentHole = 0
        let retry = try XCTUnwrap(history.leaving(r, slot: 0))
        let latest = try XCTUnwrap(history.leaving(r, slot: 0))
        XCTAssertFalse(history.playbackStarted(retry))
        XCTAssertTrue(history.playbackStarted(latest))
        XCTAssertNil(history.leaving(r, slot: 0))
    }

    func testScoreReactionsRestoreLegacyHistoryWithoutPendingPlayback() throws {
        var r = round()
        r.players[0].score.in100[0] = 3
        r.players[1].score.in100[0] = 3
        let legacy = Data(#"{"shown":{"1":[0]}}"#.utf8)
        var history = try JSONDecoder().decode(ScoreReaction.History.self, from: legacy)
        let pending = try XCTUnwrap(history.leaving(r, slot: 0))
        let saved = try JSONEncoder().encode(history)
        var restored = try JSONDecoder().decode(ScoreReaction.History.self, from: saved)
        XCTAssertFalse(restored.playbackStarted(pending))
        XCTAssertNil(restored.leaving(r, slot: 1))
        XCTAssertNotNil(restored.leaving(r, slot: 0))
    }

    func testScoreReactionsResumeAcrossSavesButNotAnIdenticalNewRound() throws {
        let base = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: base) }
        let store = GolfLocalStore(rootURL: base)
        let support = base.appendingPathComponent("private")
        let sidecar = ScoreReaction.History.Store(directory: support, active: store.activeRoundURL)
        var r = round()
        r.players[0].score.in100[0] = 3
        var history = ScoreReaction.History()
        let pending = try XCTUnwrap(history.leaving(r, slot: 0))
        try store.saveActiveRound(r)
        sidecar.save(history)
        var resumed = sidecar.load()
        XCTAssertFalse(resumed.playbackStarted(pending))
        XCTAssertNotNil(resumed.leaving(r, slot: 0))
        XCTAssertTrue(history.playbackStarted(pending))
        try store.saveActiveRound(r)
        sidecar.save(history)
        r.players[0].score.in100[0] = 5
        try store.saveActiveRound(r)
        sidecar.save(history)

        let loaded = try XCTUnwrap(store.loadActiveRound())
        var restored = ScoreReaction.History.Store(directory: support, active: store.activeRoundURL).load()
        XCTAssertNil(restored.leaving(loaded, slot: 0))
        try store.saveActiveRound(r)
        var fresh = sidecar.load()
        let next = try XCTUnwrap(fresh.leaving(r, slot: 0))
        XCTAssertEqual(next.character, .bogey)
        XCTAssertFalse(fresh.playbackStarted(pending))
        XCTAssertTrue(fresh.playbackStarted(next))
    }

    func testConfirmedMovesUseDesignatedSlotAndNeverReplay() throws {
        var r = round()
        var options = ParOptions()
        options.slot = 1
        var session = try XCTUnwrap(ParRound(r, options: options))
        GolfRules.seedHoleAtPar(&r.players[0].score, hole: 0, par: 4)
        XCTAssertEqual(GolfRules.holeMove(in: r, to: 1, prompted: []), .askFairway)
        XCTAssertNil(session.moved(from: 0, to: r))
        r.players[0].score.fairways[0] = .hit
        r.currentHole = 1
        let first = try XCTUnwrap(session.moved(from: 0, to: r))
        XCTAssertNil(first.recap)
        XCTAssertTrue(first.brief)
        GolfRules.seedHoleAtPar(&r.players[1].score, hole: 1, par: 4)
        r.currentHole = 2
        XCTAssertEqual(session.moved(from: 1, to: r)?.recap, 1)
        r.currentHole = 1
        XCTAssertNil(session.moved(from: 2, to: r))
        r.currentPlayer = 1
        r.currentHole = 2
        XCTAssertNil(session.moved(from: 1, to: r))
        r.currentHole = 0
        XCTAssertNil(session.moved(from: 2, to: r))
        r.currentHole = 5
        XCTAssertNil(session.moved(from: 0, to: r)?.recap)
        XCTAssertNil(session.finalFeedback(r))
    }

    func testIndependentOptionsAndFinalHole() throws {
        var r = round()
        var options = ParOptions()
        options.briefings = false
        var session = try XCTUnwrap(ParRound(r, options: options))
        GolfRules.seedHoleAtPar(&r.players[0].score, hole: 0, par: 4)
        r.currentHole = 8
        let move = try XCTUnwrap(session.moved(from: 0, to: r))
        XCTAssertFalse(move.brief)
        XCTAssertEqual(move.recap, 0)
        XCTAssertNil(session.finalFeedback(r))
        GolfRules.seedHoleAtPar(&r.players[0].score, hole: 8, par: 4)
        XCTAssertNotNil(session.finalFeedback(r))
        session.options.feedback = false
        XCTAssertNil(session.finalFeedback(r))
        options.slot = 3
        XCTAssertNil(ParRound(r, options: options))
    }

    func testExistingSessionWithoutCaddieRestoresHoundAndOptions() throws {
        let legacy = """
        {"id":"98BD8782-296F-4F3A-9362-3F7510B670D0","furthestHole":3,
         "options":{"slot":1,"speak":true,"briefings":false,"feedback":true}}
        """
        let session = try JSONDecoder().decode(ParRound.self, from: Data(legacy.utf8))
        XCTAssertEqual(session.options.caddie, .hound)
        XCTAssertEqual(session.options.slot, 1)
        XCTAssertTrue(session.options.speak)
        XCTAssertFalse(session.options.briefings)
        XCTAssertEqual(session.furthestHole, 3)
    }

    func testCaddieOverrideAndChangedDefaultAreIndependent() throws {
        let suite = UUID().uuidString
        let defaults = try XCTUnwrap(UserDefaults(suiteName: suite))
        defer { defaults.removePersistentDomain(forName: suite) }
        XCTAssertEqual(Caddie.preferred(in: defaults), .hound)
        defaults.set(Caddie.whippet.rawValue, forKey: Caddie.preferenceKey)
        var options = ParOptions(caddie: .preferred(in: defaults))
        let first = try XCTUnwrap(ParRound(round(), options: options))
        options.caddie = .hound
        let override = try XCTUnwrap(ParRound(round(), options: options))
        XCTAssertEqual(override.options.caddie, .hound)
        XCTAssertEqual(Caddie.preferred(in: defaults), .whippet)
        defaults.set(Caddie.hound.rawValue, forKey: Caddie.preferenceKey)
        XCTAssertEqual(first.options.caddie, .whippet)
        XCTAssertEqual(ParOptions(caddie: .preferred(in: defaults)).caddie, .hound)
    }

    func testResumeAndIdenticalNewRoundDoNotShareSession() throws {
        let base = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: base) }
        let store = GolfLocalStore(rootURL: base)
        let par = ParRoundStore(directory: base.appendingPathComponent("private"), active: store.activeRoundURL)
        var r = round()
        var session = try XCTUnwrap(ParRound(r, options: ParOptions(caddie: .whippet)))
        session.options.speak = true
        r.currentHole = 4
        _ = session.moved(from: 0, to: r)
        r.currentHole = 2
        try store.saveActiveRound(r)
        let original = try Data(contentsOf: store.activeRoundURL)
        par.save(session)
        let loaded = try XCTUnwrap(store.loadActiveRound())
        XCTAssertNotEqual(r.id, loaded.id)
        var restored = try XCTUnwrap(par.load(for: loaded))
        XCTAssertEqual(restored.id, session.id)
        XCTAssertEqual(restored.options.caddie, .whippet)
        XCTAssertTrue(restored.options.speak)
        XCTAssertNil(restored.moved(from: 4, to: loaded))
        XCTAssertEqual(try Data(contentsOf: store.activeRoundURL), original)
        try store.saveActiveRound(r)
        XCTAssertNil(par.load(for: r))
        par.save(session)
        par.save(nil)
        XCTAssertNil(par.load(for: r))
    }

    func testBringParIntoPreexistingRoundPreservesCursorScoresAndSkipsPastHoles() throws {
        let base = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: base) }
        let store = GolfLocalStore(rootURL: base)
        let sidecar = ParRoundStore(directory: base.appendingPathComponent("private"), active: store.activeRoundURL)
        var r = round()
        r.currentHole = 4
        r.currentPlayer = 1
        for hole in 0..<4 {
            GolfRules.seedHoleAtPar(&r.players[1].score, hole: hole, par: 4)
        }
        try store.saveActiveRound(r)
        let original = try Data(contentsOf: store.activeRoundURL)
        let saved = try XCTUnwrap(store.loadActiveRound())
        XCTAssertNil(sidecar.load(for: saved))
        var options = ParOptions()
        options.slot = saved.currentPlayer
        options.speak = true
        options.feedback = false
        let joined = try XCTUnwrap(ParRound(saved, options: options))
        sidecar.save(joined)
        XCTAssertEqual(try Data(contentsOf: store.activeRoundURL), original)
        var restored = try XCTUnwrap(store.loadActiveRound())
        XCTAssertEqual(restored.currentHole, 4)
        XCTAssertEqual(restored.currentPlayer, 1)
        XCTAssertEqual(restored.players, saved.players)
        var session = try XCTUnwrap(sidecar.load(for: restored))
        XCTAssertEqual(session.options, options)
        restored.currentHole = 3
        XCTAssertNil(session.moved(from: 4, to: restored))
        restored.currentHole = 4
        XCTAssertNil(session.moved(from: 3, to: restored))
        restored.currentHole = 5
        XCTAssertTrue(try XCTUnwrap(session.moved(from: 4, to: restored)).brief)
    }

    func testJoiningWhileReviewingEarlierScoresDoesNotReplayThem() throws {
        var r = round()
        r.currentHole = 1
        GolfRules.seedHoleAtPar(&r.players[0].score, hole: 4, par: 4)
        var session = try XCTUnwrap(ParRound(r, options: ParOptions()))
        r.currentHole = 2
        XCTAssertNil(session.moved(from: 1, to: r))
        r.currentHole = 4
        XCTAssertNil(session.moved(from: 2, to: r))
        r.currentHole = 5
        let next = try XCTUnwrap(session.moved(from: 4, to: r))
        XCTAssertNil(next.recap)
        XCTAssertTrue(next.brief)
    }

    func testLocalAnswersDoNotUseTeeLengthAsRemainingOrGuessMissingFacts() throws {
        var r = round()
        GolfRules.seedHoleAtPar(&r.players[1].score, hole: 0, par: 4)
        _ = GolfRules.appendPenalty(&r.players[1].score, hole: 0, field: .out100, kind: .ob)
        var advice = ParAdvice(round: r, slot: 1)
        let tee = try XCTUnwrap(advice.answer("Brief me on this hole"))
        XCTAssertTrue(tee.contains("Hole 10"))
        XCTAssertTrue(tee.contains("350 yards from the tee"))
        XCTAssertTrue(try XCTUnwrap(advice.answer("What’s my score?")).contains("7 gross"))
        XCTAssertFalse(advice.context.contains("Sam"))
        XCTAssertFalse(advice.context.contains("Private course"))
        XCTAssertFalse(advice.context.contains("White"))
        XCTAssertTrue(try XCTUnwrap(advice.answer("Which club? My 7-iron carries 150.")).contains("measured"))
        let reply = try XCTUnwrap(advice.answer("148 yards to the flag. My 7-iron carries 150 and my 6 carries 163."))
        XCTAssertTrue(reply.contains("7-iron"))
        XCTAssertTrue(reply.contains("2 yards long"))
        XCTAssertTrue(try XCTUnwrap(advice.answer("Should I take a little off?")).contains("7-iron"))
        r.par[0] = 0
        r.players[1].yards[0] = 0
        advice = ParAdvice(round: r, slot: 1)
        XCTAssertTrue(try XCTUnwrap(advice.answer("Tee briefing")).contains("No tee yardage"))
        XCTAssertFalse(advice.context.contains("even"))
        XCTAssertNil(advice.answer("Why were featheries expensive?"))
    }

    func testPracticeUsesOnlyCompleteRoundsAndTheSelectedPlayer() {
        var r = round()
        for h in 0..<9 {
            GolfRules.seedHoleAtPar(&r.players[1].score, hole: h, par: 4)
        }
        r.players[1].score.putts[0] = 3
        r.players[1].score.in100[0] = 3
        let complete = ArchivedRoundEntry(filename: "a", round: r)
        r.players[1].score.in100[8] = 0
        r.players[1].score.out100[8] = 0
        let partial = ArchivedRoundEntry(filename: "b", round: r)
        let advice = ParAdvice(history: PlayerHistoryGroup(name: "Sam", rounds: [(partial, 1), (complete, 1)]))
        XCTAssertEqual(advice.recent.map(\.threePutts), [1])
        XCTAssertTrue(advice.practice.contains("10-minute ladder"))
        XCTAssertTrue(ParAdvice().practice.contains("don’t have a complete round"))
    }

    func testUnknownPositionAndUnscoredHolesStayUnknown() throws {
        var advice = ParAdvice(round: round())
        XCTAssertTrue(try XCTUnwrap(advice.answer("How far to the green?")).contains("position"))
        XCTAssertTrue(try XCTUnwrap(advice.answer("What is my score?")).contains("No holes scored"))
        XCTAssertTrue(try XCTUnwrap(advice.answer("Which tee am I playing?")).contains("Blue"))
        XCTAssertTrue(try XCTUnwrap(advice.answer("How many fairways have I hit?")).contains("No fairway"))
        XCTAssertFalse(try XCTUnwrap(advice.answer("148 meters to the flag, my 7-iron carries 150")).contains("closest"))
    }

    @MainActor
    func testOnlineContractAndOfflineFailures() async throws {
        XCTAssertNil(ParChatService(endpoint: "http://example.invalid/v1/caddie", token: "test"))
        let config = URLSessionConfiguration.ephemeral
        config.protocolClasses = [ParStub.self]
        let session = URLSession(configuration: config)
        defer { session.invalidateAndCancel() }
        let service = try XCTUnwrap(ParChatService(endpoint: "https://example.invalid/v1/caddie", token: "test"))
        let long = String(repeating: "🇺🇸", count: 1200)
        let messages = (0..<9).map { ParChatService.Message(role: $0.isMultiple(of: 2) ? "user" : "assistant", content: long) }
        let reply = await service.reply(messages: messages, context: long, session: session)
        XCTAssertEqual(reply, "Local stub")
        let failure = await service.reply(messages: [.init(role: "user", content: "fail")], context: "", session: session)
        XCTAssertNil(failure)
    }
}

private final class ParStub: URLProtocol, @unchecked Sendable {
    override class func canInit(with request: URLRequest) -> Bool { true }
    override class func canonicalRequest(for request: URLRequest) -> URLRequest { request }
    override func stopLoading() {}

    override func startLoading() {
        XCTAssertEqual(request.httpMethod, "POST")
        XCTAssertEqual(request.value(forHTTPHeaderField: "Authorization"), "Bearer test")
        var data = request.httpBody ?? Data()
        if let stream = request.httpBodyStream {
            stream.open()
            defer { stream.close() }
            var buffer = [UInt8](repeating: 0, count: 4096)
            while stream.hasBytesAvailable {
                let n = stream.read(&buffer, maxLength: 4096)
                guard n > 0 else { break }
                data.append(contentsOf: buffer.prefix(n))
            }
        }
        let payload = try? JSONSerialization.jsonObject(with: data) as? [String: Any]
        let messages = payload?["messages"] as? [[String: String]]
        if messages?.last?["content"] == "fail" {
            client?.urlProtocol(self, didFailWithError: URLError(.notConnectedToInternet))
            return
        }
        XCTAssertEqual(messages?.count, 8)
        XCTAssertEqual(messages?.last?["role"], "user")
        XCTAssertEqual(messages?.first?["content"]?.unicodeScalars.count, 2000)
        XCTAssertEqual((payload?["context"] as? String)?.unicodeScalars.count, 2000)
        let response = HTTPURLResponse(url: request.url!, statusCode: 200, httpVersion: nil,
                                       headerFields: ["Content-Type": "application/json"])!
        client?.urlProtocol(self, didReceive: response, cacheStoragePolicy: .notAllowed)
        client?.urlProtocol(self, didLoad: Data(#"{"reply":"Local stub"}"#.utf8))
        client?.urlProtocolDidFinishLoading(self)
    }
}
