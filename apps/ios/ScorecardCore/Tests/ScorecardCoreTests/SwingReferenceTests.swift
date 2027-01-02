import Foundation
import XCTest
@testable import ScorecardCore

@MainActor
final class SwingReferenceTests: XCTestCase {
    private let scope = ParChat.Scope(golfer: "Alex")

    private func books() throws -> (SwingThoughtStore, SwingThoughtStore) {
        let url = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        try FileManager.default.createDirectory(at: url, withIntermediateDirectories: true)
        addTeardownBlock { try FileManager.default.removeItem(at: url) }
        return (SwingThoughtStore(directory: url, notebook: .lessons), SwingThoughtStore(directory: url))
    }

    func testCoachThenRememberedCueThenOnline() throws {
        let (lessons, thoughts) = try books()
        let lesson = try lessons.save(.init(text: "Driver tempo: Don't pause at the top.\nSwing through."), for: "Alex")
        let cue = try thoughts.save(.init(text: "Driver: Pause at the top."), for: "Alex")
        func match() -> SwingReference? {
            SwingReference.lookup("How do I improve my driver tempo?", in: scope, lessons: lessons, thoughts: thoughts)
        }
        XCTAssertEqual(match()?.text, lesson.text)
        XCTAssertEqual(match()?.citation.source, .lesson)
        XCTAssertTrue(lessons.memory(for: "Alex").cues.isEmpty)
        XCTAssertNil(lesson.onlinePreview)
        var old = lesson.draft
        old.remembered = false
        try lessons.save(old, for: "Alex")
        XCTAssertEqual(match()?.text, cue.cue)
        XCTAssertEqual(match()?.citation.source, .thought)
        try thoughts.forget(cue.id, for: "Alex")
        XCTAssertNil(match())
        XCTAssertEqual(lessons.notes(for: "Alex").count, 1)
    }

    func testPersistenceRankingAndCorrection() throws {
        let url = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: url) }
        let writer = SwingThoughtStore(directory: url, notebook: .lessons)
        let reader = SwingThoughtStore(directory: url, notebook: .lessons)
        let thoughts = SwingThoughtStore(directory: url)
        let date = Date(timeIntervalSince1970: 1_000)
        let lesson = try writer.save(.init(text: "Driver grip: keep the pressure light."), for: "Alex", lessonDate: date)
        try writer.save(.init(text: "Driver grip: avoid squeezing."), for: "Alex", lessonDate: date.addingTimeInterval(-50))
        let latest = try writer.save(.init(text: "Grip: hold softly."), for: "Alex", lessonDate: date.addingTimeInterval(50))
        func match(_ question: String) -> SwingReference? {
            SwingReference.lookup(question, in: scope, lessons: reader, thoughts: thoughts)
        }
        XCTAssertEqual(match("我的一號木握桿要注意什麼？")?.text, lesson.text)
        XCTAssertEqual(match("What was my last swing lesson?")?.text, latest.text)
        XCTAssertEqual(match("What did my coach say about driver grip?")?.citation.date, date)
        XCTAssertEqual(SwingThoughtStore(directory: url, notebook: .lessons).namedGolfers, ["Alex"])
        XCTAssertTrue(thoughts.notes(for: "Alex").isEmpty)
        var draft = lesson.draft
        draft.text = "Push the ground away."
        draft.tagOverride = [.irons, .transition]
        try writer.save(draft, for: "Alex")
        XCTAssertEqual(match("Iron downswing tips?")?.text, draft.text)
        XCTAssertThrowsError(try reader.save(lesson.draft, for: "Alex"))
        try writer.delete(lesson.id, for: "Alex")
        XCTAssertNil(match("Iron downswing tips?"))
        XCTAssertEqual(try url.appendingPathComponent("SwingLessons").resourceValues(
            forKeys: [.isExcludedFromBackupKey]).isExcludedFromBackup, true)
    }

    func testWeakOrUnrelatedMatchesDoNotDisplaceBetterAnswers() throws {
        let (lessons, thoughts) = try books()
        try lessons.save(.init(text: "Driver: hold the finish."), for: "Alex")
        try lessons.save(.init(text: "Putting: Keep your grip light."), for: "Alex")
        let cue = try thoughts.save(.init(text: "Driver: Slow down."), for: "Alex")
        func match(_ question: String) -> SwingReference? {
            SwingReference.lookup(question, in: scope, lessons: lessons, thoughts: thoughts)
        }
        XCTAssertEqual(match("driver tempo?")?.text, cue.cue)
        for question in ["driver grip?", "How do I fix my slice with driver?", "What is my driver carry?",
                         "How many putts?", "Where is the putting green?", "My partner needs driver tips",
                         "How should I play this hole?", "What should I do about bunker shots?", "一号木距离？"] {
            XCTAssertNil(match(question), question)
        }
        let fix = try lessons.save(.init(text: "一号木右曲：先检查杆面。"), for: "Alex")
        XCTAssertEqual(match("How do I fix my driver slice?")?.text, fix.text)
        XCTAssertNil(match("How do I fix my hook?"))
    }

    func testSpecificQuestionsAndLocalThoughtContext() throws {
        let (lessons, thoughts) = try books()
        let lesson = try lessons.save(.init(text: "Keep the trail elbow close on the way down."), for: "Alex")
        try lessons.save(.init(text: "Driver: hold the finish."), for: "Alex")
        let thought = try thoughts.save(.init(text: "Driver slice: Square the face."), for: "Alex")
        func match(_ question: String) -> SwingReference? {
            SwingReference.lookup(question, in: scope, lessons: lessons, thoughts: thoughts)
        }
        XCTAssertEqual(match("What did my coach say about my trail elbow?")?.text, lesson.text)
        XCTAssertNil(match("What did my coach say about my lead elbow?"))
        XCTAssertEqual(match("教练说我下挥时手肘要怎样？")?.text, lesson.text)
        XCTAssertNil(match("How do I improve my driver launch angle?"))
        XCTAssertEqual(match("How do I fix my driver slice?")?.text, thought.cue)
        XCTAssertEqual(match("我上次的揮桿課學了什麼？")?.text, "Driver: hold the finish.")
        XCTAssertNil(match("What should I do about elbow pain?"))
    }

    func testLiveQuestionsRequireUniqueSelectedPlayer() throws {
        let (lessons, thoughts) = try books()
        try lessons.save(.init(text: "Relax your grip."), for: "Alex")
        var round = GolfRound(courseName: "Course", dateYmd: 0, holeCount: 9,
                              nines: [0, GolfLimits.noNine], par: Array(repeating: 4, count: 9))
        round.players[0] = GolfPlayer(name: "Alex", tee: "Club", holeCount: 9)
        round.players[1] = GolfPlayer(name: "Robin", tee: "Club", holeCount: 9)
        let live = ParChat.Scope(golfer: "Alex", roundID: UUID(), hole: 1)
        func reference(_ slot: Int) -> SwingReference? {
            SwingReference.lookup("Grip tips?", in: live, lessons: lessons, thoughts: thoughts, round: round, slot: slot)
        }
        XCTAssertEqual(reference(0)?.citation.source, .lesson)
        XCTAssertNil(reference(1))
        round.players[1] = round.players[0]
        XCTAssertNil(reference(0))
    }

    func testScopeAndOfflineHistoryAreIsolated() throws {
        let (lessons, thoughts) = try books()
        try lessons.save(.init(text: "Pause at the top."), for: "Alex")
        let question = "My tempo?"
        for other in [ParChat.Scope(golfer: nil), .init(golfer: "alex"), .init(golfer: "Alex ", roundID: UUID()),
                      .init(golfer: "Alex", reviewID: "saved")] {
            XCTAssertNil(SwingReference.lookup(question, in: other, lessons: lessons, thoughts: thoughts))
        }
        let local = try XCTUnwrap(SwingReference.lookup(question, in: scope, lessons: lessons, thoughts: thoughts))
        for caddie in [Caddie.hound, .whippet] {
            var chat = try XCTUnwrap(ParChat(question: question, scope: scope, caddie: caddie))
            let id = chat.turns[0].id
            XCTAssertTrue(chat.answer(local, turnID: id))
            XCTAssertFalse(chat.answer("Duplicate", turnID: id, endpoint: "bridge"))
            let restored = try JSONDecoder().decode(ParChat.self, from: JSONEncoder().encode(chat))
            XCTAssertEqual(restored.turns[0].swingCitation, local.citation)
            XCTAssertFalse(restored.turns[0].online)
            XCTAssertEqual(restored.turns[0].answer, "Pause at the top.")
            XCTAssertTrue(restored.onlineHistory(in: scope, endpoint: "bridge").isEmpty)
        }
    }
}
