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
        var golf: CaddieGolfTools.Exchange?
    }

    private struct Response: Decodable {
        var reply: String?
        var tool: CaddieGolfTools.Call?

        static func decode(_ data: Data) throws -> Response? {
            guard let object = try JSONSerialization.jsonObject(with: data) as? [String: Any],
                  object.count == 1, object["reply"] != nil || object["tool"] != nil else { return nil }
            return try JSONDecoder().decode(Self.self, from: data)
        }
    }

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
    var maximumDuration: Duration = .seconds(60)

    public init?(endpoint: String, token: String) {
        guard let url = URL(string: endpoint), url.scheme?.lowercased() == "https",
              let host = url.host, !host.isEmpty, url.user == nil, url.password == nil,
              url.fragment == nil, url.query == nil, !token.isEmpty,
              !token.contains(where: { $0.isWhitespace || $0.isNewline }) else { return nil }
        self.endpoint = url
        self.token = token
    }

    public func editNotebook(_ edit: SwingWriting, session: URLSession) async -> String? {
        guard !Task.isCancelled else { return nil }
        var request = URLRequest(url: endpoint, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 45)
        request.httpMethod = "POST"
        request.httpShouldHandleCookies = false
        request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        do {
            request.httpBody = try JSONEncoder().encode(["notebook": edit])
            let (bytes, response) = try await session.bytes(for: request, delegate: NoRedirect())
            defer { bytes.task.cancel() }
            guard let http = response as? HTTPURLResponse, http.statusCode == 200, http.mimeType == "application/json",
                  let data = try await boundedData(bytes, limit: 64 * 1024),
                  let text = try Response.decode(data)?.reply?.trimmingCharacters(in: .whitespacesAndNewlines),
                  !Task.isCancelled, !text.contains(token), edit.accepts(text) else { return nil }
            return text
        } catch { return nil }
    }

    public func reply(messages: [Message], context: String, session: URLSession,
                      tools: CaddieGolfTools? = nil,
                      toolContext: String? = nil,
                      authorized: @escaping @MainActor @Sendable () -> Bool = { true },
                      onPartial: @escaping @MainActor @Sendable (String) -> Void = { _ in }) async -> String? {
        guard messages.last?.role == "user", !Task.isCancelled else { return nil }
        let start = ContinuousClock.now
        let deadline = start.advanced(by: maximumDuration)
        return await withTaskGroup(of: String?.self) { group in
            group.addTask {
                await run(messages: messages, context: context, session: session, tools: tools,
                          toolContext: toolContext, deadline: deadline, authorized: authorized, onPartial: onPartial)
            }
            group.addTask {
                do { try await Task.sleep(for: maximumDuration) } catch { return nil }
                return nil
            }
            let result = await group.next() ?? nil
            group.cancelAll()
            return result
        }
    }

    @MainActor private func run(messages: [Message], context: String, session: URLSession,
                     tools: CaddieGolfTools?, toolContext: String?, deadline: ContinuousClock.Instant,
                     authorized: @MainActor @Sendable () -> Bool,
                     onPartial: @MainActor @Sendable (String) -> Void) async -> String? {
        guard authorized(), !Task.isCancelled else { return nil }
        var exchange: CaddieGolfTools.Exchange?
        if let offered = tools?.exchange {
            var probe = URLRequest(url: endpoint, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 5)
            probe.httpMethod = "OPTIONS"
            probe.httpShouldHandleCookies = false
            probe.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
            do {
                let (bytes, response) = try await session.bytes(for: probe, delegate: NoRedirect())
                defer { bytes.task.cancel() }
                if (response as? HTTPURLResponse)?.statusCode == 200,
                   let data = try await boundedData(bytes, limit: 1024),
                   let capabilities = try? JSONDecoder().decode([String: Int].self, from: data),
                   capabilities["golfTools"] == 1 {
                    let available = offered.available.filter { $0 != .coachingProgress || capabilities["coachingProgress"] == 1 }
                    if !available.isEmpty { exchange = .init(available: available) }
                }
            } catch {
                if Task.isCancelled { return nil }
            }
        }
        for _ in 0..<5 {
            guard !Task.isCancelled, ContinuousClock.now < deadline, authorized() else { return nil }
            let response = await response(messages: messages,
                                          context: exchange == nil ? context : toolContext ?? tools?.context ?? context,
                                          exchange: exchange, session: session, onPartial: { snapshot in
                if authorized() { onPartial(snapshot) }
            })
            guard !Task.isCancelled, ContinuousClock.now < deadline, authorized() else { return nil }
            switch response {
            case .unsupported where exchange?.results.isEmpty == true:
                exchange = nil
            case .value(let value):
                if let call = value.tool {
                    guard value.reply == nil, var current = exchange,
                          let result = tools?.execute(call, exchange: current) else { return nil }
                    current.results.append(result)
                    exchange = current
                } else {
                    return value.reply
                }
            default:
                return nil
            }
        }
        return nil
    }

    private enum Outcome { case value(Response), unsupported, failed }

    private func boundedData(_ bytes: URLSession.AsyncBytes, limit: Int) async throws -> Data? {
        let task = bytes.task
        return try await withTaskCancellationHandler {
            var data = Data()
            for try await byte in bytes {
                guard data.count < limit, !Task.isCancelled else { return nil }
                data.append(byte)
            }
            return data
        } onCancel: { task.cancel() }
    }

    @MainActor private func response(messages: [Message], context: String, exchange: CaddieGolfTools.Exchange?,
                          session: URLSession,
                          onPartial: @MainActor @Sendable (String) -> Void) async -> Outcome {
        var request = URLRequest(url: endpoint, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 30)
        request.httpMethod = "POST"
        request.httpShouldHandleCookies = false
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue("text/event-stream", forHTTPHeaderField: "Accept")
        request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        var recent = Array(messages.suffix(8))
        let context = String(context.unicodeScalars.prefix(2000))
        do {
            while true {
                let data = try JSONEncoder().encode(Request(messages: recent, context: context, golf: exchange))
                if data.count <= 96 * 1024 { request.httpBody = data; break }
                guard recent.count > 2 else { return .failed }
                recent.removeFirst(2)
            }
            let (bytes, response) = try await session.bytes(for: request, delegate: NoRedirect())
            let task = bytes.task
            defer { task.cancel() }
            guard !Task.isCancelled, let http = response as? HTTPURLResponse else { return .failed }
            if http.statusCode == 409, exchange?.results.isEmpty == true,
               let data = try await boundedData(bytes, limit: 1024),
               (try? JSONDecoder().decode([String: String].self, from: data)) == ["error": "Golf tools unavailable"] {
                return .unsupported
            }
            guard (200...299).contains(http.statusCode) else { return .failed }
            let value: Response? = try await withTaskCancellationHandler {
                switch http.mimeType?.lowercased() {
                case "text/event-stream":
                    return try await stream(bytes, onPartial: onPartial)
                case "application/json":
                    guard let data = try await boundedData(bytes, limit: 64 * 1024) else { return nil }
                    return try Response.decode(data)
                default:
                    return nil
                }
            } onCancel: {
                task.cancel()
            }
            guard !Task.isCancelled, let value else { return .failed }
            if value.tool != nil { return value.reply == nil ? .value(value) : .failed }
            guard let reply = value.reply?.trimmingCharacters(in: .whitespacesAndNewlines),
                  !reply.isEmpty, !reply.contains(token) else { return .failed }
            return .value(Response(reply: reply))
        } catch {
            return .failed
        }
    }

    private func stream(_ bytes: URLSession.AsyncBytes,
                        onPartial: @MainActor @Sendable (String) -> Void) async throws -> Response? {
        var line = Data()
        var event: String?
        var text = ""
        var tool: CaddieGolfTools.Call?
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
            if payload == "[DONE]" { return tool.map { Response(tool: $0) } ?? Response(reply: text) }
            if let value = try? Response.decode(Data(payload.utf8)), let call = value.tool {
                guard text.isEmpty, tool == nil else { return nil }
                tool = call
                continue
            }
            let fields = try decoder.decode([String: String].self, from: Data(payload.utf8))
            guard tool == nil, fields.count == 1, let delta = fields["delta"] else { return nil }
            if delta.isEmpty { continue }
            text += delta
            guard text.utf8.count <= 64 * 1024, !text.contains(token), !Task.isCancelled else { return nil }
            await onPartial(text)
        }
        return nil
    }
}
