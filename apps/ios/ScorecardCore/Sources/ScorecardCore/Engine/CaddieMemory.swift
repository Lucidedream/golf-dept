import Foundation

/// A bounded local golf profile with explicit confirmation and normalized values.
public struct CaddieMemory: Codable, Sendable {
    public enum Source: String, Codable, Sendable { case conversation, confirmed }
    public enum Unit: String, Codable, CaseIterable, Sendable { case yards, metres }
    public struct Club: Identifiable, Codable, Sendable {
        public var id: String { name }
        public let name: String
        public let carry: Int
        public let unit: Unit
        public let miss: String?
        public let confidence: String?
        public let source: Source

        public init?(name: String, carry: Int, unit: Unit, miss: String? = nil,
                     confidence: String? = nil, source: Source = .confirmed) {
            guard CaddieMemory.clubNames.contains(name), (20...400).contains(carry),
                  miss == nil || CaddieMemory.misses.contains(miss!),
                  confidence == nil || CaddieMemory.confidences.contains(confidence!) else { return nil }
            self.name = name
            self.carry = carry
            self.unit = unit
            self.miss = miss
            self.confidence = confidence
            self.source = source
        }
    }
    public struct Fact: Identifiable, Sendable {
        public let id: String
        public let value: String
        public let source: Source
    }
    public static let clubNames: [String] = {
        let numbered = ["wood", "hybrid", "iron"].flatMap { kind in (1...9).map { "\($0)-\(kind)" } }
        let namedWedges = [46: "pitching-wedge", 50: "gap-wedge", 56: "sand-wedge", 60: "lob-wedge"]
        let wedges = (40...64).flatMap { loft in ["\(loft)-degree-wedge", namedWedges[loft]].compactMap { $0 } }
        return ["driver"] + numbered + wedges
    }()
    public static let misses = ["slice", "hook", "push", "pull", "fade", "draw", "left", "right", "short", "long"]
    public static let confidences = ["low", "medium", "high"]
    public static let factChoices: [String: [String]] = [
        "miss": misses, "handedness": ["left", "right"],
        "strategy": ["conservative play", "aggressive play"], "transport": ["walking", "riding"],
        "goal": ["break 70", "break 80", "break 90", "break 100", "break 110", "break 120",
                 "improve putting", "lower my handicap", "hit straighter", "be more consistent"]
    ]
    public private(set) var bag: [String: Club] = [:]
    private var sources: [String: Source] = [:]
    public var clubs: [Club] { Self.clubNames.compactMap { bag[$0] } }
    public var unsavedClubNames: [String] { Self.clubNames.filter { bag[$0] == nil } }
    public func nextUnsavedClub(after name: String) -> String? {
        let names = Self.clubNames
        guard let index = names.firstIndex(of: name) else { return unsavedClubNames.first }
        return names.dropFirst(index + 1).first { bag[$0] == nil }
            ?? names.prefix(index).first { bag[$0] == nil }
    }
    public var carries: [String: Int] {
        bag.mapValues { $0.unit == .yards ? $0.carry : Int((Double($0.carry) / 0.9144).rounded()) }
    }
    public private(set) var miss: String?
    public private(set) var goal: String?
    private var handedness: String?
    private var handicap: String?
    private var preferences: [String: String] = [:]
    // The protected notebook is authoritative. Never duplicate cues in the chat index.
    public internal(set) var swing = SwingCueMemory()
    private enum CodingKeys: CodingKey {
        case bag, sources, miss, goal, handedness, handicap, preferences
    }

    public init() {}

    public var profileFacts: [Fact] {
        var values = preferences
        values["miss"] = miss
        values["handedness"] = handedness
        values["handicap"] = handicap
        values["goal"] = goal
        return values.keys.sorted().map { Fact(id: $0, value: values[$0]!, source: sources[$0] ?? .conversation) }
    }

    public mutating func setClub(_ club: Club) {
        bag[club.name] = club
    }

    @discardableResult
    public mutating func setFact(_ key: String, value: String, source: Source = .confirmed) -> Bool {
        let validHandicap = key == "handicap" && Self.contains(#"^[0-9]{1,2}(?:\.[0-9])?$"#, in: value) &&
            Double(value).map { (0...54).contains($0) } == true
        guard Self.factChoices[key]?.contains(value) == true || validHandicap else { return false }
        switch key {
        case "miss": miss = value
        case "handedness": handedness = value
        case "handicap": handicap = value
        case "goal": goal = value
        default: preferences[key] = value
        }
        sources[key] = source
        return true
    }

    mutating func removeFact(_ key: String) {
        if key.hasPrefix("club:") { bag.removeValue(forKey: String(key.dropFirst(5))); return }
        switch key {
        case "miss": miss = nil
        case "handedness": handedness = nil
        case "handicap": handicap = nil
        case "goal": goal = nil
        default: preferences.removeValue(forKey: key)
        }
        sources.removeValue(forKey: key)
    }

    mutating func overlay(_ manual: CaddieMemory, forgetting: Set<String>) {
        for key in forgetting { removeFact(key) }
        for club in manual.clubs { setClub(club) }
        for fact in manual.profileFacts { setFact(fact.id, value: fact.value) }
    }

    public var facts: [String] {
        var result = clubs.map { "\($0.name.capitalized) carry: \($0.carry) \($0.unit.rawValue)." }
        if let miss { result.append("Usual miss: \(miss).") }
        if let handedness { result.append("Plays \(handedness)-handed.") }
        if let handicap { result.append("Handicap: \(handicap).") }
        for key in preferences.keys.sorted() {
            if let value = preferences[key] { result.append("Prefers \(value).") }
        }
        if let goal { result.append("Goal: \(goal).") }
        return result
    }

    /// Only allowlisted values and validated numbers may leave the device as memory.
    public var onlineSummary: String {
        // Keep the bounded online preview independent of the bag's display order.
        var fields = clubs.sorted { $0.name < $1.name }.compactMap { club -> String? in
            guard let checked = Club(name: club.name, carry: club.carry, unit: club.unit,
                                     miss: club.miss, confidence: club.confidence, source: club.source) else { return nil }
            return "\(checked.name)=\(checked.carry)\(checked.unit == .yards ? "yd" : "m"),source=\(checked.source.rawValue)" +
                (checked.miss.map { ",miss=\($0)" } ?? "") +
                (checked.confidence.map { ",confidence=\($0)" } ?? "")
        }
        for fact in profileFacts {
            var checked = CaddieMemory()
            if checked.setFact(fact.id, value: fact.value) {
                fields.append("\(fact.id)=\(fact.value),source=\(fact.source.rawValue)")
            }
        }
        var summary = ""
        for field in fields {
            let next = summary.isEmpty ? field : summary + "; " + field
            if next.unicodeScalars.count <= 600 { summary = next }
        }
        return summary
    }

    mutating func learn(_ question: String) {
        let text = question.lowercased()
            .replacingOccurrences(of: "\u{2019}", with: "'")
            .replacingOccurrences(of: "\u{2011}", with: "-")
            .replacingOccurrences(of: "\u{2010}", with: "-")
        // Quoted examples, third-party accounts and ambiguous units are not self-reports.
        guard text.count <= 4000,
              !Self.contains(#"["“”‘`]|(?:^|\s)'|\b(?:if|imagine|example|suppose|hypothetically|said|says|told|friend|partner|wife|husband|coach|player|guess|maybe|perhaps|probably|think|wish|hope|target|today|yesterday|tomorrow|this round|this hole|right now|not sure|unsure|uncertain|might|could be|last round|last hole)\b"#, in: text)
        else { return }
        // Preserve decimal handicaps and keep questions out without losing adjacent statements.
        let sentences = text.replacingOccurrences(of: #"([.!?])(?![0-9])"#, with: "$1\n",
                                                  options: .regularExpression)
            .components(separatedBy: CharacterSet(charactersIn: ";\n"))
        for sentence in sentences where !sentence.contains("?") {
            let statement = sentence.trimmingCharacters(in: CharacterSet.whitespacesAndNewlines.union(
                CharacterSet(charactersIn: ".!")))
            for part in statement.components(separatedBy: " and ") {
                learnStatement(part)
            }
        }
    }

    private mutating func learnStatement(_ raw: String) {
        var text = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        text = text.replacingOccurrences(of: #"^(?:actually|correction|instead|to correct that)[,:]?\s+"#,
                                        with: "", options: .regularExpression)
        text = text.replacingOccurrences(of: #",?\s+not\s+[0-9]{2,3}\s*(?:yards?|yds?|metres?|meters?|m)\s*$"#,
                                        with: "", options: .regularExpression)
        text = text.replacingOccurrences(of: #",\s*not\s+(?:a )?(?:slice|hook|push|pull|fade|draw|left|right|short|long|walking|riding|conservative play|aggressive play)$"#,
                                        with: "", options: .regularExpression)
        guard !Self.contains(#"\b(?:not|never|no|don't|doesn't|can't|cannot|used to|today|yesterday|tomorrow|this round|this hole|right now|currently|to the pin|to the flag)\b"#, in: text)
        else { return }
        let club = #"(driver|[1-9][ -]?(?:iron|wood|hybrid)|[1-9][iwh]|(?:pitching|gap|sand|lob)[ -]wedge|[plsg]w|[4-6][0-9][ -]degree[ -]wedge)"#
        let amount = #"([0-9]{2,3})\s*(yards?|yds?|metres?|meters?|m)"#
        let patterns = [
            #"^my "# + club + #"\s+(?:(?:usually |normally |now )?carries|carry is)\s+(?:about |around )?"# + amount + #"(?: now)?$"#,
            #"^i\s+(?:usually |normally )?carry (?:my )?"# + club + #"\s+(?:about |around )?"# + amount + #"$"#,
            #"^i\s+(?:usually |normally )?hit my "# + club + #"\s+(?:about |around )?"# + amount + #"\s+carry$"#,
            #"^my "# + club + #"\s+(?:usual |normal )?carry(?: distance)? is (?:about |around )?"# + amount + #"$"#,
            #"^my "# + club + #"\s+is (?:about |around )?"# + amount + #"\s+carry$"#
        ]
        for pattern in patterns {
            if let values = Self.groups(pattern, in: text), let yards = Int(values[1]),
               (20...400).contains(yards), let name = Self.clubName(values[0]) {
                let unit: Unit = values[2].hasPrefix("m") ? .metres : .yards
                if let entry = Club(name: name, carry: yards, unit: unit, source: .conversation) { setClub(entry) }
                return
            }
        }
        let misses = [
            #"^my (?:(?:usual|typical|common|stock|big) )?miss is (?:a |to the )?(slice|hook|push|pull|fade|draw|left|right|short|long)$"#,
            #"^i (?:tend to|usually|often|typically|normally) (?:hit a |miss (?:to the )?)?(slice|hook|push|pull|fade|draw|left|right|short|long)(?: (?:my driver|off the tee))?$"#
        ]
        for pattern in misses {
            if let values = Self.groups(pattern, in: text) {
                setFact("miss", value: values[0], source: .conversation)
                return
            }
        }
        if let values = Self.groups(#"^i(?: am|'m| play) (?:a )?(left|right)(?:[ -]handed|y)(?: golfer)?$"#, in: text) {
            setFact("handedness", value: values[0], source: .conversation)
        } else if let values = Self.groups(#"^my handicap(?: index)? is ([0-9]{1,2}(?:\.[0-9])?)$"#, in: text),
                  let number = Double(values[0]), (0...54).contains(number) {
            setFact("handicap", value: String(format: "%g", locale: Locale(identifier: "en_US_POSIX"), number),
                    source: .conversation)
        } else if let values = Self.groups(#"^(?:my goal is to|i want to|i aim to|i'm trying to) break (70|80|90|100|110|120)$"#, in: text) {
            setFact("goal", value: "break " + values[0], source: .conversation)
        } else if let values = Self.groups(#"^(?:my goal is to|i want to|i aim to|i'm trying to) (improve my putting|improve putting|lower my handicap|hit straighter|be more consistent)$"#, in: text) {
            setFact("goal", value: values[0] == "improve my putting" ? "improve putting" : values[0],
                    source: .conversation)
        } else if Self.contains(#"^i(?:'m| am) working on (?:my )?putting$"#, in: text) {
            setFact("goal", value: "improve putting", source: .conversation)
        } else if let values = Self.groups(#"^i prefer (?:a )?(conservative|aggressive) (?:play|strategy|golf)$"#, in: text) {
            setFact("strategy", value: values[0] + " play", source: .conversation)
        } else if let values = Self.groups(#"^i (?:prefer|like) (walking|riding|to walk|to ride)$"#, in: text) {
            setFact("transport", value: ["walking", "to walk"].contains(values[0]) ? "walking" : "riding",
                    source: .conversation)
        }
    }

    private static func clubName(_ text: String) -> String? {
        let compact = text.replacingOccurrences(of: " ", with: "").replacingOccurrences(of: "-", with: "")
        let wedges = ["pw": "pitching-wedge", "gw": "gap-wedge", "sw": "sand-wedge", "lw": "lob-wedge",
                      "pitchingwedge": "pitching-wedge", "gapwedge": "gap-wedge",
                      "sandwedge": "sand-wedge", "lobwedge": "lob-wedge"]
        if let name = wedges[compact] { return name }
        if compact == "driver" { return compact }
        if let values = groups(#"^([1-9])([iwh])$"#, in: compact) {
            return values[0] + "-" + (["i": "iron", "w": "wood", "h": "hybrid"][values[1]]!)
        }
        if let values = groups(#"^([1-9])(iron|wood|hybrid)$"#, in: compact) {
            return values[0] + "-" + values[1]
        }
        if let values = groups(#"^([4-6][0-9])degreewedge$"#, in: compact),
           let degrees = Int(values[0]), (40...64).contains(degrees) {
            return values[0] + "-degree-wedge"
        }
        return nil
    }

    private static func contains(_ pattern: String, in text: String) -> Bool {
        text.range(of: pattern, options: .regularExpression) != nil
    }

    private static func groups(_ pattern: String, in text: String) -> [String]? {
        guard let regex = try? NSRegularExpression(pattern: pattern),
              let match = regex.firstMatch(in: text, range: NSRange(text.startIndex..., in: text))
        else { return nil }
        return (1..<match.numberOfRanges).compactMap {
            Range(match.range(at: $0), in: text).map { String(text[$0]) }
        }
    }
}
