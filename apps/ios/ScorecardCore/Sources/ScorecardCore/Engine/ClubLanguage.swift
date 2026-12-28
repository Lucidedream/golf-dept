import Foundation

public enum ClubLanguage: String, CaseIterable, Sendable {
    case system
    case english = "en"
    case simplified = "zh-Hans"
    case traditional = "zh-Hant"

    public func locale(preferredLanguages: [String] = Locale.preferredLanguages) -> Locale {
        let chosen = self == .system ? Self.match(preferredLanguages.first ?? "en") : self
        return Locale(identifier: chosen.rawValue)
    }

    public static func match(_ identifier: String) -> Self {
        let language = Locale.Language(identifier: identifier)
        guard language.languageCode == "zh" else { return .english }
        // Foundation infers the regional script when the tag has no explicit script.
        return language.script == "Hant" ? .traditional : .simplified
    }
}
