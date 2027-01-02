import Foundation

public struct ClubSearch {
    public struct RoundMatch: Identifiable {
        public var id: String { entry.id }
        public let entry: ArchivedRoundEntry
        public let slots: [Int]
        public let date: String
    }

    public struct Results {
        public let courses: [GolfCourse]
        public let rounds: [RoundMatch]
        public let lessons: [SwingThought]
        public let thoughts: [SwingThought]
        public let isBrowsing: Bool

        public var isEmpty: Bool { courses.isEmpty && rounds.isEmpty && lessons.isEmpty && thoughts.isEmpty }
    }

    private let courses: [(course: GolfCourse, text: String)]
    private let rounds: [(match: RoundMatch, text: String, players: [String])]

    public init(courses: [GolfCourse], bellwick: GolfCourse?, archived: [ArchivedRoundEntry],
                displayDate: (UInt16) -> String) {
        var seen = Set<String>()
        let library = courses + [bellwick].compactMap { $0 }
        self.courses = library.compactMap { course in
            let name = Self.fold(course.name)
            guard seen.insert(name).inserted else { return nil }
            return (course, Self.fold(([course.name] + course.tees.map(\.name)).joined(separator: " ")))
        }
        rounds = archived.compactMap { entry in
            let round = entry.round
            let slots = round.enabledPlayerSlots
            guard !slots.isEmpty else { return nil }
            let date = displayDate(round.dateYmd)
            let iso = GolfDateCodec.format(round.dateYmd) ?? ""
            let players = slots.map { Self.fold("\(round.players[$0].name) \(round.players[$0].tee)") }
            return (RoundMatch(entry: entry, slots: slots, date: date),
                    Self.fold("\(round.courseName) \(iso) \(date)"), players)
        }
    }

    public func results(for query: String, lessons: [SwingThought] = [], thoughts: [SwingThought] = [],
                        tagName: (SwingTag) -> String = { $0.rawValue }) -> Results {
        let terms = Self.fold(query).split(whereSeparator: \.isWhitespace).map(String.init)
        if terms.isEmpty {
            let byName = Dictionary(uniqueKeysWithValues: courses.map { ($0.course.name, $0.course) })
            var seen = Set<String>()
            var recent: [GolfCourse] = []
            for item in rounds {
                let name = item.match.entry.round.courseName
                if let course = byName[name], seen.insert(name).inserted { recent.append(course) }
                if recent.count == 5 { break }
            }
            return Results(courses: recent.isEmpty ? courses.map(\.course) : recent,
                           rounds: rounds.prefix(5).map(\.match), lessons: [], thoughts: [], isBrowsing: true)
        }
        let matchingCourses = courses.filter { item in terms.allSatisfy { item.text.contains($0) } }
        let matchingRounds = rounds.compactMap { item -> RoundMatch? in
            let remaining = terms.filter { !item.text.contains($0) }
            guard !remaining.isEmpty else { return item.match }
            // All golfer-specific terms must match the same enabled slot.
            let slots = zip(item.match.slots, item.players).compactMap { slot, text in
                remaining.allSatisfy { text.contains($0) } ? slot : nil
            }
            guard !slots.isEmpty else { return nil }
            return RoundMatch(entry: item.match.entry, slots: slots, date: item.match.date)
        }
        return Results(courses: matchingCourses.map(\.course), rounds: matchingRounds,
                       lessons: lessons.filter { $0.matches(query, tagName: tagName) },
                       thoughts: thoughts.filter { $0.matches(query, tagName: tagName) }, isBrowsing: false)
    }

    private static func fold(_ text: String) -> String {
        text.folding(options: [.caseInsensitive, .diacriticInsensitive, .widthInsensitive], locale: nil)
    }
}
