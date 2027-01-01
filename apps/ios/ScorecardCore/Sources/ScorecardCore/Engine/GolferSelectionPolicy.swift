import CryptoKit
import Foundation

public enum GolferSessionChoice: Equatable, Sendable {
    case unresolved, guest, named(String)
}

/// Only an explicit Me and genuine sync receipts survive an app restart.
public struct GolferPreferences: Codable, Sendable {
    public private(set) var me: String?
    public private(set) var session = GolferSessionChoice.unresolved
    public var receipts = GolferX4Receipts()
    private enum CodingKeys: CodingKey { case me, receipts }

    public init() {}

    public mutating func select(_ name: String?) {
        session = name.map(GolferSessionChoice.named) ?? .guest
    }

    public mutating func remember(_ name: String?) {
        me = name
        if let name { select(name) }
    }
}

public enum GolferSelectionPolicy {
    public static func uniqueSlot(in round: GolfRound, golfer: String) -> Int? {
        guard !golfer.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else { return nil }
        let matches = round.enabledPlayerSlots.filter { round.players[$0].name == golfer }
        return matches.count == 1 ? matches.first : nil
    }

    public static func liveGolfer(in round: GolfRound, caddieSlot: Int?) -> String? {
        let slot = caddieSlot ?? round.currentPlayer
        guard round.enabledPlayerSlots.contains(slot) else { return nil }
        let name = round.players[slot].name
        return uniqueSlot(in: round, golfer: name) == slot ? name : nil
    }

    public static func suggestedSyncSlot(in round: GolfRound, selected: String?) -> Int? {
        if round.enabledPlayerSlots.count == 1 { return round.enabledPlayerSlots.first }
        return selected.flatMap { uniqueSlot(in: round, golfer: $0) }
    }

    public static func resolve(session: GolferSessionChoice, live: String?, me: String?,
                               names: [String]) -> GolferSessionChoice {
        if session != .unresolved { return session }
        if let live, !live.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty { return .named(live) }
        if let me { return .named(me) }
        if names.count == 1, let name = names.first { return .named(name) }
        return names.isEmpty ? .guest : .unresolved
    }

    public static func scoredSlot(in entry: ArchivedRoundEntry, golfer: String) -> Int? {
        guard let slot = uniqueSlot(in: entry.round, golfer: golfer),
              GolfStats.thru(entry.round, entry.round.players[slot].score) > 0 else { return nil }
        return slot
    }

    public static func latestRound(for golfer: String, entries: [ArchivedRoundEntry])
        -> (entry: ArchivedRoundEntry, slot: Int)? {
        func playedDate(_ entry: ArchivedRoundEntry) -> UInt16 {
            GolfDateCodec.decode(entry.round.dateYmd) == nil ? 0 : entry.round.dateYmd
        }
        return entries.lazy.compactMap { entry in
            scoredSlot(in: entry, golfer: golfer).map { (entry: entry, slot: $0) }
        }.max {
            (playedDate($0.entry), $0.entry.filename) < (playedDate($1.entry), $1.entry.filename)
        }
    }
}

/// Local sync receipts are distinct from played dates and never recreated by a rescan.
public struct GolferX4Receipts: Codable, Equatable, Sendable {
    private struct Receipt: Codable, Equatable, Sendable {
        let filename: String
        let digest: Data
        let edition: CardEdition?
        var slots: [Int]

        func matches(_ entry: ArchivedRoundEntry) -> Bool {
            filename == entry.filename && edition == entry.edition && digest == fingerprint(entry.round)
        }
    }
    private var receipts: [Receipt] = []

    public init() {}

    private static func fingerprint(_ round: GolfRound) -> Data? {
        guard let data = try? GolfJsonCodec.encodeRoundV6(round),
              let names = try? JSONEncoder().encode(round.nineNames) else { return nil }
        return Data(SHA256.hash(data: data + names))
    }

    public mutating func record(_ result: QrSyncResult) {
        guard !result.alreadySynced else { return }
        let entry = result.entry
        receipts.removeAll { $0.filename == entry.filename }
        let names = Set(entry.round.enabledPlayerSlots.map { entry.round.players[$0].name })
        let slots = names.compactMap { GolferSelectionPolicy.scoredSlot(in: entry, golfer: $0) }.sorted()
        guard !slots.isEmpty, let digest = Self.fingerprint(entry.round) else { return }
        receipts.append(Receipt(filename: entry.filename, digest: digest, edition: entry.edition, slots: slots))
    }

    public mutating func reconcile(_ entries: [ArchivedRoundEntry]) {
        guard !receipts.isEmpty else { return }
        let byFilename = Dictionary(uniqueKeysWithValues: entries.map { ($0.filename, $0) })
        receipts.removeAll { receipt in
            guard let entry = byFilename[receipt.filename] else { return true }
            return !receipt.matches(entry)
        }
    }

    public func pending(for golfer: String, entries: [ArchivedRoundEntry])
        -> (entry: ArchivedRoundEntry, slot: Int)? {
        guard !receipts.isEmpty else { return nil }
        let byFilename = Dictionary(uniqueKeysWithValues: entries.map { ($0.filename, $0) })
        for receipt in receipts.reversed() {
            guard let entry = byFilename[receipt.filename],
                  let slot = GolferSelectionPolicy.scoredSlot(in: entry, golfer: golfer),
                  receipt.slots.contains(slot), receipt.matches(entry) else { continue }
            return (entry, slot)
        }
        return nil
    }

    public mutating func opened(_ entry: ArchivedRoundEntry, slot: Int) {
        guard let index = receipts.firstIndex(where: { $0.slots.contains(slot) && $0.matches(entry) }) else { return }
        receipts[index].slots.removeAll { $0 == slot }
        if receipts[index].slots.isEmpty { receipts.remove(at: index) }
    }
}
