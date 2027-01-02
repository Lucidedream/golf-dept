import CryptoKit
import Foundation
import Observation

@MainActor @Observable
public final class SwingThoughtStore {
    public enum Notebook: Sendable { case thoughts, lessons }
    public enum Failure: Error { case invalidArchive, invalidDraft, missingOrChanged }

    private struct Record: Codable {
        let id: UUID
        let version: UUID
        let date: Date
        let updated: Date
        let text: String
        let chinese: SwingChinese?
        let remembered: Bool
        let tagOverride: Set<SwingTag>?
        let cueOverride: String?

        init(_ note: SwingThought) {
            id = note.id
            version = note.draft.version
            date = note.date
            updated = note.updated
            text = note.text
            chinese = note.draft.chinese
            remembered = note.remembered
            tagOverride = note.draft.tagOverride
            cueOverride = note.draft.cueOverride
        }

        func restore() throws -> SwingThought {
            var draft = SwingThoughtDraft(text: text)
            draft.chinese = chinese
            draft.original = id
            draft.version = version
            draft.remembered = remembered
            draft.tagOverride = tagOverride
            draft.cueOverride = cueOverride
            guard draft.canSave else { throw Failure.invalidArchive }
            return SwingThought(id: id, date: date, updated: updated, draft: draft)
        }
    }

    private struct Archive: Codable {
        let schema: Int
        let owner: String
        let golfer: String?
        let notes: [Record]
    }

    private struct Profile: Decodable {
        let schema: Int
        let owner: String
        let golfer: String?
    }

    private struct Snapshot {
        let fileNumber: UInt64
        let notes: [SwingThought]
        let memory: SwingCueMemory

        init(fileNumber: UInt64, notes: [SwingThought], golfer: String?) {
            self.fileNumber = fileNumber
            self.notes = notes
            memory = SwingCueMemory(golfer: golfer, notes: notes)
        }
    }

    public let notebook: Notebook
    private let directory: URL
    @ObservationIgnored private var cache: [String: Snapshot] = [:]
    public private(set) var revision = UUID()
    public private(set) var namedGolfers: [String] = []

    public init(directory: URL, notebook: Notebook = .thoughts) {
        self.notebook = notebook
        self.directory = directory.appendingPathComponent(notebook == .lessons ? "SwingLessons" : "SwingThoughts",
                                                          isDirectory: true)
        refreshGolfers()
    }

    /// Keep notebook-only golfers selectable after their last card or chat is removed.
    public func refreshGolfers() {
        guard let files = try? FileManager.default.contentsOfDirectory(at: directory, includingPropertiesForKeys: nil)
        else { return }
        let names = files.compactMap { file -> String? in
            guard file.pathExtension == "json", (try? fileNumber(file)) != nil,
                  let data = try? Data(contentsOf: file, options: .mappedIfSafe),
                  let profile = try? JSONDecoder().decode(Profile.self, from: data), profile.schema == 1,
                  let name = profile.golfer, profile.owner == key(name),
                  file.lastPathComponent == profile.owner + ".json" else { return nil }
            return name
        }
        namedGolfers = names.sorted()
    }

    private func key(_ golfer: String?) -> String {
        // Exact UTF-8 identity, including case and whitespace. Guest has its own namespace.
        let bytes = golfer.map { Data([1]) + Data($0.utf8) } ?? Data([0])
        return SHA256.hash(data: bytes).map { String(format: "%02x", $0) }.joined()
    }

    public func load(for golfer: String?) throws {
        let owner = key(golfer)
        let file = directory.appendingPathComponent(owner + ".json")
        // Every successful save replaces the inode. Another scene's store may have
        // edited or forgotten a cue since our last read.
        let number: UInt64
        do {
            number = try fileNumber(file)
        } catch CocoaError.fileReadNoSuchFile {
            cache[owner] = nil
            return
        }
        guard cache[owner]?.fileNumber != number else { return }
        cache[owner] = nil
        try protect(directory, permissions: 0o700)
        try protect(file, permissions: 0o600)
        let data = try Data(contentsOf: file)
        let archive = try JSONDecoder().decode(Archive.self, from: data)
        guard archive.schema == 1, archive.owner == owner,
              Set(archive.notes.map(\.id)).count == archive.notes.count else { throw Failure.invalidArchive }
        let notes = try archive.notes.map { try $0.restore() }
        guard notebook == .thoughts || notes.allSatisfy({ $0.draft.cueOverride == "" }) else {
            throw Failure.invalidArchive
        }
        cache[owner] = Snapshot(fileNumber: number, notes: notes, golfer: golfer)
    }

    public func notes(for golfer: String?, search: String = "", tag: SwingTag? = nil) -> [SwingThought] {
        _ = revision
        do { try load(for: golfer) } catch { return [] }
        let query = search.trimmingCharacters(in: .whitespacesAndNewlines)
        return (cache[key(golfer)]?.notes ?? []).filter { note in
            if let tag, !note.tags.contains(tag) { return false }
            return query.isEmpty || note.matches(query)
        }
    }

    public func remembered(for golfer: String?) -> [SwingThought] {
        notes(for: golfer).filter { $0.remembered && !$0.cue.isEmpty }
    }

    public func memory(for golfer: String?) -> SwingCueMemory {
        guard notebook == .thoughts else { return SwingCueMemory() }
        _ = revision
        do { try load(for: golfer) } catch { return SwingCueMemory() }
        return cache[key(golfer)]?.memory ?? SwingCueMemory()
    }

    public func localCues(for golfer: String?, question: String) -> [String] {
        memory(for: golfer).localCues(for: question)
    }

    /// Call only for a consented chat turn. An empty string means no additional context.
    public func onlineSummary(for golfer: String?, question: String) -> String {
        memory(for: golfer).ranked(question: question, online: true).joined(separator: "; ")
    }
}

/// A local projection, not a wire or storage type. No original notes or fallback text.
public struct SwingCueMemory: Sendable {
    public struct Cue: Identifiable, Sendable {
        public let id: UUID
        public let cue: String
        public let onlinePreview: String?
        fileprivate let topics: Set<SwingTag>
    }

    public struct Permission: Equatable, Sendable {
        fileprivate let owner: Data?
        fileprivate let scope: ParChat.Scope
        fileprivate let destination: Data
        fileprivate let snapshot: UUID
    }

    public struct Context: Equatable, Sendable {
        let summary: String
        fileprivate let owner: Data?
        fileprivate let question: String
        fileprivate let live: Bool

        func matches(_ question: String, round: GolfRound?, slot: Int) -> Bool {
            guard self.question == question, live == (round != nil) else { return false }
            guard let round else { return true }
            guard round.enabledPlayerSlots.contains(slot) else { return false }
            let name = round.players[slot].name
            return Data(name.utf8) == owner && GolferSelectionPolicy.uniqueSlot(in: round, golfer: name) == slot
        }
    }

    private let owner: Data?
    private let snapshot = UUID()
    public let cues: [Cue]

    init(golfer: String? = nil, notes: [SwingThought] = []) {
        owner = golfer.map { Data($0.utf8) }
        cues = notes.compactMap {
            guard $0.remembered, !$0.cue.isEmpty else { return nil }
            return Cue(id: $0.id, cue: $0.cue, onlinePreview: $0.onlinePreview, topics: $0.draft.topics)
        }
    }

    public func permission(in scope: ParChat.Scope, destination: String?) -> Permission? {
        guard scope.reviewID == nil, let destination, !destination.isEmpty,
              scope.golfer.map({ Data($0.utf8) }) == owner,
              cues.contains(where: { $0.onlinePreview != nil }) else { return nil }
        return Permission(owner: owner, scope: scope, destination: Data(destination.utf8), snapshot: snapshot)
    }

    public func context(for question: String, in scope: ParChat.Scope, destination: String?,
                        permission granted: Permission?) -> Context? {
        guard let granted, granted == permission(in: scope, destination: destination) else { return nil }
        let summary = ranked(question: question, online: true).joined(separator: "; ")
        return summary.isEmpty ? nil : Context(summary: summary, owner: owner, question: question, live: scope.roundID != nil)
    }

    public func localCues(for question: String) -> [String] {
        ranked(question: question, online: false)
    }

    fileprivate func ranked(question: String, online: Bool) -> [String] {
        let text = question.lowercased()
        let requested = SwingSuggestion.tags(in: text)
        let overview = text.range(of: #"\b(?:swing (?:thoughts?|notes?|cues?)|my cues?)\b|[挥揮][杆桿](?:想法|提示|[笔筆][记記]|要[点點])"#,
                                  options: .regularExpression) != nil
        guard !requested.isEmpty || (overview && !online) else { return [] }
        guard !online || SwingSuggestion.isCueQuestion(text) else { return [] }
        guard SwingSuggestion.allowsPersonalCue(text) else { return [] }
        let shots = requested.filter(\.isShot)
        let technique = requested.subtracting(shots)
        var matches: [(String, Int)] = []
        for note in cues {
            let topics = note.topics
            guard shots.isEmpty || !topics.isDisjoint(with: shots),
                  technique.isEmpty || !topics.isDisjoint(with: technique) else { continue }
            let value: String
            if online {
                guard let preview = note.onlinePreview else { continue }
                value = preview
            } else {
                value = note.cue
            }
            matches.append((value, topics.intersection(requested).count))
        }
        // Stable sort preserves newest-first order for equally good matches.
        var result: [String] = []
        for (cue, _) in matches.sorted(by: { $0.1 > $1.1 }) where !result.contains(cue) {
            result.append(cue)
            if result.count == 2 { break }
        }
        return result
    }
}

extension SwingThoughtStore {
    @discardableResult
    public func save(_ draft: SwingThoughtDraft, for golfer: String?, now: Date = .now,
                     lessonDate: Date? = nil) throws -> SwingThought {
        guard draft.canSave else { throw Failure.invalidDraft }
        try load(for: golfer)
        let owner = key(golfer)
        var notes = cache[owner]?.notes ?? []
        var date = now
        if let original = draft.original {
            guard let index = notes.firstIndex(where: { $0.id == original }),
                  notes[index].draft.version == draft.version else { throw Failure.missingOrChanged }
            date = notes.remove(at: index).date
        }
        var saved = draft
        if notebook == .lessons {
            // Coach instructions are quoted locally, never projected into shareable swing cues.
            saved.cueOverride = ""
            date = lessonDate ?? date
        }
        let id = draft.original ?? UUID()
        saved.original = id
        saved.version = UUID()
        let note = SwingThought(id: id, date: date, updated: now, draft: saved)
        notes.insert(note, at: 0)
        notes.sort {
            if notebook == .lessons, $0.date != $1.date { return $0.date > $1.date }
            return $0.updated > $1.updated
        }
        try write(notes, golfer: golfer)
        return note
    }

    public func delete(_ id: UUID, for golfer: String?) throws {
        try load(for: golfer)
        let owner = key(golfer)
        var notes = cache[owner]?.notes ?? []
        guard let index = notes.firstIndex(where: { $0.id == id }) else { throw Failure.missingOrChanged }
        notes.remove(at: index)
        try write(notes, golfer: golfer)
    }

    public func forget(_ id: UUID, for golfer: String?) throws {
        try forget(id: id, for: golfer)
    }

    /// Forget all cues without deleting the private notebook.
    public func clearMemory(for golfer: String?) throws {
        try forget(id: nil, for: golfer)
    }

    private func forget(id: UUID?, for golfer: String?) throws {
        try load(for: golfer)
        let owner = key(golfer)
        var notes = cache[owner]?.notes ?? []
        if let id, !notes.contains(where: { $0.id == id }) { throw Failure.missingOrChanged }
        var changed = false
        for index in notes.indices where notes[index].remembered && (id == nil || id == notes[index].id) {
            let note = notes[index]
            var draft = note.draft
            draft.remembered = false
            draft.version = UUID()
            notes[index] = SwingThought(id: note.id, date: note.date, updated: note.updated, draft: draft)
            changed = true
        }
        if changed { try write(notes, golfer: golfer) }
    }

    private func fileNumber(_ file: URL) throws -> UInt64 {
        let attributes = try FileManager.default.attributesOfItem(atPath: file.path)
        guard attributes[.type] as? FileAttributeType == .typeRegular,
              let number = attributes[.systemFileNumber] as? NSNumber else { throw Failure.invalidArchive }
        return number.uint64Value
    }

    private func protect(_ item: URL, permissions: Int) throws {
        var attributes: [FileAttributeKey: Any] = [.posixPermissions: permissions]
        #if os(iOS)
        attributes[.protectionKey] = FileProtectionType.complete
        #endif
        try FileManager.default.setAttributes(attributes, ofItemAtPath: item.path)
        var url = item
        var values = URLResourceValues()
        values.isExcludedFromBackup = true
        try url.setResourceValues(values)
    }

    private func write(_ notes: [SwingThought], golfer: String?) throws {
        let owner = key(golfer)
        let manager = FileManager.default
        try manager.createDirectory(at: directory, withIntermediateDirectories: true,
                                    attributes: [.posixPermissions: 0o700])
        try protect(directory, permissions: 0o700)
        let file = directory.appendingPathComponent(owner + ".json")
        let archive = Archive(schema: 1, owner: owner, golfer: notes.isEmpty ? nil : golfer, notes: notes.map(Record.init))
        // Apply privacy attributes before the atomic replacement, not after publishing.
        let staging = directory.appendingPathComponent(UUID().uuidString + ".tmp")
        defer { try? manager.removeItem(at: staging) }
        var options: Data.WritingOptions = [.withoutOverwriting]
        #if os(iOS)
        options.insert(.completeFileProtection)
        #endif
        try JSONEncoder().encode(archive).write(to: staging, options: options)
        try protect(staging, permissions: 0o600)
        let number = try fileNumber(staging)
        guard rename(staging.path, file.path) == 0 else {
            throw POSIXError(POSIXErrorCode(rawValue: errno) ?? .EIO)
        }
        cache[owner] = Snapshot(fileNumber: number, notes: notes, golfer: golfer)
        if let golfer {
            namedGolfers.removeAll { $0.utf8.elementsEqual(golfer.utf8) }
            if !notes.isEmpty { namedGolfers.append(golfer) }
        }
        revision = UUID()
    }
}

public enum SwingTag: String, CaseIterable, Codable, Sendable {
    case setup, grip, backswing, transition, impact, finish, tempo
    case driver, irons, woods, hybrid, wedge, putting, chipping, pitching, bunker

    var isShot: Bool {
        switch self {
        case .setup, .grip, .backswing, .transition, .impact, .finish, .tempo: false
        default: true
        }
    }
}

public struct SwingThought: Identifiable, Equatable, Sendable {
    public let id: UUID
    public let date: Date
    public let updated: Date
    public let draft: SwingThoughtDraft

    public var text: String { draft.text }
    public var tags: Set<SwingTag> { draft.tags }
    public var cue: String { draft.cue }
    public var remembered: Bool { draft.remembered }
    public var onlinePreview: String? { draft.onlinePreview }

    public func matches(_ query: String, tagName: (SwingTag) -> String = { $0.rawValue }) -> Bool {
        var fields = [text, cue] + tags.map(tagName)
        if let chinese = draft.chinese {
            fields.append(chinese.text)
            fields.append(chinese.display(chinese.traditional ? .simplified : .traditional))
        }
        return query.split(whereSeparator: \.isWhitespace).allSatisfy { term in
            fields.contains { $0.localizedStandardContains(String(term)) }
        }
    }
}

/// Only the user's text and corrections are persisted. Recompute derived values on load.
public struct SwingThoughtDraft: Equatable, Sendable {
    public static let cueLimit = 100
    fileprivate var original: UUID?
    fileprivate var version = UUID()
    private var suggestion: SwingSuggestion
    fileprivate var chinese: SwingChinese?
    public var text: String {
        didSet {
            guard text != oldValue else { return }
            chinese = nil
            suggestion = SwingSuggestion(text)
        }
    }
    public var remembered = true
    public var tagOverride: Set<SwingTag>?
    public var cueOverride: String?

    public init(text: String = "") {
        self.text = text
        suggestion = SwingSuggestion(text)
    }

    public func text(in language: ClubLanguage) -> String {
        guard language == .simplified || language == .traditional else { return text }
        return chinese?.display(language) ?? text
    }

    public func translation(for language: ClubLanguage) -> String? {
        guard let chinese else { return nil }
        return language == .simplified || language == .traditional ? text : chinese.text
    }

    public mutating func editText(_ value: String, in language: ClubLanguage, original: Self) {
        if value == original.text(in: language) {
            text = original.text
            chinese = original.chinese
        } else {
            text = value
            chinese = nil
        }
    }

    public func cue(in language: ClubLanguage) -> String {
        guard chinese != nil, cueOverride == nil, language == .simplified || language == .traditional else { return cue }
        let translated = SwingSuggestion(text(in: language)).cue
        return translated.isEmpty ? cue : translated
    }

    public func writingRequest(original: Self, language: ClubLanguage, rewrite: Bool = false) -> SwingWriting? {
        let source = text(in: language)
        if rewrite { return SwingWriting(.rewrite, language: language, text: source) }
        guard source != original.text(in: language) else { return nil }
        // Editing invalidates the draft's translation, so check the saved entry instead.
        guard let chinese = original.chinese else {
            return SwingWriting(.rewrite, language: language, text: source)
        }
        let target: ClubLanguage = language == .english ? (chinese.traditional ? .traditional : .simplified) : .english
        return SwingWriting(.translate, language: target, text: source)
    }

    public func approving(_ rewrite: SwingRewrite, translation: String) -> Self? {
        translated(rewrite.translation, from: rewrite.language, response: translation)
    }

    public func translated(_ request: SwingWriting, from language: ClubLanguage, response: String) -> Self? {
        guard request.operation == .translate, request.accepts(response), language != .system,
              (language == .english) != (request.language == ClubLanguage.english.rawValue) else { return nil }
        var result = self
        result.text = language == .english ? request.text : response
        result.chinese = SwingChinese(text: language == .english ? response : request.text,
                                      traditional: language == .traditional || request.language == ClubLanguage.traditional.rawValue)
        return result
    }

    public var tags: Set<SwingTag> { tagOverride ?? suggestion.tags }
    public var cue: String { (cueOverride ?? suggestion.cue).trimmingCharacters(in: .whitespacesAndNewlines) }
    public var canSave: Bool {
        !text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty && cue.count <= Self.cueLimit
    }

    var topics: Set<SwingTag> {
        if let tagOverride { return tagOverride }
        if cueOverride != nil {
            let explicit = SwingSuggestion.tags(in: cue)
            let context = suggestion.cue.isEmpty ? suggestion.unambiguousShot : suggestion.topics.filter(\.isShot)
            return explicit.contains(where: \.isShot) ? explicit : explicit.union(context)
        }
        return suggestion.topics
    }

    /// This is the only representation eligible for online chat, never a substring of the note.
    public var onlinePreview: String? {
        guard remembered, canSave, !cue.isEmpty,
              cueOverride != nil || suggestion.shareable,
              let action = SwingSuggestion.action(in: cue) else { return nil }
        let selected = topics
        guard !selected.isEmpty, selected.filter(\.isShot).count <= 1 else { return nil }
        let labels = SwingTag.allCases.filter(selected.contains).map(\.rawValue)
        return "cue=\(action),topics=\(labels.joined(separator: "+"))"
    }
}

struct SwingSuggestion: Equatable, Sendable {
    var tags: Set<SwingTag>
    var topics: Set<SwingTag> = []
    var cue = ""
    var shareable = false

    var unambiguousShot: Set<SwingTag> {
        let shots = tags.filter(\.isShot)
        return shots.count == 1 ? shots : []
    }

    private static let categories: [(SwingTag, NSRegularExpression)] = [
        (.setup, #"\b(?:set[ -]?up|address|align(?:ment)?|stance|posture|ball position|aim)\b|站姿|站位|瞄准|瞄準|对齐|對齊|球位|准备姿势|準備姿勢"#),
        (.grip, #"\b(?:grip(?:ping)?|soft hands|light hands|hands soft|relax (?:my |your )?hands)\b|握[杆桿]|握力|[轻輕]握|手放[松鬆]|放[松鬆][双雙]手|握得太[紧緊]"#),
        (.backswing, #"\b(?:backswing|take[ -]?away|shoulder turn|turn (?:my |your )?shoulders)\b|上[杆桿]|起[杆桿]|转肩|轉肩"#),
        (.transition, #"\b(?:transition|downswing|at the top|weight shift|start down)\b|下[杆桿]|[顶頂][点點]|[转轉][换換]|重心[转轉]移"#),
        (.impact, #"\b(?:impact|contact|strike|striking|compress|ball first|clubface|face square|divot|head (?:down|still|steady)|fat|thin)\b|[击擊]球|触球|觸球|[杆桿]面|先球|先打球|打厚|打薄|[头頭]部|抬[头頭]"#),
        (.finish, #"\b(?:finish|follow[ -]?through|balance[d]?)\b|收[杆桿]|送[杆桿]|平衡"#),
        (.tempo, #"\b(?:tempo|timing|rhythm|rush(?:ed|ing)?|quick|fast|slow(?:ly|er)?|smooth(?:ly)?|pause|hurried|hurry)\b|[节節]奏|太快|太急|慢|(?:[别別]|不要|避免)(?:着|著)?(?:急|[抢搶]|[赶趕]|快)|停[一顿頓下]|[暂暫]停|平[稳穩]|流[畅暢]"#),
        (.driver, #"\b(?:drivers?|driving|drives?|tee shots?|off the tee|1w)\b|[一1][号號]木|[发發]球木|[开開]球[杆桿]?|木一"#),
        (.irons, #"\b(?:[1-9][ -]?)?irons?\b|\b[1-9]i\b|[铁鐵][杆桿]?|中[铁鐵]"#),
        (.woods, #"\b(?:[2-9][ -]?)?woods?\b|\b[2-9]w\b|球道木|[二三四五七九2-9][号號]木"#),
        (.hybrid, #"\b(?:[1-9][ -]?)?hybrids?\b|\b[1-9]h\b|混合[杆桿]|小[鸡雞]腿|救援[杆桿]"#),
        (.wedge, #"\b(?:wedges?|[psgl]w)\b|挖起[杆桿]|[劈沙]起[杆桿]|切[杆桿][头頭]"#),
        (.putting, #"\b(?:putt(?:s|er|ing|ed)?|lag putts?|putting green)\b|推[杆桿球]|[长長短]推|果[岭嶺]上"#),
        (.chipping, #"\bchip(?:s|ping|ped)?\b|切球|切[杆桿]|[短低]切"#),
        (.pitching, #"\bpitch(?:es|ing|ed)?\b(?! wedge)|劈球|高抛|高拋"#),
        (.bunker, #"\b(?:bunkers?|sand (?:shots?|traps?))\b|沙坑"#)
    ].map { (pair: (SwingTag, String)) in (pair.0, try! NSRegularExpression(pattern: pair.1)) }

    static func tags(in text: String) -> Set<SwingTag> {
        let normalized = normalize(text).replacingOccurrences(
            of: #"\b(?:not|except|excluding|no) (?:the |my )?(?:driver|putting|irons?|wedges?|chipping|pitching|woods?|hybrids?|bunkers?|grip|tempo|backswing|finish)\b|(?:不是|不[谈談]|不含|非)(?:[一1][号號]木|推[杆桿]|[铁鐵][杆桿]|握[杆桿]|切球|沙坑|[节節]奏)"#,
            with: "", options: .regularExpression)
        let range = NSRange(normalized.startIndex..., in: normalized)
        return Set(categories.compactMap { tag, regex in
            regex.firstMatch(in: normalized, range: range) == nil ? nil : tag
        })
    }

    static func allowsPersonalCue(_ text: String) -> Bool {
        text.range(of: #"\b(?:his|her|their|friend|partner|wife|husband|someone else|other (?:player|golfer)|directions|car|taxi|software|printer|download)\b|他[的們们]|她[的們们]|朋友|球友|[别別]人|[开開][车車]|[驾駕][驶駛]|[驱驅][动動]程[序式]"#,
                   options: .regularExpression) == nil &&
        text.range(of: #"\b(?:yards?|met(?:er|re)s?|carry|distance|how far|score|price|loft|cost|bought|buy|handicap|stats?|weather)\b|距离|距離|多[远遠]|[码碼]|成[绩績]|分数|分數|[价價]格|[买買]|天[气氣]"#,
                   options: .regularExpression) == nil
    }

    static func isCueQuestion(_ text: String) -> Bool {
        // A single topic is a useful chat shortcut. Longer requests need positive
        // evidence of coaching intent, not just an incidental word such as "drive".
        let trimmed = normalize(text).trimmingCharacters(in: .punctuationCharacters)
        let range = NSRange(trimmed.startIndex..., in: trimmed)
        if categories.contains(where: { $0.1.firstMatch(in: trimmed, range: range)?.range == range }) { return true }
        return trimmed.range(of: #"\b(?:cues?|thoughts?|tips?|remind|remember|practice|practise|drills?|advice|help|swing|fix|improve|hitting|hit|slicing|slice|hook|tempo|backswing|downswing|grip|transition|impact|rhythm|rushing)\b|提示|提醒|想法|[笔筆][记記]|[练練][习習]|[记記]得|要[点點]|[挥揮][杆桿]|怎[么麼]|如何|改善|建[议議]|[节節]奏|握[杆桿]|上下?[杆桿]|下[杆桿]"#,
                             options: .regularExpression) != nil
    }

    private static func normalize(_ text: String) -> String {
        text.lowercased().replacingOccurrences(of: "’", with: "'")
            .replacingOccurrences(of: #"\s+"#, with: " ", options: .regularExpression)
            .trimmingCharacters(in: .whitespacesAndNewlines)
    }

    // Match entire directives, not keywords. Never turn a miss, hypothetical or negated
    // instruction into positive advice. The wire values are constants, not regex captures.
    private static let actions: [(String, NSRegularExpression)] = [
        ("pause-at-top", #"(?:pause|wait|hold)(?: briefly| for a beat)? at the top(?: of (?:my |the )?backswing)?|(?:在)?(?:上[杆桿])?[顶頂][点點](?:要|先|稍微|[轻輕][轻輕])?(?:[暂暫]?停(?:[顿頓])?(?:一?下|一拍|一秒|半拍|一[会會][儿兒]?|一停)?)"#),
        ("avoid-rushing", #"(?:don't|do not|never) rush(?: (?:the |my )?(?:transition|downswing|backswing|swing|putt))?|no rushing|(?:下[杆桿]|上[杆桿]|[转轉][换換]|推[杆桿])?(?:[别別]|不要|避免)(?:太|着|[著])?(?:急|[抢搶]|[赶趕]|快)"#),
        ("slow-down", #"slow down|slow(?: down)? (?:my |the )?(?:tempo|swing)|(?:[节節]奏)?(?:放慢|慢)(?:一?[点點些]|下来|下來)?|放慢[节節]奏"#),
        ("steady-tempo", #"(?:keep (?:a |my |the )?)?(?:smooth|steady|even|consistent) (?:tempo|rhythm)|swing smoothly|(?:保持)?(?:平[稳穩]|[稳穩]定|均[匀勻])[节節]奏|[节節]奏(?:要)?(?:平[稳穩]|[稳穩]定|均[匀勻])"#),
        ("slow-takeaway", #"(?:slow|smooth)(?: down)? (?:my |the )?(?:take[ -]?away|backswing)|(?:慢慢|放慢)(?:上|起)[杆桿]|(?:起|上)[杆桿](?:要)?(?:慢|放慢)(?:一?[点點些])?"#),
        ("light-grip", #"(?:keep )?(?:a |my |the )?(?:soft hands|light grip|grip light|hands soft)|(?:relax|loosen|soften|lighten) (?:my |the |your )?(?:hands|grip)(?: pressure)?|grip lightly|[轻輕]握(?:球?[杆桿])?|放[松鬆](?:双手|雙手|握[杆桿](?:力[度量]?)?)|握[杆桿](?:要)?(?:放[松鬆]|[轻輕][一]?[点點])"#),
        ("avoid-tight-grip", #"(?:don't|do not|never) (?:squeeze|grip too (?:tight|hard|tightly))|(?:[别別]|不要)握(?:[杆桿])?(?:得)?太[紧緊]|握[杆桿](?:[别別]|不要)太[紧緊]"#),
        ("hold-finish", #"(?:hold|keep) (?:a |my |the |your )?(?:balanced )?finish|finish in balance|(?:保持|[稳穩]住|[稳穩]定)收[杆桿](?:平衡)?|收[杆桿](?:要)?(?:保持平衡|[稳穩]住)"#),
        ("ball-first", #"(?:hit |strike )?(?:the )?ball first|先(?:打|[击擊]|碰到?)球(?:再打地)?"#),
        ("square-face", #"(?:square (?:the |my )?(?:club)?face|keep (?:the |my )?(?:club)?face square)(?: at impact)?|(?:保持)?[杆桿]面方正"#),
        ("steady-head", #"(?:keep )?(?:my |your |the )?head (?:still|steady)|(?:保持)?[头頭]部(?:[稳穩]定|不[动動])|[头頭](?:[别別]|不要)[动動]"#),
        ("finish-backswing", #"(?:finish|complete) (?:my |the |your )?backswing|上[杆桿]到位|完成上[杆桿]"#),
        ("turn-shoulders", #"(?:turn|rotate) (?:my |the |your )?shoulders|(?:充分)?[转轉]肩"#),
        ("check-alignment", #"(?:check|reset) (?:my |the |your )?(?:alignment|setup|stance)|[检檢]查(?:站位|站姿|瞄准|瞄準)"#)
    ].map { ($0.0, try! NSRegularExpression(pattern: "^(?:\($0.1))$")) }

    static func action(in cue: String) -> String? {
        let text = normalize(cue).trimmingCharacters(in: CharacterSet(charactersIn: ".!。！"))
            .replacingOccurrences(
                of: #"^(?:(?:with |for |on )?(?:my |the )?(?:driver|[1-9][ -]?iron|irons|wedge|putting|putts|chips|chipping|bunker shots) +|(?:[一1][号號]木|推[杆桿]|[一二三四五六七八九1-9]?[号號]?[铁鐵][杆桿]|挖起[杆桿]|切球|沙坑)(?:[时時]|要)? *)"#,
                with: "", options: .regularExpression)
        let range = NSRange(text.startIndex..., in: text)
        return actions.first { $0.1.firstMatch(in: text, range: range) != nil }?.0
    }

    init(_ text: String) {
        tags = Self.tags(in: text)
        let sentences = text.replacingOccurrences(of: #"([.!?。！？;；])"#, with: "$1\n", options: .regularExpression)
        var best = 0
        var previous: Set<SwingTag> = []
        for line in sentences.split(whereSeparator: \.isNewline) {
            let sentence = String(line)
            let context = previous
            previous = []
            guard sentence.range(of: #"[?？“”"「」]|\b(?:maybe|if|perhaps|might|used to|said|guess|not sure|should i)\b|可能|也[许許]|如果|不确定|不確定|[说說]"#,
                                 options: [.caseInsensitive, .regularExpression]) == nil else { continue }
            let lineTags = Self.tags(in: sentence)
            previous = lineTags
            let shots = lineTags.filter(\.isShot)
            let parts = sentence.components(separatedBy: CharacterSet(charactersIn: ",，:："))
            for (index, part) in parts.enumerated() {
                let value = part.trimmingCharacters(in: .whitespacesAndNewlines.union(CharacterSet(charactersIn: ";；")))
                guard !value.isEmpty, value.count <= SwingThoughtDraft.cueLimit else { continue }
                let prefix = parts.prefix(index).joined(separator: " ")
                guard prefix.range(of: #"\b(?:not|never|avoid|don't|don’t|no|except|stop)\b|不|[别別]|避免|[没沒]"#,
                                   options: [.caseInsensitive, .regularExpression]) == nil else { continue }
                let exact = Self.action(in: value) != nil
                let subject = Self.tags(in: value)
                let directive = value.range(of: #"^(?:(?:don't|don’t|do not|never|avoid|keep|hold|turn|feel|stay|start|finish|relax|focus|take|rotate|shift|let|swing|stop|move|aim|check|maintain|remember to)\s+|(?:不要|[别別]|保持|[记記]得|[稳穩]住|放[松鬆]|[检檢]查|注意|避免))"#,
                                            options: [.caseInsensitive, .regularExpression]) != nil
                guard exact || (directive && !subject.isEmpty) else { continue }
                let score = exact ? 2 : 1
                guard score > best else { continue }
                best = score
                cue = value
                let priorShots = context.filter(\.isShot)
                let linked = priorShots.count == 1 && !subject.isDisjoint(with: context)
                topics = subject.union(shots.isEmpty && linked ? priorShots : shots)
                // A leading golf label or diagnosis may contextualize the instruction.
                // Never strip unrecognized negations, conditions or a trailing qualification.
                shareable = exact && index == parts.count - 1 && shots.count <= 1 &&
                    (index == 0 || !Self.tags(in: prefix).isEmpty)
            }
        }
    }
}
