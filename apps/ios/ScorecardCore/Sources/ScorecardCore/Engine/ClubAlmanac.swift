import Foundation

public enum ClubTheme: String, CaseIterable, Sendable {
    case warmHeritage, monochrome
    case frost, heart, clover, augusta, pgaChampionship, usOpen, theOpen
    case summer, club, spooky, harvest, christmas

    public static func forMajor(_ major: GolfMajor) -> Self {
        switch major {
        case .masters: .augusta
        case .pgaChampionship: .pgaChampionship
        case .usOpen: .usOpen
        case .theOpen: .theOpen
        }
    }

    public var major: GolfMajor? {
        switch self {
        case .augusta: .masters
        case .pgaChampionship: .pgaChampionship
        case .usOpen: .usOpen
        case .theOpen: .theOpen
        default: nil
        }
    }

    public var artwork: String? {
        switch self {
        case .warmHeritage, .monochrome: nil
        case .augusta: "Masters"
        case .pgaChampionship: "Pga"
        case .usOpen: "Us"
        case .theOpen: "Links"
        default: rawValue.capitalized
        }
    }

    public var appIconName: String? { artwork.map { $0 + "Icon" } }

    /// The Par family prints on Home and in Travel Posters. Return `classicPosters` to go back to the originals.
    public var posters: [String] { classicPosters.map { Self.parPrefix + $0 } }

    public static let parPrefix = "Par"

    /// The original grained travel prints. Every one has a Par family counterpart.
    public var classicPosters: [String] {
        guard let artwork else { return [] }
        let first = artwork + "Poster"
        if self == .theOpen { return [first] }
        if major != nil { return [first, first + "2"] }
        return [first, first + "2", first + "3", first + "4"]
    }
}

public struct ClubAlmanac: Sendable {
    public let year: Int
    public let month: Int
    public let themes: [ClubTheme]
    private let openWeek: Bool
    public var current: ClubTheme { themes[month - 1] }

    public func openingSeason(for selection: ClubTheme?) -> ClubTheme {
        if let selection, selection.artwork != nil { return selection }
        // Open week can start in July even when the final Sunday moves to August.
        return openWeek ? .theOpen : current
    }

    public static var monthNames: [String] {
        var calendar = Calendar(identifier: .gregorian)
        calendar.locale = .current
        return calendar.standaloneMonthSymbols
    }

    // The illustrated clubhouse stays with its print, not the current tournament host.
    public static func clubhouse(in poster: String) -> (name: String, location: String)? {
        let prefix = ClubTheme.parPrefix
        return switch poster.hasPrefix(prefix) ? String(poster.dropFirst(prefix.count)) : poster {
        case "FrostPoster3": ("Baltusrol Golf Club", "Springfield, New Jersey")
        case "HeartPoster3": ("The Riviera Country Club", "Pacific Palisades, California")
        case "CloverPoster2": ("Royal County Down Golf Club", "Newcastle, Northern Ireland")
        case "MastersPoster2": ("Augusta National Golf Club", "Augusta, Georgia")
        case "PgaPoster2": ("Whistling Straits", "Haven, Wisconsin")
        case "UsPoster2": ("Oakmont Country Club", "Oakmont, Pennsylvania")
        case "LinksPoster": ("The Royal and Ancient Golf Club of St Andrews", "St Andrews, Scotland")
        case "SummerPoster3": ("Dubai Creek Golf & Yacht Club", "Dubai, United Arab Emirates")
        case "ClubPoster": ("Shinnecock Hills Golf Club", "Southampton, New York")
        case "SpookyPoster3": ("Medinah Country Club", "Medinah, Illinois")
        case "HarvestPoster3": ("Merion Golf Club (East)", "Ardmore, Pennsylvania")
        case "ChristmasPoster": ("Winged Foot Golf Club", "Mamaroneck, New York")
        default: nil
        }
    }

    public init(on date: Date, timeZone: TimeZone = .current) {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = timeZone
        year = calendar.component(.year, from: date)
        month = calendar.component(.month, from: date)
        themes = Self.themes(in: year)
        openWeek = GolfMajor.theOpen.currentOrNext(on: date, timeZone: timeZone)?.status.isTournamentWeek == true
    }

    public static func themes(in year: Int) -> [ClubTheme] {
        var themes: [ClubTheme] = [.frost, .heart, .clover, .augusta, .pgaChampionship, .usOpen,
                                   .theOpen, .summer, .club, .spooky, .harvest, .christmas]
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = .gmt
        for major in GolfMajor.allCases {
            guard let final = major.finalRound(year: year, calendar: calendar),
                  let usual = themes.firstIndex(of: .forMajor(major)) else { continue }
            let scheduled = calendar.component(.month, from: final) - 1
            // A historical two-major month keeps its regular host. Never lose an outfit.
            if themes[scheduled].major == nil { themes.swapAt(usual, scheduled) }
        }
        return themes
    }
}

public struct ParWardrobe: Sendable {
    private var months: [Int: Set<Int>] = [:]

    public init(player: PlayerHistoryGroup?, through today: UInt16) {
        for (entry, slot) in player?.rounds ?? [] {
            let round = entry.round
            guard round.dateYmd <= today, let day = GolfDateCodec.decode(round.dateYmd),
                  round.holeCount == 9 || round.holeCount == 18, round.enabledPlayerSlots.contains(slot),
                  GolfStats.thru(round, round.players[slot].score) == round.holeCount else { continue }
            months[day.year, default: []].insert(day.month)
        }
    }

    public var years: Set<Int> { Set(months.keys) }
    public func earned(in year: Int) -> Set<Int> { months[year] ?? [] }
    public func hasGrandSlam(in year: Int) -> Bool { earned(in: year).count == 12 }
}
