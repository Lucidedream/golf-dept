import ScorecardCore
import SwiftUI
import UIKit

extension View {
    func scoreReaction(_ score: ScoreReaction?, begin: @escaping (ScoreReaction) -> Bool) -> some View {
        overlay {
            if let score {
                ScoreReactionView(score: score, begin: begin)
                    .id(score.id)
                    .allowsHitTesting(false)
            }
        }
    }
}

// SwiftUI mounts sheet content before the presentation transition finishes.
private struct ReactionPresentation: UIViewControllerRepresentable {
    @Binding var visible: Bool

    final class Anchor: UIViewController {
        var visibilityChanged: ((Bool) -> Void)?

        override func viewDidAppear(_ animated: Bool) {
            super.viewDidAppear(animated)
            visibilityChanged?(true)
        }

        override func viewWillDisappear(_ animated: Bool) {
            super.viewWillDisappear(animated)
            visibilityChanged?(false)
        }
    }

    func makeUIViewController(context: Context) -> Anchor {
        let anchor = Anchor()
        anchor.view.isUserInteractionEnabled = false
        anchor.visibilityChanged = { visible = $0 }
        return anchor
    }

    func updateUIViewController(_ controller: Anchor, context: Context) {}
}

extension GolfScoreMark {
    static func localizedSpokenScore(gross: Int, par: Int?, locale: Locale) -> String {
        guard let par, (3...6).contains(par) else { return "\(gross)" }
        let name: String
        switch gross - par {
        case ...(-5): name = String(localized: "\(par - gross) under par", locale: locale)
        case 5...: name = String(localized: "\(gross - par) over par", locale: locale)
        default:
            let spoken = spokenScore(gross: gross, par: par)
            guard let separator = spoken.range(of: ", ") else { return spoken }
            name = ClubL10n.text(String(spoken[separator.upperBound...]), locale: locale)
        }
        return String(localized: "\(gross), \(name)", locale: locale)
    }
}

extension ScoreReaction {
    func localizedTitle(locale: Locale) -> String {
        if gross == 1 || character == .doublePar { return ClubL10n.text(title, locale: locale) }
        switch gross - par {
        case ...(-5): return String(localized: "\(par - gross) Under Par", locale: locale)
        case 5...: return String(localized: "\(gross - par) Over Par", locale: locale)
        default: return ClubL10n.text(title, locale: locale)
        }
    }
}

extension ScoreReaction.Character {
    func figure(in theme: ClubTheme) -> Image {
        let prefix = self == .par ? "ParLetter" : rawValue
        return Image(prefix + "Figure" + (theme.artwork ?? ""))
    }
}

struct ScoreReactionView: View {
    @Environment(\.scenePhase) private var scenePhase
    @Environment(\.locale) private var locale
    @Environment(\.clubPalette) private var palette
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @AppStorage("seasonalEffects") private var effects = true
    @State private var lowPower = ProcessInfo.processInfo.isLowPowerModeEnabled
    @State private var visible = false
    @State private var start: Date?
    let score: ScoreReaction
    let begin: (ScoreReaction) -> Bool

    var body: some View {
        let still = reduceMotion || !effects || lowPower
        let ready = visible && scenePhase == .active
        ReactionPresentation(visible: $visible)
            .overlay(alignment: .top) {
                if let start {
                    if still {
                        card.padding(.horizontal, 12).padding(.top, 6)
                    } else {
                        TimelineView(.animation(minimumInterval: 1.0 / 60)) { tick in
                            ScoreCelebration(score: score, time: max(0, tick.date.timeIntervalSince(start)))
                        }
                    }
                }
            }
            .accessibilityElement(children: .ignore)
            .accessibilityLabel("\(score.playerName), hole \(score.holeNumber), \(score.gross) on a par \(score.par), \(score.localizedTitle(locale: locale))")
            .accessibilityHidden(start == nil)
            .onReceive(NotificationCenter.default.publisher(for: .NSProcessInfoPowerStateDidChange)) { _ in
                lowPower = ProcessInfo.processInfo.isLowPowerModeEnabled
            }
            .task(id: ready) {
                guard ready, !Task.isCancelled, begin(score) else { return }
                start = .now
                try? await Task.sleep(for: .seconds(still ? 2 : ScoreCelebration.duration))
                start = nil
            }
    }

    private var card: some View {
        HStack(spacing: 12) {
            ZStack(alignment: .bottom) {
                Ellipse().fill(palette.fairway.opacity(0.22)).frame(width: 62, height: 7)
                score.character.figure(in: palette.theme).resizable().scaledToFit()
                    .frame(width: 108, height: 100, alignment: .bottom)
                    .grayscale(palette.isMonochrome ? 1 : 0)
                    .padding(.bottom, 2)
            }
            .frame(width: 120, height: 126, alignment: .bottom)
            .padding(.bottom, 10)
            .background(palette.linen)
            VStack(alignment: .leading, spacing: 5) {
                Text("Hole \(score.holeNumber) · \(score.playerName)").clubLabel()
                    .lineLimit(1)
                Text(score.localizedTitle(locale: locale))
                    .font(palette.displayFont(.title))
                    .lineLimit(2).minimumScaleFactor(0.7)
                Text("\(score.gross) on a par \(score.par)")
                    .font(.subheadline.weight(.medium).monospacedDigit())
            }
            .foregroundStyle(palette.linen)
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.trailing, 12)
            .padding(.vertical, 10)
        }
        .frame(maxWidth: 390)
        .background(palette.fairway)
        .clipShape(RoundedRectangle(cornerRadius: 10))
        .overlay { RoundedRectangle(cornerRadius: 10).strokeBorder(palette.brass, lineWidth: 1) }
        .shadow(color: .black.opacity(0.18), radius: 6, y: 4)
    }
}
