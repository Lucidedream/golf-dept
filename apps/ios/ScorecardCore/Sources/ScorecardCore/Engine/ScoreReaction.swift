import Foundation

public struct ScoreReaction: Identifiable, Hashable, Sendable {
    public enum Character: String, Sendable {
        case albatross = "Albatross", eagle = "Eagle", birdie = "Birdie", par = "Par"
        case bogey = "Bogey", doubleBogey = "DoubleBogey", tripleBogey = "TripleBogey"
        case quadrupleBogey = "QuadrupleBogey", doublePar = "DoublePar"
    }

    public let id = UUID()
    public let holeNumber: Int
    public let playerName: String
    public let par: Int
    public let gross: Int

    public var character: Character {
        if gross == 2 * par { return .doublePar }
        switch gross - par {
        case ...(-3): return .albatross
        case -2: return .eagle
        case -1: return .birdie
        case 0: return .par
        case 1: return .bogey
        case 2: return .doubleBogey
        case 4: return .quadrupleBogey
        default: return .tripleBogey
        }
    }

    public var title: String {
        if gross == 1 { return "Hole in One" }
        if character == .doublePar { return "Double Par" }
        return GolfScoreMark.name(for: gross - par).capitalized
    }

    /// Kept only for the live round. Reviewing a score is not a new result.
    public struct History: Codable, Sendable {
        private var shown: [Int: Set<Int>] = [:]
        private var pending: (id: UUID, slot: Int, hole: Int)?

        // A queued presentation belongs to this process, not the saved round.
        private enum CodingKeys: CodingKey { case shown }

        public init() {}

        public mutating func leaving(_ round: GolfRound, slot: Int) -> ScoreReaction? {
            pending = nil
            let hole = round.currentHole
            guard let par = round.currentPar, (3...6).contains(par),
                  round.enabledPlayerSlots.contains(slot) else { return nil }
            let player = round.players[slot]
            guard player.score.isEntered(hole: hole) else { return nil }
            let gross = GolfStats.holeScore(round, player.score, hole: hole)
            guard gross > 0, shown[slot]?.contains(hole) != true else { return nil }
            let reaction = ScoreReaction(holeNumber: round.courseHoleNumber(for: hole),
                                         playerName: player.name, par: par, gross: gross)
            pending = (reaction.id, slot, hole)
            return reaction
        }

        public mutating func cancelPending() {
            pending = nil
        }

        public mutating func playbackStarted(_ reaction: ScoreReaction) -> Bool {
            guard let pending, pending.id == reaction.id else { return false }
            self.pending = nil
            return shown[pending.slot, default: []].insert(pending.hole).inserted
        }

        /// Like ParRoundStore, bind the sidecar to each atomic replacement of the live file.
        public struct Store: Sendable {
            private let url: URL
            private let active: URL

            private struct Version: Codable, Equatable {
                let file: UInt64
                let modified: Date
            }

            private struct Record: Codable {
                let version: Version
                let history: History
            }

            public init(directory: URL, active: URL) {
                url = directory.appendingPathComponent("score-reactions.json")
                self.active = active
            }

            private var version: Version? {
                guard let attrs = try? FileManager.default.attributesOfItem(atPath: active.path),
                      let file = attrs[.systemFileNumber] as? NSNumber,
                      let date = attrs[.modificationDate] as? Date else { return nil }
                return Version(file: file.uint64Value, modified: date)
            }

            public func load() -> History {
                guard let version, let data = try? Data(contentsOf: url),
                      let record = try? JSONDecoder().decode(Record.self, from: data),
                      record.version == version else { return History() }
                return record.history
            }

            public func save(_ history: History?) {
                guard let history, !history.shown.isEmpty, let version else {
                    try? FileManager.default.removeItem(at: url)
                    return
                }
                let record = Record(version: version, history: history)
                try? FileManager.default.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
                try? JSONEncoder().encode(record).write(to: url, options: .atomic)
            }
        }
    }
}
