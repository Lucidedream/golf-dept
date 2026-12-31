import Foundation
import os
import XCTest
@testable import ScorecardCore

@MainActor
final class ParStreamingTests: XCTestCase {
    private func reply(_ path: String, partial: @escaping @MainActor @Sendable (String) -> Void = { _ in }) async throws -> String? {
        let config = URLSessionConfiguration.ephemeral
        config.protocolClasses = [StreamStub.self]
        config.timeoutIntervalForResource = 3
        let session = URLSession(configuration: config)
        defer { session.invalidateAndCancel() }
        let service = try XCTUnwrap(ParChatService(endpoint: "https://stream.invalid/\(path)", token: "sample-token"))
        return await service.reply(messages: [.init(role: "user", content: "How do I aim?")],
                                   context: "", session: session, onPartial: partial)
    }

    func testFirstDeltaArrivesBeforeCompletionAndUTF8SurvivesChunkBoundaries() async throws {
        var snapshots = [String]()
        let result = try await reply("gated") { text in
            snapshots.append(text)
            if snapshots.count == 1 { StreamStub.release.yield(()) }
        }
        XCTAssertEqual(snapshots, ["Aim", "Aim left ⛳"])
        XCTAssertEqual(result, "Aim left ⛳")
    }

    func testLegacyJSONNeedsOnlyOnePOSTAndNoSimulatedUpdates() async throws {
        let result = try await reply("json") { _ in XCTFail("A JSON answer should arrive whole") }
        XCTAssertEqual(result, "Try a short putt.")
        XCTAssertEqual(StreamStub.jsonRequests.withLock { $0 }, 1)
    }

    func testInvalidOrUnfinishedResponsesNeverCommitPartialText() async throws {
        for path in ["eof", "error", "malformed", "invalidUTF8", "incompleteDone", "empty", "oversize", "echo"] {
            let result = try await reply(path) { text in
                XCTAssertFalse(text.contains("sample-token"))
            }
            XCTAssertNil(result, path)
        }
    }

    func testCancellationFromFirstUpdateDiscardsQueuedFrames() async throws {
        var snapshots = [String]()
        let task = Task {
            try await reply("cancel") { text in
                snapshots.append(text)
                withUnsafeCurrentTask { $0?.cancel() }
            }
        }
        let result = try await task.value
        XCTAssertNil(result)
        XCTAssertEqual(snapshots, ["Aim"])
    }
}

private final class StreamStub: URLProtocol, @unchecked Sendable {
    private static let signal = AsyncStream<Void>.makeStream()
    static let release = signal.continuation
    static let jsonRequests = OSAllocatedUnfairLock(initialState: 0)

    override class func canInit(with request: URLRequest) -> Bool { true }
    override class func canonicalRequest(for request: URLRequest) -> URLRequest { request }
    override func stopLoading() {}

    override func startLoading() {
        XCTAssertEqual(request.httpMethod, "POST")
        XCTAssertEqual(request.value(forHTTPHeaderField: "Accept"), "text/event-stream")
        let url = request.url!
        let path = url.lastPathComponent
        let type = path == "json" ? "application/json" : "text/event-stream; charset=utf-8"
        let response = HTTPURLResponse(url: url, statusCode: 200, httpVersion: nil,
                                       headerFields: ["Content-Type": type])!
        client?.urlProtocol(self, didReceive: response, cacheStoragePolicy: .notAllowed)
        let first = "data: {\"delta\":\"Aim\"}\r\n\r\n"
        let done = "data: [DONE]\n\n"
        if path == "gated" {
            client?.urlProtocol(self, didLoad: Data((": ready\n\n" + first).utf8))
            Task { @Sendable [self] in
                for await _ in Self.signal.stream {
                    for byte in ("data: {\"delta\":\" left ⛳\"}\n\n" + done).utf8 {
                        client?.urlProtocol(self, didLoad: Data([byte]))
                    }
                    client?.urlProtocolDidFinishLoading(self)
                    break
                }
            }
            return
        }
        if path == "json" {
            Self.jsonRequests.withLock { $0 += 1 }
            client?.urlProtocol(self, didLoad: Data(#"{"reply":"Try a short putt."}"#.utf8))
            client?.urlProtocolDidFinishLoading(self)
            return
        }
        var data = Data(first.utf8)
        switch path {
        case "eof": break
        case "incompleteDone": data.append(Data("data: [DONE]\n".utf8))
        case "error": data.append(Data(("data: {\"error\":\"Caddie unavailable\"}\n\n" + done).utf8))
        case "malformed": data.append(Data(("data: {broken}\n\n" + done).utf8))
        case "invalidUTF8": data.append(0xFF); data.append(Data(("\n\n" + done).utf8))
        case "empty": data = Data(("data: {\"delta\":\" \"}\n\n" + done).utf8)
        case "oversize": data.append(Data(repeating: 32, count: 65537)); data.append(Data(("\n\n" + done).utf8))
        case "echo": data.append(Data(("data: {\"delta\":\"sample-token\"}\n\n" + done).utf8))
        default: data.append(Data((first + done).utf8))
        }
        client?.urlProtocol(self, didLoad: data)
        client?.urlProtocolDidFinishLoading(self)
    }
}
