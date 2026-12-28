import ScorecardCore
import SwiftUI

extension View {
    func scoreReaction(_ result: Binding<ScoreReaction?>) -> some View {
        overlay(alignment: .top) {
            if let score = result.wrappedValue {
                ScoreReactionView(score: score)
                    .id(score.holeNumber)
                    .allowsHitTesting(false)
                    .task {
                        do { try await Task.sleep(for: .seconds(2)) } catch { return }
                        result.wrappedValue = nil
                    }
            }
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
    @Environment(\.clubPalette) private var palette
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @AppStorage("seasonalEffects") private var effects = true
    @State private var start = Date.now
    let score: ScoreReaction

    var body: some View {
        Group {
            if reduceMotion || !effects || ProcessInfo.processInfo.isLowPowerModeEnabled {
                card(at: 1.5)
            } else {
                TimelineView(.animation(minimumInterval: 1.0 / 30)) { tick in
                    card(at: max(0, tick.date.timeIntervalSince(start)))
                }
            }
        }
        .padding(.horizontal, 12)
        .padding(.top, 6)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(score.playerName), hole \(score.holeNumber), \(score.gross) on a par \(score.par), \(score.title)")
    }

    private func card(at time: Double) -> some View {
        let entrance = 1 - pow(max(0, 1 - time / 0.26), 3)
        let exit = pow(max(0, (time - 1.7) / 0.3), 2)
        let pose = Pose(score.character, time: time)
        return HStack(spacing: 12) {
            ZStack(alignment: .bottom) {
                Ellipse().fill(palette.fairway.opacity(0.22))
                    .frame(width: 62 - pose.lift, height: 7)
                score.character.figure(in: palette.theme).resizable().scaledToFit()
                    .frame(width: score.character == .albatross ? 94 : 108, height: 100, alignment: .bottom)
                    .grayscale(palette.isMonochrome ? 1 : 0)
                    .scaleEffect(x: 1 + pose.squash, y: 1 - pose.squash, anchor: .bottom)
                    .rotationEffect(.degrees(pose.tilt), anchor: .bottom)
                    .offset(y: -pose.lift - 2)
            }
            .frame(width: 120, height: 126, alignment: .bottom)
            .padding(.bottom, 10)
            .background(palette.linen)
            VStack(alignment: .leading, spacing: 5) {
                Text("Hole \(score.holeNumber) · \(score.playerName)").clubLabel()
                    .lineLimit(1)
                Text(score.title)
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
        .opacity(max(0, entrance - exit))
        .offset(y: -28 * (1 - entrance + exit))
    }

    private struct Pose {
        var lift = 0.0
        var tilt = 0.0
        var squash = 0.0

        init(_ character: ScoreReaction.Character, time: Double) {
            // A half-wave returns to rest at both ends, including when motion is disabled.
            func beat(_ start: Double, _ duration: Double) -> Double {
                let phase = (time - start) / duration
                return (0..<1).contains(phase) ? sin(phase * .pi) : 0
            }
            let hop = beat(0.24, 0.48)
            let settle = beat(0.72, 0.25)
            switch character {
            case .albatross:
                lift = 21 * beat(0.18, 1.16)
                tilt = -8 * hop + 7 * beat(0.72, 0.58)
            case .eagle:
                lift = 15 * hop
                tilt = -9 * beat(0.22, 0.94)
                squash = 0.08 * settle
            case .birdie:
                lift = 18 * hop + 10 * beat(0.78, 0.36)
                tilt = 8 * hop - 6 * beat(0.78, 0.36)
            case .par:
                lift = 7 * hop
                tilt = 7 * beat(0.52, 0.6)
            case .bogey:
                tilt = -10 * beat(0.25, 0.86)
                squash = 0.08 * hop
            case .doubleBogey:
                tilt = 10 * hop - 8 * beat(0.72, 0.48)
            case .tripleBogey:
                tilt = 8 * hop - 10 * beat(0.72, 0.34) + 6 * beat(1.06, 0.32)
                squash = 0.1 * settle
            case .quadrupleBogey:
                lift = 10 * hop
                tilt = -7 * hop + 6 * settle
                squash = 0.16 * beat(0.72, 0.65)
            case .doublePar:
                let nod = beat(0.28, 1.12)
                tilt = -9 * nod
                squash = 0.14 * nod
            }
        }
    }
}
