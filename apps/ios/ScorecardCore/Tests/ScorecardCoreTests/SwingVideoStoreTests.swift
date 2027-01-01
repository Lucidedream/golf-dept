import AVFoundation
import Foundation
import XCTest
@testable import ScorecardCore

@MainActor
final class SwingVideoStoreTests: XCTestCase {
    private func fixture() throws -> URL {
        let root = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString)
        try FileManager.default.createDirectory(at: root, withIntermediateDirectories: true)
        addTeardownBlock { try FileManager.default.removeItem(at: root) }
        try Data(repeating: 7, count: 1025).write(to: root.appending(path: "source.mov"))
        return root
    }

    private func incoming(_ root: URL) async throws -> SwingVideoStore.Incoming {
        try await SwingVideoStore.prepare(root.appending(path: "source.mov"), directory: root) { _ in 3 }
    }

    func testPlayablePortraitImportUsesPrivateCopy() async throws {
        let root = try fixture()
        let source = root.appending(path: "portrait.mp4")
        try await Self.makeMovie(at: source)
        let store = SwingVideoStore(directory: root)
        let movie = try await SwingVideoStore.prepare(source, directory: root)
        try FileManager.default.removeItem(at: source)
        let clip = try store.save(movie, context: XCTUnwrap(SwingVideoContext(golfer: nil)))
        XCTAssertEqual(clip.duration, 0.5, accuracy: 0.02)
        let url = try store.url(for: clip, golfer: nil)
        let tracks = try await AVURLAsset(url: url).loadTracks(withMediaType: .video)
        let size = try await XCTUnwrap(tracks.first).load(.naturalSize)
        XCTAssertEqual(size, CGSize(width: 64, height: 96))
    }

    func testMarkerFrameInsideNonAlignedTrimUsesPresentationSamples() async throws {
        let root = try fixture()
        let url = root.appending(path: "frames.mp4")
        try await Self.makeMovie(at: url, frames: 15)
        let tracks = try await AVURLAsset(url: url).loadTracks(withMediaType: .video)
        let track = try XCTUnwrap(tracks.first)
        let bounds = 0.041...0.429
        func sample(_ seconds: Double, in range: ClosedRange<Double>) -> Double? {
            SwingMarkers.sampleTime(in: track, at: CMTime(seconds: seconds, preferredTimescale: 60_000),
                                    bounds: range, duration: 0.5)?.seconds
        }
        XCTAssertEqual(try XCTUnwrap(sample(bounds.lowerBound, in: bounds)), 2.0 / 30, accuracy: 1e-5)
        XCTAssertEqual(try XCTUnwrap(sample(bounds.upperBound, in: bounds)), 12.0 / 30, accuracy: 1e-5)
        XCTAssertNil(sample(0.041, in: 0.041...0.045))
    }

    private nonisolated static func makeMovie(at url: URL, frames: Int = 1) async throws {
        let writer = try AVAssetWriter(outputURL: url, fileType: .mp4)
        let input = AVAssetWriterInput(mediaType: .video, outputSettings: [
            AVVideoCodecKey: AVVideoCodecType.h264, AVVideoWidthKey: 64, AVVideoHeightKey: 96
        ])
        let adaptor = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: input, sourcePixelBufferAttributes: nil)
        writer.add(input)
        guard writer.startWriting() else { throw XCTSkip("Video encoding unavailable") }
        writer.startSession(atSourceTime: .zero)
        var buffer: CVPixelBuffer?
        CVPixelBufferCreate(nil, 64, 96, kCVPixelFormatType_32BGRA, nil, &buffer)
        let frame = try XCTUnwrap(buffer)
        CVPixelBufferLockBaseAddress(frame, [])
        memset(CVPixelBufferGetBaseAddress(frame), 0, CVPixelBufferGetDataSize(frame))
        CVPixelBufferUnlockBaseAddress(frame, [])
        for index in 0..<frames {
            while !input.isReadyForMoreMediaData {
                guard writer.status == .writing else { throw XCTSkip("Video encoding unavailable") }
                try await Task.sleep(for: .milliseconds(2))
            }
            XCTAssertTrue(adaptor.append(frame, withPresentationTime: CMTime(value: Int64(index), timescale: 30)))
        }
        writer.endSession(atSourceTime: CMTime(value: 1, timescale: 2))
        input.markAsFinished()
        await writer.finishWriting()
        if let error = writer.error { throw error }
    }

    func testPrintedHoleAndExactOwnerSurviveRelaunch() async throws {
        let root = try fixture()
        let store = SwingVideoStore(directory: root)
        var round = GolfRound(courseName: "North", dateYmd: 1, currentHole: 2, nines: [2, 1])
        round.players[0] = GolfPlayer(name: "Sam", tee: "Gold")
        round.players[1] = GolfPlayer(name: "sam", tee: "Blue")
        var options = ParOptions(caddie: .whippet)
        options.slot = 1
        let now = Date(timeIntervalSince1970: 100)
        let context = try XCTUnwrap(SwingVideoContext(golfer: "sam", round: round, options: options,
                                                     date: now, angle: .faceOn))
        XCTAssertNil(SwingVideoContext(golfer: "Sam", round: round, options: options)?.roundCaddie)
        round.players[1].name = "Sam"
        round.currentHole = 8
        XCTAssertNil(SwingVideoContext(golfer: "Sam", round: round))
        XCTAssertNil(SwingVideoContext(golfer: "sam", round: round))
        let original = try store.save(await incoming(root), context: context)
        let practice = try store.save(await incoming(root), context: XCTUnwrap(SwingVideoContext(golfer: "sam")))
        let restored = SwingVideoStore(directory: root)
        let clips = try await restored.videos(for: "sam")
        XCTAssertEqual(clips, [practice, original])
        XCTAssertNil(clips.first?.context.hole)
        XCTAssertEqual(clips.first?.context.angle, .downTheLine)
        XCTAssertEqual(clips.last?.context.angle, .faceOn)
        XCTAssertEqual(clips.last?.context.hole, 21)
        XCTAssertEqual(clips.last?.context.course, "North")
        XCTAssertEqual(clips.last?.context.roundID, round.id)
        XCTAssertEqual(clips.last?.context.roundDateYmd, 1)
        XCTAssertEqual(clips.last?.context.roundCaddie, .whippet)
        XCTAssertEqual(restored.namedGolfers, ["sam"])
        let wrongCase = try await restored.videos(for: "Sam")
        XCTAssertTrue(wrongCase.isEmpty)
        let file = try restored.url(for: original, golfer: "sam")
        XCTAssertTrue(try file.resourceValues(forKeys: [.isExcludedFromBackupKey]).isExcludedFromBackup == true)
        XCTAssertEqual(try Data(contentsOf: file), Data(repeating: 7, count: 1025))
    }

    func testLegacyClipNeedsExplicitAngleAndPreservesMarkerEdits() async throws {
        let root = try fixture()
        let store = SwingVideoStore(directory: root)
        let clip = try store.save(await incoming(root), context: XCTUnwrap(SwingVideoContext(golfer: "Sam")))
        let timing = try XCTUnwrap(SwingVideoTiming(takeaway: 0.3, top: 1, impact: 1.3, duration: 3))
        let saved = try store.saveTiming(timing, for: clip, golfer: "Sam")
        let movie = try store.url(for: saved, golfer: "Sam")
        let metadata = movie.deletingLastPathComponent().appending(path: "clip.json")
        var json = try XCTUnwrap(JSONSerialization.jsonObject(with: Data(contentsOf: metadata)) as? [String: Any])
        var context = try XCTUnwrap(json["context"] as? [String: Any])
        context.removeValue(forKey: "angle")
        json["context"] = context
        try JSONSerialization.data(withJSONObject: json).write(to: metadata)

        let restored = SwingVideoStore(directory: root)
        let legacyClips = try await restored.videos(for: "Sam")
        let legacy = try XCTUnwrap(legacyClips.first)
        XCTAssertNil(legacy.context.angle)
        XCTAssertEqual(legacy.timing, timing)
        XCTAssertThrowsError(try restored.saveAngle(.faceOn, for: legacy, golfer: "sam"))
        let labeled = try restored.saveAngle(.faceOn, for: legacy, golfer: "Sam")
        XCTAssertThrowsError(try restored.saveTiming(nil, for: legacy, golfer: "Sam"))
        let reopened = try await SwingVideoStore(directory: root).videos(for: "Sam")
        XCTAssertEqual(reopened.first?.context.angle, .faceOn)
        XCTAssertEqual(reopened.first?.timing, timing)
        XCTAssertEqual(try restored.url(for: labeled, golfer: "Sam"), movie)

        let cleared = try restored.saveTiming(nil, for: labeled, golfer: "Sam")
        XCTAssertThrowsError(try restored.saveAngle(.downTheLine, for: labeled, golfer: "Sam"))
        let corrected = try restored.saveAngle(.downTheLine, for: cleared, golfer: "Sam")
        let final = try await SwingVideoStore(directory: root).videos(for: "Sam")
        XCTAssertEqual(final, [corrected])
        XCTAssertEqual(final.first?.context.angle, .downTheLine)
        XCTAssertNil(final.first?.timing)
        XCTAssertEqual(final.first?.clearedTiming, true)
    }

    func testTimingCannotCrossProfilesOrResurrectDeletedClips() async throws {
        let root = try fixture()
        let store = SwingVideoStore(directory: root)
        let guest = try store.save(await incoming(root), context: XCTUnwrap(SwingVideoContext(golfer: nil)))
        let file = try store.url(for: guest, golfer: nil)
        let timing = try XCTUnwrap(SwingVideoTiming(takeaway: 0.3, top: 1, impact: 1.3, duration: 3))
        let tooLate = try XCTUnwrap(SwingVideoTiming(takeaway: 0, top: 1, impact: 4, duration: 5))
        XCTAssertThrowsError(try store.saveTiming(tooLate, for: guest, golfer: nil))
        for name in ["Guest", " Guest", "guest", "é", "e\u{301}"] {
            let clips = try await store.videos(for: name)
            XCTAssertTrue(clips.isEmpty)
            _ = try store.save(await incoming(root), context: XCTUnwrap(SwingVideoContext(golfer: name)))
            XCTAssertThrowsError(try store.url(for: guest, golfer: name))
            XCTAssertThrowsError(try store.saveTiming(timing, for: guest, golfer: name))
            XCTAssertThrowsError(try store.delete(guest, golfer: name))
        }
        let edited = try store.saveTiming(timing, for: guest, golfer: nil)
        let saved = try await SwingVideoStore(directory: root).videos(for: nil)
        XCTAssertEqual(saved.first?.timing, timing)
        XCTAssertThrowsError(try store.saveTiming(nil, for: guest, golfer: nil))
        XCTAssertThrowsError(try store.delete(guest, golfer: nil))
        let cleared = try store.saveTiming(nil, for: edited, golfer: nil)
        let reloaded = try await SwingVideoStore(directory: root).videos(for: nil)
        XCTAssertNil(reloaded.first?.timing)
        XCTAssertEqual(reloaded.first?.clearedTiming, true)
        try store.delete(cleared, golfer: nil)
        XCTAssertFalse(FileManager.default.fileExists(atPath: file.deletingLastPathComponent().path))
        XCTAssertThrowsError(try store.saveTiming(timing, for: cleared, golfer: nil))
        let remaining = try await store.videos(for: nil)
        let namedGuest = try await store.videos(for: "Guest")
        XCTAssertTrue(remaining.isEmpty)
        XCTAssertEqual(namedGuest.count, 1)
    }

    func testNonDestructiveTrimLegacyAndIndependentTimingSurviveReopen() async throws {
        let root = try fixture()
        let store = SwingVideoStore(directory: root)
        let staged = try await SwingVideoStore.prepare(root.appending(path: "source.mov"), directory: root) { _ in 60 }
        let clip = try store.save(staged, context: XCTUnwrap(SwingVideoContext(golfer: "Robin")))
        let movie = try store.url(for: clip, golfer: "Robin")
        let first = try XCTUnwrap(SwingVideoTiming(takeaway: 8, top: 8.8, impact: 9.1, duration: 60))
        let second = try XCTUnwrap(SwingVideoTiming(takeaway: 41, top: 42, impact: 42.25, duration: 60))
        let legacy = try store.saveTiming(first, for: clip, golfer: "Robin")
        XCTAssertThrowsError(try store.saveReview([], angle: .faceOn, for: legacy, golfer: "Robin"))
        let scan = SwingVideoSegment.matching([first, second], keeping: legacy.reviewSegments, duration: 60)
        XCTAssertEqual(scan.segments.count, 2)
        XCTAssertEqual(scan.segments.first?.timing, first)
        XCTAssertEqual(scan.estimates, [scan.segments[1].id: second])
        var edits = scan.segments
        edits[0].range = 7.5...11
        edits[1].timing = second
        let manual = try XCTUnwrap(SwingVideoSegment.manual(at: 25, in: edits, duration: 60))
        edits.insert(manual, at: 1)
        let saved = try store.saveReview(edits, angle: .downTheLine, for: legacy, golfer: "Robin")
        XCTAssertThrowsError(try store.saveReview(edits, angle: .faceOn, for: legacy, golfer: "Robin"))
        XCTAssertThrowsError(try store.saveReview(edits, angle: .faceOn, for: saved, golfer: "robin"))
        let loaded = try await SwingVideoStore(directory: root).videos(for: "Robin")
        XCTAssertEqual(loaded.first?.reviewSegments, edits)
        edits[2].timing = nil
        edits[2].clearedTiming = true
        edits[1].range = 23.25...27.4
        let changed = try store.saveReview(edits, angle: .faceOn, for: saved, golfer: "Robin")
        let reopened = try await SwingVideoStore(directory: root).videos(for: "Robin")
        XCTAssertEqual(reopened, [changed])
        XCTAssertEqual(changed.reviewSegments[0].timing, first)
        XCTAssertEqual(changed.reviewSegments[1].original, manual.range)
        XCTAssertTrue(changed.reviewSegments[2].clearedTiming)
        XCTAssertTrue(SwingVideoSegment.matching([first, second], keeping: changed.reviewSegments,
                                                 duration: 60).estimates.isEmpty)
        XCTAssertEqual(try store.url(for: changed, golfer: "Robin"), movie)
        XCTAssertEqual(try Data(contentsOf: movie), Data(repeating: 7, count: 1025))
        XCTAssertEqual(try FileManager.default.contentsOfDirectory(atPath: movie.deletingLastPathComponent().path).sorted(),
                       ["clip.json", "movie.mov"])
    }

    func testRangesRejectOverlapDuplicateIDsEscapedMarkersAndDeletedMovies() async throws {
        let root = try fixture()
        let store = SwingVideoStore(directory: root)
        let clip = try store.save(await incoming(root), context: XCTUnwrap(SwingVideoContext(golfer: nil)))
        let first = SwingVideoSegment(range: 0...1)
        let last = SwingVideoSegment(range: 2...3)
        let gap = try XCTUnwrap(SwingVideoSegment.manual(at: 1.5, in: [first, last], duration: 3))
        XCTAssertEqual(gap.available(in: [first, gap, last], duration: 3), 1...2)
        XCTAssertEqual(gap.range, 1...2)
        XCTAssertNil(SwingVideoSegment.manual(at: 0.5, in: [first], duration: 3))
        var escaped = first
        escaped.timing = try XCTUnwrap(SwingVideoTiming(takeaway: 0.2, top: 0.9, impact: 1.3, duration: 3))
        for invalid in [[first, SwingVideoSegment(range: 0.8...2)], [last, first], [escaped],
                        [first, SwingVideoSegment(range: 1...2, id: first.id)], [SwingVideoSegment(range: 1...1.1)],
                        [SwingVideoSegment(range: -1...1)], [SwingVideoSegment(range: 2...4)]] {
            XCTAssertThrowsError(try store.saveReview(invalid, angle: .faceOn, for: clip, golfer: nil))
        }
        try store.delete(clip, golfer: nil)
        XCTAssertThrowsError(try store.saveReview([first], angle: .faceOn, for: clip, golfer: nil))
    }

    func testDismissedMotionStaysHiddenButManualRecoveryCanReuseTheSameMovie() async throws {
        let root = try fixture()
        let store = SwingVideoStore(directory: root)
        let staged = try await SwingVideoStore.prepare(root.appending(path: "source.mov"), directory: root) { _ in 27 }
        let clip = try store.save(staged, context: XCTUnwrap(SwingVideoContext(golfer: "Alex")))
        let url = try store.url(for: clip, golfer: "Alex")
        let proposed = SwingVideoSegment.matching([], keeping: [], duration: 27, possible: [21...23])
        let found = try store.saveReview(proposed.segments, angle: .downTheLine, for: clip, golfer: "Alex")
        let dismissed = try XCTUnwrap(found.reviewSegments.first?.original)
        XCTAssertThrowsError(try store.saveReview([], angle: .downTheLine, dismissed: [20...28], for: found, golfer: "Alex"))
        XCTAssertThrowsError(try store.saveReview([], angle: .downTheLine, dismissed: [dismissed], for: found, golfer: nil))
        let removed = try store.saveReview([], angle: .downTheLine, dismissed: [dismissed], for: found, golfer: "Alex")
        XCTAssertThrowsError(try store.saveReview(proposed.segments, angle: .faceOn, for: found, golfer: "Alex"))
        let reopened = try await SwingVideoStore(directory: root).videos(for: "Alex")
        XCTAssertEqual(reopened, [removed])
        let timing = try XCTUnwrap(SwingVideoTiming(takeaway: 21, top: 22, impact: 22.3, duration: 27))
        let retry = SwingVideoSegment.matching([timing], keeping: removed.reviewSegments, duration: 27,
                                               possible: [21.1...23.2], dismissed: removed.dismissedRanges ?? [])
        XCTAssertTrue(retry.segments.isEmpty)
        var manual = try XCTUnwrap(SwingVideoSegment.manual(at: 21, in: [], duration: 27))
        manual.timing = timing
        let corrected = try store.saveReview([manual], angle: .faceOn, for: removed, golfer: "Alex")
        XCTAssertEqual(corrected.dismissedRanges, [dismissed])
        XCTAssertEqual(corrected.reviewSegments.first?.timing, timing)
        XCTAssertEqual(try store.url(for: corrected, golfer: "Alex"), url)
    }

    func testPreviouslyScannedPracticeSharesPaddingAndOneChosenShotSurvivesRelaunch() async throws {
        let root = try fixture()
        let store = SwingVideoStore(directory: root)
        let incoming = try await SwingVideoStore.prepare(root.appending(path: "source.mov"), directory: root) { _ in 27 }
        let clip = try store.save(incoming, context: XCTUnwrap(SwingVideoContext(golfer: "Sam")))
        let practice = try XCTUnwrap(SwingVideoTiming(takeaway: 18, top: 18.8, impact: 19.1, duration: 27))
        var old = SwingVideoSegment(range: 17...21.6, automatic: true)
        old.clearedTiming = true
        let previous = try store.saveReview([old], angle: .downTheLine, for: clip, golfer: "Sam")
        let found = SwingVideoSegment.matching([practice], keeping: previous.reviewSegments,
                                               duration: 27, possible: [21...23])
        XCTAssertTrue(found.estimates.isEmpty)
        XCTAssertEqual(found.segments.first?.id, old.id)
        XCTAssertEqual(found.segments.first?.clearedTiming, true)
        XCTAssertEqual(found.segments.count, 2)
        let later = try XCTUnwrap(found.segments.last)
        let marked = SwingVideoSegment.marking(old.id, in: found.segments)
        let updated = try store.saveReview(marked, angle: .downTheLine, for: previous, golfer: "Sam")
        XCTAssertThrowsError(try store.saveReview(found.segments, angle: .downTheLine, for: previous, golfer: "Sam"))
        XCTAssertThrowsError(try store.saveReview(marked, angle: .downTheLine, for: updated, golfer: "sam"))
        let reopened = try await SwingVideoStore(directory: root).videos(for: "Sam")
        let restored = try XCTUnwrap(reopened.first)
        XCTAssertEqual(SwingVideoSegment.preferred(in: restored.reviewSegments), old.id)
        let replacement = SwingVideoSegment.marking(later.id, in: restored.reviewSegments)
        XCTAssertEqual(replacement.filter { $0.isMyShot == true }.map(\.id), [later.id])
        let invalid = [marked[0], replacement[1]]
        XCTAssertThrowsError(try store.saveReview(invalid, angle: .downTheLine, for: restored, golfer: "Sam"))
        let chosen = try store.saveReview(replacement, angle: .faceOn, for: restored, golfer: "Sam")
        let otherView = try store.saveAngle(.downTheLine, for: chosen, golfer: "Sam")
        XCTAssertEqual(SwingVideoSegment.preferred(in: otherView.reviewSegments), later.id)
        let manual = try XCTUnwrap(SwingVideoSegment.manual(at: 6, in: otherView.reviewSegments, duration: 27))
        let isolated = SwingVideoSegment.marking(manual.id, in: [manual] + otherView.reviewSegments)
        let saved = try store.saveReview(isolated, angle: .downTheLine, for: otherView, golfer: "Sam")
        let final = try await SwingVideoStore(directory: root).videos(for: "Sam")
        XCTAssertEqual(final, [saved])
        XCTAssertEqual(SwingVideoSegment.preferred(in: saved.reviewSegments), manual.id)
        let unmarked = SwingVideoSegment.marking(nil, in: saved.reviewSegments)
        XCTAssertEqual(SwingVideoSegment.preferred(in: unmarked), later.id)
        XCTAssertTrue(unmarked.allSatisfy { $0.isMyShot != true })
    }

    func testMissingMovieIsRemovableAndMisplacedMetadataIsRejected() async throws {
        let root = try fixture()
        let store = SwingVideoStore(directory: root)
        let context = try XCTUnwrap(SwingVideoContext(golfer: "A"))
        let first = try store.save(await incoming(root), context: context)
        let second = try store.save(await incoming(root), context: context)
        let movie = try store.url(for: first, golfer: "A")
        let metadata = movie.deletingLastPathComponent().appending(path: "clip.json")
        let original = try Data(contentsOf: metadata)
        try JSONEncoder().encode(second).write(to: metadata)
        XCTAssertThrowsError(try store.url(for: first, golfer: "A"))
        XCTAssertThrowsError(try store.delete(first, golfer: "A"))
        try original.write(to: metadata)
        try FileManager.default.removeItem(at: movie)
        XCTAssertThrowsError(try store.url(for: first, golfer: "A"))
        XCTAssertThrowsError(try store.saveTiming(nil, for: first, golfer: "A"))
        try store.delete(first, golfer: "A")
        let remaining = try await store.videos(for: "A")
        XCTAssertEqual(remaining, [second])
        try store.delete(second, golfer: "A")
        XCTAssertTrue(store.namedGolfers.isEmpty)
    }

    func testFailedCancelledAndInterruptedImportsLeaveNoPublishedVideo() async throws {
        let root = try fixture()
        let source = root.appending(path: "source.mov")
        let library = root.appending(path: "SwingVideos")
        do {
            _ = try await SwingVideoStore.prepare(source, directory: root)
            XCTFail("Random bytes are not a playable movie")
        } catch SwingVideoStore.Failure.invalidMovie {}
        for duration in [Double.nan, 0, 181] {
            do {
                _ = try await SwingVideoStore.prepare(source, directory: root) { _ in duration }
                XCTFail("Invalid duration")
            } catch is SwingVideoStore.Failure {}
        }
        do {
            _ = try await SwingVideoStore.prepare(source, directory: root) { _ in throw CancellationError() }
            XCTFail("Cancellation must propagate")
        } catch is CancellationError {}
        do {
            _ = try await SwingVideoStore.prepare(source, directory: root) { _ in throw CocoaError(.fileWriteOutOfSpace) }
            XCTFail("Disk failure must propagate and discard the staged copy")
        } catch CocoaError.fileWriteOutOfSpace {}
        XCTAssertThrowsError(try SwingVideoStore.localAsset(URL(string: "https://example.invalid/clip.mov")!))
        XCTAssertTrue(try FileManager.default.contentsOfDirectory(atPath: library.path).isEmpty)
        let staged = try await incoming(root)
        let restored = SwingVideoStore(directory: root)
        XCTAssertTrue(try FileManager.default.contentsOfDirectory(atPath: library.path).isEmpty)
        XCTAssertThrowsError(try restored.save(staged, context: XCTUnwrap(SwingVideoContext(golfer: nil))))
        let videos = try await restored.videos(for: nil)
        XCTAssertTrue(videos.isEmpty)
        XCTAssertTrue(FileManager.default.fileExists(atPath: source.path))
    }
}
