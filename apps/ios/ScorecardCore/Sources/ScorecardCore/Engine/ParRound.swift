import Foundation

public enum ParCharacter: Int, CaseIterable, Sendable {
    case three = 3, four, five

    public init(par: Int?) {
        self = par.flatMap(Self.init(rawValue:)) ?? .three
    }
}

public extension GolfRound {
    var currentPar: Int? { holePar(at: currentHole) }

    func holePar(at index: Int) -> Int? {
        guard index < holeCount, par.indices.contains(index) else { return nil }
        return par[index]
    }
}

public enum Caddie: String, CaseIterable, Codable, Sendable {
    case hound = "Hound"
    case whippet = "Whippet"

    public static let preferenceKey = "defaultCaddie"

    public static func preferred(in defaults: UserDefaults = .standard) -> Self {
        defaults.string(forKey: preferenceKey).flatMap(Self.init(rawValue:)) ?? .hound
    }
}

public struct ParOptions: Codable, Equatable, Sendable {
    public var caddie: Caddie
    public var slot = 0
    public var speak = false
    public var briefings = true
    public var feedback = true

    public init(caddie: Caddie = .hound) {
        self.caddie = caddie
    }

    public init(from decoder: Decoder) throws {
        let values = try decoder.container(keyedBy: CodingKeys.self)
        caddie = try values.decodeIfPresent(Caddie.self, forKey: .caddie) ?? .hound
        slot = try values.decode(Int.self, forKey: .slot)
        speak = try values.decode(Bool.self, forKey: .speak)
        briefings = try values.decode(Bool.self, forKey: .briefings)
        feedback = try values.decode(Bool.self, forKey: .feedback)
    }
}

/// Round indices, not the course's printed numbers, define forward progress.
public struct ParRound: Codable, Sendable {
    public let id: UUID
    public var options: ParOptions
    public private(set) var furthestHole: Int
    private let reviewedThrough: Int?

    public init?(_ round: GolfRound, options: ParOptions) {
        guard round.enabledPlayerSlots.contains(options.slot) else { return nil }
        id = UUID()
        self.options = options
        // A golfer may opt in while reviewing a hole behind the latest score.
        let score = round.players[options.slot].score
        reviewedThrough = (0..<round.holeCount).last { $0 > round.currentHole && score.isEntered(hole: $0) }
        furthestHole = reviewedThrough ?? round.currentHole
    }

    public func matches(_ round: GolfRound) -> Bool {
        round.enabledPlayerSlots.contains(options.slot) &&
            (round.currentHole..<round.holeCount).contains(furthestHole)
    }

    public struct Transition: Equatable, Sendable {
        public let recap: Int?
        public let brief: Bool
    }

    public mutating func moved(from previous: Int, to round: GolfRound) -> Transition? {
        let target = round.currentHole
        guard target > furthestHole, target < round.holeCount else { return nil }
        let exitingFrontier = previous == furthestHole
        furthestHole = target
        let score = round.players[options.slot].score
        let recap = options.feedback && exitingFrontier && previous != reviewedThrough && score.isEntered(hole: previous)
        return Transition(recap: recap ? previous : nil,
                          brief: options.briefings && !score.isEntered(hole: target))
    }

    public func finalFeedback(_ round: GolfRound) -> String? {
        let hole = round.currentHole
        guard options.feedback, hole == round.holeCount - 1, hole != reviewedThrough, matches(round),
              round.players[options.slot].score.isEntered(hole: hole) else { return nil }
        return ParAdvice.feedback(round, slot: options.slot, hole: hole, caddie: options.caddie)
    }
}

/// The active v6 file is atomically replaced on each save. Its file identity
/// changes even for identical rounds; GolfRound.id is not encoded in that file.
public struct ParRoundStore: Sendable {
    private let url: URL
    private let active: URL

    private struct Record: Codable {
        let file: UInt64
        let modified: Date
        let session: ParRound
    }

    public init(directory: URL, active: URL) {
        url = directory.appendingPathComponent("par-round.json")
        self.active = active
    }

    private var version: (file: UInt64, modified: Date)? {
        guard let attrs = try? FileManager.default.attributesOfItem(atPath: active.path),
              let file = attrs[.systemFileNumber] as? NSNumber,
              let date = attrs[.modificationDate] as? Date else { return nil }
        return (file.uint64Value, date)
    }

    public func load(for round: GolfRound) -> ParRound? {
        guard let version, let data = try? Data(contentsOf: url),
              let record = try? JSONDecoder().decode(Record.self, from: data),
              record.file == version.file, record.modified == version.modified,
              record.session.matches(round) else { return nil }
        return record.session
    }

    public func save(_ session: ParRound?) {
        guard let session, let version else {
            try? FileManager.default.removeItem(at: url)
            return
        }
        do {
            try FileManager.default.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
            let record = Record(file: version.file, modified: version.modified, session: session)
            try JSONEncoder().encode(record).write(to: url, options: .atomic)
        } catch {
            // A failed optional write must neither block scoring nor restore old voice preferences.
            try? FileManager.default.removeItem(at: url)
        }
    }
}
