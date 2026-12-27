import CryptoKit
import Foundation

public struct MonthlyPar: Sendable {
    static let seedKey = "monthlyParSeed"
    private let seed: UUID

    public init(defaults: UserDefaults = .standard) {
        if let saved = defaults.string(forKey: Self.seedKey), let value = UUID(uuidString: saved) {
            seed = value
        } else {
            seed = UUID()
            defaults.set(seed.uuidString, forKey: Self.seedKey)
        }
    }

    func lineup(in year: Int) -> [ParCharacter] {
        // Give each of the twelve cards a stable random sort key, independent of Swift's hash seed.
        let cards = Array(repeating: ParCharacter.allCases, count: 4).flatMap { $0 }
        let keys = cards.indices.map { index in
            SHA256.hash(data: Data("\(seed.uuidString):\(year):\(index)".utf8))
        }
        return cards.indices.sorted { keys[$0].lexicographicallyPrecedes(keys[$1]) }.map { cards[$0] }
    }

    public func character(in almanac: ClubAlmanac, theme: ClubTheme? = nil) -> ParCharacter {
        let index = theme.flatMap { almanac.themes.firstIndex(of: $0) } ?? (almanac.month - 1)
        return lineup(in: almanac.year)[index]
    }
}
