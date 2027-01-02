import Foundation

/// A display-only projection. Neither the saved answer nor the next chat request is rewritten.
public struct ParMarkdown: Sendable {
    public struct Block: Identifiable, Sendable {
        public enum Kind: Equatable, Sendable {
            case paragraph, heading(Int), code, rule, table
        }

        public let id: Int
        public let kind: Kind
        public let marker: String?
        public let depth: Int
        public let quoted: Bool
        public fileprivate(set) var text = AttributedString()
        public fileprivate(set) var rows: [[AttributedString]] = []
    }

    public private(set) var blocks: [Block] = []

    /// Some notebook replies wrap the entire document in a Markdown code fence.
    public init(notebook source: String) {
        let trimmed = source.trimmingCharacters(in: .whitespacesAndNewlines)
        let lines = trimmed.split(omittingEmptySubsequences: false, whereSeparator: \.isNewline)
        if lines.count >= 3, let first = lines.first?.lowercased(),
           first == "```markdown" || first == "```md", lines.last == "```",
           !lines.dropFirst().dropLast().contains("```") {
            self.init(lines.dropFirst().dropLast().joined(separator: "\n"))
        } else {
            self.init(source)
        }
    }

    public init(_ source: String, streaming: Bool = false) {
        let input = Self.prepare(source, streaming: streaming)
        let options = AttributedString.MarkdownParsingOptions(interpretedSyntax: .full,
                                                              failurePolicy: .returnPartiallyParsedIfPossible)
        guard let parsed = try? AttributedString(markdown: input, options: options) else {
            blocks = [Block(id: 0, kind: .paragraph, marker: nil, depth: 0, quoted: false,
                            text: AttributedString(input))]
            return
        }
        var seenItems = Set<Int>()
        for run in parsed.runs {
            let inline = run.inlinePresentationIntent ?? []
            guard !inline.contains(.inlineHTML), !inline.contains(.blockHTML),
                  let components = run.presentationIntent?.components, let first = components.first else { continue }
            var id = first.identity
            var kind = Block.Kind.paragraph
            var item: (id: Int, number: Int)?
            var ordered = false
            var depth = 0
            var quoted = false
            var row = 0
            var column = 0
            for component in components {
                switch component.kind {
                case .header(let level): kind = .heading(level)
                case .codeBlock: kind = .code
                case .thematicBreak: kind = .rule
                case .blockQuote: quoted = true
                case .listItem(let number):
                    if item == nil { item = (component.identity, number) }
                    depth += 1
                case .orderedList where depth == 1: ordered = true
                case .table: kind = .table; id = component.identity
                case .tableRow(let index): row = index
                case .tableCell(let index): column = index
                default: break
                }
            }
            if blocks.last?.id != id {
                var marker: String?
                if let item, seenItems.insert(item.id).inserted {
                    marker = ordered ? "\(item.number)." : "•"
                }
                blocks.append(Block(id: id, kind: kind, marker: marker, depth: depth, quoted: quoted))
            }
            guard kind != .rule else { continue }
            let index = blocks.count - 1
            var part = AttributedString(parsed[run.range])
            part.presentationIntent = nil
            part.imageURL = nil
            if let url = run.link, url.scheme?.lowercased() != "https" || url.host?.isEmpty != false ||
                url.user != nil || url.password != nil || run.imageURL != nil {
                part.link = nil
            }
            if inline.contains(.softBreak) || inline.contains(.lineBreak) { part = AttributedString("\n") }
            if kind == .table {
                // Foundation omits runs for empty cells. Preserve their original column indices.
                while blocks[index].rows.count <= row { blocks[index].rows.append([]) }
                while blocks[index].rows[row].count <= column { blocks[index].rows[row].append(AttributedString()) }
                blocks[index].rows[row][column].append(part)
            } else {
                blocks[index].text.append(part)
            }
        }
        // A pipe header isn't recognized as a table until its separator row is complete.
        if streaming, let last = blocks.last, last.kind == .paragraph, last.text.characters.first == "|" {
            let lines = String(last.text.characters).components(separatedBy: "\n")
            if lines.count == 1 || (lines.count == 2 && lines[1].allSatisfy({ "|:- ".contains($0) })) {
                let labels = lines[0].split(separator: "|").map { $0.trimmingCharacters(in: .whitespaces) }
                blocks[blocks.count - 1].text = AttributedString(labels.filter { !$0.isEmpty }.joined(separator: " · "))
            }
        }
    }

    public var plainText: String {
        blocks.compactMap { block in
            if block.kind == .rule { return nil }
            if block.kind == .table, let headers = block.rows.first {
                if block.rows.count == 1 { return headers.map { String($0.characters) }.joined(separator: ", ") }
                return block.rows.dropFirst().map { row in
                    row.indices.compactMap { index -> String? in
                        let value = String(row[index].characters)
                        guard !value.isEmpty else { return nil }
                        let label = index < headers.count ? String(headers[index].characters) : ""
                        return label.isEmpty ? value : "\(label): \(value)"
                    }.joined(separator: ", ")
                }.joined(separator: "\n")
            }
            return String(block.text.characters).trimmingCharacters(in: .whitespacesAndNewlines)
        }.joined(separator: "\n")
    }

    private static func prepare(_ source: String, streaming: Bool) -> String {
        var text = source.replacingOccurrences(of: "\r\n", with: "\n")
        // Models often indent bullets under "1." by two spaces instead of CommonMark's three.
        if text.contains("\n  ") || text.contains("```") || text.contains("~~~") {
            var indent = 0
            var fenced = false
            text = text.components(separatedBy: "\n").map { line in
                if line.hasPrefix("```") || line.hasPrefix("~~~") { fenced.toggle() }
                guard !fenced else { return line }
                if let match = line.firstMatch(of: #/^\d{1,3}[.)] /#) { indent = match.output.count }
                else if !line.isEmpty && !line.hasPrefix(" ") { indent = 0 }
                if indent > 2, line.firstMatch(of: #/^  (?:[-+*]|\d+[.)]) /#) != nil {
                    return String(repeating: " ", count: indent - 2) + line
                }
                return line
            }.joined(separator: "\n")
            if fenced { return text }
        }
        if !streaming && text == "*" { return "\\*" }
        guard !text.isEmpty else { return text }
        let start = text.lastIndex(of: "\n").map { text.index(after: $0) } ?? text.startIndex
        var tail = String(text[start...])
        guard !tail.hasPrefix("```"), !tail.hasPrefix("~~~") else { return text }
        if let link = tail.firstMatch(of: #/!?\[([^\[\]]*)\]\([^)]*$/#) {
            tail.replaceSubrange(link.range, with: link.1)
        } else if streaming, let label = tail.firstMatch(of: #/!?\[([^\[\]]*)\]?$/#) {
            tail.replaceSubrange(label.range, with: label.1)
        }
        // Only repair open delimiters at word boundaries. Never strip punctuation from golf scores.
        if let open = tail.firstMatch(of: #/(?:^|\s)(\*\*|__|~~|`)([^\s*_~`][^*_~`]*)(?:[*_~])?$/#) {
            tail.removeSubrange(open.1.startIndex..<tail.endIndex)
            tail += open.2
        } else if let open = tail.firstMatch(of: #/(?:^|\s)([*_])([\p{L}][^*_]*)$/#) {
            tail.removeSubrange(open.1.startIndex..<tail.endIndex)
            tail += open.2
        } else if streaming, let delimiter = tail.firstMatch(of: #/(?:^|\s)([*_`~]{1,2})$/#) {
            tail.removeSubrange(delimiter.1.startIndex..<tail.endIndex)
        }
        text.replaceSubrange(start..., with: tail)
        return text
    }
}
