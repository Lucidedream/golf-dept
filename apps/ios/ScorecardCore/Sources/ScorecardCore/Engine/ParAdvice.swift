import Foundation

public struct ParAdvice: Sendable {
    /// Retained for decoding the round cards attached to older saved chat turns.
    public struct Recent: Codable, Sendable {
        public let date: String
        public let holes: Int
        public let strokes: Int
        public let threePutts: Int
    }

    private let round: GolfRound?
    private let slot: Int

    /// The legacy history argument is ignored; online performance evidence requires explicit consent.
    public init(round: GolfRound? = nil, slot: Int = 0, history _: PlayerHistoryGroup? = nil) {
        if let round, round.enabledPlayerSlots.contains(slot), [9, 18].contains(round.holeCount),
           (0..<round.holeCount).contains(round.currentHole), round.par.count >= round.holeCount,
           round.players[slot].score.putts.count >= round.holeCount,
           round.players[slot].score.fairways.count >= round.holeCount {
            self.round = round
        } else {
            self.round = nil
        }
        self.slot = slot
    }

    public static func briefing(_ round: GolfRound, slot: Int, caddie: Caddie = .hound) -> String {
        let soul = CaddiePersonality.profile(caddie)
        let hole = round.currentHole
        let yards = round.players[slot].yards[hole]
        switch round.par[hole] {
        case 3: return "Par 3. \(soul.par3)"
        case 4 where yards >= 400: return "Long par 4. \(soul.long4)"
        case 4: return "Par 4. \(soul.par4)"
        case 5, 6: return "Par \(round.par[hole]). \(soul.par5)"
        default: return soul.unknownHole
        }
    }

    public static func feedback(_ round: GolfRound, slot: Int, hole: Int, caddie: Caddie = .hound) -> String {
        let soul = CaddiePersonality.profile(caddie)
        let player = round.players[slot]
        let score = player.score
        guard score.isEntered(hole: hole) else { return "No score entered yet." }
        let gross = GolfStats.holeScore(round, score, hole: hole)
        let putts = score.putts[hole]
        let lead: String
        if (3...6).contains(round.par[hole]), gross < round.par[hole] {
            lead = "\(soul.feedbackUnder), \(player.name). That’s \(round.par[hole] - gross) under on this hole."
        } else if putts == 1 {
            lead = "\(soul.feedbackOnePutt), \(player.name). Just one putt."
        } else if putts >= 3 {
            lead = "\(putts) putts this time. \(soul.feedbackPutting)"
        } else if score.fairways[hole] == .hit {
            lead = "\(soul.feedbackFairway), \(player.name). Keep that tempo."
        } else {
            lead = "\(gross) strokes on hole \(round.courseHoleNumber(for: hole)). \(soul.feedbackReset)"
        }
        if GolfStats.hasPar(round) {
            let standing = GolfStats.toParWords(GolfStats.toPar(round, score)).lowercased()
            return "\(lead) You’re \(standing) through \(GolfStats.thru(round, score))."
        }
        return lead
    }

    /// Only computed current scorecard values and fixed vocabulary, never names, notes or history.
    public var context: String {
        guard let round else { return "Off-course golf conversation. No current scorecard supplied." }
        let hole = round.currentHole
        let player = round.players[slot]
        let score = player.score
        let yards = player.yards.indices.contains(hole) ? player.yards[hole] : 0
        var facts = ["Hole \(round.courseHoleNumber(for: hole))."]
        if (3...6).contains(round.par[hole]) {
            facts.append("Par \(round.par[hole]).")
        }
        if yards > 0 {
            facts.append("Tee length \(yards) yards, not distance remaining.")
        } else {
            facts.append("Tee length not recorded.")
        }
        if round.hasSi, round.si.indices.contains(hole), round.si[hole] > 0 {
            facts.append("Stroke index \(round.si[hole]).")
        }
        let thru = GolfStats.thru(round, score)
        if thru > 0 {
            let par = GolfStats.hasPar(round) ? ", \(GolfStats.toParWords(GolfStats.toPar(round, score)).lowercased())" : ""
            facts.append("\(GolfStats.score(round, score)) gross\(par) through \(thru) of \(round.holeCount), with \(GolfStats.puttsTotal(round, score)) putts.")
        } else {
            facts.append("No holes scored yet.")
        }
        if score.isEntered(hole: hole) {
            facts.append("Current hole: \(GolfStats.holeScore(round, score, hole: hole)) gross, \(score.putts[hole]) putts.")
        } else {
            facts.append("Current hole unscored.")
        }
        let played = (0..<round.holeCount).filter { score.isEntered(hole: $0) }
        let valid = played.filter { score.putts[$0] > 0 && score.putts[$0] <= score.in100[$0] }
        if valid.count < played.count {
            facts.append("Only \(valid.count)/\(played.count) holes have valid positive putts; zero may be missing, inconsistent counters are not reliable.")
        }
        let answered = played.filter { (4...5).contains(round.par[$0]) && score.fairways[$0] != .none }
        if !answered.isEmpty {
            let hit = answered.filter { score.fairways[$0] == .hit }.count
            facts.append("Fairways hit: \(hit) from \(answered.count) recorded answers.")
        } else {
            facts.append("No fairway answers recorded.")
        }
        return facts.joined(separator: " ")
    }

    /// Memory is opt-in per request; the summary contains only normalized structured golf values.
    public func context(caddie: Caddie, memory: CaddieMemory?) -> String {
        CaddiePersonality.context(caddie, facts: [context], memory: memory)
    }

    func matching(_ profile: GolfPerformanceProfile?) -> GolfPerformanceProfile? {
        guard let round else { return profile }
        let name = round.players[slot].name
        guard profile?.courseHistory.golfer == name,
              round.enabledPlayerSlots.filter({ round.players[$0].name == name }).count == 1 else { return nil }
        return profile
    }

    public func context(caddie: Caddie, memory: CaddieMemory?, performance: GolfPerformanceProfile?,
                        question: String, pastRound: Bool, courseName: String? = nil,
                        swing: SwingCueMemory.Context? = nil) -> String {
        let facts = [context] + (pastRound ? ["Earlier hole details refer to a past round, not current conditions."] : [])
        let performance = matching(performance)
        let courseEvidence = performance?.courseHistory.evidence(
            for: question, currentRound: round, slot: slot, courseName: courseName,
            limit: memory?.onlineSummary.isEmpty == false ? 850 : 1200,
            locallySelectedOnly: courseName != nil || round != nil)
        return CaddiePersonality.context(caddie, facts: facts, memory: memory,
                                         performance: performance, question: question, courseEvidence: courseEvidence,
                                         swing: swing?.matches(question, round: round, slot: slot) == true ? swing : nil)
    }
}
