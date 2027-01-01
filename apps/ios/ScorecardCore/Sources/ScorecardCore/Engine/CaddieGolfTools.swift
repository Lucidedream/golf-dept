import Foundation

/// A disposable, anonymous snapshot. Selection and permission metadata never enter the wire format.
public struct CaddieGolfTools: Sendable {
    public enum Name: String, Codable, CaseIterable, Sendable {
        case profileBag = "profile_bag", performance
        case currentRound = "current_round", reviewedRound = "reviewed_round"
        case courseHistory = "course_history", holeHistory = "hole_history"
        case coachingProgress = "coaching_progress"
    }

    struct Result: Codable, Sendable {
        let name: Name
        let facts: [String]
    }

    struct Call: Codable, Sendable {
        let name: Name
        let arguments: [String: String]

        init(from decoder: Decoder) throws {
            let container = try decoder.container(keyedBy: Key.self)
            guard Set(container.allKeys.map(\.stringValue)) == Set(["name", "arguments"]) else {
                throw DecodingError.dataCorrupted(.init(codingPath: [], debugDescription: "Invalid tool call"))
            }
            name = try container.decode(Name.self, forKey: Key(stringValue: "name")!)
            arguments = try container.decode([String: String].self, forKey: Key(stringValue: "arguments")!)
            guard arguments.isEmpty else {
                throw DecodingError.dataCorrupted(.init(codingPath: [], debugDescription: "Arguments are not allowed"))
            }
        }

        private struct Key: CodingKey {
            let stringValue: String
            var intValue: Int? { nil }
            init?(stringValue: String) { self.stringValue = stringValue }
            init?(intValue: Int) { return nil }
        }

        func encode(to encoder: Encoder) throws {
            var container = encoder.container(keyedBy: Key.self)
            try container.encode(name, forKey: Key(stringValue: "name")!)
            try container.encode(arguments, forKey: Key(stringValue: "arguments")!)
        }
    }

    struct Exchange: Encodable {
        let version = 1
        let available: [Name]
        var results: [Result] = []
    }

    let results: [Result]
    public let context: String

    public init(caddie: Caddie, question: String, memory: CaddieMemory? = nil,
                performance: GolfPerformanceProfile? = nil, round: GolfRound? = nil,
                slot: Int = 0, review: CaddieRoundReview? = nil,
                comparison: CaddieRoundComparison? = nil, courseName: String? = nil,
                coaching: CoachingProgress? = nil, pastRound: Bool = false,
                swing: SwingCueMemory.Context? = nil) {
        context = CaddiePersonality.context(caddie, facts: [
            review != nil ? "Selected saved scorecard review, not a live round. Use reviewed_round for card facts." :
                pastRound ? "Earlier hole details refer to a past round, not current conditions." :
                round != nil ? "Live round. Use current_round for current scorecard facts." :
                "Off-course golf conversation. Request only relevant offered facts."
        ], memory: nil, swing: review == nil && swing?.matches(question, round: round, slot: slot) == true ? swing : nil)
        var values: [Result] = []
        func add(_ name: Name, _ text: String?) {
            guard let text, !text.isEmpty else { return }
            let facts = text.components(separatedBy: "\n").filter { !$0.isEmpty }
            guard facts.count <= 24, facts.allSatisfy({ $0.unicodeScalars.count <= 2000 }),
                  text.utf8.count <= 7000 else { return }
            values.append(Result(name: name, facts: facts))
        }
        add(.profileBag, memory.flatMap { $0.onlineSummary.isEmpty ? nil : $0.onlineSummary })
        if let review {
            add(.reviewedRound, review.context(caddie: caddie, memory: nil,
                                               comparison: comparison, shareComparison: comparison != nil))
        } else {
            let advice = ParAdvice(round: round, slot: slot)
            let profile = advice.matching(performance)
            add(.performance, profile?.summary(for: question))
            add(.coachingProgress, coaching?.facts.joined(separator: "\n"))
            if let round, round.enabledPlayerSlots.contains(slot) {
                add(.currentRound, advice.context)
            }
            if let history = profile?.courseHistory,
               let selected = round?.courseName ?? courseName, history.course(named: selected) != nil {
                // Only the user can specify a hole; model arguments never select the scope.
                let hole = GolfCourseHistory.holeNumber(in: question.lowercased())
                add(.courseHistory, history.evidence(for: "course history " + question, currentRound: round,
                                                     slot: slot, courseName: selected, locallySelectedOnly: true))
                if round != nil || hole != nil {
                    add(.holeHistory, history.evidence(for: hole.map { "hole \($0)" } ?? "this hole", currentRound: round,
                                                       slot: slot, courseName: selected, locallySelectedOnly: true))
                }
            }
        }
        results = values
    }

    var exchange: Exchange? {
        results.isEmpty ? nil : Exchange(available: results.map(\.name))
    }

    func execute(_ call: Call, exchange: Exchange) -> Result? {
        guard call.arguments.isEmpty, exchange.results.count < 3,
              !exchange.results.contains(where: { $0.name == call.name }),
              exchange.available.contains(call.name) else { return nil }
        return results.first { $0.name == call.name }
    }
}
