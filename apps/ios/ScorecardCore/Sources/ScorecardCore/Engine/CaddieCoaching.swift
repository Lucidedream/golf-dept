import Foundation

private func coachingDay(_ date: Date) -> UInt16 {
    GolfDateCodec.today(calendar: Calendar(identifier: .gregorian), now: date)
}

public struct CoachingPlan: Identifiable, Codable, Equatable, Sendable {
    public enum Focus: String, Codable, CaseIterable, Sendable {
        case putting, accuracy, approach, scoring
    }
    public enum Status: String, Codable, CaseIterable, Sendable {
        case active, paused, completed
    }
    public struct Practice: Identifiable, Codable, Equatable, Sendable {
        public let id: UUID
        public let date: Date
        public let minutes: Int
        public let reflection: String
        fileprivate let localDay: UInt16?
    }
    public let id: UUID
    public let created: Date
    fileprivate let createdDay: UInt16?
    public let caddie: Caddie?
    public let sourceTurn: UUID?
    public private(set) var title: String
    public private(set) var recommendation: String
    public private(set) var focus: Focus
    public private(set) var targetSessions: Int
    public private(set) var status: Status
    public private(set) var practice: [Practice] = []
    public private(set) var reflection = ""

    public init(title: String, recommendation: String = "", focus: Focus = .scoring,
                targetSessions: Int = 3, caddie: Caddie? = nil, sourceTurn: UUID? = nil,
                now: Date = .now) {
        id = UUID()
        created = now
        createdDay = coachingDay(now)
        self.caddie = caddie
        self.sourceTurn = sourceTurn
        self.title = String(title.trimmingCharacters(in: .whitespacesAndNewlines).prefix(120))
        self.recommendation = String(recommendation.prefix(12000))
        self.focus = focus
        self.targetSessions = min(100, max(1, targetSessions))
        status = .active
    }

    public mutating func edit(title: String, recommendation: String, focus: Focus,
                              targetSessions: Int, status: Status, reflection: String) {
        let title = title.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !title.isEmpty else { return }
        self.title = String(title.prefix(120))
        self.recommendation = String(recommendation.prefix(12000))
        self.focus = focus
        self.targetSessions = min(100, max(1, targetSessions))
        self.status = status
        self.reflection = String(reflection.prefix(2000))
    }

    @discardableResult
    public mutating func recordPractice(minutes: Int, reflection: String = "", now: Date = .now) -> Bool {
        guard status == .active, (1...600).contains(minutes), now >= created, practice.count < 1000 else { return false }
        practice.append(Practice(id: UUID(), date: now, minutes: minutes,
                                 reflection: String(reflection.prefix(2000)), localDay: coachingDay(now)))
        return true
    }

    @discardableResult
    public mutating func editPractice(_ id: UUID, minutes: Int, reflection: String) -> Bool {
        guard (1...600).contains(minutes), let index = practice.firstIndex(where: { $0.id == id }) else { return false }
        let old = practice[index]
        practice[index] = Practice(id: id, date: old.date, minutes: minutes,
                                   reflection: String(reflection.prefix(2000)), localDay: old.localDay)
        return true
    }

    public mutating func removePractice(_ id: UUID) {
        practice.removeAll { $0.id == id }
    }

    public static func starter(focus: Focus, title: String, steps: String, now: Date = .now) -> CoachingPlan {
        CoachingPlan(title: title, recommendation: steps, focus: focus, targetSessions: 3, now: now)
    }
}

/// Exact golfer identity follows the score archive. Guest is a distinct, non-name key.
public struct CaddieCoachingStore: Sendable {
    private struct Archive: Codable, Sendable {
        var version = 1
        var plans: [String: [CoachingPlan]] = [:]
        var dismissed: [String: Set<String>] = [:]
    }
    public enum Failure: Error { case invalidArchive, invalidPlan }
    private let file: URL
    private var archive = Archive()
    private var loaded = false
    public private(set) var revision = UUID()

    public init(directory: URL) {
        file = directory.appendingPathComponent("caddie-coaching-v1.json")
    }

    public mutating func load() throws {
        guard !loaded else { return }
        if FileManager.default.fileExists(atPath: file.path) {
            try protect()
            let value = try JSONDecoder().decode(Archive.self, from: Data(contentsOf: file))
            guard value.version == 1,
                  value.plans.values.allSatisfy({ plans in
                      plans.count <= 100 && Set(plans.map(\.id)).count == plans.count && plans.allSatisfy {
                          !$0.title.isEmpty && $0.title.count <= 120 && $0.recommendation.count <= 12000 &&
                          (1...100).contains($0.targetSessions) && $0.practice.count <= 1000 &&
                          Set($0.practice.map(\.id)).count == $0.practice.count &&
                          $0.reflection.count <= 2000 && $0.practice.allSatisfy {
                              (1...600).contains($0.minutes) && $0.reflection.count <= 2000
                          }
                      }
                  }) else { throw Failure.invalidArchive }
            archive = value
        }
        loaded = true
    }

    public func plans(for golfer: String?) -> [CoachingPlan] {
        archive.plans[Self.key(golfer)] ?? []
    }

    public var namedGolfers: [String] {
        archive.plans.compactMap { key, plans in
            key.hasPrefix("named:") && !plans.isEmpty ? String(key.dropFirst(6)) : nil
        }
    }

    public mutating func save(_ plan: CoachingPlan, for golfer: String?) throws {
        try load()
        guard !plan.title.isEmpty else { throw Failure.invalidPlan }
        var next = archive
        let key = Self.key(golfer)
        // A plan cannot be moved into another golfer's profile by editing its identity.
        guard !archive.plans.contains(where: { $0.key != key && $0.value.contains { $0.id == plan.id } })
        else { throw Failure.invalidPlan }
        var plans = next.plans[key] ?? []
        if let index = plans.firstIndex(where: { $0.id == plan.id }) {
            plans[index] = plan
        } else {
            guard plans.count < 100 else { throw Failure.invalidPlan }
            plans.append(plan)
        }
        next.plans[key] = plans
        try write(next)
    }

    public mutating func remove(_ id: UUID, for golfer: String?) throws {
        try load()
        var next = archive
        next.plans[Self.key(golfer)]?.removeAll { $0.id == id }
        next.dismissed[Self.key(golfer)] = next.dismissed[Self.key(golfer)]?.filter {
            !$0.hasPrefix(id.uuidString + ":")
        }
        try write(next)
    }

    public mutating func recordPractice(planID: UUID, for golfer: String?, minutes: Int = 10,
                                       reflection: String = "", now: Date = .now) throws {
        try load()
        guard var plan = plans(for: golfer).first(where: { $0.id == planID }),
              plan.recordPractice(minutes: minutes, reflection: reflection, now: now) else {
            throw Failure.invalidPlan
        }
        try save(plan, for: golfer)
    }

    public mutating func dismiss(_ prompt: CoachingPrompt, for golfer: String?) throws {
        try load()
        guard plans(for: golfer).contains(where: { $0.id == prompt.planID }) else { return }
        var next = archive
        var values = next.dismissed[Self.key(golfer)] ?? []
        values.insert(prompt.id)
        next.dismissed[Self.key(golfer)] = values
        try write(next)
    }

    public func prompt(for golfer: String?, moment: CoachingPrompt.Moment,
                       reviewedDay: UInt16? = nil, now: Date = .now) -> CoachingPrompt? {
        for plan in plans(for: golfer).reversed() where plan.status == .active {
            let prompt = CoachingPrompt(plan: plan, moment: moment)
            guard !(archive.dismissed[Self.key(golfer)] ?? []).contains(prompt.id) else { continue }
            let reference = plan.practice.last?.date ?? plan.created
            guard reference <= now else { continue }
            switch moment {
            case .afterRound:
                guard let practice = plan.practice.last, let reviewedDay,
                      GolfDateCodec.decode(reviewedDay) != nil, reviewedDay <= coachingDay(now),
                      reviewedDay > (practice.localDay ?? coachingDay(practice.date)) else { continue }
            case .betweenRounds:
                guard now.timeIntervalSince(reference) >= 3 * 86400 else { continue }
            case .beforeRound: break
            }
            return prompt
        }
        return nil
    }

    private static func key(_ golfer: String?) -> String { golfer.map { "named:" + $0 } ?? "guest" }

    private func protect() throws {
        var url = file
        var values = URLResourceValues()
        values.isExcludedFromBackup = true
        try url.setResourceValues(values)
        var attributes: [FileAttributeKey: Any] = [.posixPermissions: 0o600]
        #if os(iOS)
        attributes[.protectionKey] = FileProtectionType.complete
        #endif
        try FileManager.default.setAttributes(attributes, ofItemAtPath: file.path)
    }

    private mutating func write(_ value: Archive) throws {
        try FileManager.default.createDirectory(at: file.deletingLastPathComponent(), withIntermediateDirectories: true)
        let data = try JSONEncoder().encode(value)
        #if os(iOS)
        try data.write(to: file, options: [.atomic, .completeFileProtection])
        #else
        try data.write(to: file, options: .atomic)
        #endif
        try protect()
        archive = value
        revision = UUID()
    }
}

public struct CoachingPrompt: Identifiable, Sendable {
    public enum Moment: String, Sendable { case beforeRound, afterRound, betweenRounds }
    public let planID: UUID
    public let moment: Moment
    public let id: String

    public init(plan: CoachingPlan, moment: Moment) {
        planID = plan.id
        self.moment = moment
        // Dismissed prompts return only after a new, explicit practice entry.
        id = "\(plan.id.uuidString):\(moment.rawValue):\(plan.practice.last?.id.uuidString ?? "new")"
    }
}

/// Rebuilt, never persisted: edits/deletions to scorecards immediately change the evidence.
public struct CoachingEvidence: Sendable {
    public struct Window: Sendable {
        public let holes: Int
        public let puttingHoles: Int
        public let putts: Int
        public let penalties: Int
        public let fairwaysHit: Int
        public let fairwaysAnswered: Int
        public let greensHit: Int
        public let greensEligible: Int
        public let cards: Int
        public let complete9: Int
        public let complete18: Int
        public let average9: Double?
        public let average18: Double?

        init(totals: GolfPerformanceProfile.Totals, scores9: GolfPerformanceProfile.ScoreStatistics,
             scores18: GolfPerformanceProfile.ScoreStatistics) {
            holes = totals.holes
            puttingHoles = totals.zoneHoles
            putts = totals.zonePutts
            penalties = totals.penaltyStrokes
            fairwaysHit = totals.firHit
            fairwaysAnswered = totals.firAnswered
            greensHit = totals.girHit
            greensEligible = totals.girEligible
            cards = totals.cards
            complete9 = scores9.count
            complete18 = scores18.count
            average9 = scores9.average
            average18 = scores18.average
        }
    }
    public let before: Window
    public let after: Window

    public init(plan: CoachingPlan, golfer: String?, history: PlayerHistoryGroup?, now: Date = .now) {
        self.init(plan: plan, golfer: golfer, profile: history.map(GolfPerformanceProfile.init(history:)), now: now)
    }

    public init(plan: CoachingPlan, golfer: String?, profile: GolfPerformanceProfile?, now: Date = .now) {
        let day = plan.createdDay ?? coachingDay(plan.created)
        let today = coachingDay(now)
        let selected = profile.flatMap { $0.courseHistory.golfer == golfer ? $0 : nil } ??
            GolfPerformanceProfile(history: PlayerHistoryGroup(name: "", rounds: []))
        before = selected.coachingWindow(before: true, day: day, today: today)
        after = selected.coachingWindow(before: false, day: day, today: today)
    }
}

/// Only normalized counts and enum values can enter the Phase 7 interface.
public struct CoachingProgress: Sendable {
    public let facts: [String]
    public static let planLimit = 10

    public init(plans: [CoachingPlan], evidence: [UUID: CoachingEvidence] = [:]) {
        func average(_ number: Double?) -> String {
            number.map { String(format: "%.1f", locale: Locale(identifier: "en_US_POSIX"), $0) } ?? "unavailable"
        }
        facts = plans.suffix(Self.planLimit).reversed().map { plan in
            var value = "Focus=\(plan.focus.rawValue); status=\(plan.status.rawValue); " +
                "practice sessions=\(plan.practice.count)/\(plan.targetSessions); " +
                "practice minutes=\(plan.practice.reduce(0) { $0 + $1.minutes })."
            if let item = evidence[plan.id] {
                for (label, window) in [("Before", item.before), ("After", item.after)] {
                    value += " \(label) plan: \(window.cards) cards, \(window.holes) scored holes; " +
                        "putts \(window.putts)/\(window.puttingHoles) valid positive-putt holes; " +
                        "penalties \(window.penalties); FIR \(window.fairwaysHit)/\(window.fairwaysAnswered) answered; " +
                        "derived GIR \(window.greensHit)/\(window.greensEligible) eligible; " +
                        "complete gross 9-hole n=\(window.complete9) avg \(average(window.average9)), " +
                        "18-hole n=\(window.complete18) avg \(average(window.average18))."
                }
            }
            return value
        } + (plans.isEmpty ? [] : [
            "Newest \(min(Self.planLimit, plans.count)) of \(plans.count) plans. Observations only, not proof practice caused a change. Plan-day, undated and future cards excluded. Partial cards contribute entered-hole measures only. Zero denominators mean unavailable. No course adjustment; small samples are not trends."
        ])
    }
}
