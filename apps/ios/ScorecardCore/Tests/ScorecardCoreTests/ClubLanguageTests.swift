import XCTest
import ScorecardCore

final class ClubLanguageTests: XCTestCase {
    func testSystemUsesPrimaryLanguageAndHonorsExplicitScript() {
        for id in ["zh-TW", "zh-HK", "zh_MO", "zh-Hant", "zh-Hant-CN", "zh-Hant-US"] {
            XCTAssertEqual(ClubLanguage.system.locale(preferredLanguages: [id]).identifier, "zh-Hant", id)
        }
        for id in ["zh", "zh-CN", "zh_SG", "zh-Hans", "zh-Hans-HK", "zh-Hans-TW"] {
            XCTAssertEqual(ClubLanguage.system.locale(preferredLanguages: [id]).identifier, "zh-Hans", id)
        }
        for ids in [[], ["en-TW"], ["fr-CN", "zh-TW"], ["ja"], [""]] {
            XCTAssertEqual(ClubLanguage.system.locale(preferredLanguages: ids).identifier, "en")
        }
    }

    func testOverrideWinsRegardlessOfSystemLanguage() {
        for language in [ClubLanguage.english, .traditional, .simplified] {
            for id in ["en-US", "zh-TW", "zh-CN"] {
                XCTAssertEqual(language.locale(preferredLanguages: [id]).identifier, language.rawValue)
            }
        }
    }
}
