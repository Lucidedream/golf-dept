import ScorecardCore
import SwiftUI

struct PendulumView: View {
    @Environment(\.clubPalette) private var palette
    @Environment(\.seasonalEffectsActive) private var effects
    @Binding var game: LivingBellwick
    let season: ClubTheme
    @State var golfer: BellwickMember? = nil
    @State private var cue: Pendulum.Route?
    @State private var carry = 128.0
    @State private var aim = 0.0
    @State private var putt = 6.0
    @State private var visit: Pendulum.Visit?
    @State private var playbackStart: Date?
    @State private var approach = false
    @State private var putts: [Pendulum.Putt] = []
    @State private var rang = false

    private var wind: Int { game.wind(in: season) }
    private var drift: Int { game.crosswind(in: season) }
    private var ground: LivingBellwick.Grounds { game.layout(17) }
    private var route: Pendulum.Route {
        cue ?? golfer.map { Pendulum.preferredRoute(for: $0, wind: wind) } ?? .running
    }

    var body: some View {
        ScrollView {
            VStack(spacing: 14) {
                Text("The Pendulum").font(palette.displayFont(.title))
                Text("Par 3 · 150 yd").clubLabel()
                if visit == nil {
                    Picker("Player", selection: $golfer) {
                        Text("Play as a customer").tag(nil as BellwickMember?)
                        ForEach(BellwickMember.allCases) { member in
                            Text("Coach \(member.rawValue)").tag(Optional(member))
                        }
                    }
                    .pickerStyle(.menu)
                    .onChange(of: golfer) { cue = nil }
                }
                if let visit {
                    PendulumReplay(season: season, theme: palette.theme, ground: ground,
                                   golfer: golfer ?? .three, shot: visit.shot, remaining: visit.remaining, approach: approach,
                                   putts: putts, started: effects ? playbackStart : nil)
                } else {
                    ViewThatFits(in: .horizontal) {
                        HStack(spacing: 14) { diagram; details }
                        VStack(spacing: 14) { diagram; details }
                    }
                }
                if let visit {
                    if playbackStart == nil { result(visit) }
                } else { controls }
                Text("Game progress is separate from your scorecards.")
                    .font(.footnote).foregroundStyle(palette.graphite)
            }
            .foregroundStyle(palette.ink).frame(maxWidth: 560).padding()
        }
        .clubPage(palette)
        .navigationTitle("Hole 17")
        .navigationBarTitleDisplayMode(.inline)
        .task(id: playbackStart) {
            guard playbackStart != nil else { return }
            if effects {
                let duration = (approach ? PendulumReplay.flight : 0) + Double(putts.count) * PuttScene.duration
                do { try await Task.sleep(for: .seconds(duration)) }
                catch { return }
            }
            stopPlayback()
        }
        .onChange(of: effects) { if !effects { stopPlayback() } }
    }

    private var diagram: some View {
        Image("ClubGuide17" + EstateMap.landscape(season))
            .resizable().scaledToFit()
            .overlay {
                PendulumLine(route: route, aim: golfer == nil ? aim : 0, back: ground.pin == .back,
                             flag: season.palette.brass)
            }
            .frame(width: 136)
            .grayscale(palette.isMonochrome ? 1 : 0)
            .clipShape(RoundedRectangle(cornerRadius: 8))
            .accessibilityLabel("No. 17 yardage plan")
    }

    private var details: some View {
        VStack(alignment: .leading, spacing: 10) {
            if let golfer {
                golfer.figure(in: palette.theme).resizable().scaledToFit().frame(height: 76).accessibilityHidden(true)
                Text(golfer.rawValue).font(palette.displayFont(.headline))
            }
            Group {
                if wind < 0 { Text("Headwind · \(abs(wind)) yd") }
                else if wind > 0 { Text("Tailwind · \(wind) yd") }
                else { Text("Calm") }
            }.font(.headline)
            if drift < 0 { Text("Drift left · \(abs(drift)) yd") }
            if drift > 0 { Text("Drift right · \(drift) yd") }
            Text(ground.pin == .back ? "Back pin · 158 yd" as LocalizedStringKey : "Front pin · 150 yd")
            Text(ground.rolled ? "Runout · 22 yd" as LocalizedStringKey : "Runout · 18 yd")
            Text(ground.raked ? "Raked sand · 6 ft recovery" as LocalizedStringKey : "Soft sand · 18 ft recovery")
            Text("The low line feels half the wind.").font(.footnote).foregroundStyle(palette.graphite)
        }
        .fixedSize(horizontal: false, vertical: true)
        .frame(minWidth: 132, maxWidth: .infinity, alignment: .leading)
    }

    private var controls: some View {
        VStack(alignment: .leading, spacing: 12) {
            if golfer != nil {
                Text(cue == nil ? "Member’s choice" as LocalizedStringKey : "Your coaching cue").clubLabel()
            }
            ForEach(Pendulum.Route.allCases, id: \.self) { line in
                Button {
                    cue = line
                    carry = Double(line.target)
                } label: {
                    HStack {
                        Text(line == .running ? "Left shoulder · 128 yd" as LocalizedStringKey : "Clear the crescent · 141 yd")
                        Spacer()
                        Image(systemName: line == route ? "checkmark.circle.fill" : "circle")
                    }
                    .padding(12).golfSurface(palette)
                }
                .buttonStyle(.plain)
                .accessibilityAddTraits(line == route ? .isSelected : [])
            }
            if golfer == nil {
                aimLabel.font(.headline)
                Slider(value: $aim, in: -8...8, step: 1) { Text("Aim") }
                    .accessibilityValue(aimLabel)
                Text("Carry · \(Int(carry)) yd").font(.headline)
                Slider(value: $carry, in: 110...165, step: 1) { Text("Carry") }
                    .accessibilityValue("\(Int(carry)) yd")
            }
            Button(action: swing) {
                Text(golfer == nil ? "Swing" as LocalizedStringKey : "Watch the shot")
                    .frame(maxWidth: .infinity, minHeight: 44)
            }
            .buttonStyle(.borderedProminent).tint(palette.fairway).foregroundStyle(palette.linen)
        }
    }

    private var aimLabel: Text {
        if aim < 0 { return Text("Aim left · \(Int(-aim)) yd") }
        if aim > 0 { return Text("Aim right · \(Int(aim)) yd") }
        return Text("Aim along the line")
    }

    private func swing() {
        var attempt: Pendulum.Visit
        approach = true
        if let golfer {
            let shot = game.coach(golfer, route: route, season: season)
            attempt = Pendulum.Visit(shot: shot)
            putts = attempt.finish(putting: game.resident(golfer).putting)
        } else {
            putts = []
            attempt = Pendulum.Visit(shot: Pendulum.swing(route: route, carry: Int(carry), wind: wind, grounds: ground,
                                                         aim: Int(aim), crosswind: drift))
        }
        visit = attempt
        if effects { playbackStart = .now }
    }

    private func stopPlayback() {
        playbackStart = nil
        if visit?.finished != true { putts = [] }
    }

    @ViewBuilder
    private func result(_ attempt: Pendulum.Visit) -> some View {
        Text("Landed at \(attempt.shot.yards) yd")
        if attempt.shot.bunker { Text("Out of the crescent in one.").font(.subheadline) }
        if attempt.finished {
            let (character, title): (ScoreReaction.Character, LocalizedStringKey) = switch attempt.strokes {
            case 2: (.birdie, "Birdie")
            case 3: (.par, "Par")
            case 4: (.bogey, "Bogey")
            case 5: (.doubleBogey, "Double Bogey")
            case 6: (.doublePar, "Double Par")
            case 7: (.quadrupleBogey, "Quadruple Bogey")
            default: (.quadrupleBogey, "\(attempt.strokes - 3) over par")
            }
            HStack {
                character.figure(in: palette.theme).resizable().scaledToFit().frame(width: 64, height: 72)
                    .accessibilityHidden(true)
                VStack {
                    Text(title)
                    Text("Strokes · \(attempt.strokes)")
                }.font(palette.displayFont(.headline))
            }
            if rang {
                Label("The bell rings on the walk to 18.", systemImage: "bell.fill")
                Button("Play again") {
                    rang = false
                    visit = nil
                    putts = []
                    putt = 6
                    cue = nil
                    carry = 128
                    aim = 0
                }.frame(minHeight: 44)
            } else {
                Button("Ring the brass bell", systemImage: "bell") {
                    game.ringBell()
                    rang = true
                }
                .buttonStyle(.borderedProminent).controlSize(.large)
                .sensoryFeedback(.success, trigger: rang) { _, new in new && effects }
            }
        } else {
            Text("To the cup · \(attempt.remaining) ft").font(palette.displayFont(.title2))
            Slider(value: $putt, in: 1...max(20, Double(attempt.remaining + 5)), step: 1) { Text("Power") }
                .accessibilityValue("\(Int(putt)) ft")
            Button("Putt · \(Int(putt)) ft") {
                guard playbackStart == nil, let stroke = visit?.putt(feet: Int(putt)) else { return }
                approach = false
                putts = [stroke]
                if effects { playbackStart = .now } else { stopPlayback() }
                putt = 6
            }.buttonStyle(.borderedProminent).controlSize(.large)
        }
    }
}

// The yardage book uses a 720 x 1420 plate with 6.9 units per yard, measured from the Club tee.
private struct PendulumLine: View {
    let route: Pendulum.Route
    let aim: Double
    let back: Bool
    let flag: Color

    var body: some View {
        Canvas { context, size in
            context.scaleBy(x: size.width / 720, y: size.height / 1420)
            context.translateBy(x: 291, y: 1226.35)
            let depth = back ? 158.0 : 149.6663
            let pin = CGPoint(x: 69, y: -depth * 6.9)
            let side = aim * 6.9
            var path = Path()
            path.move(to: .zero)
            if route == .running {
                path.addLine(to: CGPoint(x: -103.5 + side, y: -127 * 6.9))
                path.addCurve(to: CGPoint(x: 69 + side, y: pin.y),
                              control1: CGPoint(x: -156, y: -(depth + 7) * 6.9),
                              control2: CGPoint(x: 9, y: -(depth + 12) * 6.9))
            } else {
                path.addLine(to: CGPoint(x: pin.x + side, y: pin.y))
            }
            context.stroke(path, with: .color(.white), lineWidth: 15)
            context.stroke(path, with: .color(.black.opacity(0.75)), style: StrokeStyle(lineWidth: 6, dash: [14, 9]))
            context.fill(Path(CGRect(x: pin.x - 3, y: pin.y - 62, width: 6, height: 62)), with: .color(.black))
            context.fill(Path(CGRect(x: pin.x, y: pin.y - 62, width: 41, height: 28)), with: .color(flag))
        }
    }
}
