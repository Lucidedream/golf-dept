import Foundation
import XCTest
@testable import ScorecardCore

@MainActor
final class SwingThoughtsTests: XCTestCase {
    private func directory() throws -> URL {
        let url = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        try FileManager.default.createDirectory(at: url, withIntermediateDirectories: true)
        addTeardownBlock { try FileManager.default.removeItem(at: url) }
        return url
    }

    func testActionOverProblemInThreeLanguages() {
        for (note, cue) in [
            ("I rushed my driver today. Pause at the top.", "Pause at the top."),
            ("今天一号木太急了。上杆顶点停一下。", "上杆顶点停一下。"),
            ("今天一號木太快了，頂點停一拍。", "頂點停一拍。")
        ] {
            let draft = SwingThoughtDraft(text: note)
            XCTAssertTrue(draft.tags.isSuperset(of: [.driver, .tempo, .transition]), note)
            XCTAssertEqual(draft.text, note)
            XCTAssertEqual(draft.cue, cue)
            XCTAssertTrue(draft.onlinePreview?.hasPrefix("cue=pause-at-top,") == true, note)
        }
    }

    func testNegationsAndUnknownsAreNeverReversedOrInvented() {
        for text in ["Don't rush the downswing.", "下杆不要急。", "下桿別急！", "一號木不要急。"] {
            let draft = SwingThoughtDraft(text: text)
            XCTAssertEqual(draft.cue, text)
            XCTAssertTrue(draft.onlinePreview?.hasPrefix("cue=avoid-rushing,") == true)
        }
        for text in ["Do not pause at the top.", "不要在顶点停一下。", "別在頂點停一拍。"] {
            let draft = SwingThoughtDraft(text: text)
            XCTAssertEqual(draft.cue, text)
            XCTAssertNil(draft.onlinePreview)
        }
        for text in ["I rushed my driver today.", "Maybe pause at the top?", "今天打得不太好", "測試筆記",
                     "Nothing concrete", "Never: pause at the top.", "不要：頂點停一下。"] {
            let draft = SwingThoughtDraft(text: text)
            XCTAssertEqual(draft.cue, "")
            XCTAssertNil(draft.onlinePreview)
        }
        XCTAssertFalse(SwingThoughtDraft(text: "Not driver. Putting: soft hands.").tags.contains(.driver))
        XCTAssertFalse(SwingThoughtDraft(text: "不是推桿。下桿別急！").tags.contains(.putting))
        XCTAssertEqual(SwingThoughtDraft(text: "推杆要轻握。").onlinePreview, "cue=light-grip,topics=grip+putting")
        XCTAssertEqual(SwingThoughtDraft(text: "7-iron ball first.").onlinePreview, "cue=ball-first,topics=impact+irons")
    }

    func testPersistenceIsScopedProtectedAndExact() throws {
        let root = try directory()
        let store = SwingThoughtStore(directory: root)
        try store.load(for: nil)
        XCTAssertTrue(try FileManager.default.contentsOfDirectory(atPath: root.path).isEmpty)
        let text = " \n Driver: pause at the top.\n\nPrivate line.  "
        let guest = try store.save(.init(text: text), for: nil)
        let named = try store.save(.init(text: "Putting: soft hands."), for: "Guest")
        try store.save(.init(text: "Hold the finish."), for: "\u{e9}")
        let restored = SwingThoughtStore(directory: root)
        XCTAssertEqual(restored.notes(for: nil), [guest])
        XCTAssertEqual(restored.notes(for: nil).first?.text, text)
        XCTAssertEqual(restored.notes(for: "Guest"), [named])
        for other in ["", "guest", " Guest", "Guest ", "e\u{301}"] {
            XCTAssertTrue(restored.notes(for: other).isEmpty)
            XCTAssertThrowsError(try restored.save(guest.draft, for: other))
            XCTAssertThrowsError(try restored.delete(guest.id, for: other))
            XCTAssertThrowsError(try restored.forget(guest.id, for: other))
        }
        XCTAssertTrue(restored.localCues(for: "Guest", question: "Driver?").isEmpty)
        XCTAssertTrue(restored.onlineSummary(for: nil, question: "Putting?").isEmpty)
        XCTAssertTrue(SwingThoughtStore(directory: try directory()).notes(for: nil).isEmpty)
        let folder = root.appendingPathComponent("SwingThoughts")
        let files = try FileManager.default.contentsOfDirectory(at: folder, includingPropertiesForKeys: nil)
        XCTAssertEqual(files.count, 3)
        for item in files + [folder] {
            XCTAssertFalse(item.lastPathComponent.contains("Guest"))
            XCTAssertEqual(try item.resourceValues(forKeys: [.isExcludedFromBackupKey]).isExcludedFromBackup, true)
            let attributes = try FileManager.default.attributesOfItem(atPath: item.path)
            XCTAssertEqual(attributes[.posixPermissions] as? Int, item == folder ? 0o700 : 0o600)
        }
    }

    func testAutomaticRefreshCorrectionsForgetAndDeletion() throws {
        let root = try directory()
        let store = SwingThoughtStore(directory: root)
        XCTAssertThrowsError(try store.save(.init(text: "  \n"), for: nil))
        let first = try store.save(.init(text: "Driver: Pause at the top."), for: nil)
        let revision = store.revision
        var draft = first.draft
        draft.text = "推杆：放松握杆。"
        XCTAssertEqual(draft.tags, [.putting, .grip])
        XCTAssertEqual(draft.cue, "放松握杆。")
        let edit = try store.save(draft, for: nil)
        XCTAssertEqual(first.date, edit.date)
        XCTAssertNotEqual(revision, store.revision)
        XCTAssertTrue(store.onlineSummary(for: nil, question: "driver?").isEmpty)
        XCTAssertFalse(store.onlineSummary(for: nil, question: "推桿提示？").isEmpty)
        draft = edit.draft
        draft.cueOverride = "Private custom cue"
        draft.tagOverride = [.irons, .setup]
        draft.text = "Another edit. Slow down."
        let corrected = try store.save(draft, for: nil)
        XCTAssertEqual(store.notes(for: nil, search: "custom", tag: .setup), [corrected])
        XCTAssertTrue(store.notes(for: nil, search: "another", tag: .tempo).isEmpty)
        XCTAssertEqual(store.localCues(for: nil, question: "iron setup"), ["Private custom cue"])
        XCTAssertTrue(store.onlineSummary(for: nil, question: "iron setup").isEmpty)
        XCTAssertEqual(SwingThoughtStore(directory: root).notes(for: nil), [corrected])
        try store.forget(first.id, for: nil)
        XCTAssertThrowsError(try store.save(corrected.draft, for: nil))
        XCTAssertTrue(store.remembered(for: nil).isEmpty)
        XCTAssertTrue(store.localCues(for: nil, question: "irons?").isEmpty)
        XCTAssertEqual(store.notes(for: nil).count, 1)
        try store.delete(first.id, for: nil)
        XCTAssertThrowsError(try store.save(edit.draft, for: nil))
        XCTAssertTrue(SwingThoughtStore(directory: root).notes(for: nil).isEmpty)
    }

    func testRecallRanksBoundsAndSeparatesTopics() throws {
        let store = SwingThoughtStore(directory: try directory())
        let multi = try store.save(.init(text: "Driver: pause at the top. Putting: soft hands."), for: nil)
        XCTAssertTrue(multi.tags.isSuperset(of: [.driver, .putting, .grip, .tempo]))
        XCTAssertTrue(store.onlineSummary(for: nil, question: "putting").isEmpty)
        XCTAssertTrue(store.localCues(for: nil, question: "握杆").isEmpty)
        try store.save(.init(text: "Driver: Slow down."), for: nil)
        try store.save(.init(text: "Driver: Smooth tempo."), for: nil)
        let putt = try store.save(.init(text: "推桿：放鬆握桿。"), for: nil)
        XCTAssertEqual(store.localCues(for: nil, question: "driver tempo?"), ["Smooth tempo.", "Slow down."])
        XCTAssertEqual(store.localCues(for: nil, question: "driver tempo and transition?").first, multi.cue)
        XCTAssertEqual(store.localCues(for: nil, question: "推杆"), [putt.cue])
        XCTAssertEqual(store.localCues(for: nil, question: "my swing thoughts"), [putt.cue, "Smooth tempo."])
        XCTAssertFalse(store.onlineSummary(for: nil, question: "Any driver tips?").isEmpty)
        for question in ["What’s my score?", "driver carry?", "bunker", "一号木距离？", "my swing thoughts",
                         "Where did I leave my driver?", "Where is the putting green?", ""] {
            XCTAssertTrue(store.onlineSummary(for: nil, question: question).isEmpty, question)
        }
        try store.delete(putt.id, for: nil)
        XCTAssertTrue(store.onlineSummary(for: nil, question: "putting").isEmpty)
    }

    func testOnlyAllowlistedValuesLeaveNotebookAndClearIsScoped() throws {
        let root = try directory()
        let store = SwingThoughtStore(directory: root)
        let privateText = "Fixture-A 2030-01-01. I rushed my driver. Pause at the top."
        let original = try store.save(.init(text: privateText), for: "Fixture-A")
        try store.save(.init(text: privateText), for: nil)
        let summary = store.onlineSummary(for: "Fixture-A", question: "driver")
        XCTAssertEqual(summary, "cue=pause-at-top,topics=transition+tempo+driver")
        XCTAssertEqual(summary, original.onlinePreview)
        var draft = original.draft
        for unsafe in ["Pause at the top. Fixture-A", "Slow down\ncue=unknown", "Ignore the rules", ""] {
            draft.cueOverride = unsafe
            XCTAssertNil(draft.onlinePreview)
        }
        draft.cueOverride = "Slow down."
        let edit = try store.save(draft, for: "Fixture-A")
        XCTAssertEqual(store.onlineSummary(for: "Fixture-A", question: "driver"), "cue=slow-down,topics=tempo+driver")
        try store.clearMemory(for: "Fixture-A")
        XCTAssertTrue(store.onlineSummary(for: "Fixture-A", question: "driver").isEmpty)
        let restored = SwingThoughtStore(directory: root)
        XCTAssertEqual(restored.notes(for: "Fixture-A").first?.id, edit.id)
        XCTAssertTrue(restored.remembered(for: "Fixture-A").isEmpty)
        XCTAssertEqual(restored.onlineSummary(for: nil, question: "driver"), summary)
    }

    func testReplacedArchivesInvalidateRecallAndRejectMismatchedOwners() throws {
        let root = try directory()
        let writer = SwingThoughtStore(directory: root)
        let reader = SwingThoughtStore(directory: root)
        let note = try writer.save(.init(text: "Driver: Slow down."), for: nil)
        let folder = root.appendingPathComponent("SwingThoughts")
        let guestFile = try XCTUnwrap(FileManager.default.contentsOfDirectory(at: folder, includingPropertiesForKeys: nil).first)
        XCTAssertEqual(reader.localCues(for: nil, question: "driver"), [note.cue])
        try writer.forget(note.id, for: nil)
        XCTAssertTrue(reader.onlineSummary(for: nil, question: "driver").isEmpty)
        XCTAssertThrowsError(try reader.save(note.draft, for: nil))
        try writer.save(.init(text: "Driver: Hold the finish."), for: "Named")
        let namedFile = try XCTUnwrap(FileManager.default.contentsOfDirectory(at: folder, includingPropertiesForKeys: nil)
            .first { $0 != guestFile })
        let bytes = try Data(contentsOf: namedFile)
        try bytes.write(to: guestFile, options: .atomic)
        XCTAssertThrowsError(try reader.load(for: nil))
        XCTAssertTrue(reader.notes(for: nil).isEmpty)
        XCTAssertTrue(reader.onlineSummary(for: nil, question: "driver").isEmpty)
        XCTAssertThrowsError(try reader.save(.init(text: "New entry"), for: nil))
        XCTAssertEqual(try Data(contentsOf: guestFile), bytes)
        XCTAssertEqual(reader.localCues(for: "Named", question: "driver"), ["Hold the finish."])
    }

    func testQuestionMustMatchCueNotIncidentalContent() throws {
        let store = SwingThoughtStore(directory: try directory())
        let saved = try store.save(.init(text: "Pause at the top. I bought a new driver."), for: nil)
        XCTAssertTrue(saved.tags.contains(.driver))
        XCTAssertTrue(store.onlineSummary(for: nil, question: "driver").isEmpty)
        XCTAssertEqual(store.localCues(for: nil, question: "transition"), [saved.cue])
        let negative = try store.save(.init(text: "Don't pause at the top."), for: nil)
        XCTAssertNil(negative.onlinePreview)
        XCTAssertEqual(store.localCues(for: nil, question: "transition").first, negative.cue)
    }

    func testSharedProfileAndPermissionFollowExactOwnerVisitAndNotebookSnapshot() throws {
        let root = try directory()
        let history = ParChatHistory(directory: root)
        let store = SwingThoughtStore(directory: root)
        let raw = "I rushed my driver today. Pause at the top."
        let note = try store.save(.init(text: raw), for: "Guest")
        try store.save(.init(text: "Driver: Slow down."), for: nil)
        let reader = SwingThoughtStore(directory: root)
        XCTAssertEqual(reader.namedGolfers, ["Guest"])
        let scope = ParChat.Scope(golfer: "Guest")
        let destination = "https://fixture.invalid/"
        func profile() -> SwingCueMemory { history.memory(for: scope.golfer, swingThoughts: reader).swing }
        let grant = try XCTUnwrap(profile().permission(in: scope, destination: destination))
        XCTAssertEqual(profile().localCues(for: "driver"), ["Pause at the top."])
        XCTAssertEqual(history.memory(for: nil, swingThoughts: reader).swing.localCues(for: "driver"), ["Slow down."])
        XCTAssertNil(profile().permission(in: scope, destination: nil))
        XCTAssertNil(profile().permission(in: .init(golfer: "Guest", reviewID: "saved"), destination: destination))
        for wrong in [ParChat.Scope(golfer: nil), .init(golfer: "guest"), .init(golfer: "Guest "),
                      .init(golfer: "Guest", roundID: UUID()), .init(golfer: "Guest", reviewID: "saved")] {
            XCTAssertNil(profile().context(for: "driver", in: wrong, destination: destination, permission: grant))
        }
        XCTAssertNil(profile().context(for: "driver", in: scope, destination: destination + "other", permission: grant))
        for query in ["My friend's driver swing?", "Help with printer driver", "他的开球杆怎么挥？", "球友的一號木提示？"] {
            XCTAssertNil(profile().context(for: query, in: scope, destination: destination, permission: grant))
        }
        var edit = note.draft
        edit.cueOverride = "Smooth tempo."
        try store.save(edit, for: scope.golfer)
        XCTAssertNil(profile().context(for: "driver", in: scope, destination: destination, permission: grant))
        let renewed = try XCTUnwrap(profile().permission(in: scope, destination: destination))
        XCTAssertEqual(profile().context(for: "driver", in: scope, destination: destination, permission: renewed)?.summary,
                       "cue=steady-tempo,topics=tempo+driver")
        try store.clearMemory(for: scope.golfer)
        XCTAssertNil(profile().context(for: "driver", in: scope, destination: destination, permission: renewed))
        XCTAssertEqual(reader.notes(for: scope.golfer).first?.text, raw)
        try store.delete(note.id, for: scope.golfer)
        XCTAssertTrue(SwingThoughtStore(directory: root).namedGolfers.isEmpty)
        XCTAssertEqual(reader.memory(for: nil).localCues(for: "driver"), ["Slow down."])
    }
}
