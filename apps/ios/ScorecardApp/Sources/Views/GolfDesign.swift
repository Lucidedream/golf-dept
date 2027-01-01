import ScorecardCore
import SwiftUI
import UIKit

extension ClubTheme {
    struct Season {
        let greeting: String
        let signoff: String
        let texture: String
    }

    var season: Season? {
        switch self {
        case .frost: Season(greeting: "New year, clean card.",
                            signoff: "One round closer to your goals.", texture: "UsStock")
        case .heart: Season(greeting: "Here’s to playing for fun.",
                            signoff: "Keep the shot you loved.", texture: "PgaStock")
        case .clover: Season(greeting: "May the bounces go your way.",
                             signoff: "Here’s to the next lucky bounce.", texture: "MastersStock")
        case .summer: Season(greeting: "Long days, late tee times.",
                             signoff: "Time for a cold drink in the shade.", texture: "LinksStock")
        case .club: Season(greeting: "Play your own game today.",
                           signoff: "The clubhouse awaits.", texture: "PgaStock")
        case .spooky: Season(greeting: "No fear of the rough.",
                             signoff: "Leave the ghosts on the course.", texture: "LinksStock")
        case .harvest: Season(greeting: "Grateful for another round.",
                              signoff: "Here’s to good company on the course.", texture: "MastersStock")
        case .christmas: Season(greeting: "Merry Christmas, golfer.",
                                signoff: "Happy holidays from Caddie.", texture: "UsStock")
        default: nil
        }
    }

    var title: String {
        switch self {
        case .warmHeritage: "Warm Heritage"
        case .monochrome: "Monochrome"
        case .frost: "Fresh Start"
        case .heart: "Love of the Game"
        case .clover: "Lucky Links"
        case .augusta: "The Masters"
        case .pgaChampionship: "PGA Championship"
        case .usOpen: "U.S. Open"
        case .theOpen: "The Open"
        case .summer: "Endless Summer"
        case .club: "The Club Championship"
        case .spooky: "Spooky Links"
        case .harvest: "Thanksgiving"
        case .christmas: "Christmas"
        }
    }

    var isMajor: Bool { major != nil }
    var isAlmanac: Bool { self != .warmHeritage && self != .monochrome }

    var emblem: ImageResource? {
        switch self {
        case .warmHeritage, .monochrome: nil
        case .frost: .frostCrystal
        case .heart: .heartGreen
        case .clover: .luckyClover
        case .augusta: .mastersTrophy
        case .pgaChampionship: .championshipCup
        case .usOpen: .openTrophy
        case .theOpen: .linksJug
        case .summer: .summerSunset
        case .club: .clubCrest
        case .spooky: .spookyPumpkin
        case .harvest: .harvestMaple
        case .christmas: .christmasTree
        }
    }

    var palette: ClubPalette {
        switch self {
        case .warmHeritage: .warmHeritage
        case .monochrome: .monochrome
        case .augusta: .augusta
        case .pgaChampionship: .pgaChampionship
        case .usOpen: .usOpen
        case .theOpen: .theOpen
        case .frost: .seasonal(self, cover: 0x142B48, trim: 0xC5D9EA, accent: (0x214F78, 0xA6D5FF),
                               paper: (0xEDF4FA, 0x0A192B), stock: (0xFCFEFF, 0x182F46), detail: (0x465B76, 0xC0D6EA))
        case .heart: .seasonal(self, cover: 0x651D35, trim: 0xFBE0AE, accent: (0x892E49, 0xFFABC2),
                               paper: (0xFAEEE9, 0x2A101B), stock: (0xFFF9F3, 0x442231), detail: (0x904259, 0xEAB0B6))
        case .clover: .seasonal(self, cover: 0x024B39, trim: 0xFBD062, accent: (0x006248, 0x70DEAE),
                                paper: (0xF5F3DF, 0x071F18), stock: (0xFFFDF0, 0x103C2D), detail: (0x805A12, 0xFFDA7C))
        case .summer: .seasonal(self, cover: 0x005C64, trim: 0xFFE468, accent: (0x006770, 0x59E4DA),
                                paper: (0xE5F7F5, 0x00252D), stock: (0xFFFCF0, 0x0D4048), detail: (0xAD3827, 0xFF9F87))
        case .club: .seasonal(self, cover: 0x163C31, trim: 0xE4BD78, accent: (0x214F3A, 0xA7DABC),
                              paper: (0xF1EDDF, 0x10241D), stock: (0xFFFAEF, 0x233B32), detail: (0x712739, 0xF2AAA9))
        case .spooky: .seasonal(self, cover: 0x282334, trim: 0xFFAD54, accent: (0xA24008, 0xFFAB64),
                                paper: (0xF6EEE7, 0x19161F), stock: (0xFFF9F2, 0x30273A), detail: (0x673779, 0xDAACFF))
        case .harvest: .seasonal(self, cover: 0x542D1D, trim: 0xF8C764, accent: (0x9D400E, 0xFFAD70),
                                 paper: (0xF8EBD4, 0x2D1B10), stock: (0xFFFAEB, 0x442C20), detail: (0x78501E, 0xFFDA89))
        case .christmas: .seasonal(self, cover: 0x103D32, trim: 0xFFE8B5, accent: (0x9D1938, 0xFFA2B5),
                                   paper: (0xFBF2E0, 0x0A231D), stock: (0xFFFBF0, 0x173B31), detail: (0x126048, 0x92D9BA))
        }
    }

    func palette(on date: Date) -> ClubPalette {
        var colors = palette
        colors.tournament = major?.currentOrNext(on: date)
        return colors
    }
}

extension ArchivedRoundEntry {
    func cardPalette(fallback: ClubPalette) -> ClubPalette {
        guard let edition, let theme = ClubTheme(rawValue: edition.themeID) else { return fallback }
        return theme.palette
    }
}

extension CardEdition {
    func imprint(locale: Locale) -> String {
        let name = ClubL10n.text(ClubTheme(rawValue: themeID)?.title ?? "Clubhouse", locale: locale)
        let serial = String(format: "%04d", number)
        return String(localized: "\(name) · No. \(serial)", locale: locale)
    }
}

extension EnvironmentValues {
    @Entry var clubPalette: ClubPalette = .warmHeritage
}

struct ClubPalette {
    let theme: ClubTheme
    var tournament: GolfMajor.Tournament?
    var finalSunday: Bool { tournament?.status == .round(4) }
    var isMonochrome: Bool { theme == .monochrome }
    let accent: Color
    let fairway: Color
    let linen: Color
    let brass: Color
    let paper: Color
    let stock: Color
    let ink: Color
    let graphite: Color
    let saddle: Color
    let claret: Color
    let sage: Color
    let ochre: Color
    let wash: Color
    var rule: Color { ink.opacity(0.22) }
    var currentHoleFill: Color {
        if theme == .usOpen && !finalSunday { return accent }
        return theme.isAlmanac ? coverAccent : accent
    }
    var currentHoleInk: Color {
        if theme == .usOpen && !finalSunday { return paper }
        return theme.isAlmanac ? fairway : paper
    }
    var coverAccent: Color {
        if finalSunday { return Color(red: 1, green: 0.83, blue: 0.42) }
        return theme.isAlmanac ? brass : linen
    }
    var headerStatus: Color {
        if theme == .usOpen && !finalSunday { return Color(red: 0.70, green: 0.84, blue: 1) }
        return coverAccent
    }
    var scoringBarInk: Color { theme.isAlmanac ? linen : accent }

    func displayFont(_ style: Font.TextStyle) -> Font {
        let size: CGFloat = switch style {
        case .title: 28
        case .title2: 22
        case .title3: 20
        default: 17
        }
        switch theme {
        case .augusta: return .custom("Baskerville-SemiBold", size: size + 1, relativeTo: style)
        case .pgaChampionship: return .custom("Georgia-Bold", size: size, relativeTo: style)
        case .usOpen: return .custom("AvenirNextCondensed-Bold", size: size + 1, relativeTo: style)
        case .theOpen: return .custom("HoeflerText-Regular", size: size + 2, relativeTo: style)
        default: return .club(style)
        }
    }

    @ViewBuilder
    var printTexture: some View {
        if let texture = theme.season?.texture ?? theme.artwork.map({ $0 + "Stock" }) {
            Image(texture)
                .resizable(resizingMode: .tile)
                .opacity(theme == .theOpen ? 0.24 : 0.14)
                .accessibilityHidden(true)
                .allowsHitTesting(false)
        }
    }
    var puttSegment: Color { isMonochrome ? Self.clubTone(0x333333, 0xCECECE) : ink }
    var penaltySegment: Color { isMonochrome ? Self.clubTone(0x626262, 0xA5A5A5) : claret }

    static let warmHeritage = ClubPalette(
        theme: .warmHeritage, accent: Color("AccentColor"),
        fairway: Color(red: 0.247, green: 0.286, blue: 0.188),
        linen: Color(red: 1, green: 0.976, blue: 0.918),
        brass: Color(red: 0.80, green: 0.69, blue: 0.50),
        paper: clubTone(0xF0EBDF, 0x1D1916), stock: clubTone(0xFCF8EF, 0x2A2520),
        ink: clubTone(0x30251F, 0xF6EEDF), graphite: clubTone(0x64594D, 0xC8BBAB),
        saddle: clubTone(0x794829, 0xE6B68D), claret: clubTone(0x782D36, 0xF2A3A5),
        sage: clubTone(0x5E6942, 0xACBD8F), ochre: clubTone(0xAC7D3D, 0xD5A563),
        wash: clubTone(0xEAE2D4, 0x3C342D)
    )

    static let monochrome = ClubPalette(
        theme: .monochrome, accent: Color("MonochromeAccent"),
        fairway: clubTone(0x121212, 0x383838), linen: .white, brass: Color(white: 0.68),
        paper: clubTone(0xF2F2F2, 0x080808), stock: clubTone(0xFFFFFF, 0x1B1B1B),
        ink: clubTone(0x171717, 0xF5F5F5), graphite: clubTone(0x5C5C5C, 0xBEBEBE),
        saddle: clubTone(0x515151, 0xCCCCCC), claret: clubTone(0x333333, 0xE0E0E0),
        sage: clubTone(0x646464, 0xACACAC), ochre: clubTone(0x909090, 0x797979),
        wash: clubTone(0xE5E5E5, 0x343434)
    )

    static let augusta = ClubPalette(
        theme: .augusta, accent: clubTone(0x006344, 0x83DFAD),
        fairway: Color(red: 0, green: 0.33, blue: 0.22),
        linen: .white, brass: Color(red: 1, green: 0.86, blue: 0.27),
        paper: clubTone(0xF7F6EC, 0x05261C), stock: clubTone(0xFFFEF9, 0x123E30),
        ink: clubTone(0x101C17, 0xF5FBF6), graphite: clubTone(0x475E54, 0xB8D0C2),
        saddle: clubTone(0x80570B, 0xFFD95C), claret: clubTone(0xAE193B, 0xFF92A8),
        sage: clubTone(0x48723A, 0xB4D98E), ochre: clubTone(0xAC7B00, 0xFFDB49),
        wash: clubTone(0xDEEBDF, 0x1C4234)
    )

    static let pgaChampionship = ClubPalette(
        theme: .pgaChampionship, accent: clubTone(0x153B63, 0xE8C476),
        fairway: Color(red: 0.035, green: 0.14, blue: 0.26),
        linen: Color(white: 0.99), brass: Color(red: 0.86, green: 0.70, blue: 0.36),
        paper: clubTone(0xECEFF3, 0x081D36), stock: clubTone(0xFFFCF4, 0x183658),
        ink: clubTone(0x092443, 0xF8F6EF), graphite: clubTone(0x455569, 0xC6CFDB),
        saddle: clubTone(0x744721, 0xEAB68B), claret: clubTone(0x99243D, 0xFF9CAF),
        sage: clubTone(0x4E6373, 0xA5C6DA), ochre: clubTone(0xAF8436, 0xDDA257),
        wash: clubTone(0xEAE5DA, 0x213851)
    )

    static let usOpen = ClubPalette(
        theme: .usOpen, accent: clubTone(0x123E74, 0x99C7FF),
        fairway: Color(red: 0.035, green: 0.11, blue: 0.22),
        linen: .white, brass: Color(red: 0.81, green: 0.14, blue: 0.23),
        paper: clubTone(0xF5F6F8, 0x080F20), stock: clubTone(0xFFFFFF, 0x1B2A46),
        ink: clubTone(0x101928, 0xF8FAFF), graphite: clubTone(0x47566B, 0xB9C8DE),
        saddle: clubTone(0x75421E, 0xEDB082), claret: clubTone(0xB11E34, 0xFF9DA5),
        sage: clubTone(0x406960, 0x97D7CC), ochre: clubTone(0x617E9E, 0xA8B4C6),
        wash: clubTone(0xDFE8F5, 0x253953)
    )

    static let theOpen = ClubPalette(
        theme: .theOpen, accent: clubTone(0x005483, 0x80D5FF),
        fairway: Color(red: 0, green: 0.235, blue: 0.415),
        linen: .white, brass: Color(red: 1, green: 0.9, blue: 0.19),
        paper: clubTone(0xE6EFF3, 0x042530), stock: clubTone(0xFAFDFE, 0x0B3D50),
        ink: clubTone(0x10232C, 0xF2FAFC), graphite: clubTone(0x415C68, 0xB7D0D9),
        saddle: clubTone(0x79511B, 0xF6CE82), claret: clubTone(0x982541, 0xFFA0B4),
        sage: clubTone(0x386F68, 0x85D3BF), ochre: clubTone(0xA57A12, 0xFFE451),
        wash: clubTone(0xDCEAF0, 0x1F4050)
    )

    static func seasonal(_ theme: ClubTheme, cover: UInt32, trim: UInt32, accent: (UInt32, UInt32),
                         paper: (UInt32, UInt32), stock: (UInt32, UInt32), detail: (UInt32, UInt32)) -> ClubPalette {
        let highlight = clubTone(accent.0, accent.1)
        let secondary = clubTone(detail.0, detail.1)
        return ClubPalette(theme: theme, accent: highlight, fairway: clubTone(cover, cover),
                           linen: clubTone(stock.0, stock.0), brass: clubTone(trim, trim),
                           paper: clubTone(paper.0, paper.1), stock: clubTone(stock.0, stock.1),
                           ink: clubTone(paper.1, stock.0), graphite: clubTone(0x545154, 0xD1CED0),
                           saddle: secondary, claret: clubTone(0x9C243B, 0xFFABBA), sage: highlight,
                           ochre: secondary, wash: highlight.opacity(0.12))
    }

    private static func clubTone(_ light: UInt32, _ dark: UInt32) -> Color {
        Color(uiColor: UIColor { traits in
            let rgb = traits.userInterfaceStyle == .dark ? dark : light
            return UIColor(red: CGFloat(rgb >> 16) / 255,
                           green: CGFloat((rgb >> 8) & 255) / 255,
                           blue: CGFloat(rgb & 255) / 255, alpha: 1)
        })
    }

    func scoreInk(_ difference: Int, doubleAt: Int = 2) -> Color {
        if theme.isMajor { return difference < 0 ? claret : difference == 0 ? accent : ink }
        if difference < 0 { return accent }
        if difference == 0 { return ink }
        return difference >= doubleAt ? claret : saddle
    }

    func showsStanding(_ round: GolfRound, _ score: GolfPlayerScore) -> Bool {
        GolfStats.hasPar(round) && (!theme.isMajor || GolfStats.thru(round, score) > 0)
    }

    private var coverEmblemInk: Color {
        if !finalSunday && (theme == .augusta || theme == .usOpen || theme == .theOpen) {
            return Color(red: 0.86, green: 0.91, blue: 0.96)
        }
        return coverAccent
    }

    @ViewBuilder
    func emblem(size: CGFloat, onCover: Bool = false) -> some View {
        if let image = theme.emblem {
            Image(image)
                .renderingMode(.template)
                .resizable()
                .scaledToFit()
                .frame(width: size, height: size)
                .foregroundStyle(onCover ? coverEmblemInk : accent)
                .accessibilityHidden(true)
                .allowsHitTesting(false)
        }
    }

    func teeDot(_ tee: String) -> Color {
        if isMonochrome { return graphite }
        switch tee.lowercased() {
        case "black", "championship", "tips": return .primary
        case "blue": return .blue
        case "white": return Color(.systemGray2)
        case "gold", "yellow", "senior": return .yellow
        case "red", "forward": return .red
        case "green": return .green
        default: return accent
        }
    }
}

extension Font {
    static func club(_ style: TextStyle) -> Font {
        .system(style, design: .serif, weight: .semibold)
    }
}

private struct ClubPage: ViewModifier {
    @Environment(\.accessibilityReduceTransparency) private var reduceTransparency
    let palette: ClubPalette
    let championshipBar: Bool

    func body(content: Content) -> some View {
        content
            .background(palette.paper)
            .toolbar(.visible, for: .navigationBar)
            .toolbarBackground(barStyle, for: .navigationBar)
            .toolbarBackground(championshipBar || reduceTransparency ? .visible : .automatic, for: .navigationBar)
            .toolbarColorScheme(championshipBar ? .dark : nil, for: .navigationBar)
    }

    private var barStyle: AnyShapeStyle {
        if championshipBar {
            return AnyShapeStyle(palette.fairway.opacity(reduceTransparency ? 1 : 0.9))
        }
        return reduceTransparency ? AnyShapeStyle(palette.paper) : AnyShapeStyle(.thinMaterial)
    }
}

extension View {
    func clubPage(_ palette: ClubPalette, championshipBar: Bool = false) -> some View {
        modifier(ClubPage(palette: palette, championshipBar: championshipBar))
    }

    func clubList(_ palette: ClubPalette) -> some View {
        listStyle(.plain)
            .scrollContentBackground(.hidden)
            .clubPage(palette)
    }

    func golfSurface(_ palette: ClubPalette, textured: Bool = false) -> some View {
        let shape = RoundedRectangle(cornerRadius: 5, style: .continuous)
        return background {
            if textured {
                palette.printTexture.opacity(palette.theme == .theOpen ? 0.13 : 0.23).clipShape(shape)
            }
        }
        .background(palette.stock, in: shape)
        .overlay { shape.strokeBorder(palette.rule, lineWidth: 0.6).allowsHitTesting(false) }
    }

    func clubCover(_ palette: ClubPalette, frameInset: CGFloat = 5) -> some View {
        foregroundStyle(palette.linen)
            .background(palette.fairway)
            .overlay { palette.printTexture.blendMode(.overlay) }
            .overlay {
                Rectangle().inset(by: frameInset).stroke(palette.theme.isMajor ? palette.coverAccent : palette.brass,
                                                         lineWidth: palette.finalSunday ? 1.5 : 0.75)
                    .allowsHitTesting(false)
            }
    }

    func clubLabel() -> some View {
        font(.caption.weight(.semibold))
            .textCase(.uppercase)
            .tracking(1.3)
    }
}

enum GolfSpace {
    static let margin: CGFloat = 8
    static let row: CGFloat = 4
    static let target: CGFloat = 44
}

struct ClubCard<Content: View>: View {
    @Environment(\.clubPalette) private var palette
    let title: LocalizedStringKey
    var spacing: CGFloat = 0
    @ViewBuilder let content: () -> Content

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(title).clubLabel().foregroundStyle(palette.graphite)
                .background(palette.paper).accessibilityAddTraits(.isHeader)
            ClubPanel(spacing: spacing, content: content)
        }
    }
}

struct ClubPanel<Content: View>: View {
    @Environment(\.clubPalette) private var palette
    var spacing: CGFloat = 0
    @ViewBuilder let content: () -> Content

    var body: some View {
        VStack(alignment: .leading, spacing: spacing, content: content)
            .frame(maxWidth: .infinity, alignment: .leading)
            .foregroundStyle(palette.ink)
            .padding(.horizontal, 16).padding(.vertical, 8)
            .golfSurface(palette, textured: true)
    }
}

struct ClubRoundRow<Details: View>: View {
    @Environment(\.clubPalette) private var palette
    @Environment(\.locale) private var locale
    @Environment(\.dynamicTypeSize) private var typeSize
    let course: String
    let gross: Int
    let toPar: Int?
    @ViewBuilder let details: () -> Details

    var body: some View {
        let layout = typeSize > .xxLarge
            ? AnyLayout(VStackLayout(alignment: .leading, spacing: 8))
            : AnyLayout(HStackLayout(spacing: 8))
        layout {
            VStack(alignment: .leading, spacing: 4) {
                Text(verbatim: course).font(.club(.headline)).foregroundStyle(palette.ink)
                details().font(.subheadline).foregroundStyle(palette.graphite)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            HStack(spacing: 8) {
                Text("\(gross)").font(.club(.title).monospacedDigit()).accessibilityLabel("\(gross) gross")
                if let toPar {
                    let color = palette.scoreInk(toPar, doubleAt: 10)
                    Text(verbatim: GolfStats.formatToPar(toPar))
                        .accessibilityLabel(GolfStats.localizedToParWords(toPar, locale: locale))
                        .font(.subheadline.bold()).foregroundStyle(color).padding(8)
                        .background(color.opacity(0.12), in: Capsule())
                }
                Image(systemName: "chevron.forward").font(.footnote).accessibilityHidden(true)
            }
            .fixedSize()
        }
        .multilineTextAlignment(.leading)
        .frame(minHeight: GolfSpace.target)
        .padding(.vertical, 8)
        .contentShape(Rectangle())
    }
}

extension GolfField {
    var shortName: String {
        switch self {
        case .putts: return "Putts"
        case .in100: return "In 100"
        case .out100: return "Out 100"
        }
    }
}

extension GolfPlayerScore {
    /// Penalties and bunker on a hole as plain words: "H", "OB ×2", "Bunker".
    func markNotes(hole: Int, locale: Locale = .current) -> [String] {
        var notes: [String] = [(GolfPenaltyKind.hazard, hazards(hole: hole)), (.ob, obs(hole: hole))]
            .filter { $0.1 > 0 }
            .map { $0.1 == 1 ? $0.0.shortTag : "\($0.0.shortTag) ×\($0.1)" }
        if hole < bunkers.count && bunkers[hole] { notes.append(ClubL10n.text("Bunker", locale: locale)) }
        return notes
    }
}

/// A hole score inside its outlines. Outlines mean score and nothing else.
struct ScoreMark: View {
    @Environment(\.clubPalette) private var palette
    @Environment(\.locale) private var locale
    let gross: Int
    let par: Int?
    let side: CGFloat

    var body: some View {
        let mark = GolfScoreMark(gross: gross, par: par)
        let line = max(1, side / 40)
        let pitch = max(line + 1, side * (mark.count == GolfScoreMark.maxOutlines ? 0.07 : 0.09))
        let inner = mark.count == 0 ? side : side - 2 * (CGFloat(mark.count - 1) * pitch + line)
        // Two digits must clear the corners of the innermost outline.
        let fit: CGFloat = gross < 10 ? 0.9 : mark.shape == .circle ? 0.68 : 0.74
        ZStack {
            ForEach(0..<mark.count, id: \.self) { ring in
                outline(mark.shape, inset: CGFloat(ring) * pitch, width: line)
            }
            Text("\(gross)")
                .font(.system(size: min(side * 0.5, inner * fit), weight: .semibold).monospacedDigit())
                .lineLimit(1)
                .fixedSize()
        }
        .frame(width: side, height: side)
        .foregroundStyle(markInk)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(GolfScoreMark.localizedSpokenScore(gross: gross, par: par, locale: locale))
    }

    private var markInk: Color {
        guard palette.theme.isAlmanac, let par, (3...6).contains(par) else { return palette.ink }
        return palette.scoreInk(gross - par)
    }

    @ViewBuilder
    private func outline(_ shape: GolfScoreMark.Shape, inset: CGFloat, width: CGFloat) -> some View {
        switch shape {
        case .circle: Circle().inset(by: inset).strokeBorder(lineWidth: width)
        case .square: Rectangle().inset(by: inset).strokeBorder(lineWidth: width)
        case .plain: EmptyView()
        }
    }
}
