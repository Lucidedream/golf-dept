import Foundation
import XCTest
@testable import ScorecardCore

final class GolferSelectionPolicyTests: XCTestCase {
    private func card(_ filename: String, date: String? = "2026-03-01",
                      names: [String] = ["Golfer A", "Golfer B"], scored: Bool = true) -> ArchivedRoundEntry {
        var round = GolfRound(courseName: "Test course", dateYmd: date.flatMap(GolfDateCodec.parse) ?? 0,
                              holeCount: 9, nines: [0, GolfLimits.noNine], par: Array(repeating: 4, count: 9))
        for (slot, name) in names.enumerated() {
            round.players[slot] = GolfPlayer(name: name, tee: "White", holeCount: 9)
            if scored { _ = GolfRules.seedHoleAtPar(&round.players[slot].score, hole: 0, par: 4) }
        }
        return ArchivedRoundEntry(filename: filename, round: round)
    }

    func testOnlyExplicitMePersistsAfterTemporarySwitchAndGuest() throws {
        var preferences = GolferPreferences()
        preferences.remember("Guest")
        XCTAssertEqual(preferences.session, .named("Guest"))
        preferences.select("Golfer B")
        XCTAssertEqual(preferences.me, "Guest")
        preferences.select(nil)
        XCTAssertEqual(preferences.session, .guest)
        let data = try JSONEncoder().encode(preferences)
        var restored = try JSONDecoder().decode(GolferPreferences.self, from: data)
        XCTAssertEqual(restored.me, "Guest")
        XCTAssertEqual(restored.session, .unresolved)
        restored.remember(nil)
        XCTAssertNil(restored.me)
    }

    func testLiveCaddieOverridesCursorAndSyncSuggestsOnlyAnExactUniqueMatch() {
        let round = card("group", names: ["Golfer A", "Guest"]).round
        XCTAssertEqual(GolferSelectionPolicy.liveGolfer(in: round, caddieSlot: 1), "Guest")
        XCTAssertEqual(GolferSelectionPolicy.liveGolfer(in: round, caddieSlot: nil), "Golfer A")
        XCTAssertEqual(GolferSelectionPolicy.suggestedSyncSlot(in: round, selected: "Guest"), 1)
        XCTAssertNil(GolferSelectionPolicy.suggestedSyncSlot(in: round, selected: nil))
        XCTAssertNil(GolferSelectionPolicy.suggestedSyncSlot(in: round, selected: "Another golfer"))
        let duplicate = card("duplicate", names: ["Guest", "Guest"]).round
        XCTAssertNil(GolferSelectionPolicy.liveGolfer(in: duplicate, caddieSlot: 1))
        XCTAssertNil(GolferSelectionPolicy.suggestedSyncSlot(in: duplicate, selected: "Guest"))
    }

    func testPrecedenceAndExplicitGuestIncludingLiteralGuestName() {
        func resolve(_ session: GolferSessionChoice = .unresolved, live: String? = nil,
                     me: String? = nil, names: [String] = ["Golfer A", "Golfer B"]) -> GolferSessionChoice {
            GolferSelectionPolicy.resolve(session: session, live: live, me: me, names: names)
        }
        XCTAssertEqual(resolve(.named("Previously selected"), live: "Live", me: "Me"), .named("Previously selected"))
        XCTAssertEqual(resolve(.guest, live: "Live", me: "Me"), .guest)
        XCTAssertEqual(resolve(live: "Live", me: "Me"), .named("Live"))
        XCTAssertEqual(resolve(me: "Me"), .named("Me"))
        XCTAssertEqual(resolve(names: ["Solo"]), .named("Solo"))
        XCTAssertEqual(resolve(), .unresolved)
        XCTAssertEqual(resolve(names: []), .guest)
        XCTAssertEqual(resolve(names: ["Guest"]), .named("Guest"))
        XCTAssertNotEqual(resolve(.guest, names: ["Guest"]), .named("Guest"))
    }

    func testLatestUsesPlayedDateAndDeterministicTiesBeforeUnknownFallback() {
        let earlier = card("z-imported-later", date: "2025-01-01")
        let latest = card("a", date: "2026-01-01")
        let tied = card("b", date: "2026-01-01")
        let unknown = card("zz", date: nil)
        var invalid = unknown.round
        invalid.dateYmd = .max
        let invalidCard = ArchivedRoundEntry(filename: "zzz", round: invalid)
        let entries = [unknown, invalidCard, earlier, latest, tied]
        XCTAssertEqual(GolferSelectionPolicy.latestRound(for: "Golfer A", entries: entries)?.entry.filename, "b")
        XCTAssertEqual(GolferSelectionPolicy.latestRound(for: "Golfer A", entries: entries.reversed())?.entry.filename, "b")
        XCTAssertEqual(GolferSelectionPolicy.latestRound(for: "Golfer A", entries: [unknown])?.entry.filename, "zz")
        XCTAssertEqual(GolferSelectionPolicy.latestRound(for: "Golfer A", entries: [unknown, invalidCard])?.entry.filename, "zzz")
    }

    func testUnscoredSlotNeverInheritsAnotherPlayersNewBadgeOrLastRound() {
        var round = card("group").round
        round.players[0].score = GolfPlayerScore(holeCount: 9)
        let entry = ArchivedRoundEntry(filename: "group", round: round)
        var receipts = GolferX4Receipts()
        receipts.record(QrSyncResult(entry: entry, alreadySynced: false))
        XCTAssertNil(receipts.pending(for: "Golfer A", entries: [entry]))
        XCTAssertNil(GolferSelectionPolicy.latestRound(for: "Golfer A", entries: [entry]))
        XCTAssertEqual(receipts.pending(for: "Golfer B", entries: [entry])?.slot, 1)
        XCTAssertEqual(GolferSelectionPolicy.latestRound(for: "Golfer B", entries: [entry])?.slot, 1)
    }

    func testLatestExcludesOtherGolfersUnscoredCardsAndAmbiguousSameNameSlots() {
        let duplicate = card("duplicate", names: ["Golfer A", "Golfer A"])
        let unscored = card("unscored", scored: false)
        let other = card("other", names: ["Other"])
        let valid = card("valid", names: ["Other", "Golfer A"])
        XCTAssertNil(GolferSelectionPolicy.latestRound(for: "Golfer A", entries: [duplicate, unscored, other]))
        XCTAssertEqual(GolferSelectionPolicy.latestRound(for: "Golfer A", entries: [duplicate, valid])?.slot, 1)
        XCTAssertNil(GolferSelectionPolicy.latestRound(for: "golfer a", entries: [valid]))
    }

    func testReceiptsTrackBackdatedImportsAndOpeningOnlyExactGolfer() throws {
        let latestPlayed = card("latest", date: "2026-12-01")
        let imported = card("backdated", date: "2025-01-01")
        let entries = [latestPlayed, imported]
        var receipts = GolferX4Receipts()
        receipts.record(QrSyncResult(entry: latestPlayed, alreadySynced: false))
        receipts.record(QrSyncResult(entry: imported, alreadySynced: false))
        XCTAssertEqual(receipts.pending(for: "Golfer A", entries: entries)?.entry.filename, "backdated")
        XCTAssertEqual(GolferSelectionPolicy.latestRound(for: "Golfer A", entries: entries)?.entry.filename, "latest")
        receipts.opened(imported, slot: 0)
        XCTAssertEqual(receipts.pending(for: "Golfer A", entries: entries)?.entry.filename, "latest")
        XCTAssertEqual(receipts.pending(for: "Golfer B", entries: entries)?.entry.filename, "backdated")
        let restored = try JSONDecoder().decode(GolferX4Receipts.self, from: JSONEncoder().encode(receipts))
        XCTAssertEqual(restored.pending(for: "Golfer B", entries: entries)?.slot, 1)
        XCTAssertNil(restored.pending(for: "Other", entries: entries))
    }

    func testRemovedOrReplacedCardsDoNotKeepStaleBadges() {
        let original = card("same")
        var receipts = GolferX4Receipts()
        receipts.record(QrSyncResult(entry: original, alreadySynced: false))
        receipts.reconcile([])
        XCTAssertNil(receipts.pending(for: "Golfer A", entries: [original]))
        receipts.record(QrSyncResult(entry: original, alreadySynced: false))
        let replacement = card("same", names: ["Replacement"])
        receipts.opened(replacement, slot: 0)
        XCTAssertNotNil(receipts.pending(for: "Golfer A", entries: [original]))
        receipts.reconcile([replacement])
        XCTAssertNil(receipts.pending(for: "Golfer A", entries: [original]))
        XCTAssertNil(receipts.pending(for: "Replacement", entries: [replacement]))
        receipts.record(QrSyncResult(entry: card("duplicate", names: ["Guest", "Guest"]), alreadySynced: false))
        XCTAssertNil(receipts.pending(for: "Guest", entries: [card("duplicate", names: ["Guest", "Guest"])]))
    }

    func testTrueSyncAndRescanDoNotRecreateAnOpenedReceipt() throws {
        let root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: root) }
        let store = GolfLocalStore(rootURL: root)
        let link = try GolfQrCodec.encodeFormat2(card("source", names: ["Guest"]).round)
        var receipts = GolferX4Receipts()
        let first = try store.syncFromQR(link, themeID: "augusta")
        receipts.record(first)
        XCTAssertNotNil(receipts.pending(for: "Guest", entries: store.listArchivedRounds()))
        receipts.opened(first.entry, slot: 0)
        let rescan = try store.syncFromQR(link, themeID: "augusta")
        XCTAssertTrue(rescan.alreadySynced)
        receipts.record(rescan)
        XCTAssertNil(receipts.pending(for: "Guest", entries: store.listArchivedRounds()))
        try store.deleteArchivedRound(filename: first.entry.filename)
        receipts.reconcile(store.listArchivedRounds())
        let importedAgain = try store.syncFromQR(link, themeID: "augusta")
        XCTAssertFalse(importedAgain.alreadySynced)
        receipts.record(importedAgain)
        XCTAssertNotNil(receipts.pending(for: "Guest", entries: store.listArchivedRounds()))
    }
}
