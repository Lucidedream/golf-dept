import Foundation

public struct SwingWriting: Encodable, Equatable, Sendable {
    public enum Operation: String, Encodable, Sendable { case rewrite, translate }
    public static let limit = 6000
    public let operation: Operation
    public let language: String
    public let text: String

    public init?(_ operation: Operation, language: ClubLanguage, text: String) {
        guard language != .system, !text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty,
              text.unicodeScalars.count <= Self.limit else { return nil }
        self.operation = operation
        self.language = language.rawValue
        self.text = text
    }

    public func accepts(_ result: String) -> Bool {
        guard result.unicodeScalars.count <= Self.limit else { return false }
        let han = result.range(of: #"\p{Han}"#, options: .regularExpression) != nil
        return language == "en" ? !han && result.range(of: "[A-Za-z]", options: .regularExpression) != nil : han
    }
}

public struct SwingRewrite: Equatable, Sendable {
    public let text: String
    public let language: ClubLanguage
    public let translation: SwingWriting

    public init?(response: String, to request: SwingWriting) {
        guard request.operation == .rewrite, request.accepts(response),
              let language = ClubLanguage(rawValue: request.language),
              let translation = SwingWriting(.translate, language: language == .english ? .simplified : .english,
                                              text: response) else { return nil }
        self.text = response
        self.language = language
        self.translation = translation
    }
}

struct SwingChinese: Codable, Equatable, Sendable {
    let text: String
    let traditional: Bool

    func display(_ language: ClubLanguage) -> String {
        if (language == .traditional) == traditional { return text }
        return text.applyingTransform(StringTransform(traditional ? "Hant-Hans" : "Hans-Hant"), reverse: false) ?? text
    }
}
