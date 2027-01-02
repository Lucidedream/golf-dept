import XCTest
@testable import ScorecardCore

final class ParMarkdownTests: XCTestCase {
    func testNotebookRendersWrappedLessonWithoutExposingFormattingInSnippets() {
        let text = "## 一号木\n\n1. **停一拍**。\n2. Keep a *balanced* finish."
        for source in [text, "```markdown\n\(text)\n```", "```md\n\(text)\n```"] {
            let lesson = ParMarkdown(notebook: source)
            XCTAssertEqual(lesson.blocks.map(\.kind), [.heading(2), .paragraph, .paragraph])
            XCTAssertEqual(lesson.blocks.compactMap(\.marker), ["1.", "2."])
            XCTAssertEqual(lesson.plainText, "一号木\n停一拍。\nKeep a balanced finish.")
        }
        XCTAssertEqual(ParMarkdown(notebook: "```text\n**literal**\n```").blocks.first?.kind, .code)
    }

    func testGolfPlanUsesSemanticSectionsAndNestedLists() {
        let plan = ParMarkdown("""
        ## Play the **safe** side

        1. Pick a *target*.
          - Check the wind.
          - Leave `145 yd`.
        2. Swing smoothly.

        > Favor the middle.
        > Avoid the bunker.

        ---

        ```text
        Carry   145 yd
        ```
        """)
        XCTAssertEqual(plan.blocks.map(\.kind), [.heading(2), .paragraph, .paragraph, .paragraph,
                                                 .paragraph, .paragraph, .rule, .code])
        XCTAssertEqual(plan.blocks.compactMap(\.marker), ["1.", "•", "•", "2."])
        XCTAssertEqual(plan.blocks.map(\.depth), [0, 1, 2, 2, 1, 0, 0, 0])
        XCTAssertTrue(plan.blocks[0].text.runs.contains { $0.inlinePresentationIntent?.contains(.stronglyEmphasized) == true })
        XCTAssertTrue(plan.blocks[1].text.runs.contains { $0.inlinePresentationIntent?.contains(.emphasized) == true })
        XCTAssertTrue(plan.blocks[3].text.runs.contains { $0.inlinePresentationIntent?.contains(.code) == true })
        XCTAssertTrue(plan.blocks[5].quoted)
        XCTAssertEqual(plan.plainText, """
        Play the safe side
        Pick a target.
        Check the wind.
        Leave 145 yd.
        Swing smoothly.
        Favor the middle.
        Avoid the bunker.
        Carry   145 yd
        """)
    }

    func testYardageTableKeepsEmptyCellsAndReadableLabels() throws {
        let answer = ParMarkdown("""
        | Club | Carry | Miss |
        |:---|---:|:---|
        | **7-iron** | 145 yd | -1 |
        | 6-iron | | +2 |
        """)
        let table = try XCTUnwrap(answer.blocks.first)
        XCTAssertEqual(table.kind, .table)
        XCTAssertEqual(table.rows.map { $0.map { String($0.characters) } },
                       [["Club", "Carry", "Miss"], ["7-iron", "145 yd", "-1"], ["6-iron", "", "+2"]])
        XCTAssertEqual(answer.plainText, "Club: 7-iron, Carry: 145 yd, Miss: -1\nClub: 6-iron, Miss: +2")
    }

    func testPartialMarkupKeepsWordsWhenClosingTokensArriveLater() {
        for (input, expected) in [("Take **one more", "Take one more"), ("Take **one more*", "Take one more"),
                                  ("Take **one more**", "Take one more"), ("Aim *left", "Aim left"),
                                  ("See [the guide](https://exam", "See the guide"),
                                  ("See [the gu", "See the gu"), ("Use `7-iron", "Use 7-iron"),
                                  ("Carry **", "Carry"), ("```text\n7-iron  145", "7-iron  145")] {
            XCTAssertEqual(ParMarkdown(input, streaming: true).plainText, expected, input)
        }
        XCTAssertEqual(ParMarkdown("Carry **145 yd").plainText, "Carry 145 yd")
        XCTAssertEqual(ParMarkdown("| Club | Carry |\r\n| --- |", streaming: true).plainText, "Club · Carry")
        XCTAssertEqual(ParMarkdown("```text\n*literal", streaming: true).plainText, "*literal")
        XCTAssertEqual(ParMarkdown("| Club | Carry |\n|---|---|\n|7i| **14", streaming: true).plainText,
                       "Club: 7i, Carry: 14")
    }

    func testScoresLiteralAsterisksAndBreaksAreNotListOrEmphasisMarkers() {
        let scores = "-1\n+2\n3–5 yards with a 7-iron\n145–150 yd; 2 * 3 = 6; 4* denotes a stroke."
        XCTAssertEqual(ParMarkdown(scores).plainText, scores)
        XCTAssertEqual(ParMarkdown("*").plainText, "*")
        XCTAssertEqual(ParMarkdown("A \\*literal\\* star.  \nKeep the line.").plainText, "A *literal* star.\nKeep the line.")
    }

    func testLinksUseOnlySafeLabelsAndNoHTMLOrImageAttributes() {
        let answer = ParMarkdown("""
        [Rules](https://example.invalid/guide) [Other](javascript:bad) [User](https://name@example.invalid)
        ![Map](https://example.invalid/pixel.png) <b>Club</b>

        <script>untrusted()</script>
        """)
        let runs = answer.blocks.flatMap { $0.text.runs }
        XCTAssertEqual(runs.compactMap { $0.link?.absoluteString }, ["https://example.invalid/guide"])
        XCTAssertTrue(runs.allSatisfy { $0.imageURL == nil })
        XCTAssertEqual(answer.plainText, "Rules Other User\nMap Club")
    }
}
