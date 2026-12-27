import Foundation

public struct ParAdvice: Sendable {
    public struct Recent: Codable, Sendable {
        public let date: String
        public let holes: Int
        public let strokes: Int
        public let threePutts: Int
    }

    public let recent: [Recent]
    private let round: GolfRound?
    private let slot: Int
    private var lastClub: String?

    public init(round: GolfRound? = nil, slot: Int = 0, history: PlayerHistoryGroup? = nil) {
        self.round = round?.enabledPlayerSlots.contains(slot) == true ? round : nil
        self.slot = slot
        recent = (history?.rounds ?? []).compactMap { item -> Recent? in
            let r = item.entry.round
            let score = r.players[item.slot].score
            guard GolfStats.thru(r, score) == r.holeCount else { return nil }
            return Recent(date: r.dateString ?? "", holes: r.holeCount,
                          strokes: GolfStats.score(r, score), threePutts: GolfStats.threePutts(r, score))
        }.sorted { $0.date > $1.date }.prefix(5).map { $0 }
    }

    public static func briefing(_ round: GolfRound, slot: Int) -> String {
        let hole = round.currentHole
        let yards = round.players[slot].yards[hole]
        switch round.par[hole] {
        case 3: return "Par 3. Check the distance to the middle and play for the widest part of the green."
        case 4 where yards >= 400: return "Long par 4. Pick a line down the middle and swing easy."
        case 4: return "Par 4. Choose a tee shot that leaves you a comfortable approach."
        case 5, 6: return "Par \(round.par[hole]). Work back from a wedge distance you like."
        default: return "Pick a clear target and make a balanced swing."
        }
    }

    public static func feedback(_ round: GolfRound, slot: Int, hole: Int) -> String {
        let player = round.players[slot]
        let score = player.score
        guard score.isEntered(hole: hole) else { return "No score entered yet." }
        let gross = GolfStats.holeScore(round, score, hole: hole)
        let putts = score.putts[hole]
        let lead: String
        if (3...6).contains(round.par[hole]), gross < round.par[hole] {
            lead = "Nicely played, \(player.name). That’s \(round.par[hole] - gross) under on this hole."
        } else if putts == 1 {
            lead = "Good finish, \(player.name). Just one putt."
        } else if putts >= 3 {
            lead = "\(putts) putts this time. Focus on pace for the next long one."
        } else if score.fairways[hole] == .hit {
            lead = "Fairway hit, \(player.name). Keep that tempo."
        } else {
            lead = "\(gross) strokes on hole \(round.courseHoleNumber(for: hole)). Take a breath and reset."
        }
        if GolfStats.hasPar(round) {
            let standing = GolfStats.toParWords(GolfStats.toPar(round, score)).lowercased()
            return "\(lead) You’re \(standing) through \(GolfStats.thru(round, score))."
        }
        return lead
    }

    public var practice: String {
        let count = recent.reduce(0) { $0 + $1.threePutts }
        let drill = "Try a 10-minute ladder: putt a ball from 15, 25 and 35 feet. Leave each within three feet, then repeat from a new angle."
        guard !recent.isEmpty else { return "I don’t have a complete round to review yet. \(drill)" }
        let span = recent.count == 1 ? "your last complete round" : "your last \(recent.count) complete rounds"
        if count == 0 {
            return "No three-putts or worse in \(span). Keep that touch sharp. \(drill)"
        }
        return "You took three or more putts on \(count) \(count == 1 ? "hole" : "holes") in \(span). Let’s make those second putts shorter. \(drill)"
    }

    private var scoreLine: String? {
        guard let round else { return nil }
        let score = round.players[slot].score
        let thru = GolfStats.thru(round, score)
        guard thru > 0 else { return "No holes scored yet." }
        let par = GolfStats.hasPar(round) ? ", \(GolfStats.toParWords(GolfStats.toPar(round, score)).lowercased())" : ""
        return "\(GolfStats.score(round, score)) gross\(par) through \(thru) of \(round.holeCount), with \(GolfStats.puttsTotal(round, score)) putts."
    }

    /// Only computed numbers and fixed vocabulary, never names, notes or identifiers.
    public var context: String {
        guard let round else { return "Off-course golf conversation." }
        let hole = round.currentHole
        let yards = round.players[slot].yards[hole]
        var facts = ["Hole \(round.courseHoleNumber(for: hole))."]
        if (3...6).contains(round.par[hole]) { facts.append("Par \(round.par[hole]).") }
        if yards > 0 { facts.append("Tee length \(yards) yards, not distance remaining.") }
        if let scoreLine { facts.append(scoreLine) }
        return facts.joined(separator: " ")
    }

    public static let fallback = "I can’t answer that offline. Ask about your score, a tee shot, putting practice or a club choice with your target and carry distances."

    public mutating func answer(_ question: String) -> String? {
        let text = question.lowercased().replacingOccurrences(of: "‑", with: "-")
        func mentions(_ terms: String...) -> Bool { terms.contains { text.contains($0) } }
        if mentions("putting practice", "work on", "three-putt", "three putt", "3-putt", "ten minutes", "10 minutes") {
            return practice
        }
        if mentions("last round", "recent rounds", "history", "last five") {
            guard let last = recent.first else { return "I don’t have a completed round for this golfer yet." }
            return "Last complete round: \(last.strokes) strokes over \(last.holes) holes. \(practice)"
        }
        if let club = clubChoice(text) {
            lastClub = club.name
            return club.reply
        }
        if let lastClub, mentions("take a little off", "hit it harder", "choke down") {
            return "With the \(lastClub), I’d favor a repeatable swing over forcing a few extra yards."
        }
        if mentions("wind", "breeze") {
            return "I can’t measure the wind. Into a headwind, try more club and a smooth swing. Downwind, allow for extra rollout."
        }
        if mentions("which club", "what club", "carry", "carries", "yards left", "to the pin", "to the flag", "remaining", "how far am i", "how far to", "distance to") {
            return "I don’t know your position. Give me the measured yards to your target and your usual carries, like “148 to the flag, my 7-iron carries 150 and my 6 carries 163.”"
        }
        if mentions("hazard", "water on", "bunkers on", "pin position", "weather", "slope of", "where is", "where’s") {
            return "I can’t see the layout or conditions. Check the course guide and what’s in front of you."
        }
        if let round {
            let player = round.players[slot]
            let hole = round.currentHole
            if mentions("fairways hit", "how many fairways", "my fir") {
                let answered = GolfStats.fairwaysAnswered(round, player.score)
                guard answered > 0 else { return "No fairway answers recorded yet." }
                return "\(player.name): \(GolfStats.fairwaysHit(round, player.score)) fairways hit from \(answered) answers."
            }
            if mentions("what course", "which course", "what tee", "which tee", "who am i") {
                return "\(player.name) at \(round.courseName), \(player.tee) tees, hole \(round.courseHoleNumber(for: hole))."
            }
            if mentions("score", "how am i", "how many putts", "to par", "how many strokes", "how are we") {
                let current = player.score.isEntered(hole: hole) ? "Current hole: \(GolfStats.holeScore(round, player.score, hole: hole)) strokes." : "Current hole not scored."
                return "\(player.name): \(scoreLine ?? "") \(current)"
            }
            if mentions("hole", "tee", "yardage", "strategy", "how far", "how long", "brief", "stroke index") {
                let yards = player.yards[hole]
                let distance = yards > 0 ? "\(yards) yards from the tee, not distance remaining." : "No tee yardage recorded."
                let si = round.hasSi && round.si[hole] > 0 ? " Stroke index \(round.si[hole])." : ""
                return "Hole \(round.courseHoleNumber(for: hole)), \(player.tee) tees. \(distance)\(si) \(Self.briefing(round, slot: slot))"
            }
        }
        if mentions("putting", "long putt", "pace control", "practice", "drill") { return practice }
        if mentions("birdie", "bogey", "eagle", "what is par", "scoring") {
            return "Par is the target score for a hole. Birdie is one under, eagle two under, bogey one over and double bogey two over."
        }
        if mentions("gir", "green in regulation", "fir ", "fairways hit") {
            return "A green in regulation means reaching the green in par minus two strokes or fewer. A fairway hit means the tee shot finishes on the fairway."
        }
        if mentions("chip", "short game") { return "For a basic chip, favor your lead foot, use a quiet wrist action and pick a landing spot that allows for roll." }
        if mentions("slice", "hook") { return "Check your grip and alignment first. A slice curves away from your lead side; a hook curves toward it. Start with half swings and watch the start line." }
        if mentions("driver", "tee shot") { return "Pick a small target, tee the ball at a consistent height and favor balance over extra speed." }
        if mentions("bunker", "sand shot") { return "For a greenside bunker with soft sand, open the face before gripping, settle your feet and splash the sand just behind the ball. Keep the club moving." }
        if mentions("match play", "stroke play") { return "In match play you compete hole by hole. In stroke play your total strokes, including penalties, decide the result." }
        if mentions("warm up", "warm-up") { return "Start with a few easy wedges, move to a mid-iron and finish with the club you’ll use on the first tee. Leave time for a few long putts." }
        if mentions("etiquette", "pace of play") { return "Be ready when it’s safe to play, stand clear of swing and putting lines, repair pitch marks and rake bunkers." }
        return nil
    }

    private func clubChoice(_ text: String) -> (name: String, reply: String)? {
        guard !text.contains("meters"), !text.contains("metres"),
              let targetMatch = text.firstMatch(of: #/\b(\d{1,3})\s*(?:yards?|yds?)?\s*(?:to|from)\s+(?:the\s+)?(?:pin|flag|middle|center|centre|target|green)\b/#),
              let target = Int(targetMatch.1), target > 0 else { return nil }
        let clubs = text.matches(of: #/\b([3-9](?:[- ]?iron)?|[3-7][- ]?(?:wood|hybrid)|pitching wedge|sand wedge|gap wedge|driver)\s+(?:carries|goes|carry|flies|is)\s+(\d{1,3})\b/#)
        let choices = clubs.compactMap { match -> (String, Int)? in
            guard let carry = Int(match.2), carry > 0 else { return nil }
            return (String(match.1), carry - target)
        }
        guard let best = choices.min(by: { abs($0.1) < abs($1.1) }) else { return nil }
        let unit = abs(best.1) == 1 ? "yard" : "yards"
        let gap = best.1 == 0 ? "right on the number" : "\(abs(best.1)) \(unit) \(best.1 < 0 ? "short" : "long")"
        return (best.0, "For \(target) yards, the \(best.0) is closest by carry: \(gap). That’s before wind, slope or roll. Check the landing area first.")
    }
}
