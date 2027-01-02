import CryptoKit
import Foundation

public struct ParChat: Identifiable, Codable, Sendable {
    public struct Scope: Codable, Hashable, Sendable {
        public let golfer: String?
        public let roundID: UUID?
        public let course: String?
        public let hole: Int?
        public let holePar: Int?
        public let reviewID: String?

        public init(golfer: String?, roundID: UUID? = nil, course: String? = nil, hole: Int? = nil,
                    holePar: Int? = nil, reviewID: String? = nil) {
            self.golfer = golfer
            self.roundID = roundID
            self.course = course
            self.hole = hole
            self.holePar = roundID != nil && hole != nil ? holePar : nil
            self.reviewID = reviewID
        }
    }

    public struct Turn: Identifiable, Codable, Sendable {
        public let id: UUID
        public let question: String
        public let displayQuestion: String?
        public let hole: Int?
        public let holePar: Int?
        public let caddie: Caddie?
        public fileprivate(set) var reviewComparison: Bool?
        public fileprivate(set) var sharedGolfEvidence: Bool?
        public fileprivate(set) var answer: String?
        public fileprivate(set) var swingCitation: SwingReference.Citation?
        public fileprivate(set) var recent: [ParAdvice.Recent] = []
        fileprivate var destination: Data?
        fileprivate var liveFacts: Data?
        public var online: Bool { destination != nil }
    }

    public let id: UUID
    public let origin: Scope
    public private(set) var title: String
    public private(set) var updated: Date
    public private(set) var turns: [Turn]
    public var pinned = false
    public var hasDefaultReviewTitle: Bool {
        guard origin.reviewID != nil, turns.first?.question == CaddieRoundReview.instruction else { return false }
        return title == "Review round" || title == String(CaddieRoundReview.instruction.prefix(59)) + "…"
    }

    public init?(question: String, scope: Scope, caddie: Caddie? = nil, reviewComparison: Bool = false,
                 displayQuestion: String? = nil, now: Date = .now) {
        let text = question.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !text.isEmpty else { return nil }
        id = UUID()
        origin = scope
        updated = now
        turns = [Turn(id: UUID(), question: text, displayQuestion: displayQuestion,
                      hole: scope.hole, holePar: scope.holePar, caddie: caddie,
                      reviewComparison: reviewComparison)]
        let subject = text.split(whereSeparator: \.isWhitespace).joined(separator: " ")
        switch subject {
        case CaddieRoundReview.instruction where scope.reviewID != nil: title = "Review round"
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
        guard origin.golfer.map({ Data($0.utf8) }) == scope.golfer.map({ Data($0.utf8) }),
              origin.reviewID == scope.reviewID else { return false }
        if let roundID = scope.roundID { return origin.roundID == roundID }
        if scope.reviewID != nil { return true }
        if let course = scope.course { return origin.roundID == nil && origin.course == course }
        return true
    }

    public mutating func ask(_ question: String, in scope: Scope, caddie: Caddie? = nil,
                             reviewComparison: Bool = false, displayQuestion: String? = nil, now: Date = .now) {
        let text = question.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !text.isEmpty, visible(in: scope) else { return }
        turns.append(Turn(id: UUID(), question: text, displayQuestion: displayQuestion,
                          hole: scope.hole, holePar: scope.holePar, caddie: caddie,
                          reviewComparison: reviewComparison))
        updated = now
    }

    @discardableResult
    public mutating func answer(_ reference: SwingReference, turnID: UUID, now: Date = .now) -> Bool {
        guard origin.reviewID == nil,
              answer(reference.text, turnID: turnID, sharedGolfEvidence: true, now: now) else { return false }
        turns[turns.count - 1].swingCitation = reference.citation
        return true
    }

    @discardableResult
    public mutating func answer(_ text: String, turnID: UUID, endpoint: String? = nil,
                                recent: [ParAdvice.Recent] = [], reviewComparison: Bool? = nil,
                                sharedGolfEvidence: Bool = false, liveContext: String? = nil,
                                now: Date = .now) -> Bool {
        guard let last = turns.last, last.id == turnID, last.answer == nil else { return false }
        let index = turns.count - 1
        turns[index].answer = text
        turns[index].recent = recent
        turns[index].sharedGolfEvidence = sharedGolfEvidence
        if let reviewComparison { turns[index].reviewComparison = reviewComparison }
        turns[index].destination = endpoint.map(Self.digest)
        turns[index].liveFacts = liveContext.map(Self.digest)
        updated = now
        return true
    }

    private static func digest(_ value: String) -> Data {
        Data(SHA256.hash(data: Data(value.utf8)))
    }

    // Only successful online pairs are eligible. Never replay local answers or facts from another live hole.
    public func onlineHistory(in scope: Scope, endpoint: String,
                              reviewComparison: Bool = false, liveContext: String? = nil) -> [ParChatService.Message] {
        guard visible(in: scope) else { return [] }
        let service = Self.digest(endpoint)
        let currentFacts = liveContext.map(Self.digest)
        var messages: [ParChatService.Message] = []
        for turn in turns.reversed() {
            // Private evidence and unclassified legacy answers stay local across permission changes.
            if turn.answer != nil && turn.sharedGolfEvidence != false { break }
            if scope.reviewID != nil && (turn.reviewComparison ?? false) != reviewComparison { break }
            // Comparison evidence is rebuilt after edits/deletions; old aggregate answers stay local.
            if scope.reviewID != nil && turn.reviewComparison == true { break }
            if turn.hole != scope.hole || turn.holePar != scope.holePar { break }
            guard let destination = turn.destination, let answer = turn.answer else { continue }
            guard destination == service, turn.liveFacts == currentFacts else { break }
            messages.insert(contentsOf: [.init(role: "user", content: turn.question),
                                         .init(role: "assistant", content: answer)], at: 0)
            if messages.count == 6 { break }
        }
        return messages
    }
}

public struct ParChatHistory {
    private struct MemoryIndex: Codable {
        var orders: [String: Int] = [:]
        var forgottenThrough: [String: Int] = [:]
        var latest = 0
        var manualProfiles: [String: CaddieMemory]?
        var forgottenFacts: [String: Set<String>]?

        @discardableResult
        mutating func include(_ chats: [ParChat]) -> Bool {
            let previous = latest
            for chat in chats.sorted(by: {
                $0.updated == $1.updated ? $0.id.uuidString < $1.id.uuidString : $0.updated < $1.updated
            }) {
                for turn in chat.turns where orders[turn.id.uuidString] == nil {
                    latest += 1
                    orders[turn.id.uuidString] = latest
                }
            }
            return latest != previous
        }
    }

    private let directory: URL
    private var chats: [ParChat] = []
    private var loaded = false
    private var memoryIndex = MemoryIndex()
    private var memoryProfiles: [String: CaddieMemory] = [:]

    private var memoryFile: URL { directory.appendingPathComponent("memory.index") }

    public init(directory: URL) {
        self.directory = directory.appendingPathComponent("ParChats", isDirectory: true)
    }

    public mutating func load() throws {
        guard !loaded else { return }
        let fm = FileManager.default
        try fm.createDirectory(at: directory, withIntermediateDirectories: true)
        try protect(directory, permissions: 0o700)
        var url = directory
        var values = URLResourceValues()
        values.isExcludedFromBackup = true
        try url.setResourceValues(values)
        let files = try fm.contentsOfDirectory(at: directory, includingPropertiesForKeys: nil)
        let restored = try files.filter { $0.pathExtension == "json" }.map {
            try protect($0)
            return try JSONDecoder().decode(ParChat.self, from: Data(contentsOf: $0))
        }
        var index = MemoryIndex()
        let hasIndex = fm.fileExists(atPath: memoryFile.path)
        if hasIndex {
            try protect(memoryFile)
            index = try JSONDecoder().decode(MemoryIndex.self, from: Data(contentsOf: memoryFile))
        }
        let addedTurns = index.include(restored)
        if !hasIndex || addedTurns { try write(index, to: memoryFile) }
        chats = restored
        memoryIndex = index
        for golfer in golfers { rebuildMemory(for: golfer) }
        loaded = true
    }

    public var golfers: Set<String?> {
        Set(chats.map(\.origin.golfer)).union((memoryIndex.manualProfiles ?? [:]).keys.map {
            $0 == "guest" ? nil : String($0.dropFirst(6))
        })
    }

    public func sessions(in scope: ParChat.Scope, search: String = "", pinsFirst: Bool = false) -> [ParChat] {
        let query = search.trimmingCharacters(in: .whitespacesAndNewlines)
        return chats.filter { chat in
            guard chat.visible(in: scope) else { return false }
            return query.isEmpty || chat.title.localizedStandardContains(query) ||
                chat.origin.course?.localizedStandardContains(query) == true ||
                chat.turns.contains { $0.question.localizedStandardContains(query) ||
                    $0.displayQuestion?.localizedStandardContains(query) == true ||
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
        let previous = chats.first { $0.id == chat.id }
        let previousTurns = previous?.turns ?? []
        let appended = chat.turns.dropFirst(previousTurns.count)
        let canAppend = (previous == nil || previous?.origin.golfer == chat.origin.golfer) &&
            previousTurns.count <= chat.turns.count &&
            zip(previousTurns, chat.turns).allSatisfy { $0.id == $1.id && $0.question == $1.question } &&
            appended.allSatisfy { memoryIndex.orders[$0.id.uuidString] == nil }
        var index = memoryIndex
        if index.include([chat]) { try write(index, to: memoryFile) }
        try write(chat, to: file(chat.id))
        memoryIndex = index
        chats.removeAll { $0.id == chat.id }
        chats.append(chat)
        if canAppend {
            let key = Self.golferKey(chat.origin.golfer)
            for turn in appended {
                memoryProfiles[key, default: CaddieMemory()].learn(turn.question)
            }
            memoryProfiles[key, default: CaddieMemory()].overlay(
                memoryIndex.manualProfiles?[key] ?? CaddieMemory(),
                forgetting: memoryIndex.forgottenFacts?[key] ?? [])
        } else {
            if let previous, previous.origin.golfer != chat.origin.golfer {
                rebuildMemory(for: previous.origin.golfer)
            }
            rebuildMemory(for: chat.origin.golfer)
        }
    }

    public mutating func remove(_ id: UUID) throws {
        try load()
        let removed = chats.first { $0.id == id }
        try FileManager.default.removeItem(at: file(id))
        chats.removeAll { $0.id == id }
        if let removed { rebuildMemory(for: removed.origin.golfer) }
    }

    public func memory(for golfer: String?) -> CaddieMemory {
        memoryProfiles[Self.golferKey(golfer)] ?? CaddieMemory()
    }

    @MainActor public func memory(for golfer: String?, swingThoughts: SwingThoughtStore) -> CaddieMemory {
        var profile = memory(for: golfer)
        profile.swing = swingThoughts.memory(for: golfer)
        return profile
    }

    public mutating func clearMemory(for golfer: String?) throws {
        try load()
        var index = memoryIndex
        index.forgottenThrough[Self.golferKey(golfer)] = index.latest
        index.manualProfiles?.removeValue(forKey: Self.golferKey(golfer))
        try write(index, to: memoryFile)
        memoryIndex = index
        memoryProfiles[Self.golferKey(golfer)] = CaddieMemory()
    }

    public mutating func saveClub(_ club: CaddieMemory.Club, for golfer: String?) throws {
        try load()
        guard let confirmed = CaddieMemory.Club(name: club.name, carry: club.carry, unit: club.unit,
                                               miss: club.miss, confidence: club.confidence) else { return }
        try editProfile(for: golfer, restoring: "club:" + confirmed.name) { $0.setClub(confirmed) }
    }

    @discardableResult
    public mutating func saveFact(_ key: String, value: String, for golfer: String?) throws -> Bool {
        try load()
        var checked = CaddieMemory()
        guard checked.setFact(key, value: value) else { return false }
        try editProfile(for: golfer, restoring: key) { $0.setFact(key, value: value) }
        return true
    }

    public mutating func forgetFact(_ key: String, for golfer: String?) throws {
        try load()
        var index = memoryIndex
        let golferKey = Self.golferKey(golfer)
        var manual = index.manualProfiles?[golferKey] ?? CaddieMemory()
        manual.removeFact(key)
        if index.manualProfiles == nil { index.manualProfiles = [:] }
        index.manualProfiles?[golferKey] = manual
        if index.forgottenFacts == nil { index.forgottenFacts = [:] }
        index.forgottenFacts?[golferKey, default: []].insert(key)
        try write(index, to: memoryFile)
        memoryIndex = index
        rebuildMemory(for: golfer)
    }

    private mutating func editProfile(for golfer: String?, restoring fact: String,
                                      _ edit: (inout CaddieMemory) -> Void) throws {
        var index = memoryIndex
        let key = Self.golferKey(golfer)
        var manual = index.manualProfiles?[key] ?? CaddieMemory()
        edit(&manual)
        if index.manualProfiles == nil { index.manualProfiles = [:] }
        index.manualProfiles?[key] = manual
        index.forgottenFacts?[key]?.remove(fact)
        try write(index, to: memoryFile)
        memoryIndex = index
        rebuildMemory(for: golfer)
    }

    private mutating func rebuildMemory(for golfer: String?) {
        let key = Self.golferKey(golfer)
        var memory = derivedMemory(from: chats.filter { $0.origin.golfer == golfer })
        memory.overlay(memoryIndex.manualProfiles?[key] ?? CaddieMemory(),
                       forgetting: memoryIndex.forgottenFacts?[key] ?? [])
        memoryProfiles[key] = memory
    }

    private func derivedMemory(from chats: [ParChat]) -> CaddieMemory {
        guard let first = chats.first else { return CaddieMemory() }
        let forgotten = memoryIndex.forgottenThrough[Self.golferKey(first.origin.golfer)] ?? 0
        let turns = chats.flatMap(\.turns).compactMap { turn -> (order: Int, question: String)? in
            guard let order = memoryIndex.orders[turn.id.uuidString], order > forgotten else { return nil }
            return (order, turn.question)
        }.sorted { $0.order < $1.order }
        var profile = CaddieMemory()
        for turn in turns { profile.learn(turn.question) }
        return profile
    }

    private static func golferKey(_ golfer: String?) -> String {
        golfer.map { "named:" + $0 } ?? "guest"
    }

    private func write(_ value: some Encodable, to url: URL) throws {
        var options: Data.WritingOptions = [.atomic]
        #if os(iOS)
        options.insert(.completeFileProtection)
        #endif
        try JSONEncoder().encode(value).write(to: url, options: options)
        try protect(url)
    }

    private func protect(_ url: URL, permissions: Int = 0o600) throws {
        var attributes: [FileAttributeKey: Any] = [.posixPermissions: permissions]
        #if os(iOS)
        attributes[.protectionKey] = FileProtectionType.complete
        #endif
        try FileManager.default.setAttributes(attributes, ofItemAtPath: url.path)
    }
}
