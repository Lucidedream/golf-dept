import Foundation
import XCTest
@testable import ScorecardCore

final class MonthlyParTests: XCTestCase {
    private let seed = "5E654B8B-A46C-4215-BDAA-917F85AB48CA"

    func testBalancedYearSurvivesRevisitsRelaunchAndInvalidState() throws {
        let name = UUID().uuidString
        let defaults = try XCTUnwrap(UserDefaults(suiteName: name))
        defer { defaults.removePersistentDomain(forName: name) }
        defaults.set(seed, forKey: MonthlyPar.seedKey)
        let rotation = MonthlyPar(defaults: defaults)
        let original = rotation.lineup(in: 2027)
        for year in 2000...2127 {
            let lineup = rotation.lineup(in: year)
            XCTAssertEqual(lineup.count, 12)
            for character in ParCharacter.allCases {
                XCTAssertEqual(lineup.filter { $0 == character }.count, 4)
            }
        }
        XCTAssertNotEqual(original, rotation.lineup(in: 2028))
        let reopened = MonthlyPar(defaults: try XCTUnwrap(UserDefaults(suiteName: name)))
        XCTAssertEqual(original, reopened.lineup(in: 2027))
        defaults.set("invalid", forKey: MonthlyPar.seedKey)
        let repaired = MonthlyPar(defaults: defaults)
        XCTAssertNotNil(defaults.string(forKey: MonthlyPar.seedKey).flatMap(UUID.init(uuidString:)))
        XCTAssertEqual(repaired.lineup(in: 2028), MonthlyPar(defaults: defaults).lineup(in: 2028))
    }

    func testManualMonthOverridesFixedParFourDateWithoutReshuffling() throws {
        let name = UUID().uuidString
        let defaults = try XCTUnwrap(UserDefaults(suiteName: name))
        defer { defaults.removePersistentDomain(forName: name) }
        defaults.set(seed, forKey: MonthlyPar.seedKey)
        let rotation = MonthlyPar(defaults: defaults)
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = .gmt
        for year in [2027, 2028] {
            let date = try XCTUnwrap(calendar.date(from: DateComponents(year: year, month: 9, day: 15)))
            let fixed = ClubAlmanac(on: date, timeZone: .gmt)
            XCTAssertEqual(rotation.character(in: fixed), .four)
            var counts: [ParCharacter: Int] = [:]
            for (index, theme) in fixed.themes.enumerated() {
                let month = try XCTUnwrap(calendar.date(from: DateComponents(year: year, month: index + 1, day: 1)))
                let expected = rotation.character(in: ClubAlmanac(on: month, timeZone: .gmt))
                let selected = rotation.character(in: fixed, theme: theme)
                XCTAssertEqual(selected, expected, "\(year) \(theme)")
                counts[selected, default: 0] += 1
            }
            XCTAssertEqual(counts, [.three: 4, .four: 4, .five: 4])
            XCTAssertEqual(rotation.character(in: fixed, theme: .summer), year == 2028 ? .three : .five)
            XCTAssertEqual(rotation.character(in: fixed, theme: .theOpen), year == 2028 ? .five : .four)
            XCTAssertEqual(rotation.character(in: fixed, theme: .warmHeritage), .four)
            XCTAssertEqual(rotation.character(in: fixed, theme: .monochrome), .four)
            XCTAssertEqual(rotation.character(in: fixed, theme: nil), .four)
        }
        XCTAssertEqual(defaults.string(forKey: MonthlyPar.seedKey), seed)
    }

    func testAutomaticUsesLocalMonthAtTimeZoneAndYearBoundaries() throws {
        let name = UUID().uuidString
        let defaults = try XCTUnwrap(UserDefaults(suiteName: name))
        defer { defaults.removePersistentDomain(forName: name) }
        defaults.set(seed, forKey: MonthlyPar.seedKey)
        let rotation = MonthlyPar(defaults: defaults)
        let east = try XCTUnwrap(TimeZone(secondsFromGMT: 8 * 3600))
        let west = try XCTUnwrap(TimeZone(secondsFromGMT: -8 * 3600))
        let midnight = try XCTUnwrap(ISO8601DateFormatter().date(from: "2028-07-31T16:00:00Z"))
        let july = rotation.character(in: ClubAlmanac(on: midnight, timeZone: west))
        let august = rotation.character(in: ClubAlmanac(on: midnight, timeZone: east))
        XCTAssertEqual(july, rotation.character(in: ClubAlmanac(on: midnight.addingTimeInterval(-1), timeZone: east)))
        XCTAssertEqual(august, rotation.character(in: ClubAlmanac(on: midnight.addingTimeInterval(20 * 86400), timeZone: east)))
        XCTAssertEqual(july, .three)
        XCTAssertEqual(august, .five)
        XCTAssertEqual(ClubAlmanac(on: midnight, timeZone: west).current.appIconName, "SummerIcon")
        XCTAssertEqual(ClubAlmanac(on: midnight, timeZone: east).current.appIconName, "LinksIcon")
        let january = try XCTUnwrap(ISO8601DateFormatter().date(from: "2028-12-31T16:00:00Z"))
        XCTAssertEqual(rotation.character(in: ClubAlmanac(on: january, timeZone: west)), .three)
        XCTAssertEqual(rotation.character(in: ClubAlmanac(on: january, timeZone: east)), .five)
    }

    func testAutomaticAndManualIconsAlwaysUseParThreeRegardlessOfMonthlyHomeCharacter() throws {
        let name = UUID().uuidString
        let defaults = try XCTUnwrap(UserDefaults(suiteName: name))
        defer { defaults.removePersistentDomain(forName: name) }
        defaults.set(seed, forKey: MonthlyPar.seedKey)
        let rotation = MonthlyPar(defaults: defaults)
        let icons: [ClubTheme: String] = [
            .frost: "FrostIcon", .heart: "HeartIcon", .clover: "CloverIcon",
            .augusta: "MastersIcon", .pgaChampionship: "PgaIcon", .usOpen: "UsIcon",
            .theOpen: "LinksIcon", .summer: "SummerIcon", .club: "ClubIcon",
            .spooky: "SpookyIcon", .harvest: "HarvestIcon", .christmas: "ChristmasIcon"
        ]
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = .gmt
        var characters = Set<ParCharacter>()
        for month in 1...12 {
            let date = try XCTUnwrap(calendar.date(from: DateComponents(year: 2028, month: month, day: 1)))
            let almanac = ClubAlmanac(on: date, timeZone: .gmt)
            characters.insert(rotation.character(in: almanac))
            XCTAssertEqual(almanac.current.appIconName, icons[almanac.current])
        }
        XCTAssertEqual(characters, [.three, .four, .five])
        for theme in ClubTheme.allCases {
            XCTAssertEqual(theme.appIconName, icons[theme])
        }
    }
}
