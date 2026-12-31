import Foundation

public struct BellwickStore: Sendable {
    private let file: URL

    public init(support: URL = .applicationSupportDirectory) {
        file = support.appendingPathComponent("bellwick-living.json")
    }

    public func load() throws -> LivingBellwick {
        do {
            let estate = try JSONDecoder().decode(LivingBellwick.self, from: Data(contentsOf: file))
            guard estate.valid else { throw CocoaError(.fileReadCorruptFile) }
            return estate
        } catch CocoaError.fileReadNoSuchFile {
            return LivingBellwick()
        }
    }

    public func save(_ estate: LivingBellwick) throws {
        try FileManager.default.createDirectory(at: file.deletingLastPathComponent(), withIntermediateDirectories: true)
        try JSONEncoder().encode(estate).write(to: file, options: [.atomic, .completeFileProtection])
    }
}
