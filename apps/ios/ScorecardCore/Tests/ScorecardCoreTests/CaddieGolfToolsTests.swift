import Foundation
import XCTest
@testable import ScorecardCore

@MainActor
final class CaddieGolfToolsTests: XCTestCase {
    private func memory() -> CaddieMemory {
        var value = CaddieMemory()
        value.setClub(CaddieMemory.Club(name: "7-iron", carry: 150, unit: .yards)!)
        return value
    }

    private func round() -> GolfRound {
        var round = GolfRound(id: "PRIVATE_ID", courseName: "PRIVATE_COURSE",
                              dateYmd: GolfDateCodec.parse("2025-01-03")!, holeCount: 9,
                              nines: [0, GolfLimits.noNine], par: Array(repeating: 4, count: 9))
        round.players[1] = GolfPlayer(name: "PRIVATE_GOLFER", tee: "PRIVATE_TEE",
                                      yards: Array(repeating: 350, count: 9), holeCount: 9)
        round.players[0] = GolfPlayer(name: "OTHER_GOLFER", holeCount: 9)
        GolfRules.seedHoleAtPar(&round.players[1].score, hole: 0, par: 4)
        round.players[0].score.in100[0] = 99
        return round
    }

    private func fixture(_ path: String) throws -> (ParChatService, URLSession) {
        GolfToolStub.state.reset()
        let configuration = URLSessionConfiguration.ephemeral
        configuration.protocolClasses = [GolfToolStub.self]
        let session = URLSession(configuration: configuration)
        let service = try XCTUnwrap(ParChatService(endpoint: "https://golf.invalid/\(path)", token: "fixture-token"))
        return (service, session)
    }

    func testSharedSwingMemoryOnLegacyNegotiatedAndFallbackRequests() async throws {
        let root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: root) }
        let notebook = SwingThoughtStore(directory: root)
        let owner = "PRIVATE_GOLFER"
        let note = try notebook.save(.init(text: "I rushed my driver today. Pause at the top."), for: owner)
        try notebook.save(.init(text: "Driver: Slow down."), for: "OTHER_GOLFER")
        let restored = SwingThoughtStore(directory: root)
        let history = ParChatHistory(directory: root)
        let profile = history.memory(for: owner, swingThoughts: restored)
        XCTAssertTrue(profile.onlineSummary.isEmpty)
        XCTAssertFalse(String(decoding: try JSONEncoder().encode(profile), as: UTF8.self).contains("Pause"))
        let scope = ParChat.Scope(golfer: owner)
        for caddie in Caddie.allCases {
            for (path, question, enabled, included) in [
                ("legacy", "Any driver cues?", true, true),
                ("native", "一号木挥杆提示？", true, true),
                ("unsupported", "一號木揮桿提示？", true, true),
                ("old", "Any driver tips?", true, true),
                ("native", "Any driver cues?", false, false),
                ("legacy", "Driver carry distance?", true, false),
                ("native", "推桿提示？", true, false)
            ] {
                let (service, session) = try fixture(path)
                defer { session.invalidateAndCancel() }
                let destination = "https://golf.invalid/\(path)"
                let grant = enabled ? profile.swing.permission(in: scope, destination: destination) : nil
                let swing = profile.swing.context(for: question, in: scope, destination: destination, permission: grant)
                XCTAssertEqual(swing != nil, included)
                if included { XCTAssertEqual(profile.swing.localCues(for: question), [note.cue]) }
                let bag = path == "legacy" ? nil : memory()
                let context = ParAdvice().context(caddie: caddie, memory: bag, performance: nil,
                                                  question: question, pastRound: false, swing: swing)
                let tools = CaddieGolfTools(caddie: caddie, question: question, memory: bag, swing: swing)
                let reply = await service.reply(messages: [.init(role: "user", content: question)],
                                                context: context, session: session, tools: tools)
                XCTAssertNotNil(reply)
                let calls = GolfToolStub.state.snapshot()
                XCTAssertEqual(calls.map(\.method), path == "legacy" ? ["POST"] :
                               path == "old" ? ["OPTIONS", "POST"] : ["OPTIONS", "POST", "POST"])
                for call in calls where call.method == "POST" {
                    XCTAssertEqual(call.body.contains(try XCTUnwrap(note.onlinePreview)), included)
                    XCTAssertTrue(call.body.contains(CaddiePersonality.profile(caddie).contextHeader))
                    for secret in ["PRIVATE_", "OTHER_", "slow-down", "rushed", "Pause at", note.id.uuidString] {
                        XCTAssertFalse(call.body.contains(secret))
                    }
                }
                var chat = try XCTUnwrap(ParChat(question: question, scope: scope, caddie: caddie))
                chat.answer(try XCTUnwrap(reply), turnID: chat.turns[0].id, endpoint: destination,
                            sharedGolfEvidence: swing != nil || bag != nil)
                let saved = try JSONDecoder().decode(ParChat.self, from: JSONEncoder().encode(chat))
                XCTAssertEqual(saved.onlineHistory(in: scope, endpoint: destination).isEmpty, included || bag != nil)
            }
        }
    }

    func testSwingRevocationDuringNegotiationBlocksSubsequentPostsAndRetryUsesCurrentMemory() async throws {
        let root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: root) }
        let notebook = SwingThoughtStore(directory: root)
        let note = try notebook.save(.init(text: "Driver: Pause at the top."), for: nil)
        let reader = SwingThoughtStore(directory: root)
        let scope = ParChat.Scope(golfer: nil)
        let destination = "https://golf.invalid/native"
        let grant = try XCTUnwrap(reader.memory(for: nil).permission(in: scope, destination: destination))
        let question = "Driver?"
        let swing = try XCTUnwrap(reader.memory(for: nil).context(for: question, in: scope,
                                                                 destination: destination, permission: grant))
        let (service, session) = try fixture("native")
        defer { session.invalidateAndCancel() }
        let tools = CaddieGolfTools(caddie: .hound, question: question, memory: memory(), swing: swing)
        let messages = [ParChatService.Message(role: "user", content: question)]
        let reply = await service.reply(messages: messages, context: "", session: session, tools: tools, authorized: {
            if GolfToolStub.state.snapshot().count == 2 { try? notebook.forget(note.id, for: nil) }
            return reader.memory(for: nil).permission(in: scope, destination: destination) == grant
        })
        XCTAssertNil(reply)
        XCTAssertEqual(GolfToolStub.state.snapshot().map(\.method), ["OPTIONS", "POST"])
        let retry = reader.memory(for: nil).context(for: question, in: scope, destination: destination, permission: grant)
        XCTAssertNil(retry)
        let retried = await service.reply(messages: messages, context: "", session: session,
            tools: CaddieGolfTools(caddie: .hound, question: question, memory: memory(), swing: retry))
        XCTAssertNotNil(retried)
        XCTAssertFalse(GolfToolStub.state.snapshot().dropFirst(2).contains { $0.body.contains("cue=") })
        XCTAssertEqual(reader.notes(for: nil).first?.text, note.text)
    }

    func testSwingContextKeepsWholeFactsAndExcludesOtherSlotsAndSavedReviews() throws {
        let root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: root) }
        let notebook = SwingThoughtStore(directory: root)
        var live = round()
        let scope = ParChat.Scope(golfer: live.players[1].name, roundID: UUID())
        let destination = "https://golf.invalid/native"
        for text in ["Driver: Pause at the top.", "Driver: Smooth tempo."] {
            try notebook.save(.init(text: text), for: scope.golfer)
        }
        let memory = notebook.memory(for: scope.golfer)
        let question = "Driver?"
        let swing = try XCTUnwrap(memory.context(for: question, in: scope, destination: destination,
                                                  permission: memory.permission(in: scope, destination: destination)))
        var bag = CaddieMemory()
        for name in CaddieMemory.clubNames { bag.setClub(try XCTUnwrap(.init(name: name, carry: 125, unit: .metres))) }
        let review = try XCTUnwrap(CaddieRoundReview(round: live, slot: 1))
        let isolated = CaddieGolfTools(caddie: .hound, question: question, review: review, swing: swing)
        XCTAssertFalse(isolated.context.contains("cue="))
        XCTAssertFalse(isolated.results.flatMap(\.facts).contains { $0.contains("cue=") })
        var duplicate = live
        live.players[0].tee = "Other"
        duplicate.players[0] = duplicate.players[1]
        for (card, slot, expected) in [(live, 1, true), (live, 0, false), (duplicate, 1, false), (live, -1, false)] {
            let advice = ParAdvice(round: card, slot: slot)
            let context = advice.context(caddie: .hound, memory: bag, performance: nil, question: question,
                                         pastRound: false, swing: swing)
            XCTAssertLessThanOrEqual(context.unicodeScalars.count, 2000)
            XCTAssertTrue(context.contains(advice.context))
            XCTAssertTrue(context.contains(bag.onlineSummary))
            XCTAssertEqual(context.contains(swing.summary), expected)
            let tools = CaddieGolfTools(caddie: .hound, question: question, round: card, slot: slot, swing: swing)
            XCTAssertEqual(tools.context.contains(swing.summary), expected)
            XCTAssertFalse(CaddieGolfTools(caddie: .whippet, question: "Putt?", round: card,
                                           slot: slot, swing: swing).context.contains("cue="))
        }
    }

    func testNativeToolResultFlowStreamsAnswerAndKeepsEvidenceOutOfInitialRequest() async throws {
        let (service, session) = try fixture("native")
        defer { session.invalidateAndCancel() }
        var partials: [String] = []
        let value = await service.reply(messages: [.init(role: "user", content: "Which club?")],
                                        context: "Legacy consented summary", session: session,
                                        tools: CaddieGolfTools(caddie: .hound, question: "Which club?", memory: memory()),
                                        onPartial: { partials.append($0) })
        XCTAssertEqual(value, "Measured carry.")
        XCTAssertEqual(partials, ["Measured ", "Measured carry."])
        let calls = GolfToolStub.state.snapshot()
        XCTAssertEqual(calls.map(\.method), ["OPTIONS", "POST", "POST"])
        XCTAssertFalse(calls[1].body.contains("150"))
        XCTAssertTrue(calls[2].body.contains("150"))
        XCTAssertTrue(calls[2].body.contains("source=confirmed"))
        XCTAssertFalse(calls[2].body.contains("Legacy consented"))
    }

    #if os(macOS)
    func testProductionWireAgainstNodeBridgeAndMockGateway() async throws {
        let installed = (ProcessInfo.processInfo.environment["PATH"] ?? "").split(separator: ":")
            .contains { FileManager.default.isExecutableFile(atPath: "\($0)/node") }
        try XCTSkipUnless(installed, "Requires Node 20+ for cross-runtime test")
        let (service, session) = try fixture("wire")
        defer { session.invalidateAndCancel() }
        var plan = CoachingPlan(title: "PRIVATE_GOAL", recommendation: "PRIVATE_ADVICE", caddie: .hound)
        XCTAssertTrue(plan.recordPractice(minutes: 15, reflection: "PRIVATE_NOTE"))
        let question = "Next driver practice? ⛳"
        let root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: root) }
        let notebook = SwingThoughtStore(directory: root)
        try notebook.save(.init(text: "I rushed my driver today. Pause at the top."), for: "PRIVATE_GOLFER")
        let swing = notebook.memory(for: "PRIVATE_GOLFER")
        let scope = ParChat.Scope(golfer: "PRIVATE_GOLFER")
        let destination = "https://golf.invalid/wire"
        let grant = swing.permission(in: scope, destination: destination)
        let tools = CaddieGolfTools(caddie: .whippet, question: question, memory: memory(),
                                    coaching: CoachingProgress(plans: [plan]),
                                    swing: swing.context(for: question, in: scope, destination: destination, permission: grant))
        let answer = await service.reply(messages: [.init(role: "user", content: question)],
                                         context: "PRIVATE_LEGACY", session: session, tools: tools)
        XCTAssertEqual(answer, "Practice ⛳")
        XCTAssertEqual(GolfToolStub.state.snapshot().map(\.method), ["OPTIONS", "POST", "POST", "POST"])
    }
    #endif

    func testNoConsentOffersNoPrivateToolsAndUsesUnchangedLegacyWire() async throws {
        let evidence = CaddieGolfTools(caddie: .hound, question: "What do you know?")
        XCTAssertNil(evidence.exchange)
        let (service, session) = try fixture("legacy")
        defer { session.invalidateAndCancel() }
        let reply = await service.reply(messages: [.init(role: "user", content: "Golf?")],
                                         context: "No personal facts", session: session, tools: evidence)
        XCTAssertEqual(reply, "Legacy model answer")
        let calls = GolfToolStub.state.snapshot()
        XCTAssertEqual(calls.count, 1)
        XCTAssertFalse(calls[0].body.contains("golf"))
    }

    func testCoachingNativeFlowUploadsOnlyConsentedProgressAndStopsOnRevocation() async throws {
        let plan = CoachingPlan(title: "PRIVATE_GOAL", recommendation: "PRIVATE_ADVICE", focus: .putting)
        for revoke in [false, true] {
            let (service, session) = try fixture("coaching")
            defer { session.invalidateAndCancel() }
            var checks = 0
            let value = await service.reply(messages: [.init(role: "user", content: "Review practice")],
                                            context: "", session: session,
                                            tools: CaddieGolfTools(caddie: .whippet, question: "",
                                                coaching: CoachingProgress(plans: [plan])),
                                            authorized: { checks += 1; return !revoke || checks < 3 })
            let posts = GolfToolStub.state.snapshot().filter { $0.method == "POST" }
            XCTAssertEqual(posts.count, revoke ? 1 : 2)
            XCTAssertFalse(posts[0].body.contains("practice sessions"))
            XCTAssertTrue(posts.allSatisfy { !$0.body.contains("PRIVATE") })
            if revoke { XCTAssertNil(value) }
            else {
                XCTAssertNotNil(value)
                XCTAssertTrue(posts[1].body.contains("practice minutes=0"))
            }
        }
    }

    func testOldBridgeAndExplicitlyUnsupportedToolsFallbackOnceWithoutDuplicateModelSend() async throws {
        for path in ["old", "unsupported"] {
            let (service, session) = try fixture(path)
            let reply = await service.reply(messages: [.init(role: "user", content: "Which club?")],
                                             context: "Consented summary", session: session,
                                             tools: CaddieGolfTools(caddie: .hound, question: "", memory: memory()),
                                             toolContext: "No evidence yet")
            session.invalidateAndCancel()
            XCTAssertEqual(reply, "Legacy model answer")
            let calls = GolfToolStub.state.snapshot()
            XCTAssertEqual(calls.count, path == "old" ? 2 : 3)
            XCTAssertTrue(calls.last!.body.contains("Consented summary"))
            XCTAssertFalse(calls.last!.body.contains("\"golf\""))
        }
    }

    func testLegacyToolBridgeNeverReceivesAnUnnegotiatedCoachingOfferOrSummary() async throws {
        let (service, session) = try fixture("legacy")
        defer { session.invalidateAndCancel() }
        let tools = CaddieGolfTools(caddie: .whippet, question: "Practice?",
                                   coaching: CoachingProgress(plans: [.init(title: "PRIVATE")]))
        let reply = await service.reply(messages: [.init(role: "user", content: "Practice?")],
                                        context: "Golf only", session: session, tools: tools)
        XCTAssertEqual(reply, "Legacy model answer")
        let calls = GolfToolStub.state.snapshot()
        XCTAssertEqual(calls.map(\.method), ["OPTIONS", "POST"])
        XCTAssertFalse(calls[1].body.contains("coaching"))
        XCTAssertFalse(calls[1].body.contains("practice sessions"))
    }

    func testPermissionChangesAndCancellationPreventResultUpload() async throws {
        for cancelled in [false, true] {
            let (service, session) = try fixture("native")
            defer { session.invalidateAndCancel() }
            var checks = 0
            let task = Task {
                await service.reply(messages: [.init(role: "user", content: "Which club?")],
                                    context: "", session: session,
                                    tools: CaddieGolfTools(caddie: .hound, question: "", memory: memory()),
                                    authorized: {
                    checks += 1
                    return checks < 3
                })
            }
            if cancelled { task.cancel() }
            let reply = await task.value
            XCTAssertNil(reply)
            XCTAssertLessThanOrEqual(GolfToolStub.state.snapshot().filter { $0.method == "POST" }.count, 1)
        }
    }

    func testUnknownArgumentsToolsAndRepeatedCallsFailWithoutFallback() async throws {
        for path in ["arguments", "unknown", "repeat", "error", "extra", "mixed", "conflict", "mixedStream"] {
            let (service, session) = try fixture(path)
            let reply = await service.reply(messages: [.init(role: "user", content: "Which club?")],
                                             context: "Do not fallback", session: session,
                                             tools: CaddieGolfTools(caddie: .hound, question: "", memory: memory()))
            session.invalidateAndCancel()
            XCTAssertNil(reply, path)
            let calls = GolfToolStub.state.snapshot()
            XCTAssertEqual(calls.filter { $0.method == "POST" }.count, path == "repeat" ? 2 : 1)
            XCTAssertTrue(calls.filter { $0.method == "POST" }.allSatisfy { $0.body.contains("\"golf\"") })
        }
    }

    func testExecutorDoesNotExpandScopeOrRepeatAndRefusesFourthResult() throws {
        let tools = CaddieGolfTools(caddie: .hound, question: "", memory: memory())
        var exchange = try XCTUnwrap(tools.exchange)
        let call = try JSONDecoder().decode(CaddieGolfTools.Call.self,
                                            from: Data(#"{"name":"profile_bag","arguments":{}}"#.utf8))
        let result = try XCTUnwrap(tools.execute(call, exchange: exchange))
        exchange.results.append(result)
        XCTAssertNil(tools.execute(call, exchange: exchange))
        exchange.results = Array(repeating: result, count: 3)
        XCTAssertNil(tools.execute(call, exchange: exchange))
        for text in [
            #"{"name":"profile_bag","arguments":{"file":"anything"}}"#,
            #"{"name":"profile_bag","arguments":{},"golfer":"other"}"#,
            #"{"name":"read_file","arguments":{}}"#
        ] {
            XCTAssertThrowsError(try JSONDecoder().decode(CaddieGolfTools.Call.self, from: Data(text.utf8)))
        }
    }

    func testAnonymousSnapshotsContainOnlySelectedGolferAndLocalCourseAndHole() throws {
        let round = round()
        let entry = ArchivedRoundEntry(filename: "PRIVATE_ARCHIVE", round: round)
        let history = PlayerHistoryGroup(name: "PRIVATE_GOLFER", rounds: [(entry, 1)])
        let tools = CaddieGolfTools(caddie: .whippet, question: "How is my putting?",
                                   memory: memory(), performance: GolfPerformanceProfile(history: history),
                                   round: round, slot: 1)
        XCTAssertEqual(Set(tools.results.map(\.name)), [.profileBag, .performance, .currentRound, .courseHistory, .holeHistory])
        let data = try JSONEncoder().encode(tools.results)
        let text = String(decoding: data, as: UTF8.self)
        for excluded in ["PRIVATE", "OTHER", "2025", "2025-01-03", "99 gross"] {
            XCTAssertFalse(text.contains(excluded), excluded)
        }
        XCTAssertTrue(text.contains("4 gross"))
        let review = try XCTUnwrap(CaddieRoundReview(round: round, slot: 1))
        let reviewed = CaddieGolfTools(caddie: .hound, question: "", review: review)
        XCTAssertEqual(reviewed.results.map(\.name), [.reviewedRound])
        XCTAssertTrue(reviewed.results[0].facts.joined().contains("Partial"))
        XCTAssertFalse(reviewed.results[0].facts.joined().contains("PRIVATE"))
        XCTAssertFalse(tools.exchange!.available.map(\.rawValue).contains("coaching"))
        let mixed = CaddieGolfTools(caddie: .whippet, question: "", performance: .init(history: history),
                                    round: round, slot: 1, review: review,
                                    coaching: .init(plans: [.init(title: "Private")]))
        XCTAssertEqual(mixed.results.map(\.name), [.reviewedRound])
        let hole = CaddieGolfTools(caddie: .hound, question: "What about hole 1?", performance: .init(history: history),
                                   courseName: round.courseName)
        XCTAssertTrue(hole.results.contains { $0.name == .holeHistory && $0.facts.joined().contains("Course hole 1") })
    }

    func testActualLoopStopsAtThreeDistinctResultsAndNeverUploadsFourth() async throws {
        let (service, session) = try fixture("limit")
        defer { session.invalidateAndCancel() }
        let round = round()
        let history = PlayerHistoryGroup(name: "PRIVATE_GOLFER", rounds: [
            (ArchivedRoundEntry(filename: "PRIVATE_ARCHIVE", round: round), 1)
        ])
        let reply = await service.reply(messages: [.init(role: "user", content: "Assess my game")],
                                        context: "", session: session,
                                        tools: CaddieGolfTools(caddie: .hound, question: "", memory: memory(),
                                                             performance: GolfPerformanceProfile(history: history),
                                                             round: round, slot: 1))
        XCTAssertNil(reply)
        let posts = GolfToolStub.state.snapshot().filter { $0.method == "POST" }
        XCTAssertEqual(posts.count, 4)
        let last = try XCTUnwrap(try JSONSerialization.jsonObject(with: Data(posts.last!.body.utf8)) as? [String: Any])
        XCTAssertEqual(((last["golf"] as? [String: Any])?["results"] as? [Any])?.count, 3)
    }

    func testTotalDeadlineCancelsStalledResponseWithoutRetry() async throws {
        var (service, session) = try fixture("stall")
        defer { session.invalidateAndCancel() }
        service.maximumDuration = .milliseconds(30)
        let start = ContinuousClock.now
        let reply = await service.reply(messages: [.init(role: "user", content: "Golf?")],
                                        context: "", session: session)
        XCTAssertNil(reply)
        XCTAssertLessThan(start.duration(to: .now), .seconds(2))
        XCTAssertEqual(GolfToolStub.state.snapshot().count, 1)
    }
}

private final class GolfToolStub: URLProtocol, @unchecked Sendable {
    struct Recorded { let method: String; let body: String }
    final class State: @unchecked Sendable {
        private let lock = NSLock()
        private var calls: [Recorded] = []
        func reset() { lock.lock(); defer { lock.unlock() }; calls = [] }
        func record(_ call: Recorded) { lock.lock(); defer { lock.unlock() }; calls.append(call) }
        func snapshot() -> [Recorded] { lock.lock(); defer { lock.unlock() }; return calls }
    }
    static let state = State()
    override class func canInit(with request: URLRequest) -> Bool { true }
    override class func canonicalRequest(for request: URLRequest) -> URLRequest { request }
    override func stopLoading() {}

    override func startLoading() {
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
        let body = String(decoding: data, as: UTF8.self)
        Self.state.record(Recorded(method: request.httpMethod ?? "", body: body))
        let path = request.url!.lastPathComponent
        let payload = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any]
        let golf = payload?["golf"] as? [String: Any]
        let results = golf?["results"] as? [[String: Any]] ?? []
        var status = 200
        var type = "application/json"
        var reply = #"{"reply":"Legacy model answer"}"#
        #if os(macOS)
        if path == "wire" {
            do {
                let values = try bridge(data)
                type = values[0]
                reply = values[1]
            } catch {
                client?.urlProtocol(self, didFailWithError: error)
                return
            }
            respond(status: status, type: type, reply: reply)
            return
        }
        #endif
        if request.httpMethod == "OPTIONS" {
            status = path == "old" ? 405 : 200
            reply = path == "coaching" ? #"{"golfTools":1,"coachingProgress":1}"# : #"{"golfTools":1}"#
        } else if path == "unsupported", golf != nil {
            status = 409
            reply = #"{"error":"Golf tools unavailable"}"#
        } else if path == "error" {
            status = 502
            reply = #"{"error":"Caddie unavailable"}"#
        } else if golf != nil {
            switch path {
            case "coaching":
                reply = results.isEmpty ?
                    #"{"tool":{"name":"coaching_progress","arguments":{}}}"# :
                    #"{"reply":"Practice is recorded; later evidence is limited."}"#
            case "limit":
                let names = ["profile_bag", "performance", "current_round", "course_history"]
                reply = "{\"tool\":{\"name\":\"\(names[min(results.count, 3)])\",\"arguments\":{}}}"
            case "arguments": reply = #"{"tool":{"name":"profile_bag","arguments":{"golfer":"other"}}}"#
            case "unknown": reply = #"{"tool":{"name":"read_file","arguments":{}}}"#
            case "extra": reply = #"{"tool":{"name":"profile_bag","arguments":{},"file":"anything"}}"#
            case "conflict": status = 409; reply = #"{"error":"Other conflict"}"#
            case "mixed": reply = #"{"error":"failure","tool":{"name":"profile_bag","arguments":{}}}"#
            case "mixedStream":
                type = "text/event-stream"
                reply = "data: {\"delta\":\"partial\",\"tool\":{\"name\":\"profile_bag\",\"arguments\":{}}}\n\ndata: [DONE]\n\n"
            default:
                if results.isEmpty || path == "repeat" {
                    type = "text/event-stream"
                    reply = "data: {\"tool\":{\"name\":\"profile_bag\",\"arguments\":{}}}\n\ndata: [DONE]\n\n"
                } else {
                    type = "text/event-stream"
                    reply = "data: {\"delta\":\"Measured \"}\n\ndata: {\"delta\":\"carry.\"}\n\ndata: [DONE]\n\n"
                }
            }
        }
        respond(status: status, type: type, reply: reply)
    }

    private func respond(status: Int, type: String, reply: String) {
        client?.urlProtocol(self, didReceive: HTTPURLResponse(url: request.url!, statusCode: status,
                            httpVersion: nil, headerFields: ["Content-Type": type])!, cacheStoragePolicy: .notAllowed)
        if request.url?.lastPathComponent == "stall" { return }
        // Exercise UTF-8/framing independently of network chunk boundaries.
        for byte in reply.utf8 { client?.urlProtocol(self, didLoad: Data([byte])) }
        client?.urlProtocolDidFinishLoading(self)
    }

    #if os(macOS)
    private func bridge(_ data: Data) throws -> [String] {
        let script = URL(fileURLWithPath: #filePath).deletingLastPathComponent()
            .appendingPathComponent("../../../../caddie/test/ios-wire.cjs").standardizedFileURL
        let node = Process(), input = Pipe(), output = Pipe()
        node.executableURL = URL(fileURLWithPath: "/usr/bin/env")
        node.arguments = ["node", script.path, request.httpMethod ?? ""] + ["Authorization", "Accept", "Content-Type"]
            .map { request.value(forHTTPHeaderField: $0) ?? "" }
        node.standardInput = input
        node.standardOutput = output
        try node.run()
        try input.fileHandleForWriting.write(contentsOf: data)
        try input.fileHandleForWriting.close()
        let response = try output.fileHandleForReading.readToEnd()
        node.waitUntilExit()
        guard node.terminationStatus == 0, let response else { throw URLError(.badServerResponse) }
        return try JSONDecoder().decode([String].self, from: response)
    }
    #endif
}
