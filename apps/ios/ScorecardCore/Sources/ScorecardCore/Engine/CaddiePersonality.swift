import Foundation

/// SOUL.json supplies offline automatic cues and the bridge's trusted personality guidance.
struct CaddiePersonality: Decodable, Sendable {
    let contextHeader: String
    let voice: String
    let clubPolicy: String
    let maximumClubGap: Int
    let strategy: String
    let par3: String
    let long4: String
    let par4: String
    let par5: String
    let unknownHole: String
    let clubAdvice: String
    let followUp: String
    let practiceDrill: String
    let practicePurpose: String
    let missPractice: String
    let goalPractice: String
    let tee: String
    let chip: String
    let warmUp: String
    let feedbackUnder: String
    let feedbackOnePutt: String
    let feedbackFairway: String
    let feedbackReset: String
    let feedbackPutting: String

    private struct Book: Decodable {
        let boundaries: String
        let profiles: [String: CaddiePersonality]
    }

    private static let book: Book = {
        guard let url = Bundle.module.url(forResource: "SOUL", withExtension: "json"),
              let data = try? Data(contentsOf: url),
              let book = try? JSONDecoder().decode(Book.self, from: data),
              Caddie.allCases.allSatisfy({ book.profiles[$0.rawValue] != nil }) else {
            preconditionFailure("Missing or invalid bundled caddie SOUL")
        }
        return book
    }()

    static func profile(_ caddie: Caddie) -> Self {
        book.profiles[caddie.rawValue]!
    }

    static func context(_ caddie: Caddie, facts: [String], memory: CaddieMemory?,
                        performance: GolfPerformanceProfile? = nil, question: String = "",
                        courseEvidence: String? = nil, swing: SwingCueMemory.Context? = nil) -> String {
        let summary = String((memory?.onlineSummary ?? "").unicodeScalars.prefix(600))
        let memoryLine = summary.isEmpty ? nil : "Remembered golf values (conversation sources are unconfirmed; current input takes precedence): \(summary)"
        var text = profile(caddie).contextHeader
        let swingLine = swing.map { "Golfer's own swing reminders (not observed faults or prescribed advice): \($0.summary)" }
        let lines = [memoryLine, swingLine].compactMap { $0 }
        let budget = 2000 - lines.reduce(0) { $0 + $1.unicodeScalars.count + 1 }
        // Reserve consented memory space and keep factual records whole, including their numbers.
        for fact in facts where text.unicodeScalars.count + fact.unicodeScalars.count + 1 <= budget {
            text += "\n" + fact
        }
        if let courseEvidence, !courseEvidence.isEmpty,
           text.unicodeScalars.count + courseEvidence.unicodeScalars.count + 1 <= budget {
            text += "\n" + courseEvidence
        }
        if let performance {
            let evidence = performance.summary(for: question, limit: budget - text.unicodeScalars.count - 1)
            if !evidence.isEmpty { text += "\n" + evidence }
        }
        for line in lines { text += "\n" + line }
        return text
    }
}
