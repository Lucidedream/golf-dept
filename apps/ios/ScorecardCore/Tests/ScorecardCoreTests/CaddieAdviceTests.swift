import Foundation
import XCTest
@testable import ScorecardCore

final class CaddieAdviceTests: XCTestCase {
    private func round() -> GolfRound {
        var round = GolfRound(courseName: "Private course", holeCount: 9,
                              nines: [1, GolfLimits.noNine], par: Array(repeating: 4, count: 9))
        round.players[0] = GolfPlayer(name: "Private golfer", tee: "Private tee",
                                      yards: Array(repeating: 400, count: 9), holeCount: 9)
        round.players[1] = GolfPlayer(name: "Selected golfer", tee: "Selected tee",
                                      yards: Array(repeating: 350, count: 9), holeCount: 9)
        return round
    }

    private func memory() -> CaddieMemory {
        var memory = CaddieMemory()
        memory.learn("My 7-iron carries 148 yards. My 6-iron carries 160 yards. My usual miss is right. My goal is to break 90.")
        return memory
    }

    func testContextKeepsSelectedCurrentScorecardNumbersAnonymousAndDistancesUnmeasured() {
        var round = round()
        GolfRules.seedHoleAtPar(&round.players[0].score, hole: 0, par: 3)
        GolfRules.seedHoleAtPar(&round.players[1].score, hole: 0, par: 4)
        _ = GolfRules.appendPenalty(&round.players[1].score, hole: 0, field: .out100, kind: .ob)
        round.players[1].score.fairways[0] = .hit
        let context = ParAdvice(round: round, slot: 1).context(caddie: .hound, memory: nil)
        XCTAssertTrue(context.contains("Hole 10. Par 4."))
        XCTAssertTrue(context.contains("Tee length 350 yards, not distance remaining."))
        XCTAssertTrue(context.contains("7 gross, 3 over through 1 of 9, with 2 putts."))
        XCTAssertTrue(context.contains("Current hole: 7 gross, 2 putts."))
        XCTAssertTrue(context.contains("Fairways hit: 1 from 1 recorded answers."))
        for excluded in ["Private", "Selected", "400", "3 gross"] {
            XCTAssertFalse(context.contains(excluded), excluded)
        }
        round.currentHole = 1
        let next = ParAdvice(round: round, slot: 1).context
        XCTAssertTrue(next.contains("Hole 11."))
        XCTAssertTrue(next.contains("Current hole unscored."))
        XCTAssertTrue(next.contains("7 gross"))
        round.par[1] = 3
        GolfRules.seedHoleAtPar(&round.players[1].score, hole: 1, par: 3)
        round.players[1].score.fairways[1] = .hit
        XCTAssertTrue(ParAdvice(round: round, slot: 1).context.contains("Fairways hit: 1 from 1 recorded answers."))
    }

    func testMissingAndInvalidCurrentFactsStayUnknown() {
        var round = round()
        round.par[0] = 0
        round.players[0].yards[0] = 0
        let context = ParAdvice(round: round).context
        XCTAssertTrue(context.contains("Tee length not recorded."))
        XCTAssertTrue(context.contains("No holes scored yet."))
        XCTAssertTrue(context.contains("Current hole unscored."))
        XCTAssertTrue(context.contains("No fairway answers recorded."))
        XCTAssertFalse(context.contains("Par 0"))
        XCTAssertFalse(context.contains("even"))
        XCTAssertTrue(ParAdvice(round: round, slot: 3).context.contains("No current scorecard supplied."))
        round.currentHole = round.holeCount
        XCTAssertTrue(ParAdvice(round: round).context.contains("No current scorecard supplied."))
    }

    func testPartialParCoverageDoesNotDropKnownAnswersOrBorrowAnotherGolfersProfile() {
        var round = round()
        round.par[1] = 0
        for hole in [0, 1] {
            round.players[1].score.in100[hole] = 4
            round.players[1].score.fairways[hole] = .hit
        }
        let profile = GolfPerformanceProfile(history: .init(name: round.players[1].name, rounds: [
            (.init(filename: "private", round: round), 1)
        ]))
        let facts = ParAdvice(round: round, slot: 1).context
        XCTAssertTrue(facts.contains("1 from 1 recorded answers"))
        XCTAssertTrue(facts.contains("zero may be missing"))
        let wrong = ParAdvice(round: round, slot: 0).context(caddie: .hound, memory: nil,
            performance: profile, question: "this hole", pastRound: false)
        XCTAssertFalse(wrong.contains("Saved history"))
        let tools = CaddieGolfTools(caddie: .hound, question: "this hole", performance: profile,
                                    round: round, slot: 0)
        XCTAssertEqual(tools.results.map(\.name), [.currentRound])
    }

    func testContextRequiresExplicitMemoryForBothProfilesAndExcludesArchivedHistory() {
        var archived = round()
        for hole in 0..<archived.holeCount {
            archived.players[0].score.in100[hole] = 17
        }
        let history = PlayerHistoryGroup(name: "Private history golfer", rounds: [
            (ArchivedRoundEntry(filename: "private-history.json", round: archived), 0)
        ])
        let advice = ParAdvice(round: round(), history: history)
        for caddie in Caddie.allCases {
            let empty = advice.context(caddie: caddie, memory: nil)
            XCTAssertTrue(empty.hasPrefix(CaddiePersonality.profile(caddie).contextHeader + "\n"))
            XCTAssertEqual(empty, ParAdvice(round: round()).context(caddie: caddie, memory: nil))
            XCTAssertFalse(empty.contains("7-iron"))
            XCTAssertFalse(empty.contains("153"))
            XCTAssertFalse(empty.contains("history"))
            let shared = advice.context(caddie: caddie, memory: memory())
            XCTAssertTrue(shared.contains("7-iron=148yd"))
            XCTAssertTrue(shared.contains("miss=right"))
            XCTAssertFalse(shared.contains("Private"))
            XCTAssertFalse(shared.contains("My usual"))
            XCTAssertLessThanOrEqual(shared.unicodeScalars.count, 2000)
            XCTAssertEqual(empty, advice.context(caddie: caddie, memory: CaddieMemory()))
            XCTAssertEqual(empty, advice.context(caddie: caddie, memory: nil))
        }
    }

    func testOldSavedRoundCardsStillDecode() throws {
        let data = Data(#"[{"date":"2026-12-01","holes":9,"strokes":43,"threePutts":2}]"#.utf8)
        let cards = try JSONDecoder().decode([ParAdvice.Recent].self, from: data)
        let saved = try JSONEncoder().encode(cards)
        let restored = try JSONDecoder().decode([ParAdvice.Recent].self, from: saved)
        XCTAssertEqual(restored.first?.date, "2026-12-01")
        XCTAssertEqual(restored.first?.holes, 9)
        XCTAssertEqual(restored.first?.strokes, 43)
        XCTAssertEqual(restored.first?.threePutts, 2)
    }

    func testAutomaticBriefingsFeedbackAndFinalFeedbackRemainOfflineWithLiveChoice() throws {
        var round = round()
        let original = round
        let houndBrief = ParAdvice.briefing(round, slot: 0)
        let whippetBrief = ParAdvice.briefing(round, slot: 0, caddie: .whippet)
        XCTAssertNotEqual(houndBrief, whippetBrief)
        XCTAssertTrue(houndBrief.contains("comfortable pitch"))
        XCTAssertTrue(whippetBrief.contains("shorter approach"))
        round.currentHole = 8
        round.players[0].score.in100[8] = 3
        round.players[0].score.putts[8] = 1
        var session = try XCTUnwrap(ParRound(round, options: ParOptions()))
        let hound = try XCTUnwrap(session.finalFeedback(round))
        session.options.caddie = .whippet
        let whippet = try XCTUnwrap(session.finalFeedback(round))
        XCTAssertNotEqual(hound, whippet)
        for reply in [hound, whippet] {
            XCTAssertTrue(reply.contains("1 under on this hole"))
            XCTAssertTrue(reply.contains("through 1"))
        }
        XCTAssertEqual(ParAdvice.briefing(original, slot: 0), houndBrief)
        XCTAssertEqual(ParAdvice.feedback(round, slot: 0, hole: 8), hound)
    }

    @MainActor
    func testPreviouslyLocalQuestionsUseTheChatServiceForBothIdentitiesAndConsentStates() async throws {
        let config = URLSessionConfiguration.ephemeral
        config.protocolClasses = [CaddieRequestStub.self]
        let session = URLSession(configuration: config)
        defer { session.invalidateAndCancel() }
        let service = try XCTUnwrap(ParChatService(endpoint: "https://caddie.invalid/v1/caddie",
                                                  token: "synthetic-client"))
        let advice = ParAdvice(round: round(), slot: 1)
        for caddie in Caddie.allCases {
            for included in [false, true] {
                let context = advice.context(caddie: caddie, memory: included ? memory() : nil)
                for question in ["What's my score?", "How many fairways have I hit?", "Brief me on this hole",
                                 "Putting practice", "150 to pin", "Should I take a little off?",
                                 "What do you remember about me?", "What is a birdie?", "Warm up"] {
                    let response = await service.reply(messages: [.init(role: "user", content: question)],
                                                       context: context, session: session)
                    XCTAssertEqual(response, "Provider fixture: \(question)\n\(context)")
                    XCTAssertNil(response?.range(of: #"\b\d{4}-\d{2}-\d{2}\b"#, options: .regularExpression))
                }
            }
        }
    }

    @MainActor
    func testOptInHistoryUsesTheUnchangedChatRequestForBothIdentitiesAndIndependentMemoryConsent() async throws {
        let config = URLSessionConfiguration.ephemeral
        config.protocolClasses = [CaddieRequestStub.self]
        let session = URLSession(configuration: config)
        defer { session.invalidateAndCancel() }
        let service = try XCTUnwrap(ParChatService(endpoint: "https://caddie.invalid/v1/caddie",
                                                  token: "synthetic-client"))
        let saved = (1...24).map { day -> (ArchivedRoundEntry, Int) in
            var card = round()
            card.dateYmd = GolfDateCodec.encode(year: 2025, month: 1, day: day)!
            for hole in 0..<9 { GolfRules.seedHoleAtPar(&card.players[1].score, hole: hole, par: 4) }
            card.players[1].score.in100[0] += day
            return (ArchivedRoundEntry(filename: "synthetic-\(day).json", round: card), 1)
        }
        let history = PlayerHistoryGroup(name: "Selected golfer", rounds: saved)
        let performance = GolfPerformanceProfile(history: history)
        let advice = ParAdvice(round: round(), slot: 1, history: history)
        for caddie in Caddie.allCases {
            for shareHistory in [false, true] {
                for shareMemory in [false, true] {
                    for question in ["How well do you know my golf game?", "How was my last round?", "How is my putting?"] {
                        let context = advice.context(caddie: caddie, memory: shareMemory ? memory() : nil,
                                                     performance: shareHistory ? performance : nil,
                                                     question: question, pastRound: false)
                        XCTAssertEqual(context.contains("Saved history: 24 scored cards"), shareHistory)
                        XCTAssertEqual(context.contains("7-iron=148yd"), shareMemory)
                        let response = await service.reply(messages: [.init(role: "user", content: question)],
                                                           context: context, session: session)
                        XCTAssertEqual(response, "Provider fixture: \(question)\n\(context)")
                    }
                }
            }
        }
    }

    @MainActor
    func testSwingFeedbackRequiresAuthorizationAndSendsOnlyTheReviewedMeasurements() async throws {
        let config = URLSessionConfiguration.ephemeral
        config.protocolClasses = [CaddieRequestStub.self]
        let session = URLSession(configuration: config)
        defer { session.invalidateAndCancel() }
        let service = try XCTUnwrap(ParChatService(endpoint: "https://caddie.invalid/swing",
                                                  token: "synthetic-client"))
        let timing = try XCTUnwrap(SwingVideoTiming(takeaway: 21, top: 21.9, impact: 22.2, duration: 40))
        for caddie in Caddie.allCases {
            let feedback = try XCTUnwrap(SwingVideoFeedback(timing: timing, caddie: caddie))
            let denied = await feedback.send(using: service, session: session, authorized: { false }) { _ in }
            XCTAssertNil(denied)
            let reply = await feedback.send(using: service, session: session, authorized: { true }) { _ in }
            XCTAssertEqual(reply, "Provider fixture: \(feedback.message.content)\n\(CaddiePersonality.profile(caddie).contextHeader)")
        }
    }

    @MainActor
    func testChatServiceDoesNotReplaceProviderFailureWithAdvice() async throws {
        let config = URLSessionConfiguration.ephemeral
        config.protocolClasses = [CaddieRequestStub.self]
        let session = URLSession(configuration: config)
        defer { session.invalidateAndCancel() }
        let service = try XCTUnwrap(ParChatService(endpoint: "https://caddie.invalid/v1/caddie",
                                                  token: "synthetic-client"))
        for question in ["unavailable", "invalid-reply", "empty-reply", "disconnected"] {
            let response = await service.reply(messages: [.init(role: "user", content: question)],
                                               context: ParAdvice().context(caddie: .hound, memory: nil),
                                               session: session)
            XCTAssertNil(response, question)
        }
    }
}

private final class CaddieRequestStub: URLProtocol, @unchecked Sendable {
    override class func canInit(with request: URLRequest) -> Bool { true }
    override class func canonicalRequest(for request: URLRequest) -> URLRequest { request }
    override func stopLoading() {}

    override func startLoading() {
        XCTAssertEqual(request.httpMethod, "POST")
        XCTAssertEqual(request.value(forHTTPHeaderField: "Authorization"), "Bearer synthetic-client")
        var data = request.httpBody ?? Data()
        if let stream = request.httpBodyStream {
            stream.open()
            defer { stream.close() }
            var buffer = [UInt8](repeating: 0, count: 4096)
            while stream.hasBytesAvailable {
                let count = stream.read(&buffer, maxLength: buffer.count)
                guard count > 0 else { break }
                data.append(contentsOf: buffer.prefix(count))
            }
        }
        let payload = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any]
        XCTAssertEqual(payload.map { Set($0.keys) }, Set(["messages", "context"]))
        let messages = payload?["messages"] as? [[String: String]]
        if request.url?.path == "/swing" {
            XCTAssertEqual(messages?.count, 1)
            XCTAssertEqual(messages?.first.map { Set($0.keys) }, ["role", "content"])
        }
        let question = messages?.last?["content"] ?? ""
        let context = payload?["context"] as? String ?? ""
        XCTAssertEqual(messages?.last?["role"], "user")
        if question == "disconnected" {
            client?.urlProtocol(self, didFailWithError: URLError(.notConnectedToInternet))
            return
        }
        let status = question == "unavailable" ? 503 : 200
        let response = HTTPURLResponse(url: request.url!, statusCode: status, httpVersion: nil,
                                       headerFields: ["Content-Type": "application/json"])!
        client?.urlProtocol(self, didReceive: response, cacheStoragePolicy: .notAllowed)
        let body: Data
        if question == "invalid-reply" {
            body = Data(#"{"unexpected":"not a reply"}"#.utf8)
        } else {
            body = try! JSONSerialization.data(withJSONObject: [
                "reply": question == "empty-reply" ? "" : "Provider fixture: \(question)\n\(context)"
            ])
        }
        client?.urlProtocol(self, didLoad: body)
        client?.urlProtocolDidFinishLoading(self)
    }
}
