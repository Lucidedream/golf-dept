import Foundation

public struct ParChatService: Sendable {
    public struct Message: Codable, Sendable {
        public let role: String
        public let content: String

        public init(role: String, content: String) {
            self.role = role
            self.content = String(content.unicodeScalars.prefix(2000))
        }
    }

    private struct Request: Encodable {
        let messages: [Message]
        let context: String
    }

    private struct Response: Decodable { let reply: String }

    private final class NoRedirect: NSObject, URLSessionTaskDelegate {
        func urlSession(_ session: URLSession, task: URLSessionTask,
                        willPerformHTTPRedirection response: HTTPURLResponse,
                        newRequest request: URLRequest,
                        completionHandler: @escaping @Sendable (URLRequest?) -> Void) {
            completionHandler(nil)
        }
    }

    private let endpoint: URL
    private let token: String

    public init?(endpoint: String, token: String) {
        guard let url = URL(string: endpoint), url.scheme?.lowercased() == "https",
              let host = url.host, !host.isEmpty, url.user == nil, url.password == nil,
              url.fragment == nil, url.query == nil, !token.isEmpty,
              !token.contains(where: { $0.isWhitespace || $0.isNewline }) else { return nil }
        self.endpoint = url
        self.token = token
    }

    public func reply(messages: [Message], context: String, session: URLSession,
                      onPartial: @MainActor @Sendable (String) -> Void = { _ in }) async -> String? {
        guard messages.last?.role == "user", !Task.isCancelled else { return nil }
        var request = URLRequest(url: endpoint, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 30)
        request.httpMethod = "POST"
        request.httpShouldHandleCookies = false
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue("text/event-stream", forHTTPHeaderField: "Accept")
        request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        let payload = Request(messages: Array(messages.suffix(8)), context: String(context.unicodeScalars.prefix(2000)))
        do {
            request.httpBody = try JSONEncoder().encode(payload)
            let (bytes, response) = try await session.bytes(for: request, delegate: NoRedirect())
            let task = bytes.task
            defer { task.cancel() }
            guard !Task.isCancelled, let http = response as? HTTPURLResponse,
                  (200...299).contains(http.statusCode) else { return nil }
            let text: String? = try await withTaskCancellationHandler {
                switch http.mimeType?.lowercased() {
                case "text/event-stream":
                    return try await stream(bytes, onPartial: onPartial)
                case "application/json":
                    var data = Data()
                    for try await byte in bytes {
                        guard data.count < 64 * 1024, !Task.isCancelled else { return nil }
                        data.append(byte)
                    }
                    return try JSONDecoder().decode(Response.self, from: data).reply
                default:
                    return nil
                }
            } onCancel: {
                task.cancel()
            }
            guard !Task.isCancelled, let reply = text?.trimmingCharacters(in: .whitespacesAndNewlines),
                  !reply.isEmpty, !reply.contains(token) else { return nil }
            return reply
        } catch {
            return nil
        }
    }

    private func stream(_ bytes: URLSession.AsyncBytes,
                        onPartial: @MainActor @Sendable (String) -> Void) async throws -> String? {
        var line = Data()
        var event: String?
        var text = ""
        var received = 0
        let decoder = JSONDecoder()
        for try await byte in bytes {
            received += 1
            guard !Task.isCancelled, received <= 256 * 1024 else { return nil }
            if byte != 10 {
                guard line.count < 64 * 1024 else { return nil }
                line.append(byte)
                continue
            }

            // Decode a whole line, not a network chunk: a UTF-8 scalar can span several reads.
            if line.last == 13 { line.removeLast() }
            guard let field = String(data: line, encoding: .utf8) else { return nil }
            line.removeAll(keepingCapacity: true)
            if field.hasPrefix(":") { continue }
            if !field.isEmpty {
                guard event == nil, field.hasPrefix("data:") else { return nil }
                event = field.dropFirst(5).trimmingCharacters(in: .whitespaces)
                continue
            }
            guard let payload = event else { continue }
            event = nil
            if payload == "[DONE]" { return text }
            let fields = try decoder.decode([String: String].self, from: Data(payload.utf8))
            guard fields.count == 1, let delta = fields["delta"] else { return nil }
            if delta.isEmpty { continue }
            text += delta
            guard text.utf8.count <= 64 * 1024, !text.contains(token), !Task.isCancelled else { return nil }
            await onPartial(text)
        }
        return nil
    }
}
