import Foundation

/// A verbatim local answer, not a prompt or a source of online context.
public struct SwingReference: Equatable, Sendable {
    public struct Citation: Codable, Equatable, Sendable {
        public enum Source: String, Codable, Sendable { case lesson, thought }
        public let source: Source
        public let date: Date
    }

    public let citation: Citation
    public let text: String

    @MainActor public static func lookup(
        _ question: String, in scope: ParChat.Scope, lessons: SwingThoughtStore, thoughts: SwingThoughtStore,
        round: GolfRound? = nil, slot: Int = 0, language: ClubLanguage = .english
    ) -> Self? {
        guard lessons.notebook == .lessons, thoughts.notebook == .thoughts, scope.reviewID == nil,
              let query = SwingQuery(question) else { return nil }
        if scope.roundID != nil || round != nil {
            guard let round, scope.roundID != nil, let name = scope.golfer,
                  GolferSelectionPolicy.uniqueSlot(in: round, golfer: name) == slot,
                  round.players[slot].name.utf8.elementsEqual(name.utf8) else { return nil }
        }
        if let lesson = query.best(in: lessons.notes(for: scope.golfer), lesson: true) {
            return Self(citation: Citation(source: .lesson, date: lesson.date), text: lesson.draft.text(in: language))
        }
        if let thought = query.best(in: thoughts.remembered(for: scope.golfer), lesson: false) {
            return Self(citation: Citation(source: .thought, date: thought.date), text: thought.draft.cue(in: language))
        }
        return nil
    }
}

private struct SwingQuery {
    let shots: Set<SwingTag>
    let technique: Set<SwingTag>
    let specifics: Set<Int>
    let thoughtOverview: Bool

    init?(_ question: String) {
        let text = question.lowercased().trimmingCharacters(in: .whitespacesAndNewlines)
        guard !text.isEmpty, text.unicodeScalars.count <= 2000, SwingSuggestion.allowsPersonalCue(text),
              !Self.matches(#"\b(?:how many|average|shaft flex|fitting|which club|leaderboard|review my round|forecast|wind|tee time|where did i leave|pain|injury|injured)\b|多少推|平均|球具|[风風]速|球[场場]攻略|受[伤傷]|疼痛"#, text)
        else { return nil }
        let tags = SwingSuggestion.tags(in: text)
        shots = tags.filter(\.isShot)
        technique = tags.subtracting(shots)
        specifics = Self.subjects(in: text)
        thoughtOverview = Self.matches(#"^(?:what are |show |remind me of )?(?:my )?(?:swing (?:thoughts?|cues?|notes?)|cues?)[?!.]*$|^(?:我的)?[挥揮][杆桿](?:想法|提示|[笔筆][记記])[？。]*$"#, text)
        let overview = thoughtOverview || Self.isOverview(text)
        guard overview || !tags.isEmpty || !specifics.isEmpty else { return nil }
        guard overview || !specifics.isEmpty || SwingSuggestion.isCueQuestion(text) ||
                Self.matches(#"\b(?:coach|lessons?|set[ -]?up|stance|posture|alignment|takeaway|finish|contact|balance|ball position|shoulders?)\b|教[练練]|[课課]程|站姿|球位|收[杆桿]"#, text)
        else { return nil }
    }

    func best(in notes: [SwingThought], lesson: Bool) -> SwingThought? {
        if lesson && thoughtOverview { return nil }
        var best: SwingThought?
        var bestScore = 0
        for note in notes where note.remembered {
            let topics = lesson ? note.tags : note.draft.topics
            let clubs = topics.filter(\.isShot)
            let matchingShots = shots.intersection(clubs)
            let matchingTechnique = technique.intersection(topics)
            // A shared club alone is not a match for a particular fault or technique.
            if !shots.isEmpty && matchingShots.isEmpty && (!clubs.isEmpty || (technique.isEmpty && specifics.isEmpty)) { continue }
            if !technique.isEmpty && matchingTechnique.isEmpty { continue }
            if !specifics.isEmpty {
                let context = lesson ? note.text : note.cue + "\n" + note.text
                guard specifics.isSubset(of: Self.subjects(in: context)) else { continue }
            }
            let score = 1 + 3 * matchingShots.count + 2 * matchingTechnique.count
            // Books are already ordered by lesson date or most recent thought edit.
            if score > bestScore { best = note; bestScore = score }
            if matchingShots == shots && matchingTechnique == technique { break }
        }
        return best
    }

    private static func matches(_ pattern: String, _ text: String) -> Bool {
        text.range(of: pattern, options: .regularExpression) != nil
    }

    private static func isOverview(_ text: String) -> Bool {
        let words = text.trimmingCharacters(in: .punctuationCharacters)
        return matches(#"^(?:what (?:was|is|were|are) |what['’]s |show |remind |review )?(?:me (?:of )?)?(?:my |the )?(?:latest |last |recent )?(?:swing )?(?:lessons?|coach(?:'s|’s)? (?:tips?|advice|notes?))$"#, words) ||
            matches(#"^what did (?:my coach (?:say|teach me)|i learn)(?: (?:in |at )?(?:my |the )?last (?:swing )?lesson)?$"#, words) ||
            matches(#"^what should i (?:(?:remember|focus on) (?:for|in) my swing|practi[cs]e for ten minutes)$"#, words) ||
            matches(#"^(?:我|我的)?(?:最近的?|上次的?)?[挥揮][杆桿][课課](?:程)?(?:[学學]了什[么麼])?$|^教[练練](?:教了我什[么麼]|[说說]了什[么麼])$"#, words)
    }

    // Narrow a broad automatic tag (e.g. Impact) to the actual problem being asked about.
    private static let subjects = [
        #"\b(?:slic(?:e[sd]?|ing)|banana ball)\b|右曲|右旋球"#,
        #"\bhook(?:ed|ing|s)?\b|左曲|左旋球"#,
        #"\bshank(?:ed|ing|s)?\b|打到[杆桿][颈頸]"#,
        #"\b(?:over the top|out(?:side)?[ -]to[ -]in)\b|由外[向到]内|由外[向到]內"#,
        #"\bearly extension\b|提前伸展|提前起身"#,
        #"\b(?:sway(?:ing)?|sliding)\b|[侧側]移"#,
        #"\b(?:chicken wing|flying elbow)\b|[鸡雞]翅"#,
        #"\b(?:fat|chunk(?:ed|ing|s)?)\b|打厚"#,
        #"\b(?:thin|topp(?:ed|ing))\b|打薄|打[顶頂]"#,
        #"\belbows?\b|肘"#,
        #"\bwrists?\b|手腕"#,
        #"\b(?:hips?|pelvis)\b|髋|髖|胯|骨盆"#,
        #"\b(?:swing|club|clubhead) path\b|[挥揮][杆桿][轨軌][迹跡]"#,
        #"\b(?:release|releasing)\b|[释釋]放"#,
        #"\b(?:shaft lean|forward press)\b|[杆桿]身前[倾傾]"#,
        #"\b(?:launch angle|trajectory|ball flight)\b|起[飞飛]角|弹道|彈道"#,
        #"\bdraw\b|小左曲"#,
        #"\bfade\b|小右曲"#,
        #"\btrail(?:ing)? (?:arm|elbow|wrist|leg|foot|hand|hip)\b"#,
        #"\blead(?:ing)? (?:arm|elbow|wrist|leg|foot|hand|hip)\b"#
    ].map { try! NSRegularExpression(pattern: $0, options: .caseInsensitive) }

    private static func subjects(in text: String) -> Set<Int> {
        let range = NSRange(text.startIndex..., in: text)
        return Set(subjects.indices.filter { subjects[$0].firstMatch(in: text, range: range) != nil })
    }
}
