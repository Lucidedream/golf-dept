import Foundation
import XCTest
@testable import ScorecardCore

@MainActor
final class SwingWritingTests: XCTestCase {
    private func directory() throws -> URL {
        let url = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        try FileManager.default.createDirectory(at: url, withIntermediateDirectories: true)
        addTeardownBlock { try FileManager.default.removeItem(at: url) }
        return url
    }

    func testApprovedDraftReplacesOriginalOnlyWhenTranslationIsReady() throws {
        let root = try directory()
        let lessons = SwingThoughtStore(directory: root, notebook: .lessons)
        let thoughts = SwingThoughtStore(directory: root)
        let original = try lessons.save(.init(text: "OLD_PRIVATE"), for: "Alex")
        var edited = original.draft
        edited.text = "ROUGH_PRIVATE 一号木 停一下"
        edited.tagOverride = [.driver, .tempo]
        let request = try XCTUnwrap(SwingWriting(.rewrite, language: .english, text: edited.text))
        let proposal = try XCTUnwrap(SwingRewrite(response: "Driver: pause at the top.", to: request))
        XCTAssertEqual(proposal.translation.text, proposal.text)
        XCTAssertEqual(proposal.translation.language, "zh-Hans")
        XCTAssertNil(edited.approving(proposal, translation: "Not translated"))
        XCTAssertEqual(lessons.notes(for: "Alex"), [original])
        let draft = try XCTUnwrap(edited.approving(proposal, translation: "一号木：上杆顶点停一下。"))
        let updated = try lessons.save(draft, for: "Alex")
        XCTAssertEqual(updated.id, original.id)
        XCTAssertEqual(updated.date, original.date)
        XCTAssertEqual(updated.tags, [.driver, .tempo])
        XCTAssertNil(updated.onlinePreview)
        let restored = SwingThoughtStore(directory: root, notebook: .lessons)
        let note = try XCTUnwrap(restored.notes(for: "Alex").first)
        XCTAssertEqual(note.draft.text(in: .english), proposal.text)
        XCTAssertEqual(note.draft.text(in: .simplified), "一号木：上杆顶点停一下。")
        XCTAssertEqual(note.draft.text(in: .traditional), "一號木：上桿頂點停一下。")
        XCTAssertEqual(note.draft.translation(for: .english), "一号木：上杆顶点停一下。")
        XCTAssertEqual(note.draft.translation(for: .simplified), proposal.text)
        XCTAssertEqual(note.draft.translation(for: .traditional), proposal.text)
        let answer = SwingReference.lookup("Driver tempo?", in: .init(golfer: "Alex"), lessons: restored,
                                           thoughts: thoughts, language: .traditional)
        XCTAssertEqual(answer?.text, note.draft.text(in: .traditional))
        let folder = root.appendingPathComponent("SwingLessons")
        for url in try FileManager.default.contentsOfDirectory(at: folder, includingPropertiesForKeys: nil) {
            let contents = try String(contentsOf: url, encoding: .utf8)
            XCTAssertFalse(contents.contains("PRIVATE"))
        }
        XCTAssertThrowsError(try restored.save(draft, for: "Alex"))
    }

    func testChineseReviewAndBothSearchScriptsWithoutLeakingAcrossProfiles() throws {
        let root = try directory()
        let thoughts = SwingThoughtStore(directory: root)
        let lessons = SwingThoughtStore(directory: root, notebook: .lessons)
        let draft = SwingThoughtDraft(text: "messyPrivate grip relax")
        let request = try XCTUnwrap(SwingWriting(.rewrite, language: .traditional, text: draft.text))
        let proposal = try XCTUnwrap(SwingRewrite(response: "推桿：放鬆握桿。", to: request))
        XCTAssertEqual(proposal.translation.language, "en")
        XCTAssertEqual(proposal.translation.text, "推桿：放鬆握桿。")
        let approved = try XCTUnwrap(draft.approving(proposal, translation: "Putting: Relax your grip."))
        let note = try thoughts.save(approved, for: nil)
        let lesson = try lessons.save(approved, for: nil)
        try thoughts.save(.init(text: "Private golfer's grip"), for: "Guest")
        let search = ClubSearch(courses: [], bellwick: nil, archived: []) { _ in "" }
        func results(_ query: String) -> ClubSearch.Results {
            search.results(for: query, lessons: lessons.notes(for: nil), thoughts: thoughts.notes(for: nil))
        }
        for query in ["relax GRIP", "放鬆", "放松", "grip 推杆"] {
            XCTAssertEqual(results(query).lessons.map(\.id), [lesson.id])
            XCTAssertEqual(results(query).thoughts.map(\.id), [note.id])
        }
        XCTAssertTrue(results("messyPrivate").isEmpty)
        XCTAssertTrue(results("private golfer").isEmpty)
        XCTAssertTrue(results("  ").thoughts.isEmpty)
        XCTAssertEqual(thoughts.notes(for: nil, search: "放松").first?.id, note.id)
        try thoughts.forget(note.id, for: nil)
        let reloaded = try XCTUnwrap(SwingThoughtStore(directory: root).notes(for: nil).first)
        XCTAssertEqual(reloaded.draft.text(in: .traditional), proposal.text)
        XCTAssertEqual(reloaded.draft.translation(for: .english), proposal.text)
        XCTAssertFalse(reloaded.remembered)
        try thoughts.delete(note.id, for: nil)
        XCTAssertTrue(results("grip").thoughts.isEmpty)
    }

    func testOriginalAndLegacyEntriesRemainReadableAndPlainEditsInvalidateOldTranslations() throws {
        let store = SwingThoughtStore(directory: try directory())
        let original = SwingThoughtDraft(text: "Keep my hands soft.")
        let saved = try store.save(original, for: "Alex")
        XCTAssertEqual(saved.draft.text(in: .simplified), original.text)
        XCTAssertNil(saved.draft.translation(for: .english))
        let request = try XCTUnwrap(SwingWriting(.rewrite, language: .english, text: original.text))
        XCTAssertNil(SwingRewrite(response: "   ", to: request))
        XCTAssertNil(SwingRewrite(response: "轻握球杆", to: request))
        XCTAssertNil(SwingWriting(.rewrite, language: .english, text: String(repeating: "a", count: 6001)))
        let review = try XCTUnwrap(SwingRewrite(response: "Keep a light grip.", to: request))
        var both = try XCTUnwrap(saved.draft.approving(review, translation: "轻握球杆。"))
        let originalPair = both
        both.editText("新草稿", in: .traditional, original: originalPair)
        XCTAssertEqual(both.text(in: .english), "新草稿")
        XCTAssertNil(both.translation(for: .traditional))
        both.editText(originalPair.text(in: .traditional), in: .traditional, original: originalPair)
        XCTAssertEqual(both, originalPair)
        both.text = "Hold the finish."
        let edited = try store.save(both, for: "Alex")
        XCTAssertEqual(edited.draft.text(in: .traditional), both.text)
        XCTAssertTrue(store.notes(for: "Alex", search: "轻握").isEmpty)
    }

    func testFinalizedEditsTranslateExactWordingUnlessRewriteIsRequested() throws {
        let root = try directory()
        for notebook in [SwingThoughtStore.Notebook.lessons, .thoughts] {
            let store = SwingThoughtStore(directory: root, notebook: notebook)
            let rough = SwingThoughtDraft(text: "slow the takeaway")
            let first = try XCTUnwrap(rough.writingRequest(original: .init(), language: .traditional))
            XCTAssertEqual(first.operation, .rewrite)
            let review = try XCTUnwrap(SwingRewrite(response: "慢慢上桿。", to: first))
            let approved = try XCTUnwrap(rough.approving(review, translation: "Slow the takeaway."))
            let original = try store.save(approved, for: "Alex")
            var edit = original.draft
            edit.tagOverride = [.backswing]
            XCTAssertNil(edit.writingRequest(original: original.draft, language: .english))

            let wording = "## Takeaway\n\n- **Do not** rush.\n- Pause for 2 beats."
            edit.editText(wording, in: .english, original: original.draft)
            let translate = try XCTUnwrap(edit.writingRequest(original: original.draft, language: .english))
            XCTAssertEqual(translate.operation, .translate)
            XCTAssertEqual(translate.language, "zh-Hant")
            XCTAssertEqual(translate.text, wording)
            XCTAssertNil(edit.translated(translate, from: .english, response: "Not translated"))
            XCTAssertEqual(store.notes(for: "Alex"), [original])

            let rewrite = try XCTUnwrap(edit.writingRequest(original: original.draft, language: .english, rewrite: true))
            XCTAssertEqual(rewrite.operation, .rewrite)
            XCTAssertEqual(rewrite.language, "en")
            XCTAssertEqual(rewrite.text, wording)
            let translated = try XCTUnwrap(edit.translated(translate, from: .english, response: "別急，停兩拍。"))
            let saved = try store.save(translated, for: "Alex")
            XCTAssertEqual(saved.id, original.id)
            XCTAssertEqual(saved.draft.text(in: .english), wording)
            XCTAssertEqual(saved.draft.text(in: .traditional), "別急，停兩拍。")
            XCTAssertEqual(saved.tags, [.backswing])

            for language in [ClubLanguage.simplified, .traditional] {
                var revision = saved.draft
                let exact = language == .simplified ? "上杆停一拍。" : "上桿停一拍。"
                revision.editText(exact, in: language, original: saved.draft)
                let request = try XCTUnwrap(revision.writingRequest(original: saved.draft, language: language))
                XCTAssertEqual(request.operation, .translate)
                XCTAssertEqual(request.language, "en")
                XCTAssertEqual(request.text, exact)
                let final = try XCTUnwrap(revision.translated(request, from: language, response: "Pause for one beat."))
                XCTAssertEqual(final.text(in: language), exact)
                XCTAssertEqual(final.text(in: .english), "Pause for one beat.")
            }
        }
    }

    func testOnlyDraftThenApprovedTextReachBridge() async throws {
        let config = URLSessionConfiguration.ephemeral
        config.protocolClasses = [WritingStub.self]
        let session = URLSession(configuration: config)
        defer { session.invalidateAndCancel() }
        let service = try XCTUnwrap(ParChatService(endpoint: "https://notebook.invalid/v1/caddie", token: "fixture-token"))
        let request = try XCTUnwrap(SwingWriting(.rewrite, language: .english, text: "ROUGH 轻握"))
        let rewrite = await service.editNotebook(request, session: session)
        let review = try XCTUnwrap(SwingRewrite(response: try XCTUnwrap(rewrite), to: request))
        let translated = await service.editNotebook(review.translation, session: session)
        XCTAssertEqual(translated, "轻握球杆。")
        let unavailable = try XCTUnwrap(ParChatService(endpoint: "https://notebook.invalid/legacy", token: "fixture-token"))
        let failed = await unavailable.editNotebook(request, session: session)
        XCTAssertNil(failed)
    }
}

private final class WritingStub: URLProtocol, @unchecked Sendable {
    override class func canInit(with request: URLRequest) -> Bool { true }
    override class func canonicalRequest(for request: URLRequest) -> URLRequest { request }
    override func stopLoading() {}

    override func startLoading() {
        do {
            let object: Any
            if let data = request.httpBody {
                object = try JSONSerialization.jsonObject(with: data)
            } else {
                let stream = try XCTUnwrap(request.httpBodyStream)
                stream.open()
                defer { stream.close() }
                object = try JSONSerialization.jsonObject(with: stream)
            }
            let body = object as? [String: [String: String]]
            let rewrite = body?["notebook"]?["operation"] == "rewrite"
            let approved = "Keep a light grip."
            XCTAssertEqual(body, ["notebook": ["operation": rewrite ? "rewrite" : "translate",
                                               "language": rewrite ? "en" : "zh-Hans",
                                               "text": rewrite ? "ROUGH 轻握" : approved]])
            let url = try XCTUnwrap(request.url)
            let response = try XCTUnwrap(HTTPURLResponse(url: url, statusCode: url.lastPathComponent == "legacy" ? 400 : 200,
                httpVersion: nil, headerFields: ["Content-Type": "application/json"]))
            client?.urlProtocol(self, didReceive: response, cacheStoragePolicy: .notAllowed)
            client?.urlProtocol(self, didLoad: try JSONEncoder().encode(["reply": rewrite ? approved : "轻握球杆。"]))
            client?.urlProtocolDidFinishLoading(self)
        } catch { client?.urlProtocol(self, didFailWithError: error) }
    }
}
