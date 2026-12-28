import Foundation
import ScorecardCore

enum ClubL10n {
    static let preferenceKey = "clubLanguage"

    nonisolated static func bundle(for locale: Locale) -> Bundle? {
        let language = ClubLanguage.match(locale.identifier)
        guard let url = Bundle.main.url(forResource: language.rawValue, withExtension: "lproj") else { return nil }
        return Bundle(url: url)
    }

    nonisolated static func text(_ key: String, locale: Locale) -> String {
        bundle(for: locale)?.localizedString(forKey: key, value: key, table: nil) ?? key
    }

    nonisolated static func displayDate(_ dateYmd: UInt16, locale: Locale) -> String {
        let calendar = Calendar(identifier: .gregorian)
        guard let parts = GolfDateCodec.decode(dateYmd),
              let date = calendar.date(from: DateComponents(year: parts.year, month: parts.month, day: parts.day)) else {
            return String(localized: "Undated", locale: locale)
        }
        return date.formatted(Date.FormatStyle(date: .abbreviated, time: .omitted, locale: locale, calendar: calendar))
    }
}

extension String {
    // Foundation's locale argument formats substitutions but doesn't choose the .lproj.
    nonisolated init(localized key: String.LocalizationValue, locale: Locale) {
        self.init(localized: key, bundle: ClubL10n.bundle(for: locale) ?? .main, locale: locale)
    }
}

extension GolfRound {
    func displayDate(locale: Locale) -> String {
        ClubL10n.displayDate(dateYmd, locale: locale)
    }
}
