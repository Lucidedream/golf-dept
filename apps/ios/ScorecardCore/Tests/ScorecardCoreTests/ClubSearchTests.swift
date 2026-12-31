import Foundation
import XCTest
@testable import ScorecardCore

final class ClubSearchTests: XCTestCase {
    func testMatchesOneRoundWithOnlyRelevantEnabledGolfers() {
        var round = GolfRound(courseName: "Côte Links", dateYmd: GolfDateCodec.parse("2026-09-08")!)
        round.players[0] = GolfPlayer(name: "Renée", tee: "Blue")
        round.players[1] = GolfPlayer(name: "Inactive")
        round.players[3] = GolfPlayer(name: "José", tee: "Gold")
        let entry = ArchivedRoundEntry(filename: "round.json", round: round)
        let search = ClubSearch(courses: [], bellwick: nil, archived: [entry]) { _ in "2026年9月8日" }
        for query in ["COTE", "2026-09", "9月8日", "  "] {
            XCTAssertEqual(search.results(for: query).rounds.map(\.slots), [[0, 3]])
        }
        XCTAssertEqual(search.results(for: " jose  GOLD côte ").rounds.map(\.slots), [[3]])
        XCTAssertEqual(search.results(for: "renee").rounds.map(\.slots), [[0]])
        XCTAssertTrue(search.results(for: "jose blue").rounds.isEmpty)
        XCTAssertTrue(search.results(for: "Inactive").rounds.isEmpty)
    }

    func testSavedBuiltInAndEstateCoursesAndRecentOrder() {
        let builtIn = GolfBuiltInCourses.all[0]
        var saved = builtIn
        saved.name = "Café Hills"
        saved.tees = [GolfCourseTee(name: "Élite")]
        var estate = builtIn
        estate.name = "Bellwick Golf Club"
        let courses = [saved, builtIn, estate]
        let empty = ClubSearch(courses: courses, bellwick: estate, archived: []) { _ in "" }
        XCTAssertEqual(empty.results(for: "").courses, courses)
        XCTAssertEqual(empty.results(for: "cafe ELITE").courses, [saved])
        XCTAssertEqual(empty.results(for: "bellwick").courses, [estate])
        XCTAssertTrue(empty.results(for: "No such course").courses.isEmpty)
        let entries = [estate, estate, saved].enumerated().map { index, course in
            let round = GolfRules.makeRound(course: course, frontNineIndex: 0, backNineIndex: 1,
                                            playerConfigs: [("Alex", course.defaultTeeName)], dateYmd: 0)
            return ArchivedRoundEntry(filename: "\(index).json", round: round)
        }
        let recent = ClubSearch(courses: courses, bellwick: nil, archived: entries) { _ in "" }
        XCTAssertEqual(recent.results(for: "").courses, [estate, saved])
        XCTAssertEqual(recent.results(for: "").rounds.map(\.entry), entries)
    }

    func testLocalAndSyncedArchivesKeepTheirRealSlots() throws {
        let root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: root) }
        let store = GolfLocalStore(rootURL: root)
        let course = GolfBuiltInCourses.all[0]
        var round = GolfRules.makeRound(course: course, frontNineIndex: 0, backNineIndex: 1,
                                        playerConfigs: [("Alex", "Blue")], dateYmd: GolfDateCodec.today())
        let phone = try store.archiveRound(round)
        round.players.swapAt(0, 3)
        round.currentPlayer = 3
        let x4 = try store.syncFromQR(GolfQrCodec.encodeFormat2(round), themeID: "augusta").entry
        let search = ClubSearch(courses: store.listCourses(), bellwick: nil, archived: store.listArchivedRounds()) { _ in "" }
        let hits = search.results(for: "alex").rounds
        XCTAssertEqual(Dictionary(uniqueKeysWithValues: hits.map { ($0.id, $0.slots) }), [phone.id: [0], x4.id: [3]])
    }
}
