import Foundation

/// A disposable, golfer-scoped view of the current archive, shared by course history and My Game.
/// Names and configuration keys are local selection metadata, never online evidence.
public struct GolfCourseHistory: Sendable {
    public struct Rate: Sendable {
        public let count: Int
        public let denominator: Int
        public var percent: Double? {
            denominator > 0 ? 100 * Double(count) / Double(denominator) : nil
        }
    }

    public struct Measures: Sendable {
        public fileprivate(set) var holes = 0
        public fileprivate(set) var knownParHoles = 0
        public fileprivate(set) var gross = 0
        public fileprivate(set) var toPar = 0
        public fileprivate(set) var bestToPar: Int?
        public fileprivate(set) var penaltyStrokes = 0
        public fileprivate(set) var penaltyHoles = 0
        /// Eagle-or-better, birdie, par, bogey, double, triple-or-worse.
        public fileprivate(set) var distribution = Array(repeating: 0, count: 6)
        public var averageToPar: Double? {
            knownParHoles > 0 ? Double(toPar) / Double(knownParHoles) : nil
        }
        public var parsOrBetter: Rate {
            Rate(count: distribution.prefix(3).reduce(0, +), denominator: knownParHoles)
        }
        public var doubleOrWorse: Rate {
            Rate(count: distribution.suffix(2).reduce(0, +), denominator: knownParHoles)
        }
        public var withPenalty: Rate { Rate(count: penaltyHoles, denominator: holes) }

        fileprivate mutating func add(gross: Int, par: Int, penalties: Int) {
            holes += 1
            self.gross += gross
            penaltyStrokes += penalties
            penaltyHoles += penalties > 0 ? 1 : 0
            guard (3...6).contains(par) else { return }
            knownParHoles += 1
            let relative = gross - par
            toPar += relative
            bestToPar = min(bestToPar ?? relative, relative)
            distribution[relative <= -2 ? 0 : min(5, relative + 2)] += 1
        }
    }

    public struct Nine: Hashable, Sendable {
        public let index: Int
        public let par: [Int]
        public let yards: [Int]
        public var hasCompleteMetadata: Bool {
            par.allSatisfy { (3...6).contains($0) } && yards.allSatisfy { $0 > 0 }
        }
        fileprivate var sortKey: String { "\(index):\(par):\(yards)" }
    }

    public struct Configuration: Hashable, Sendable {
        public let tee: String
        public let nines: [Nine]
        public var holeCount: Int { nines.count * 9 }
        public var hasCompleteMetadata: Bool { nines.allSatisfy(\.hasCompleteMetadata) }
        fileprivate var sortKey: String { "\(tee.utf8.count):\(tee)|" + nines.map(\.sortKey).joined(separator: "|") }
    }

    public struct Layout: Identifiable, Sendable {
        public var id: Configuration { configuration }
        public let configuration: Configuration
        public fileprivate(set) var visits = 0
        public fileprivate(set) var completeCards = 0
        public fileprivate(set) var comparableCards = 0
        public fileprivate(set) var bestToPar: Int?
        public fileprivate(set) var totalToPar = 0
        public var averageToPar: Double? {
            comparableCards > 0 ? Double(totalToPar) / Double(comparableCards) : nil
        }
    }

    public struct HoleKey: Hashable, Sendable {
        public let tee: String
        public let nine: Nine
        public let number: Int
        fileprivate var sortKey: String { "\(number)|\(tee.utf8.count):\(tee)|\(nine.sortKey)" }
    }

    public struct Hole: Identifiable, Sendable {
        public var id: HoleKey { key }
        public let key: HoleKey
        public fileprivate(set) var measures = Measures()
        public var isSmallSample: Bool { measures.holes < 5 }
    }

    public struct Course: Identifiable, Sendable {
        public var id: String { name }
        public let name: String
        public fileprivate(set) var visits = 0
        public fileprivate(set) var partialCards = 0
        public fileprivate(set) var unmappedCards = 0
        public fileprivate(set) var measures = Measures()
        public fileprivate(set) var layouts: [Layout] = []
        public fileprivate(set) var holes: [Hole] = []
        public var isSmallSample: Bool { visits < 5 }
        /// Descriptive candidates, not predictions. Single observations are never ranked.
        public var troubleHoles: [Hole] {
            holes.filter { $0.measures.knownParHoles >= 3 && ($0.measures.averageToPar ?? 0) > 0 }
                .sorted {
                    if $0.measures.averageToPar != $1.measures.averageToPar {
                        return $0.measures.averageToPar! > $1.measures.averageToPar!
                    }
                    return $0.key.sortKey < $1.key.sortKey
                }
        }
        public var opportunityHoles: [Hole] {
            holes.filter { $0.measures.knownParHoles >= 3 && $0.measures.parsOrBetter.count > 0 }
                .sorted {
                    if $0.measures.parsOrBetter.percent != $1.measures.parsOrBetter.percent {
                        return $0.measures.parsOrBetter.percent! > $1.measures.parsOrBetter.percent!
                    }
                    return $0.key.sortKey < $1.key.sortKey
                }
        }
    }

    public let golfer: String
    public let courses: [Course]
    public let excludedCards: Int

    public init(history: PlayerHistoryGroup) {
        golfer = history.name
        var buckets: [String: Course] = [:]
        var excluded = 0
        // A contradictory snapshot cannot tell us which revision is current. Do not select one by input order.
        let archives = Dictionary(grouping: history.rounds, by: { $0.entry.filename })
        for filename in archives.keys.sorted() {
            let items = archives[filename]!
            guard let item = items.first,
                  items.allSatisfy({ $0.slot == item.slot && $0.entry.round == item.entry.round }),
                  Self.valid(item.entry.round, slot: item.slot, golfer: history.name) else {
                excluded += 1
                continue
            }
            let round = item.entry.round
            let player = round.players[item.slot]
            let score = player.score
            let played = (0..<round.holeCount).filter { score.isEntered(hole: $0) }
            guard !played.isEmpty else { continue }
            let name = round.courseName
            guard !name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else {
                excluded += 1
                continue
            }
            var course = buckets[name] ?? Course(name: name)
            course.visits += 1
            course.partialCards += played.count < round.holeCount ? 1 : 0
            let config = Self.configuration(round: round, slot: item.slot)
            if config == nil { course.unmappedCards += 1 }
            for index in played {
                let gross = GolfStats.holeScore(round, score, hole: index)
                let penalties = score.penaltyStrokes(hole: index)
                course.measures.add(gross: gross, par: round.par[index], penalties: penalties)
                if let config,
                   let nine = config.nines.first(where: { $0.index == Int(round.nines[index / 9]) }) {
                    let key = HoleKey(tee: player.tee, nine: nine, number: round.courseHoleNumber(for: index))
                    let position: Int
                    if let found = course.holes.firstIndex(where: { $0.key == key }) {
                        position = found
                    } else {
                        position = course.holes.count
                        course.holes.append(Hole(key: key))
                    }
                    course.holes[position].measures.add(gross: gross, par: round.par[index], penalties: penalties)
                }
            }
            if let config {
                let position: Int
                if let found = course.layouts.firstIndex(where: { $0.configuration == config }) {
                    position = found
                } else {
                    position = course.layouts.count
                    course.layouts.append(Layout(configuration: config))
                }
                course.layouts[position].visits += 1
                if played.count == round.holeCount {
                    course.layouts[position].completeCards += 1
                    if played.allSatisfy({ (3...6).contains(round.par[$0]) }) {
                        let relative = played.reduce(0) { $0 + GolfStats.holeScore(round, score, hole: $1) - round.par[$1] }
                        course.layouts[position].comparableCards += 1
                        course.layouts[position].totalToPar += relative
                        course.layouts[position].bestToPar = min(course.layouts[position].bestToPar ?? relative, relative)
                    }
                }
            }
            buckets[name] = course
        }
        courses = buckets.keys.sorted().map {
            var course = buckets[$0]!
            course.holes.sort { $0.key.sortKey < $1.key.sortKey }
            course.layouts.sort { $0.configuration.sortKey < $1.configuration.sortKey }
            return course
        }
        excludedCards = excluded
    }

    private static func valid(_ round: GolfRound, slot: Int, golfer: String) -> Bool {
        guard [9, 18].contains(round.holeCount), round.enabledPlayerSlots.contains(slot),
              round.players[slot].name == golfer,
              round.enabledPlayerSlots.filter({ round.players[$0].name == golfer }).count == 1,
              round.par.count >= round.holeCount else { return false }
        let score = round.players[slot].score
        return [score.in100.count, score.out100.count, score.putts.count, score.penalties.count]
            .allSatisfy { $0 >= round.holeCount } &&
            (0..<round.holeCount).allSatisfy {
                (0...GolfLimits.maxCounter).contains(score.in100[$0]) &&
                (0...GolfLimits.maxCounter).contains(score.out100[$0]) &&
                (0...GolfLimits.maxCounter).contains(score.putts[$0]) &&
                score.penalties[$0].count <= GolfLimits.maxPenaltiesPerHole
            }
    }

    public static func configuration(round: GolfRound, slot: Int) -> Configuration? {
        guard [9, 18].contains(round.holeCount), round.enabledPlayerSlots.contains(slot),
              round.nines.count == 2, round.par.count >= round.holeCount,
              (round.holeCount != 9 || round.nines[1] == GolfLimits.noNine) else { return nil }
        let selected = Array(round.nines.prefix(round.holeCount / 9))
        guard selected.allSatisfy({ Int($0) < GolfLimits.maxNines }), Set(selected).count == selected.count else { return nil }
        let yards = round.players[slot].yards
        let nines = selected.enumerated().map { position, index in
            Nine(index: Int(index), par: (0..<9).map { round.par[position * 9 + $0] },
                 yards: (0..<9).map { hole in
                     let offset = position * 9 + hole
                     return offset < yards.count ? max(0, yards[offset]) : 0
                 })
        }.sorted { $0.index < $1.index }
        return Configuration(tee: round.players[slot].tee, nines: nines)
    }

    public func course(named name: String) -> Course? { courses.first { $0.name == name } }

    /// Matching stays local and exact; course labels are never interpolated into the returned evidence.
    public func evidence(for question: String, currentRound: GolfRound? = nil, slot: Int = 0,
                         courseName: String? = nil, limit: Int = 1200,
                         locallySelectedOnly: Bool = false) -> String? {
        let text = question.lowercased()
        let names = locallySelectedOnly ? [] : courses.filter { text.contains($0.name.lowercased()) }
        let selectedCourseQuestion = courseName != nil &&
            ["best", "average", "visit", "trouble", "opportun", "history", "par", "score", "scoring",
             "最好", "平均", "困难", "困難", "机会", "機會", "记录", "紀錄", "成绩", "成績", "杆", "桿"]
                .contains { text.contains($0) }
        let relevant = selectedCourseQuestion || !names.isEmpty || ["course", "hole", "here", "球场", "球場", "这洞", "這洞", "洞", "这里", "這裡"]
            .contains { text.contains($0) }
        guard relevant else { return nil }
        guard names.count <= 1 else {
            return Self.bounded("Course history: more than one saved course label matches. Select one course locally; no cross-course evidence supplied.", limit: limit)
        }
        let live = currentRound.flatMap { round -> GolfRound? in
            guard round.enabledPlayerSlots.contains(slot), round.players[slot].name == golfer,
                  round.enabledPlayerSlots.filter({ round.players[$0].name == golfer }).count == 1 else { return nil }
            return round
        }
        guard currentRound == nil || live != nil else {
            return Self.bounded("Course history unavailable for this golfer selection.", limit: limit)
        }
        let selected = names.first ?? courseName.flatMap { course(named: $0) } ?? live.flatMap { course(named: $0.courseName) } ??
            (live == nil && courseName == nil && courses.count == 1 ? courses.first : nil)
        guard let selected else {
            return Self.bounded("Course history: no unambiguous saved course selected for this golfer. Select a saved course locally; do not infer a venue or borrow other golfers' records.", limit: limit)
        }
        let current = live.flatMap { $0.courseName == selected.name ? $0 : nil }
        let configuration = current.flatMap { Self.configuration(round: $0, slot: slot) }
        let currentHoleQuestion = ["this hole", "current hole", "这洞", "這洞", "本洞", "当前洞", "當前洞"]
            .contains { text.contains($0) }
        let requestedHole = Self.holeNumber(in: text) ?? (currentHoleQuestion ? current : nil).flatMap {
            (0..<$0.holeCount).contains($0.currentHole) ? $0.courseHoleNumber(for: $0.currentHole) : nil
        }
        let eligible = selected.holes.filter { hole in
            guard let current else { return true }
            guard let configuration else { return false }
            return current.players[slot].tee == hole.key.tee && configuration.nines.contains(hole.key.nine)
        }
        let caution = "Unverified venue labels; no fuzzy matching. Samples <5 are limited, not trends/predictions. Separate tee/nine/par/yardage variants; missing metadata may hide differences. Penalties are strokes; no causes inferred."
        var lines = [
            "Course history, selected golfer only: \(selected.visits) scored visits (\(selected.partialCards) partial), \(selected.measures.holes) scored holes; \(selected.layouts.count) recorded layouts, \(selected.unmappedCards) unmapped cards.",
            caution,
            Self.measuresLine(selected.measures, label: "Pooled observations across variants, not comparable round scores")
        ]
        if let requestedHole {
            let holes = eligible.filter { $0.key.number == requestedHole }
            if holes.isEmpty {
                lines.insert("Requested course hole \(requestedHole): no compatible mapped scored observations; do not use another tee/layout.", at: 1)
            } else {
                for (index, hole) in holes.prefix(3).enumerated() {
                    lines.insert(Self.measuresLine(hole.measures, label: "Course hole \(requestedHole), separate variant \(index + 1)"), at: 1 + index)
                }
            }
        } else {
            let trouble = selected.troubleHoles.filter { hole in eligible.contains { $0.key == hole.key } }
            let opportunity = selected.opportunityHoles.filter { hole in eligible.contains { $0.key == hole.key } }
            for (label, holes) in [("Observed trouble candidate", trouble), ("Observed par-or-better opportunity", opportunity)] {
                for hole in holes.prefix(2) {
                    lines.append(Self.measuresLine(hole.measures, label: "\(label), course hole \(hole.key.number), separate variant"))
                }
            }
            if trouble.isEmpty && opportunity.isEmpty {
                lines.insert("No hole ranking: fewer than three comparable known-par observations per candidate, or no qualifying pattern.", at: 1)
            }
        }
        let layouts = selected.layouts.filter { current == nil || $0.configuration == configuration }
        if current != nil && layouts.isEmpty {
            lines.append("No matching saved complete-card layout; do not infer a course-round best/average for the current configuration.")
        }
        for (index, layout) in layouts.prefix(3).enumerated() {
            lines.append("Separate layout \(index + 1), \(layout.configuration.holeCount) holes: \(layout.visits) visits; complete known-par cards n=\(layout.comparableCards), best to-par \(layout.bestToPar.map(String.init) ?? "unavailable"), average to-par \(Self.number(layout.averageToPar)).")
        }
        let required = [lines[0], caution]
        guard required.joined(separator: "\n").unicodeScalars.count <= limit else {
            return Self.bounded("Course history omitted: insufficient context budget. Do not infer course or hole performance.", limit: limit)
        }
        var details = lines.dropFirst().filter { $0 != caution }
        if requestedHole == nil {
            let opportunity = ["opportun", "par", "机会", "機會", "标准杆", "標準桿"].contains { text.contains($0) }
            let trouble = ["trouble", "hard", "difficult", "cost", "困难", "困難", "麻烦", "麻煩"].contains { text.contains($0) }
            let preferred = opportunity ? "Observed par-or-better" : trouble ? "Observed trouble" : "Separate layout"
            details = details.filter { $0.hasPrefix(preferred) } + details.filter { !$0.hasPrefix(preferred) }
        }
        return Self.bounded(required + details, limit: limit)
    }

    static func holeNumber(in question: String) -> Int? {
        let pattern = #"(?:\bhole\s*(\d{1,2})\b)|(?:第?\s*(\d{1,2})\s*[号號]?洞)"#
        guard let regex = try? NSRegularExpression(pattern: pattern),
              let match = regex.firstMatch(in: question, range: NSRange(question.startIndex..., in: question)) else { return nil }
        for index in 1..<match.numberOfRanges {
            if let range = Range(match.range(at: index), in: question),
               let value = Int(question[range]), (1...36).contains(value) { return value }
        }
        return nil
    }

    private static func number(_ number: Double?) -> String {
        number.map { String(format: "%.2f", locale: Locale(identifier: "en_US_POSIX"), $0) } ?? "unavailable"
    }

    private static func measuresLine(_ measures: Measures, label: String) -> String {
        func rate(_ rate: Rate) -> String {
            "\(rate.count)/\(rate.denominator)" + (rate.percent.map { " (\(number($0))%)" } ?? " (unavailable)")
        }
        return "\(label): n=\(measures.holes), known-par n=\(measures.knownParHoles); best/avg vs par per known-par hole \(measures.bestToPar.map(String.init) ?? "unavailable")/\(number(measures.averageToPar)); par-or-better \(rate(measures.parsOrBetter)), double+ \(rate(measures.doubleOrWorse)); penalties \(measures.penaltyStrokes) strokes, penalty holes \(rate(measures.withPenalty)); eagle+/birdie/par/bogey/double/triple+ \(measures.distribution)."
    }

    private static func bounded(_ text: String, limit: Int) -> String {
        text.unicodeScalars.count <= limit ? text : ""
    }

    private static func bounded(_ lines: [String], limit: Int) -> String {
        var result = ""
        for line in lines {
            let candidate = result.isEmpty ? line : result + "\n" + line
            if candidate.unicodeScalars.count <= limit { result = candidate }
        }
        return result
    }
}
