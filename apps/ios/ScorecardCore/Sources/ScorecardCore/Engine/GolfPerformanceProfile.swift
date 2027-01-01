import Foundation

/// Rebuilt from a golfer's current archive snapshot; course selection metadata stays local.
public struct GolfPerformanceProfile: Sendable {
    public struct ScoreStatistics: Sendable {
        public let count: Int
        public let average: Double?
        public let best: Int?
        public let worst: Int?
        public let standardDeviation: Double?

        init(_ values: [Int]) {
            count = values.count
            average = values.isEmpty ? nil : Double(values.reduce(0, +)) / Double(values.count)
            best = values.min()
            worst = values.max()
            standardDeviation = average.map { mean in
                sqrt(values.reduce(0.0) { $0 + pow(Double($1) - mean, 2) } / Double(values.count))
            }
        }
    }

    public struct Scoring: Sendable {
        public let lifetime: ScoreStatistics
        public let last10: ScoreStatistics
        public let last5: ScoreStatistics
        public let previous5: ScoreStatistics

        fileprivate let orderedWindows: Bool

        fileprivate init(all: [Card], dated: [Card]) {
            lifetime = ScoreStatistics(all.map(\.gross))
            last10 = ScoreStatistics(dated.prefix(10).map(\.gross))
            last5 = ScoreStatistics(dated.prefix(5).map(\.gross))
            previous5 = ScoreStatistics(dated.dropFirst(5).prefix(5).map(\.gross))
            orderedWindows = GolfPerformanceProfile.orderedWindows(dated)
        }
    }

    public struct ParPerformance: Sendable {
        public internal(set) var holes = 0
        public internal(set) var gross = 0
        public internal(set) var toPar = 0
    }

    public struct Totals: Sendable {
        public internal(set) var cards = 0
        public internal(set) var partialCards = 0
        public internal(set) var holes = 0
        public internal(set) var scheduledHoles = 0
        public internal(set) var gross = 0
        public internal(set) var putts = 0
        public internal(set) var puttingHoles = 0
        public internal(set) var zeroPuttHoles = 0
        public internal(set) var threePutts = 0
        public internal(set) var firHit = 0
        public internal(set) var firAnswered = 0
        public internal(set) var firEligible = 0
        public internal(set) var girHit = 0
        public internal(set) var girEligible = 0
        public internal(set) var hazards = 0
        public internal(set) var obs = 0
        public internal(set) var penaltyStrokes = 0
        public internal(set) var knownParHoles = 0
        public internal(set) var toPar = 0
        /// Eagle-or-better, birdie, par, bogey, double, triple-or-worse.
        public internal(set) var distribution = Array(repeating: 0, count: 6)
        public internal(set) var parPerformance = Array(repeating: ParPerformance(), count: 3)
        public internal(set) var zoneHoles = 0
        public internal(set) var inside100ExcludingPutts = 0
        public internal(set) var outside100 = 0
        public internal(set) var zonePutts = 0
        public internal(set) var recoveryChances = 0
        public internal(set) var recoveredToBogeyOrBetter = 0
        public internal(set) var nextHoleToPar = 0

        fileprivate init(_ cards: [Card]) {
            for card in cards {
                self.cards += 1
                partialCards += card.holes.count == card.scheduled ? 0 : 1
                scheduledHoles += card.scheduled
                for hole in card.holes {
                    holes += 1
                    gross += hole.gross
                    putts += hole.putts
                    zeroPuttHoles += hole.putts == 0 ? 1 : 0
                    puttingHoles += hole.putts > 0 ? 1 : 0
                    threePutts += hole.putts >= 3 ? 1 : 0
                    hazards += hole.hazards
                    obs += hole.obs
                    penaltyStrokes += hole.hazards + 2 * hole.obs
                    if let par = hole.par {
                        knownParHoles += 1
                        let relative = hole.gross - par
                        toPar += relative
                        distribution[relative <= -2 ? 0 : min(5, relative + 2)] += 1
                        if (3...5).contains(par) {
                            parPerformance[par - 3].holes += 1
                            parPerformance[par - 3].gross += hole.gross
                            parPerformance[par - 3].toPar += relative
                            if hole.validPutting {
                                girEligible += 1
                                girHit += hole.gir ? 1 : 0
                            }
                        }
                        if par == 4 || par == 5 {
                            firEligible += 1
                            if hole.fairway != .none {
                                firAnswered += 1
                                firHit += hole.fairway == .hit ? 1 : 0
                            }
                        }
                    }
                    if hole.validPutting {
                        zoneHoles += 1
                        inside100ExcludingPutts += hole.inside - hole.putts
                        outside100 += hole.outside
                        zonePutts += hole.putts
                    }
                }
                for (prior, next) in zip(card.holes, card.holes.dropFirst()) {
                    guard next.index == prior.index + 1, let par = prior.par, let nextPar = next.par,
                          prior.gross - par >= 2 else { continue }
                    recoveryChances += 1
                    nextHoleToPar += next.gross - nextPar
                    recoveredToBogeyOrBetter += next.gross - nextPar <= 1 ? 1 : 0
                }
            }
        }
    }

    fileprivate struct Hole: Sendable {
        let index: Int
        let par: Int?
        let gross: Int
        let putts: Int
        let inside: Int
        let outside: Int
        let fairway: GolfFairwayState
        let gir: Bool
        let hazards: Int
        let obs: Int
        var validPutting: Bool { putts > 0 && putts <= inside }
    }

    fileprivate struct Card: Sendable {
        let date: UInt16?
        let scheduled: Int
        let holes: [Hole]
        var gross: Int { holes.reduce(0) { $0 + $1.gross } }
        var complete: Bool { holes.count == scheduled }
    }

    public var roundCount: Int { lifetime.cards }
    public let lifetime: Totals
    public let last10: Totals
    public let last5: Totals
    public let previous5: Totals
    public let scoring9: Scoring
    public let scoring18: Scoring
    public let firstNine: ScoreStatistics
    public let secondNine: ScoreStatistics
    public let undatedCards: Int
    public let futureDatedCards: Int
    public let datedCards: Int
    public let courseHistory: GolfCourseHistory
    public var latestHoleCount: Int? { (latest ?? cards.first)?.scheduled }
    private let cards: [Card]
    private let latest: Card?
    private let orderedPuttingWindows: Bool

    public enum FormWindow: String, CaseIterable, Sendable {
        case last5, last10, lifetime
    }

    public struct RecentForm: Sendable {
        public let holes: Int
        public let totals: Totals
        public let scores: ScoreStatistics
        public let grossChange: Double?
        public let puttingChange: Double?
        public let fairwayChange: Double?
    }

    public var defaultFormWindow: FormWindow {
        guard let length = latestHoleCount else { return .lifetime }
        return eligibleCards(holes: length).count >= 5 ? .last5 : .lifetime
    }

    private func eligibleCards(holes: Int) -> [Card] {
        cards.filter { $0.scheduled == holes && $0.date.map { $0 <= referenceDay } == true }
    }

    public func recentForm(window: FormWindow, holes: Int) -> RecentForm {
        let dated = eligibleCards(holes: holes)
        let selected: [Card]
        switch window {
        case .last5: selected = Array(dated.prefix(5))
        case .last10: selected = Array(dated.prefix(10))
        case .lifetime: selected = cards.filter { $0.scheduled == holes }
        }
        let recent = Totals(selected)
        let scores = ScoreStatistics(selected.filter(\.complete).map(\.gross))
        guard window == .last5, Self.orderedWindows(dated) else {
            return RecentForm(holes: holes, totals: recent, scores: scores, grossChange: nil,
                              puttingChange: nil, fairwayChange: nil)
        }
        let prior = Totals(Array(dated.dropFirst(5).prefix(5)))
        // Deltas describe the same five cards as the displayed values, never older replacements.
        let complete = recent.partialCards == 0 && prior.partialCards == 0
        // Counter coverage must be complete in both windows; missing answers must not look like improvement.
        let putting = complete && recent.zoneHoles == recent.holes && prior.zoneHoles == prior.holes &&
            recent.zoneHoles >= 30 && prior.zoneHoles >= 30
        let fairway = complete && recent.firAnswered == recent.firEligible &&
            prior.firAnswered == prior.firEligible && recent.firAnswered >= 20 && prior.firAnswered >= 20
        return RecentForm(holes: holes, totals: recent, scores: scores,
                          grossChange: complete ? Double(recent.gross - prior.gross) / 5 : nil,
                          puttingChange: putting ? Double(recent.zonePutts) / Double(recent.zoneHoles) -
                            Double(prior.zonePutts) / Double(prior.zoneHoles) : nil,
                          fairwayChange: fairway ? Double(recent.firHit) / Double(recent.firAnswered) -
                            Double(prior.firHit) / Double(prior.firAnswered) : nil)
    }

    private let referenceDay: UInt16

    private static func orderedWindows(_ cards: [Card]) -> Bool {
        cards.count >= 10 && cards[4].date != cards[5].date &&
            (cards.count == 10 || cards[9].date != cards[10].date)
    }

    func coachingWindow(before: Bool, day: UInt16, today: UInt16) -> CoachingEvidence.Window {
        let selected = cards.filter {
            guard day != 0, let date = $0.date, date <= today else { return false }
            return before ? date < day : date > day
        }
        return CoachingEvidence.Window(totals: Totals(selected),
            scores9: ScoreStatistics(selected.filter { $0.complete && $0.scheduled == 9 }.map(\.gross)),
            scores18: ScoreStatistics(selected.filter { $0.complete && $0.scheduled == 18 }.map(\.gross)))
    }

    public init(history: PlayerHistoryGroup) {
        self.init(history: history, today: GolfDateCodec.today(calendar: Calendar(identifier: .gregorian)))
    }

    init(history: PlayerHistoryGroup, today: UInt16) {
        referenceDay = today
        courseHistory = GolfCourseHistory(history: history)
        var unique: [String: (card: Card, revision: String)] = [:]
        for item in history.rounds {
            let round = item.entry.round
            guard [9, 18].contains(round.holeCount), round.enabledPlayerSlots.contains(item.slot),
                  round.players[item.slot].name == history.name,
                  round.enabledPlayerSlots.filter({ round.players[$0].name == history.name }).count == 1,
                  round.par.count >= round.holeCount,
                  round.nines.count == 2 else { continue }
            let score = round.players[item.slot].score
            let count = round.holeCount
            guard [score.in100.count, score.out100.count, score.putts.count, score.fairways.count,
                   score.penalties.count].allSatisfy({ $0 >= count }),
                  (0..<count).allSatisfy({
                      (0...GolfLimits.maxCounter).contains(score.in100[$0]) &&
                      (0...GolfLimits.maxCounter).contains(score.out100[$0]) &&
                      (0...GolfLimits.maxCounter).contains(score.putts[$0]) &&
                      score.penalties[$0].count <= GolfLimits.maxPenaltiesPerHole
                  }) else { continue }
            let holes = (0..<count).filter { score.isEntered(hole: $0) }.map { hole in
                Hole(index: hole, par: (3...6).contains(round.par[hole]) ? round.par[hole] : nil,
                     gross: GolfStats.holeScore(round, score, hole: hole), putts: score.putts[hole],
                     inside: score.in100[hole], outside: GolfStats.longGame(round, score, hole: hole),
                     fairway: score.fairways[hole], gir: GolfStats.greenInRegulation(round, score, hole: hole),
                     hazards: score.hazards(hole: hole), obs: score.obs(hole: hole))
            }
            guard !holes.isEmpty else { continue }
            let card = Card(date: GolfDateCodec.decode(round.dateYmd) == nil ? nil : round.dateYmd,
                            scheduled: count, holes: holes)
            let key = "\(item.entry.filename.utf8.count):\(item.entry.filename)|\(item.slot)"
            let revision = "\(card.date ?? 0)|\(count)|" + holes.map {
                "\($0.index),\($0.par ?? 0),\($0.gross),\($0.putts),\($0.inside),\($0.outside),\($0.fairway.rawValue),\($0.hazards),\($0.obs)"
            }.joined(separator: ";")
            if let old = unique[key], old.revision >= revision { continue }
            unique[key] = (card, revision)
        }
        let ordered = unique.sorted {
            let left = $0.value.card.date ?? 0, right = $1.value.card.date ?? 0
            return left == right ? $0.key < $1.key : left > right
        }.map(\.value.card)
        let dated = ordered.filter { $0.date.map { $0 <= today } == true }
        lifetime = Totals(ordered)
        last10 = Totals(Array(dated.prefix(10)))
        last5 = Totals(Array(dated.prefix(5)))
        previous5 = Totals(Array(dated.dropFirst(5).prefix(5)))
        cards = ordered
        orderedPuttingWindows = Self.orderedWindows(dated)
        scoring9 = Scoring(all: ordered.filter { $0.complete && $0.scheduled == 9 },
                           dated: dated.filter { $0.complete && $0.scheduled == 9 })
        let complete18 = ordered.filter { $0.complete && $0.scheduled == 18 }
        scoring18 = Scoring(all: complete18, dated: dated.filter { $0.complete && $0.scheduled == 18 })
        firstNine = ScoreStatistics(complete18.map { $0.holes.filter { $0.index < 9 }.reduce(0) { $0 + $1.gross } })
        secondNine = ScoreStatistics(complete18.map { $0.holes.filter { $0.index >= 9 }.reduce(0) { $0 + $1.gross } })
        undatedCards = ordered.filter { $0.date == nil }.count
        futureDatedCards = ordered.filter { $0.date.map { $0 > today } == true }.count
        datedCards = dated.count
        latest = dated.first
    }

    public func summary(for question: String) -> String {
        summary(for: question, limit: 1500)
    }

    func summary(for question: String, limit: Int) -> String {
        guard roundCount > 0 else {
            let empty = "Saved history: no valid scored cards for this golfer."
            return empty.unicodeScalars.count <= limit ? empty : ""
        }
        let header = "Saved history: \(roundCount) scored cards (\(lifetime.partialCards) partial), \(lifetime.holes)/\(lifetime.scheduledHoles) holes; dated past \(datedCards), undated \(undatedCards), future \(futureDatedCards). Recent excludes undated/future."
        let caution = "Recorded counters; zero putts may be missing; GIR uses valid positive putts. Same-day order unknown; no course adjustment."
        let omitted = "More history measures omitted for space."
        guard header.unicodeScalars.count + caution.unicodeScalars.count + omitted.count + 3 <= limit else {
            let short = "Saved history: \(roundCount) scored cards; evidence omitted for context budget."
            return short.unicodeScalars.count <= limit ? short : ""
        }
        let text = question.lowercased()
        func mentions(_ words: String...) -> Bool { words.contains { text.contains($0) } }
        func word(_ value: String) -> Bool { text.range(of: "\\b\(value)\\b", options: .regularExpression) != nil }
        let scores = [scoringLine(holes: 18, scoring18), scoringLine(holes: 9, scoring9)]
        let putting = [puttingLine("Lifetime", lifetime), puttingLine("Last 10", last10), puttingLine("Last 5", last5)]
        let driving = [drivingLine("Lifetime", lifetime), drivingLine("Last 10", last10), drivingLine("Last 5", last5)]
        let general = scores + [putting[0], driving[0], greenLine("Lifetime", lifetime), distributionLine, latestLine]
        let selected: [String]
        if mentions("last round", "latest", "most recent", "last card") {
            selected = [latestLine] + general
        } else {
            var headlines: [String] = []
            var details: [String] = []
            if mentions("putt", "pace", "lagging") || word("lag") {
                headlines += [putting[0]]
                details += putting.dropFirst() + [puttingComparison, distributionLine]
            }
            if mentions("driv", "fairway", "off the tee", "tee shot", "penalt", "out of bounds") || word("fir") || word("ob") {
                headlines += [driving[0]]
                details += driving.dropFirst() + [recoveryLine, distributionLine, zoneLine]
            }
            if mentions("chip", "short game", "100", "wedge") {
                headlines += [zoneLine]
                details += [putting[0], greenLine("Lifetime", lifetime)]
            }
            if mentions("approach", "green", "par 3", "par 4", "par 5", "par-3", "par-4", "par-5") || word("gir") {
                headlines += [greenLine("Lifetime", lifetime)]
                details += [zoneLine, parLine, greenLine("Last 10", last10), greenLine("Last 5", last5)]
            }
            if mentions("recover", "bounce", "bad hole", "double", "blow") {
                headlines += [recoveryLine]
                details += [distributionLine, driving[0]]
            }
            if mentions("score", "scoring", "consisten", "trend", "improv", "recent", "average", "best", "nine", "18", "9-hole") {
                headlines += scores
                details += [splitLine, distributionLine, parLine, latestLine]
            }
            selected = headlines.isEmpty ? general + [zoneLine, parLine, splitLine, recoveryLine] : headlines + details + scores
        }
        var result = [header]
        var seen = Set<String>()
        var dropped = false
        let reserve = caution.unicodeScalars.count + omitted.unicodeScalars.count + 2
        for line in selected where !line.isEmpty && seen.insert(line).inserted {
            if result.joined(separator: "\n").unicodeScalars.count + line.unicodeScalars.count + 1 + reserve <= limit {
                result.append(line)
            } else {
                dropped = true
            }
        }
        result.append(caution)
        if dropped { result.append(omitted) }
        return result.joined(separator: "\n")
    }

    private static func number(_ value: Double?) -> String {
        value.map { String(format: "%.1f", locale: Locale(identifier: "en_US_POSIX"), $0) } ?? "unknown"
    }

    private func scoringLine(holes: Int, _ scoring: Scoring) -> String {
        let all = scoring.lifetime
        guard all.count > 0 else { return "Completed \(holes)-hole: n=0." }
        var line = "Complete \(holes)-hole: lifetime n=\(all.count) avg \(Self.number(all.average)), best \(all.best!), range \(all.best!)-\(all.worst!), SD \(Self.number(all.standardDeviation))."
        line += " Dated last10 n=\(scoring.last10.count) avg \(Self.number(scoring.last10.average)); last5 n=\(scoring.last5.count) avg \(Self.number(scoring.last5.average))."
        if scoring.orderedWindows {
            line += " Previous5 n=5 avg \(Self.number(scoring.previous5.average)); change \(Self.number(scoring.last5.average! - scoring.previous5.average!)) strokes."
        } else if scoring.previous5.count == 5 {
            line += " Same-day tie at window boundary; no ordered comparison."
        }
        return line
    }

    private func puttingLine(_ label: String, _ totals: Totals) -> String {
        "\(label) n=\(totals.cards) cards: recorded putts \(totals.putts)/\(totals.holes) holes (positive \(totals.puttingHoles), zero \(totals.zeroPuttHoles)); three-putt+ \(Self.ratio(totals.threePutts, totals.puttingHoles)) positive-putt holes."
    }

    private func drivingLine(_ label: String, _ totals: Totals) -> String {
        "\(label) n=\(totals.cards): FIR \(Self.ratio(totals.firHit, totals.firAnswered)) answers (\(totals.firEligible) eligible holes); penalties \(totals.penaltyStrokes) strokes/\(totals.holes) holes (OB \(totals.obs), hazard \(totals.hazards) events)."
    }

    private func greenLine(_ label: String, _ totals: Totals) -> String {
        "\(label) n=\(totals.cards): GIR \(Self.ratio(totals.girHit, totals.girEligible)) evaluable par 3-5 holes; to-par \(totals.knownParHoles > 0 ? GolfStats.formatToPar(totals.toPar) : "unknown") over \(totals.knownParHoles) known-par holes."
    }

    private static func ratio(_ made: Int, _ total: Int) -> String {
        total == 0 ? "unavailable (n=0)" : "\(made)/\(total)"
    }

    private var distributionLine: String {
        let d = lifetime.distribution
        return "Known-par holes n=\(lifetime.knownParHoles): eagle+ \(d[0]), birdie \(d[1]), par \(d[2]), bogey \(d[3]), double \(d[4]), triple+ \(d[5]); double-or-worse \(Self.ratio(d[4] + d[5], lifetime.knownParHoles))."
    }

    private var parLine: String {
        "Lifetime par performance: " + lifetime.parPerformance.enumerated().map {
            "par \($0.offset + 3) n=\($0.element.holes) avg \(Self.number($0.element.holes > 0 ? Double($0.element.gross) / Double($0.element.holes) : nil))"
        }.joined(separator: "; ") + "."
    }

    private var zoneLine: String {
        "Zone counters on \(lifetime.zoneHoles)/\(lifetime.holes) valid positive-putt holes: inside100 excluding putts \(lifetime.inside100ExcludingPutts), outside100 \(lifetime.outside100), putts \(lifetime.zonePutts); penalties separate. No distances inferred."
    }

    private var recoveryLine: String {
        "After double-or-worse: next consecutive known-par hole bogey-or-better \(Self.ratio(lifetime.recoveredToBogeyOrBetter, lifetime.recoveryChances)); next-hole mean to-par \(Self.number(lifetime.recoveryChances > 0 ? Double(lifetime.nextHoleToPar) / Double(lifetime.recoveryChances) : nil))."
    }

    private var splitLine: String {
        "Completed 18-hole splits n=\(firstNine.count): first scheduled nine avg \(Self.number(firstNine.average)), second avg \(Self.number(secondNine.average)); not a course-normalized comparison."
    }

    private var puttingComparison: String {
        guard orderedPuttingWindows else {
            return "Comparable putting windows unavailable: last5 n=\(last5.cards), previous5 n=\(previous5.cards) cards."
        }
        return "Previous5 n=5: three-putt+ \(Self.ratio(previous5.threePutts, previous5.puttingHoles)) positive-putt holes; compare rates, not mixed 9/18 card totals."
    }

    private var latestLine: String {
        guard let latest else { return "Latest dated card unavailable; undated/future cards have no reliable recent order." }
        let totals = Totals([latest])
        return "Latest dated card: \(latest.complete ? "complete" : "partial") \(latest.holes.count)/\(latest.scheduled), \(latest.gross) gross, \(totals.putts) recorded putts, penalties \(totals.penaltyStrokes), three-putt+ \(Self.ratio(totals.threePutts, totals.puttingHoles)) positive-putt holes; FIR \(Self.ratio(totals.firHit, totals.firAnswered)), GIR \(Self.ratio(totals.girHit, totals.girEligible)); to-par \(totals.knownParHoles > 0 ? GolfStats.formatToPar(totals.toPar) : "unknown") over \(totals.knownParHoles) known-par holes."
    }
}
