import CryptoKit
import Foundation

/// Anonymous facts for an OpenClaw review of one selected scorecard, never a local answer.
public struct CaddieRoundReview: Sendable {
    public static let instruction = "Review this selected scorecard: identify strengths, avoidable recorded losses, one practical practice priority and a measurable next-round goal supported by the evidence. Use only supplied facts, flag missing data and small samples, and do not treat a partial scorecard as complete."
    public let question = CaddieRoundReview.instruction
    private let facts: [String]

    /// Local chat scope only: v6 excludes the transient round ID and cursor.
    public static func reviewID(for entry: ArchivedRoundEntry, slot: Int) -> String {
        let revision = (try? GolfJsonCodec.encodeRoundV6(entry.round)).map {
            Data(SHA256.hash(data: $0)).base64EncodedString()
        } ?? "unreadable"
        return "\(entry.filename.utf8.count):\(entry.filename)|slot:\(slot)|v1:\(revision)"
    }

    public init?(round: GolfRound, slot: Int) {
        guard [9, 18].contains(round.holeCount), round.enabledPlayerSlots.contains(slot),
              round.par.count >= round.holeCount, round.nines.count == 2 else { return nil }
        let score = round.players[slot].score
        let count = GolfStats.holesInRound(round)
        guard [score.in100.count, score.out100.count, score.putts.count,
               score.fairways.count, score.penalties.count].allSatisfy({ $0 >= count }),
              (0..<count).allSatisfy({
                  (0...GolfLimits.maxCounter).contains(score.in100[$0]) &&
                  (0...GolfLimits.maxCounter).contains(score.out100[$0]) &&
                  (0...GolfLimits.maxCounter).contains(score.putts[$0]) &&
                  score.penalties[$0].count <= GolfLimits.maxPenaltiesPerHole
              }) else { return nil }
        let played = (0..<count).filter { score.isEntered(hole: $0) }
        guard !played.isEmpty else { return nil }
        let knownPar = played.filter { (3...6).contains(round.par[$0]) }
        let status = played.count == count ? "Complete" : "Partial"
        var facts = [
            "Selected archived scorecard only, not a live round.",
            "\(status) scorecard: \(GolfStats.thru(round, score))/\(count) holes scored; \(GolfStats.score(round, score)) gross; \(GolfStats.puttsTotal(round, score)) recorded putts."
        ]
        if knownPar.isEmpty {
            facts.append("Relative to par unavailable: no scored holes have known par.")
        } else {
            let relative = knownPar.reduce(0) { $0 + GolfStats.scoreVsPar(round, score, hole: $1) }
            facts.append("Relative to par on \(knownPar.count)/\(played.count) scored holes with known par: \(GolfStats.toParWords(relative).lowercased()).")
        }
        var scoredOnly = score
        for hole in 0..<count where !score.isEntered(hole: hole) {
            scoredOnly.penalties[hole] = []
        }
        facts.append("Recorded penalties on scored holes: \(GolfStats.penaltyTotal(round, scoredOnly)) strokes (\(GolfStats.hazardsTotal(round, scoredOnly)) hazard events, \(GolfStats.obsTotal(round, scoredOnly)) OB events).")
        let fairwayHoles = played.filter {
            (4...5).contains(round.par[$0]) && GolfStats.fairwayEligible(round, hole: $0)
        }
        let answered = fairwayHoles.filter { score.fairways[$0] != .none }
        if answered.isEmpty {
            facts.append("FIR unavailable: 0 recorded answers across \(fairwayHoles.count) scored holes with known par 4 or 5.")
        } else {
            let hit = answered.filter { score.fairways[$0] == .hit }.count
            facts.append("FIR: \(hit)/\(answered.count) recorded answers across \(fairwayHoles.count) scored holes with known par 4 or 5.")
        }
        let greens = played.filter {
            (3...5).contains(round.par[$0]) && score.putts[$0] > 0 && score.putts[$0] <= score.in100[$0]
        }
        if !greens.isEmpty {
            let hit = greens.filter { GolfStats.greenInRegulation(round, score, hole: $0) }.count
            facts.append("GIR: \(hit)/\(greens.count) scored holes with known par 3 to 5 and valid positive putts, derived from recorded strokes and putts.")
        } else {
            facts.append("GIR unavailable: no scored holes with known par 3 to 5 and valid positive putts.")
        }
        let threePutts = played.filter { score.putts[$0] >= 3 }
        let puttingHoles = threePutts.prefix(3).map { String(round.courseHoleNumber(for: $0)) }.joined(separator: ", ")
        facts.append("Three-putts or worse: \(GolfStats.threePutts(round, score)) scored holes\(puttingHoles.isEmpty ? "" : "; course holes " + puttingHoles + (threePutts.count > 3 ? " (first three)" : "")).")
        facts.append("Putts are recorded counters; zero may be unrecorded. Missing fairway answers are not misses.")

        let worst = GolfStats.worstHoles(round, score, limit: count)
            .filter { knownPar.contains($0.hole) && $0.toPar > 0 }.prefix(3)
        if !worst.isEmpty {
            let highlights = worst.map {
                "hole \(round.courseHoleNumber(for: $0.hole)): \(GolfStats.holeScore(round, score, hole: $0.hole)) gross (\(GolfStats.formatToPar($0.toPar)))"
            }
            facts.append("Largest recorded over-par holes: \(highlights.joined(separator: "; ")).")
        }
        if !knownPar.isEmpty {
            let parOrBetter = knownPar.filter { GolfStats.scoreVsPar(round, score, hole: $0) <= 0 }
            facts.append("Par or better: \(parOrBetter.count)/\(knownPar.count) scored holes with known par.")
        }
        for start in stride(from: 0, to: count, by: 9) {
            let holes = played.filter { (start..<(start + 9)).contains($0) }
            let gross = holes.reduce(0) { $0 + GolfStats.holeScore(round, score, hole: $1) }
            let putts = holes.reduce(0) { $0 + score.putts[$1] }
            let first = round.courseHoleNumber(for: start)
            let last = round.courseHoleNumber(for: start + 8)
            facts.append("\(start == 0 ? "First" : "Second") scheduled nine, course holes \(first)-\(last): \(holes.count)/9 holes scored, \(gross) gross, \(putts) recorded putts.")
        }
        self.facts = facts
    }

    public func context(caddie: Caddie, memory: CaddieMemory?,
                        comparison: CaddieRoundComparison? = nil, shareComparison: Bool = false) -> String {
        let evidence = shareComparison ? comparison.map { [$0.summary] } ?? [] : []
        return CaddiePersonality.context(caddie, facts: Array(facts.prefix(2)) + evidence + facts.dropFirst(2),
                                         memory: memory)
    }
}

/// Rebuilt from the current archive, with local identifiers used only for selection.
public struct CaddieRoundComparison: Sendable {
    public struct Metric: Identifiable, Sendable {
        public enum Kind: String, Sendable { case gross, putts, penalties, fir, gir }
        public var id: Kind { kind }
        public let kind: Kind
        public let selected: Double?
        public let baseline: Double?
        public let selectedCount: Int
        public let baselineCount: Int
        public var delta: Double? {
            guard let selected, let baseline else { return nil }
            return selected - baseline
        }
    }

    public let scheduledHoles: Int
    public let scoredHoles: Int
    public let baselineCards: Int
    public let metrics: [Metric]
    public let hasReliableDate: Bool
    public var isSmallSample: Bool { baselineCards < 5 }

    public init?(entry: ArchivedRoundEntry, slot: Int, history: PlayerHistoryGroup?,
                 today: UInt16 = GolfDateCodec.today(calendar: Calendar(identifier: .gregorian))) {
        guard CaddieRoundReview(round: entry.round, slot: slot) != nil else { return nil }
        let name = entry.round.players[slot].name
        let selected = GolfPerformanceProfile(history: .init(name: name, rounds: [(entry, slot)]), today: today)
        guard selected.roundCount == 1 else { return nil }
        scheduledHoles = entry.round.holeCount
        scoredHoles = selected.lifetime.holes
        hasReliableDate = GolfDateCodec.decode(entry.round.dateYmd) != nil && entry.round.dateYmd <= today
        let candidates = history.flatMap { $0.name == name ? $0.rounds : nil } ?? []
        let earlier = hasReliableDate ? candidates.filter {
            let round = $0.entry.round
            guard $0.entry.filename != entry.filename, round.holeCount == entry.round.holeCount,
                  round.enabledPlayerSlots.contains($0.slot), round.players[$0.slot].name == name,
                  GolfDateCodec.decode(round.dateYmd) != nil, round.dateYmd < entry.round.dateYmd else { return false }
            return GolfPerformanceProfile(history: .init(name: name, rounds: [$0]), today: today).lifetime.holes == round.holeCount
        } : []
        let baseline = GolfPerformanceProfile(history: .init(name: name, rounds: earlier), today: today).lifetime
        baselineCards = baseline.cards
        let current = selected.lifetime
        func metric(_ kind: Metric.Kind, _ value: Int, _ count: Int, _ prior: Int, _ priorCount: Int) -> Metric {
            Metric(kind: kind, selected: count > 0 ? Double(value) / Double(count) : nil,
                   baseline: priorCount > 0 ? Double(prior) / Double(priorCount) : nil,
                   selectedCount: count, baselineCount: priorCount)
        }
        metrics = [
            metric(.gross, current.gross, current.holes, baseline.gross, baseline.holes),
            metric(.putts, current.zonePutts, current.zoneHoles, baseline.zonePutts, baseline.zoneHoles),
            metric(.penalties, current.penaltyStrokes, current.holes, baseline.penaltyStrokes, baseline.holes),
            metric(.fir, current.firHit, current.firAnswered, baseline.firHit, baseline.firAnswered),
            metric(.gir, current.girHit, current.girEligible, baseline.girHit, baseline.girEligible)
        ]
    }

    public var summary: String {
        func number(_ value: Double?) -> String {
            value.map { String(format: "%.2f", locale: Locale(identifier: "en_US_POSIX"), $0) } ?? "unavailable"
        }
        let rows = metrics.map {
            "\($0.kind.rawValue): \(number($0.selected)) n=\($0.selectedCount), earlier \(number($0.baseline)) n=\($0.baselineCount), delta \(number($0.delta))"
        }.joined(separator: "; ")
        return "Comparison: selected \(scoredHoles)/\(scheduledHoles) holes vs \(baselineCards) strictly earlier complete \(scheduledHoles)-hole cards for this golfer only. \(rows). Gross/putts/penalties per scored/evaluable hole; FIR/GIR fractions, not percent points. Putts/GIR require positive putts <= inside strokes; missing FIR excluded. \(hasReliableDate ? "" : "Selected date unreliable; no baseline. ")Sample <5 cards is limited; partial cards are not full-round totals. Same-day/later/undated and partial baselines excluded; no course/tee adjustment. Do not infer causes or trends."
    }
}
