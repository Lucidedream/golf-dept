import CryptoKit
import Foundation

public struct ParChat: Identifiable, Codable, Sendable {
    public struct Scope: Codable, Hashable, Sendable {
        public let golfer: String?
        public let roundID: UUID?
        public let course: String?
        public let hole: Int?
        public let holePar: Int?

        public init(golfer: String?, roundID: UUID? = nil, course: String? = nil, hole: Int? = nil, holePar: Int? = nil) {
            self.golfer = golfer
            self.roundID = roundID
            self.course = course
            self.hole = hole
            self.holePar = roundID != nil && hole != nil ? holePar : nil
        }
    }

    public struct Turn: Identifiable, Codable, Sendable {
        public let id: UUID
        public let question: String
        public let hole: Int?
        public let holePar: Int?
        public fileprivate(set) var answer: String?
        public fileprivate(set) var recent: [ParAdvice.Recent] = []
        fileprivate var destination: Data?
        public var online: Bool { destination != nil }
    }

    public let id: UUID
    public let origin: Scope
    public private(set) var title: String
    public private(set) var updated: Date
    public private(set) var turns: [Turn]
    public var pinned = false

    public init?(question: String, scope: Scope, now: Date = .now) {
        let text = question.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !text.isEmpty else { return nil }
        id = UUID()
        origin = scope
        updated = now
        turns = [Turn(id: UUID(), question: text, hole: scope.hole, holePar: scope.holePar)]
        let subject = text.split(whereSeparator: \.isWhitespace).joined(separator: " ")
        switch subject {
        case "How should I play this hole?": title = scope.hole.map { "Hole \($0) strategy" } ?? "Tee strategy"
        case "What’s my score?": title = "Round score"
        case "What should I practice for ten minutes?": title = "10-minute practice plan"
        case "How was my last round?": title = "Last round review"
        case "How do I choose which club to use?": title = "Choosing a club"
        default: title = subject.count > 60 ? String(subject.prefix(59)) + "…" : subject
        }
    }

    public mutating func rename(_ value: String) {
        let name = value.trimmingCharacters(in: .whitespacesAndNewlines)
        if !name.isEmpty { title = String(name.prefix(80)) }
    }

    public func visible(in scope: Scope) -> Bool {
        origin.golfer == scope.golfer && (scope.roundID == nil || origin.roundID == scope.roundID)
    }

    public mutating func ask(_ question: String, in scope: Scope, now: Date = .now) {
        let text = question.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !text.isEmpty, visible(in: scope) else { return }
        turns.append(Turn(id: UUID(), question: text, hole: scope.hole, holePar: scope.holePar))
        updated = now
    }

    @discardableResult
    public mutating func answer(_ text: String, turnID: UUID, endpoint: String? = nil,
                                recent: [ParAdvice.Recent] = [], now: Date = .now) -> Bool {
        guard let last = turns.last, last.id == turnID, last.answer == nil else { return false }
        let index = turns.count - 1
        turns[index].answer = text
        turns[index].recent = recent
        turns[index].destination = endpoint.map(Self.destination)
        updated = now
        return true
    }

    private static func destination(_ endpoint: String) -> Data {
        Data(SHA256.hash(data: Data(endpoint.utf8)))
    }

    // Only successful online pairs are eligible. Never replay local answers or facts from another live hole.
    public func onlineHistory(in scope: Scope, endpoint: String) -> [ParChatService.Message] {
        guard visible(in: scope) else { return [] }
        let service = Self.destination(endpoint)
        var messages: [ParChatService.Message] = []
        for turn in turns.reversed() {
            if scope.roundID != nil && turn.hole != scope.hole { break }
            guard let destination = turn.destination, let answer = turn.answer else { continue }
            guard destination == service else { break }
            messages.insert(contentsOf: [.init(role: "user", content: turn.question),
                                         .init(role: "assistant", content: answer)], at: 0)
            if messages.count == 6 { break }
        }
        return messages
    }
}

public struct ParChatHistory {
    private let directory: URL
    private var chats: [ParChat] = []
    private var loaded = false

    public init(directory: URL) {
        self.directory = directory.appendingPathComponent("ParChats", isDirectory: true)
    }

    public mutating func load() throws {
        guard !loaded else { return }
        let fm = FileManager.default
        try fm.createDirectory(at: directory, withIntermediateDirectories: true)
        var url = directory
        var values = URLResourceValues()
        values.isExcludedFromBackup = true
        try url.setResourceValues(values)
        let files = try fm.contentsOfDirectory(at: directory, includingPropertiesForKeys: nil)
        chats = try files.filter { $0.pathExtension == "json" }.map {
            try JSONDecoder().decode(ParChat.self, from: Data(contentsOf: $0))
        }
        loaded = true
    }

    public var golfers: Set<String?> { Set(chats.map(\.origin.golfer)) }

    public func sessions(in scope: ParChat.Scope, search: String = "", pinsFirst: Bool = false) -> [ParChat] {
        let query = search.trimmingCharacters(in: .whitespacesAndNewlines)
        return chats.filter { chat in
            guard chat.visible(in: scope) else { return false }
            return query.isEmpty || chat.title.localizedStandardContains(query) ||
                chat.origin.course?.localizedStandardContains(query) == true ||
                chat.turns.contains { $0.question.localizedStandardContains(query) ||
                    $0.answer?.localizedStandardContains(query) == true }
        }.sorted {
            if pinsFirst && $0.pinned != $1.pinned { return $0.pinned }
            return $0.updated > $1.updated
        }
    }

    private func file(_ id: UUID) -> URL {
        directory.appendingPathComponent(id.uuidString + ".json")
    }

    public mutating func save(_ chat: ParChat) throws {
        try load()
        try JSONEncoder().encode(chat).write(to: file(chat.id), options: [.atomic, .completeFileProtection])
        chats.removeAll { $0.id == chat.id }
        chats.append(chat)
    }

    public mutating func remove(_ id: UUID) throws {
        try FileManager.default.removeItem(at: file(id))
        chats.removeAll { $0.id == id }
    }
}
