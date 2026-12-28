import Foundation
import XCTest
@testable import ScorecardCore

final class AlmanacTests: XCTestCase {
    func testCountryClubRoutingMatchesThePlayableCard() throws {
        let ios = URL(fileURLWithPath: #filePath).deletingLastPathComponent().deletingLastPathComponent()
            .deletingLastPathComponent().deletingLastPathComponent()
        let file = ios.appendingPathComponent("ScorecardApp/Resources/Assets.xcassets/CountryClub.dataset/CountryClub.json")
        let club = try XCTUnwrap(CountryClub(data: Data(contentsOf: file)))
        XCTAssertEqual(club.course.nines.map(\.totalPar), [36, 36])
        XCTAssertEqual(club.course.tees.first?.yards.map { $0.reduce(0, +) }, [3360, 3520])
        let round = GolfRules.makeRound(course: club.course, frontNineIndex: 1, backNineIndex: nil,
                                        playerConfigs: [("Alex", "Club")])
        XCTAssertEqual(round.courseName, "Bellwick Golf Club")
        XCTAssertEqual(round.courseHoleNumber(for: 7), 17)
        XCTAssertEqual(round.par[7], 3)
        XCTAssertEqual(round.players[0].yards[7], 150)
        XCTAssertEqual(round.players[0].yards, club.holes.suffix(9).map(\.yards))
        XCTAssertEqual(round.par, club.holes.suffix(9).map(\.par))
        XCTAssertNil(CountryClub(data: Data("[]".utf8)))
    }

    func testCountryClubGuidesMatchTheRoutingAndSeasonalAssets() throws {
        let ios = URL(fileURLWithPath: #filePath).deletingLastPathComponent().deletingLastPathComponent()
            .deletingLastPathComponent().deletingLastPathComponent()
        let catalog = ios.appendingPathComponent("ScorecardApp/Resources/Assets.xcassets")
        let data = try Data(contentsOf: catalog.appendingPathComponent("CountryClub.dataset/CountryClub.json"))
        let club = try XCTUnwrap(CountryClub(data: data))
        for (index, hole) in club.holes.enumerated() {
            let direct = hypot(Double(hole.x - hole.pinX), Double(hole.y - hole.pinY))
            XCTAssertLessThanOrEqual(direct, Double(hole.yards) + 1)
            XCTAssertGreaterThan(direct, Double(hole.yards) * 0.85)
            XCTAssertTrue((1...hole.green.depth).contains(hole.green.pinIn))
            for season in ["Spring", "Summer", "Autumn", "Winter"] {
                for kind in ["Guide", "Green"] {
                    let name = "Club" + kind + String(format: "%02d", index + 1) + season
                    XCTAssertTrue(FileManager.default.fileExists(atPath: catalog.appendingPathComponent(
                        "\(name).imageset/\(name).png").path), name)
                }
            }
        }
        XCTAssertEqual(club.holes[16].carries.map(\.yards), [128, 141])
    }

    func testAutomaticChangesAtLocalGregorianMonthAndYearBoundaries() throws {
        let iso = ISO8601DateFormatter()
        let east = try XCTUnwrap(TimeZone(secondsFromGMT: 8 * 3600))
        let west = try XCTUnwrap(TimeZone(secondsFromGMT: -8 * 3600))
        let april = try XCTUnwrap(iso.date(from: "2027-03-31T16:00:00Z"))
        XCTAssertEqual(ClubAlmanac(on: april.addingTimeInterval(-1), timeZone: east).current, .clover)
        XCTAssertEqual(ClubAlmanac(on: april, timeZone: east).current, .augusta)
        XCTAssertEqual(ClubAlmanac(on: april, timeZone: west).current, .clover)
        let newYear = try XCTUnwrap(iso.date(from: "2026-12-31T16:00:00Z"))
        XCTAssertEqual(ClubAlmanac(on: newYear, timeZone: west).current, .christmas)
        let january = ClubAlmanac(on: newYear, timeZone: east)
        XCTAssertEqual(january.year, 2027)
        XCTAssertEqual(january.current, .frost)
    }

    func testMovedFinalSwapsTheMonthButNotTheTournamentWeek() throws {
        let usual = ClubAlmanac.themes(in: 2027)
        XCTAssertEqual(usual, [.frost, .heart, .clover, .augusta, .pgaChampionship, .usOpen,
                               .theOpen, .summer, .club, .spooky, .harvest, .christmas])
        let moved = ClubAlmanac.themes(in: 2028)
        XCTAssertEqual(moved[6], .summer)
        XCTAssertEqual(moved[7], .theOpen)
        XCTAssertEqual(GolfMajor.week(containing: try XCTUnwrap(GolfDateCodec.parse("2028-07-31"))), .theOpen)
        XCTAssertEqual(ClubAlmanac.themes(in: 2020)[10], .augusta)
        for year in [2016, 2018, 2020, 2028, 2029] {
            XCTAssertEqual(Set(ClubAlmanac.themes(in: year)), Set(usual))
        }
    }

    func testOpeningWeatherFollowsLocalSeasonOrSelectedPreviewAcrossOpenWeek() throws {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = .gmt
        for month in 1...12 {
            let day = try XCTUnwrap(calendar.date(from: DateComponents(year: 2028, month: month, day: 1)))
            let almanac = ClubAlmanac(on: day, timeZone: .gmt)
            for selection in [nil, ClubTheme.warmHeritage, .monochrome] {
                XCTAssertEqual(almanac.openingSeason(for: selection), almanac.current)
            }
            for preview in almanac.themes {
                XCTAssertEqual(almanac.openingSeason(for: preview), preview)
            }
        }
        let boundary = try XCTUnwrap(ISO8601DateFormatter().date(from: "2028-07-27T00:00:00Z"))
        let lastSummerDay = ClubAlmanac(on: boundary.addingTimeInterval(-1), timeZone: .gmt)
        let openWeek = ClubAlmanac(on: boundary, timeZone: .gmt)
        XCTAssertEqual(lastSummerDay.openingSeason(for: nil), .summer)
        XCTAssertEqual(openWeek.current, .summer)
        XCTAssertEqual(openWeek.openingSeason(for: nil), .theOpen)
        XCTAssertEqual(openWeek.openingSeason(for: .summer), .summer)
    }

    func testBothPosterSetsHaveMatchingFlagData() throws {
        struct Atlas: Decodable {
            struct Flag: Decodable { let width: Double }
            let posters: [String: [Flag]]
        }

        let root = URL(fileURLWithPath: #filePath).deletingLastPathComponent()
            .appendingPathComponent("../../../../../").standardizedFileURL
        let app = root.appendingPathComponent("apps/ios/ScorecardApp/Resources/Assets.xcassets")
        let shared = root.appendingPathComponent("shared/artwork/Golf.xcassets")
        let sets = [("FlagPositions", ClubTheme.allCases.flatMap(\.classicPosters)),
                    ("ParFlagPositions", ClubTheme.allCases.flatMap(\.posters))]
        for (flags, inventory) in sets {
            let data = try Data(contentsOf: app.appendingPathComponent("\(flags).dataset/\(flags).json"))
            let atlas = try JSONDecoder().decode(Atlas.self, from: data)
            XCTAssertEqual(inventory.count, 39)
            XCTAssertEqual(Set(inventory).count, inventory.count)
            XCTAssertEqual(Set(inventory), Set(atlas.posters.keys))
            for name in inventory {
                let path = "\(name).imageset/\(name).jpg"
                XCTAssertTrue([app, shared].contains { FileManager.default.fileExists(atPath: $0.appendingPathComponent(path).path) }, name)
                XCTAssertTrue(atlas.posters[name]?.contains { $0.width > 0 } == true, name)
            }
        }
        XCTAssertTrue(ClubTheme.warmHeritage.posters.isEmpty && ClubTheme.monochrome.posters.isEmpty)
    }

    func testVintagePostersKeepDeckSlotsAndOnlyShareOriginalClubhouses() throws {
        let classic = ["FrostPoster3", "HeartPoster3", "CloverPoster2", "MastersPoster2",
                       "PgaPoster2", "UsPoster2", "LinksPoster", "SummerPoster3", "ClubPoster",
                       "SpookyPoster3", "HarvestPoster3", "ChristmasPoster"]
        let themes = ClubAlmanac.themes(in: 2027)
        XCTAssertEqual(themes.flatMap(\.classicPosters).filter { ClubAlmanac.clubhouse(in: $0) != nil }, classic)
        var venues = [String]()
        var scenes = [String]()
        for (theme, anchor) in zip(themes, classic) {
            let first = anchor.prefix { !$0.isNumber }
            let count = theme == .theOpen ? 1 : (theme.major == nil ? 4 : 2)
            let originals = (1...count).map { String(first) + ($0 == 1 ? "" : String($0)) }
            XCTAssertEqual(theme.classicPosters, originals)
            XCTAssertEqual(theme.posters, originals.map { "Par" + $0 })
            for id in theme.posters {
                let club = try XCTUnwrap(ClubAlmanac.clubhouse(in: id), id)
                if id == "Par" + anchor {
                    XCTAssertEqual(club, ClubAlmanac.clubhouse(in: anchor))
                }
                switch club {
                case let .venue(name, location):
                    XCTAssertFalse(name.isEmpty || location.isEmpty, id)
                    venues.append(name)
                case let .countryClub(scene):
                    XCTAssertEqual(club.name, "Bellwick Golf Club")
                    XCTAssertFalse(scene.isEmpty, id)
                    scenes.append(scene)
                }
            }
        }
        XCTAssertEqual(venues.count, 18)
        XCTAssertEqual(Set(venues).count, 17)
        XCTAssertEqual(scenes.count, 21)
        XCTAssertEqual(Set(scenes).count, 21)
        XCTAssertNil(ClubAlmanac.clubhouse(in: "ParLinksPoster2"))
    }

    func testCaptionsFollowTheIllustrationNotTheHostOrMonth() {
        let augusta = ClubAlmanac.Clubhouse.venue(name: "Augusta National Golf Club", location: "Augusta, Georgia")
        XCTAssertEqual(ClubTheme.augusta.posters.compactMap(ClubAlmanac.clubhouse(in:)), [augusta, augusta])
        XCTAssertEqual(ClubTheme.pgaChampionship.posters.compactMap(ClubAlmanac.clubhouse(in:)), [
            .venue(name: "Fields Ranch at PGA Frisco", location: "Frisco, Texas"),
            .venue(name: "Whistling Straits", location: "Haven, Wisconsin")
        ])
        XCTAssertEqual(ClubTheme.usOpen.posters.compactMap(ClubAlmanac.clubhouse(in:)), [
            .venue(name: "The Lodge at Pebble Beach", location: "Pebble Beach, California"),
            .venue(name: "Oakmont Country Club", location: "Oakmont, Pennsylvania")
        ])
        let moved = ClubAlmanac.themes(in: 2028)
        XCTAssertEqual(moved[6].posters.compactMap(ClubAlmanac.clubhouse(in:)), [
            .countryClub(scene: "Summer terrace"),
            .venue(name: "Harbour Town Golf Links", location: "Hilton Head Island, South Carolina"),
            .venue(name: "Dubai Creek Golf & Yacht Club", location: "Dubai, United Arab Emirates"),
            .countryClub(scene: "Island dusk")
        ])
        XCTAssertEqual(moved[7].posters.compactMap(ClubAlmanac.clubhouse(in:)), [
            .venue(name: "The Royal and Ancient Golf Club of St Andrews", location: "St Andrews, Scotland")
        ])
    }

    func testWardrobeDerivesOneStampPerPlayerMonthFromArchivedScores() throws {
        let tmp = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: tmp) }
        let store = GolfLocalStore(rootURL: tmp)
        let today = try XCTUnwrap(GolfDateCodec.parse("2028-08-01"))
        func archive(_ year: Int, _ month: Int, _ day: Int = 1, theme: String? = nil) throws {
            let date = try XCTUnwrap(GolfDateCodec.encode(year: year, month: month, day: day))
            var round = GolfRules.makeRound(course: GolfBuiltInCourses.all[0], frontNineIndex: 0,
                                             backNineIndex: month.isMultiple(of: 2) ? 1 : nil,
                                             playerConfigs: [("A", "Blue"), ("B", "White")], dateYmd: date)
            for hole in 0..<round.holeCount {
                GolfRules.seedHoleAtPar(&round.players[0].score, hole: hole, par: round.par[hole])
                if month == 7 || hole != 4 {
                    GolfRules.seedHoleAtPar(&round.players[1].score, hole: hole, par: round.par[hole])
                }
            }
            try store.archiveRound(round, themeID: theme)
        }
        for month in 1...12 { try archive(2027, month) }
        try archive(2028, 7, 30)
        try archive(2028, 7, 31, theme: "christmas")
        try archive(2028, 8, theme: "frost")
        try archive(2028, 9)
        try archive(2029, 7)
        let groups = store.playerHistoryGroups()
        let a = ParWardrobe(player: groups.first { $0.name == "A" }, through: today)
        let b = ParWardrobe(player: groups.first { $0.name == "B" }, through: today)
        XCTAssertEqual(a.years, [2027, 2028])
        XCTAssertTrue(a.hasGrandSlam(in: 2027))
        XCTAssertFalse(b.hasGrandSlam(in: 2027))
        XCTAssertEqual(b.earned(in: 2027), [7])
        XCTAssertEqual(a.earned(in: 2028), [7, 8])
        XCTAssertEqual(b.earned(in: 2028), [7])
        XCTAssertTrue(b.earned(in: 2029).isEmpty)
        XCTAssertEqual(store.listArchivedRounds().first { $0.round.dateYmd == today }?.edition?.themeID, "frost")
    }
}
