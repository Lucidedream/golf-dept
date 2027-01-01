import AVFoundation
import CryptoKit
import Foundation
import Observation

public enum SwingVideoAngle: String, Codable, CaseIterable, Sendable {
    case downTheLine, faceOn
}

public struct SwingVideoContext: Codable, Equatable, Sendable {
    public let golfer: String?
    /// Clips saved before angle selection was available have no known view.
    public fileprivate(set) var angle: SwingVideoAngle?
    public let date: Date
    public let course: String?
    public let hole: Int?
    public let roundID: String?
    public let roundDateYmd: UInt16?
    public let roundCaddie: Caddie?

    public init?(golfer: String?, round: GolfRound? = nil, options: ParOptions? = nil, date: Date = Date(),
                 angle: SwingVideoAngle = .downTheLine) {
        if let golfer, golfer.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty { return nil }
        if let round {
            guard (0..<round.holeCount).contains(round.currentHole) else { return nil }
            if let golfer {
                guard let slot = GolferSelectionPolicy.uniqueSlot(in: round, golfer: golfer),
                      round.players[slot].name.utf8.elementsEqual(golfer.utf8) else { return nil }
                roundCaddie = options?.slot == slot ? options?.caddie : nil
            } else {
                roundCaddie = nil
            }
        } else {
            roundCaddie = nil
        }
        self.golfer = golfer
        self.angle = angle
        self.date = date
        course = round?.courseName
        hole = round.map { $0.courseHoleNumber(for: $0.currentHole) }
        roundID = round?.id
        roundDateYmd = round?.dateYmd
    }
}

public struct SwingVideo: Identifiable, Equatable, Codable, Sendable {
    public let id: UUID
    public fileprivate(set) var context: SwingVideoContext
    public let duration: Double
    public fileprivate(set) var timing: SwingVideoTiming?
    public fileprivate(set) var clearedTiming: Bool?
    public fileprivate(set) var segments: [SwingVideoSegment]?
    public fileprivate(set) var dismissedRanges: [ClosedRange<Double>]?
    fileprivate var revision = UUID()
    fileprivate let fileExtension: String
    fileprivate let bytes: Int

    public var reviewSegments: [SwingVideoSegment] {
        if let segments { return segments }
        guard let timing else { return [] }
        let range = max(0, timing.takeaway - 1)...min(duration, timing.impact + 2.5)
        var swing = SwingVideoSegment(range: range, id: id)
        swing.timing = timing
        return [swing]
    }
}

@MainActor @Observable
public final class SwingVideoStore {
    public enum Failure: Error { case invalidMovie, tooLarge, missingOrChanged, invalidLibrary }

    public private(set) var namedGolfers: [String] = []
    private let directory: URL
    private nonisolated static let extensions = ["mov", "mp4", "m4v"]
    private nonisolated static let byteLimit = 512 * 1024 * 1024
    private nonisolated static let durationLimit = 180.0

    public init(directory: URL) {
        self.directory = directory.appending(path: "SwingVideos", directoryHint: .isDirectory)
        guard let entries = try? FileManager.default.contentsOfDirectory(at: self.directory, includingPropertiesForKeys: nil)
        else { return }
        for entry in entries {
            if entry.lastPathComponent.hasPrefix(".pending-") {
                try? FileManager.default.removeItem(at: entry)
            } else if let folders = try? Self.folders(in: entry) {
                for folder in folders {
                    guard let video = try? Self.read(folder) else { continue }
                    if let golfer = video.context.golfer { namedGolfers.append(golfer) }
                    break
                }
            }
        }
    }

    private nonisolated static func owner(_ golfer: String?) -> String {
        let bytes = golfer.map { Data([1]) + Data($0.utf8) } ?? Data([0])
        return SHA256.hash(data: bytes).map { String(format: "%02x", $0) }.joined()
    }

    private nonisolated static func protect(_ item: URL, folder: Bool) throws {
        let manager = FileManager.default
        if folder { try manager.createDirectory(at: item, withIntermediateDirectories: true) }
        var attributes: [FileAttributeKey: Any] = [.posixPermissions: folder ? 0o700 : 0o600]
        #if os(iOS)
        attributes[.protectionKey] = FileProtectionType.complete
        #endif
        try manager.setAttributes(attributes, ofItemAtPath: item.path)
        var url = item
        var values = URLResourceValues()
        values.isExcludedFromBackup = true
        try url.setResourceValues(values)
    }

    /// The picker only lends its URL for the lifetime of the transfer callback.
    public final class Incoming: Sendable {
        fileprivate let folder: URL
        fileprivate let movie: URL
        fileprivate let bytes: Int
        fileprivate let duration: Double

        fileprivate init(folder: URL, movie: URL, bytes: Int, duration: Double) {
            self.folder = folder
            self.movie = movie
            self.bytes = bytes
            self.duration = duration
        }

        deinit { try? FileManager.default.removeItem(at: folder) }
    }

    public nonisolated static func prepare(_ source: URL, directory: URL = .applicationSupportDirectory) async throws -> Incoming {
        try await prepare(source, directory: directory, validate: validateMovie)
    }

    nonisolated static func prepare(_ source: URL, directory: URL,
                                    validate: @Sendable (URL) async throws -> Double) async throws -> Incoming {
        try Task.checkCancellation()
        guard source.isFileURL else { throw Failure.invalidMovie }
        let attributes = try source.resourceValues(forKeys: [.isRegularFileKey, .isSymbolicLinkKey, .fileSizeKey])
        let ext = source.pathExtension.lowercased()
        guard attributes.isRegularFile == true, attributes.isSymbolicLink != true,
              extensions.contains(ext), let bytes = attributes.fileSize, bytes > 0 else { throw Failure.invalidMovie }
        guard bytes <= byteLimit else { throw Failure.tooLarge }
        let root = directory.appending(path: "SwingVideos", directoryHint: .isDirectory)
        try protect(root, folder: true)
        let folder = root.appending(path: ".pending-" + UUID().uuidString, directoryHint: .isDirectory)
        let movie = folder.appending(path: "movie." + ext)
        do {
            try protect(folder, folder: true)
            try copy(source, to: movie, bytes: bytes)
            try Task.checkCancellation()
            let duration = try await validate(movie)
            guard duration.isFinite, duration > 0 else { throw Failure.invalidMovie }
            guard duration <= durationLimit else { throw Failure.tooLarge }
            try Task.checkCancellation()
            return Incoming(folder: folder, movie: movie, bytes: bytes, duration: duration)
        } catch {
            try? FileManager.default.removeItem(at: folder)
            throw error
        }
    }

    private nonisolated static func copy(_ source: URL, to movie: URL, bytes: Int) throws {
        let input = try FileHandle(forReadingFrom: source)
        defer { try? input.close() }
        try Data().write(to: movie, options: .withoutOverwriting)
        try protect(movie, folder: false)
        let output = try FileHandle(forWritingTo: movie)
        defer { try? output.close() }
        var remaining = bytes
        while remaining > 0 {
            try Task.checkCancellation()
            guard let block = try input.read(upToCount: min(remaining, 1024 * 1024)), !block.isEmpty else {
                throw Failure.invalidMovie
            }
            try output.write(contentsOf: block)
            remaining -= block.count
        }
        try output.synchronize()
    }

    public nonisolated static func localAsset(_ movie: URL) throws -> AVURLAsset {
        guard movie.isFileURL else { throw Failure.invalidMovie }
        return AVURLAsset(url: movie, options: [
            AVURLAssetReferenceRestrictionsKey: AVAssetReferenceRestrictions.forbidAll.rawValue,
            AVURLAssetPreferPreciseDurationAndTimingKey: true
        ])
    }

    private nonisolated static func validateMovie(_ movie: URL) async throws -> Double {
        let asset = try localAsset(movie)
        do {
            let duration = try await asset.load(.duration).seconds
            guard duration.isFinite, duration > 0 else { throw Failure.invalidMovie }
            guard duration <= durationLimit else { throw Failure.tooLarge }
            let tracks = try await asset.loadTracks(withMediaType: .video)
            guard try await asset.load(.isPlayable), tracks.count == 1, let track = tracks.first,
                  try await track.load(.isSelfContained), try await track.load(.isDecodable)
            else { throw Failure.invalidMovie }
            try Task.checkCancellation()
            let generator = AVAssetImageGenerator(asset: asset)
            generator.maximumSize = CGSize(width: 160, height: 160)
            _ = try await generator.image(at: .zero)
            return duration
        } catch let error as Failure { throw error }
        catch {
            try Task.checkCancellation()
            throw Failure.invalidMovie
        }
    }

    private nonisolated static func folders(in owner: URL) throws -> [URL] {
        do {
            return try FileManager.default.contentsOfDirectory(at: owner, includingPropertiesForKeys: nil)
                .filter { UUID(uuidString: $0.lastPathComponent) != nil }
        } catch CocoaError.fileReadNoSuchFile { return [] }
    }

    private nonisolated static func read(_ folder: URL) throws -> SwingVideo {
        let file = folder.appending(path: "clip.json")
        let attributes = try file.resourceValues(forKeys: [.isRegularFileKey, .fileSizeKey])
        guard attributes.isRegularFile == true, let size = attributes.fileSize, size <= 65536 else {
            throw Failure.invalidLibrary
        }
        let clip = try JSONDecoder().decode(SwingVideo.self, from: Data(contentsOf: file))
        guard clip.id.uuidString == folder.lastPathComponent,
              owner(clip.context.golfer) == folder.deletingLastPathComponent().lastPathComponent,
              extensions.contains(clip.fileExtension), (1...byteLimit).contains(clip.bytes),
              clip.duration > 0, clip.duration <= durationLimit,
              (clip.timing?.impact ?? 0) <= clip.duration,
              SwingVideoSegment.valid(clip.reviewSegments, duration: clip.duration),
              validDismissals(clip.dismissedRanges ?? [], duration: clip.duration)
        else { throw Failure.invalidLibrary }
        return clip
    }

    private func write(_ video: SwingVideo, in folder: URL) throws {
        let file = folder.appending(path: "clip.json")
        let staging = folder.appending(path: "clip.tmp")
        defer { try? FileManager.default.removeItem(at: staging) }
        let data = try JSONEncoder().encode(video)
        guard data.count <= 65536 else { throw Failure.invalidLibrary }
        try data.write(to: staging, options: .atomic)
        try Self.protect(staging, folder: false)
        guard rename(staging.path, file.path) == 0 else {
            throw POSIXError(POSIXErrorCode(rawValue: errno) ?? .EIO)
        }
    }

    public func save(_ incoming: Incoming, context: SwingVideoContext) throws -> SwingVideo {
        let owner = directory.appending(path: Self.owner(context.golfer), directoryHint: .isDirectory)
        guard incoming.folder.deletingLastPathComponent().standardizedFileURL == directory.standardizedFileURL else {
            throw Failure.invalidLibrary
        }
        let video = SwingVideo(id: UUID(), context: context, duration: incoming.duration,
                               fileExtension: incoming.movie.pathExtension, bytes: incoming.bytes)
        try Self.protect(owner, folder: true)
        try write(video, in: incoming.folder)
        try Task.checkCancellation()
        // Publish metadata and media in a single same-volume directory rename.
        try FileManager.default.moveItem(at: incoming.folder, to: owner.appending(path: video.id.uuidString))
        if let name = context.golfer, !namedGolfers.contains(where: { $0.utf8.elementsEqual(name.utf8) }) {
            namedGolfers.append(name)
        }
        return video
    }

    public nonisolated func videos(for golfer: String?) async throws -> [SwingVideo] {
        let owner = directory.appending(path: Self.owner(golfer), directoryHint: .isDirectory)
        return try Self.folders(in: owner).map { folder in
            try Task.checkCancellation()
            return try Self.read(folder)
        }.sorted { $0.context.date > $1.context.date }
    }

    private func checkedFolder(_ video: SwingVideo, golfer: String?) throws -> URL {
        let owner = Self.owner(golfer)
        let folder = directory.appending(path: owner).appending(path: video.id.uuidString)
        guard Self.owner(video.context.golfer) == owner, try Self.read(folder) == video else {
            throw Failure.missingOrChanged
        }
        return folder
    }

    public func url(for video: SwingVideo, golfer: String?) throws -> URL {
        let folder = try checkedFolder(video, golfer: golfer)
        let movie = folder.appending(path: "movie." + video.fileExtension)
        let values = try movie.resourceValues(forKeys: [.isRegularFileKey, .isSymbolicLinkKey, .fileSizeKey])
        guard values.isRegularFile == true, values.isSymbolicLink != true, values.fileSize == video.bytes else {
            throw Failure.missingOrChanged
        }
        return movie
    }

    public func saveTiming(_ timing: SwingVideoTiming?, for video: SwingVideo, golfer: String?) throws -> SwingVideo {
        guard video.segments == nil, (timing?.impact ?? 0) <= video.duration else { throw Failure.invalidMovie }
        return try update(video, golfer: golfer) {
            $0.timing = timing
            $0.clearedTiming = timing == nil
        }
    }

    public func saveAngle(_ angle: SwingVideoAngle, for video: SwingVideo, golfer: String?) throws -> SwingVideo {
        try update(video, golfer: golfer) {
            if $0.context.angle != angle { $0.segments = $0.segments?.filter(\.hasEdits) }
            $0.context.angle = angle
        }
    }

    private nonisolated static func validDismissals(_ ranges: [ClosedRange<Double>], duration: Double) -> Bool {
        ranges.count <= SwingVideoSegment.limit && ranges.allSatisfy {
            $0.lowerBound >= 0 && $0.upperBound <= duration && $0.upperBound > $0.lowerBound
        }
    }

    public func saveReview(_ segments: [SwingVideoSegment], angle: SwingVideoAngle?,
                           dismissed: [ClosedRange<Double>]? = nil,
                           for video: SwingVideo, golfer: String?) throws -> SwingVideo {
        guard SwingVideoSegment.valid(segments, duration: video.duration),
              Self.validDismissals(dismissed ?? [], duration: video.duration),
              angle != nil || video.context.angle == nil,
              video.segments != nil || video.timing == nil || segments.contains(where: { $0.id == video.id })
        else { throw Failure.invalidMovie }
        return try update(video, golfer: golfer) {
            $0.context.angle = angle
            $0.segments = segments
            if let dismissed { $0.dismissedRanges = dismissed }
            // A legacy marker belongs to a segment with the clip's ID. Keep its old
            // fields consistent too, including an explicit clear with no known position.
            if let legacy = segments.first(where: { $0.id == video.id }) {
                $0.timing = legacy.timing
                $0.clearedTiming = legacy.clearedTiming
            }
        }
    }

    private func update(_ video: SwingVideo, golfer: String?, edit: (inout SwingVideo) -> Void) throws -> SwingVideo {
        let folder = try url(for: video, golfer: golfer).deletingLastPathComponent()
        var updated = video
        updated.revision = UUID()
        edit(&updated)
        try write(updated, in: folder)
        return updated
    }

    public func delete(_ video: SwingVideo, golfer: String?) throws {
        let folder = try checkedFolder(video, golfer: golfer)
        let owner = folder.deletingLastPathComponent()
        let trash = directory.appending(path: ".pending-" + UUID().uuidString)
        try FileManager.default.moveItem(at: folder, to: trash)
        if let golfer, (try? Self.folders(in: owner).isEmpty) == true {
            namedGolfers.removeAll { $0.utf8.elementsEqual(golfer.utf8) }
            try? FileManager.default.removeItem(at: owner)
        }
        try FileManager.default.removeItem(at: trash)
    }
}
