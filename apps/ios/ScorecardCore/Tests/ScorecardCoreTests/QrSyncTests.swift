import Foundation
import XCTest
@testable import ScorecardCore

final class QrSyncTests: XCTestCase {
    private func fixture(_ version: Int) throws -> String {
        struct Reference: Decodable { let link: String }
        let url = URL(fileURLWithPath: #filePath).deletingLastPathComponent()
            .appendingPathComponent("../../../../../shared/fixtures/qr/format\(version).json")
        return try JSONDecoder().decode(Reference.self, from: Data(contentsOf: url)).link
    }

    private func makeStore() -> GolfLocalStore {
        let root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        addTeardownBlock { try FileManager.default.removeItem(at: root) }
        return GolfLocalStore(rootURL: root)
    }

    func testFirmwareScansRoundTripWithoutTouchingLiveRoundOrFirmwareJSON() throws {
        let store = makeStore()
        let live = try GolfQrCodec.decode(linkOrFragment: fixture(1))
        try store.saveActiveRound(live)
        let activeData = try Data(contentsOf: store.activeRoundURL)

        for (version, holes, slots) in [(1, 9, [3]), (2, 18, [0, 1, 2, 3])] {
            let link = try fixture(version)
            var expected = try GolfQrCodec.decode(linkOrFragment: link)
            let result = try store.syncFromQR(link, themeID: "augusta")
            XCTAssertFalse(result.alreadySynced)
            let file = store.roundsDirectory.appendingPathComponent(result.entry.filename)
            XCTAssertEqual(try Data(contentsOf: file), try GolfJsonCodec.encodeRoundV6(expected))

            let reloaded = GolfLocalStore(rootURL: store.rootURL)
            let entry = try XCTUnwrap(reloaded.listArchivedRounds().first)
            expected.filename = entry.filename
            expected.id = entry.round.id
            XCTAssertEqual(entry.round, expected)
            XCTAssertEqual(entry.round.holeCount, holes)
            XCTAssertEqual(entry.round.enabledPlayerSlots, slots)
            XCTAssertEqual(reloaded.playerHistoryGroups(archived: [entry]).map { $0.rounds[0].slot }, slots)

            let fragment = try XCTUnwrap(link.split(separator: "#").last)
            let repeatScan = try reloaded.syncFromQR("  #\(fragment)\n", themeID: "theOpen")
            XCTAssertTrue(repeatScan.alreadySynced)
            XCTAssertEqual(repeatScan.entry.filename, entry.filename)
            XCTAssertEqual(repeatScan.entry.edition, entry.edition)
            XCTAssertEqual(entry.edition?.number, version)
            XCTAssertEqual(entry.edition?.themeID, "augusta")
        }
        XCTAssertEqual(store.listArchivedRounds().count, 2)
        XCTAssertEqual(try Data(contentsOf: store.activeRoundURL), activeData)
    }

    func testRescanKeepsLocalEditsButChangedX4ScoresGetAnotherCard() throws {
        let store = makeStore()
        let link = try fixture(2)
        let first = try store.syncFromQR(link, themeID: "augusta").entry
        var edited = first.round
        edited.players[1].score.in100[1] += 1
        try store.archiveRound(edited, replacingFilename: first.filename)
        try store.removePlayer(slot: 0, from: first.filename)

        let reloaded = GolfLocalStore(rootURL: store.rootURL)
        let repeatScan = try reloaded.syncFromQR(link, themeID: "theOpen")
        XCTAssertTrue(repeatScan.alreadySynced)
        XCTAssertEqual(repeatScan.entry.filename, first.filename)
        XCTAssertEqual(repeatScan.entry.edition, first.edition)
        XCTAssertEqual(repeatScan.entry.round.enabledPlayerSlots, [1, 2, 3])
        XCTAssertEqual(repeatScan.entry.round.players[1], edited.players[1])
        XCTAssertEqual(repeatScan.entry.round.nineNames, first.round.nineNames)

        var changed = first.round
        changed.players[3].score.out100[2] += 1
        let next = try reloaded.syncFromQR(GolfQrCodec.encodeFormat2(changed), themeID: "theOpen")
        XCTAssertFalse(next.alreadySynced)
        XCTAssertNotEqual(next.entry.filename, first.filename)
        XCTAssertEqual(next.entry.edition?.number, 2)
        XCTAssertEqual(next.entry.round.players, changed.players)
        XCTAssertEqual(reloaded.listArchivedRounds().count, 2)
    }

    func testInvalidScanCanRetryAndDeleteThenRescan() throws {
        let store = makeStore()
        let link = try fixture(1)
        var invalid = try GolfQrCodec.decode(linkOrFragment: link)
        invalid.players[3].score.in100[0] = GolfLimits.maxCounter + 1
        for text in ["not a report", String(link.dropLast(4)), try GolfQrCodec.encodeFormat2(invalid)] {
            XCTAssertThrowsError(try store.syncFromQR(text, themeID: "augusta"))
        }
        XCTAssertTrue(store.listArchivedRounds().isEmpty)
        let first = try store.syncFromQR(link, themeID: "augusta").entry
        XCTAssertEqual(first.edition?.number, 1)
        try store.deleteArchivedRound(filename: first.filename)
        let result = try GolfLocalStore(rootURL: store.rootURL).syncFromQR(link, themeID: "theOpen")
        XCTAssertFalse(result.alreadySynced)
        XCTAssertEqual(result.entry.edition?.number, 2)
        XCTAssertEqual(result.entry.edition?.themeID, "theOpen")
        XCTAssertEqual(store.listArchivedRounds().count, 1)
    }

    func testFileImportsStayIndependentAndReusedFilenameDoesNotClaimOldScan() throws {
        let store = makeStore()
        let link = try fixture(1)
        let first = try store.syncFromQR(link, themeID: "augusta").entry
        try FileManager.default.removeItem(at: store.roundsDirectory.appendingPathComponent(first.filename))
        let file = try store.archiveRound(first.round, themeID: "theOpen")
        XCTAssertEqual(file.filename, first.filename)
        let result = try store.syncFromQR(link, themeID: "augusta")
        XCTAssertFalse(result.alreadySynced)
        XCTAssertNotEqual(result.entry.filename, file.filename)
        try store.archiveRound(first.round, themeID: "theOpen")
        XCTAssertEqual(store.listArchivedRounds().count, 3)
    }

    func testExternalReplacementDoesNotInheritScanIdentityOrNineNames() throws {
        let store = makeStore()
        let link = try fixture(1)
        let first = try store.syncFromQR(link, themeID: "augusta").entry
        let url = store.roundsDirectory.appendingPathComponent(first.filename)
        var replacement = first.round
        replacement.players[3].score.putts[4] += 1
        let data = try GolfJsonCodec.encodeRoundV6(replacement)
        try data.write(to: url, options: .atomic)
        XCTAssertEqual(store.listArchivedRounds().first?.round.nineNames, [])
        let result = try store.syncFromQR(link, themeID: "theOpen")
        XCTAssertFalse(result.alreadySynced)
        XCTAssertNotEqual(result.entry.filename, first.filename)
        XCTAssertEqual(try Data(contentsOf: url), data)
    }
}
