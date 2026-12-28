import Foundation

public struct ScoreReaction: Equatable, Sendable {
    public enum Character: String, Sendable {
        case albatross = "Albatross", eagle = "Eagle", birdie = "Birdie", par = "Par"
        case bogey = "Bogey", doubleBogey = "DoubleBogey", tripleBogey = "TripleBogey"
        case quadrupleBogey = "QuadrupleBogey", doublePar = "DoublePar"
    }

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
    public struct History: Sendable {
        private var shown: [Int: [Int: Int]] = [:]

        public init() {}

        public mutating func leaving(_ round: GolfRound, slot: Int) -> ScoreReaction? {
            let hole = round.currentHole
            guard let par = round.currentPar, (3...6).contains(par),
                  round.enabledPlayerSlots.contains(slot) else { return nil }
            let player = round.players[slot]
            guard player.score.isEntered(hole: hole) else {
                shown[slot]?[hole] = nil
                return nil
            }
            let gross = GolfStats.holeScore(round, player.score, hole: hole)
            guard gross > 0, shown[slot]?[hole] != gross else { return nil }
            shown[slot, default: [:]][hole] = gross
            return ScoreReaction(holeNumber: round.courseHoleNumber(for: hole),
                                 playerName: player.name, par: par, gross: gross)
        }
    }
}
