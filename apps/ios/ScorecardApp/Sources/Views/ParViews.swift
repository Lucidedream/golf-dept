import ScorecardCore
import SwiftUI

extension ParCharacter {
    private var prefix: String { self == .three ? "Par" : "Par\(rawValue)" }

    func portrait(in theme: ClubTheme) -> Image {
        Image(prefix + "Portrait" + (theme.artwork ?? ""))
    }

    func figure(in theme: ClubTheme) -> Image {
        Image(prefix + "Figure" + (theme.artwork ?? ""))
    }
}

extension EnvironmentValues {
    @Entry var caddie = Caddie.hound
}

extension Caddie {
    private var prefix: String { self == .hound ? "Caddie" : "Whippet" }

    func figure(in theme: ClubTheme) -> Image {
        Image(prefix + "Figure" + (theme.artwork ?? ""))
    }

    func portrait(in theme: ClubTheme) -> Image {
        Image(prefix + "Portrait" + (theme.artwork ?? ""))
    }
}

struct CaddiePortrait: View {
    @Environment(\.clubPalette) private var palette
    @Environment(\.caddie) private var caddie
    let size: CGFloat

    var body: some View {
        caddie.portrait(in: palette.theme).resizable().scaledToFit()
            .frame(width: size, height: size)
            .clipShape(Circle())
            .accessibilityHidden(true)
    }
}

struct CaddiePicker: View {
    @Environment(\.clubPalette) private var palette
    @Environment(\.dynamicTypeSize) private var typeSize
    @Binding var selection: Caddie

    var body: some View {
        let layout = typeSize.isAccessibilitySize
            ? AnyLayout(VStackLayout(spacing: 8)) : AnyLayout(HStackLayout(spacing: 8))
        layout {
            ForEach(Caddie.allCases, id: \.self) { caddie in
                let selected = selection == caddie
                Button {
                    selection = caddie
                } label: {
                    VStack(spacing: 4) {
                        CaddiePortrait(size: 52).environment(\.caddie, caddie)
                        Text(verbatim: caddie.rawValue).font(palette.displayFont(.headline))
                    }
                    .foregroundStyle(palette.ink)
                    .padding(.vertical, 8)
                    .frame(maxWidth: .infinity)
                    .background(palette.ochre.opacity(selected ? 0.16 : 0), in: RoundedRectangle(cornerRadius: 5))
                    .overlay {
                        RoundedRectangle(cornerRadius: 5)
                            .strokeBorder(selected ? palette.accent : palette.brass, lineWidth: selected ? 2 : 1)
                    }
                    .overlay(alignment: .topTrailing) {
                        if selected {
                            Image(systemName: "checkmark.circle.fill").font(.body).dynamicTypeSize(...DynamicTypeSize.large)
                                .foregroundStyle(palette.accent).padding(6).accessibilityHidden(true)
                        }
                    }
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityAddTraits(selected ? .isSelected : [])
            }
        }
    }
}

struct CaddieCard<Content: View>: View {
    @Environment(\.clubPalette) private var palette
    @Environment(\.caddie) private var caddie
    @Environment(\.dynamicTypeSize) private var typeSize
    @ViewBuilder let content: () -> Content

    var body: some View {
        let layout = typeSize.isAccessibilitySize ? AnyLayout(VStackLayout()) : AnyLayout(HStackLayout(spacing: 12))
        layout {
            caddie.figure(in: palette.theme).resizable().scaledToFit()
                .frame(width: typeSize.isAccessibilitySize ? 76 : 104)
                .accessibilityHidden(true)
            content().frame(maxWidth: .infinity, alignment: .leading)
        }
        .padding(12)
        .foregroundStyle(palette.ink)
        .background(palette.ochre.opacity(0.12), in: RoundedRectangle(cornerRadius: 5))
        .golfSurface(palette, textured: true)
    }
}

struct AskCaddieButton: View {
    @Environment(\.clubPalette) private var palette
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            CaddieCard {
                VStack(alignment: .leading, spacing: 5) {
                    Text("Your caddie").clubLabel().foregroundStyle(palette.saddle)
                    HStack {
                        Text("Ask Caddie").font(palette.displayFont(.title))
                            .minimumScaleFactor(0.8)
                        Spacer(minLength: 0)
                        Image(systemName: "arrow.up.right").font(.headline)
                    }.foregroundStyle(palette.accent)
                    Text("Talk through your last round or plan your next practice.")
                        .font(.subheadline).fixedSize(horizontal: false, vertical: true)
                }
            }
        }
        .buttonStyle(.plain)
        .multilineTextAlignment(.leading)
    }
}

struct ParSetup: View {
    @Environment(\.clubPalette) private var palette
    @Binding var enabled: Bool
    @Binding var options: ParOptions
    let names: [String]

    var body: some View {
        VStack(spacing: 14) {
            Toggle(isOn: $enabled) {
                HStack(spacing: 10) {
                    CaddiePortrait(size: 52)
                        .environment(\.caddie, options.caddie)
                    VStack(alignment: .leading) {
                        Text("Bring Caddie").font(palette.displayFont(.title2))
                        Text("Just for this round").font(.caption).foregroundStyle(palette.graphite)
                    }
                }
            }
            if enabled {
                Divider()
                ParOptionsView(options: $options, names: names, slots: Array(names.indices))
            }
        }
        .foregroundStyle(palette.ink)
        .padding()
        .golfSurface(palette, textured: true)
        .onChange(of: names.count) { _, count in
            if options.slot >= count { options.slot = 0 }
        }
    }
}

private struct ParOptionsView: View {
    @Binding var options: ParOptions
    let names: [String]
    let slots: [Int]

    var body: some View {
        CaddiePicker(selection: $options.caddie)
        if slots.count > 1 {
            LabeledContent("Caddie for") {
                Picker("Caddie for", selection: $options.slot) {
                    ForEach(slots, id: \.self) { index in
                        let name = names[index].trimmingCharacters(in: .whitespacesAndNewlines)
                        Text("P\(index + 1) · \(name.isEmpty ? GolfLimits.defaultPlayerNames[index] : name)").tag(index)
                    }
                }.labelsHidden()
            }
        }
        Picker("Voice", selection: $options.speak) {
            Text("Text only").tag(false)
            Text("Speak").tag(true)
        }.pickerStyle(.segmented)
        Toggle("Tee briefings", isOn: $options.briefings)
        Toggle("Hole feedback", isOn: $options.feedback)
    }
}

struct BringParView: View {
    @Environment(AppState.self) private var appState
    @Environment(\.clubPalette) private var palette
    @Environment(\.dismiss) private var dismiss
    let round: GolfRound
    @State private var options: ParOptions
    @State private var changedSlot = false
    @State private var showingMyGame = false

    init(round: GolfRound) {
        self.round = round
        var initial = ParOptions(caddie: .preferred())
        initial.slot = round.currentPlayer
        _options = State(initialValue: initial)
    }

    var body: some View {
        ScrollView {
            VStack(spacing: 18) {
                CaddieCard {
                    VStack(alignment: .leading, spacing: 6) {
                        Text(round.courseName).font(palette.displayFont(.title2))
                        Text("Join at hole \(round.courseHoleNumber(for: round.currentHole)). Your scores stay as they are.")
                            .font(.subheadline)
                    }
                }
                .environment(\.caddie, options.caddie)
                VStack(spacing: 18) {
                    ParOptionsView(options: $options, names: round.players.map(\.name), slots: round.enabledPlayerSlots)
                }
                .foregroundStyle(palette.ink).padding().golfSurface(palette)
                Button {
                    appState.bringPar(options)
                } label: {
                    Text("Bring Caddie and open chat").font(.headline)
                        .frame(maxWidth: .infinity, minHeight: 44)
                }
                .buttonStyle(.borderedProminent).tint(palette.fairway)
            }.padding()
        }
        .clubPage(palette)
        .navigationTitle("Bring Caddie")
        .navigationBarTitleDisplayMode(.inline)
        .onChange(of: options.slot) { changedSlot = true }
        .toolbar {
            ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } }
            ToolbarItem(placement: .topBarTrailing) { Button("My Game") { showingMyGame = true } }
        }
        .sheet(isPresented: $showingMyGame) {
            NavigationStack {
                if changedSlot {
                    let golfer = GolferSelectionPolicy.liveGolfer(in: round, caddieSlot: options.slot)
                    MyGameView(golfer: golfer, needsChoice: golfer == nil)
                } else {
                    MyGameView(golfer: appState.selectedGolfer, needsChoice: appState.needsGolferChoice)
                }
            }
        }
    }
}

struct ParMute: View {
    @Environment(AppState.self) private var appState

    var body: some View {
        if let par = appState.par {
            let speak = par.options.speak
            Button(speak ? "Mute" : "Text only", systemImage: speak ? "speaker.wave.2.fill" : "speaker.slash.fill") {
                appState.setParSpeech(!speak)
            }
            .accessibilityHint(speak ? "Stop spoken advice" : "Enable spoken advice")
            .frame(minWidth: 44, minHeight: 44)
        }
    }
}

struct ParPanel: View {
    @Environment(AppState.self) private var appState
    @Environment(\.clubPalette) private var palette
    let player: GolfPlayer
    let ask: () -> Void

    var body: some View {
        HStack(spacing: 10) {
            CaddiePortrait(size: 44)
            VStack(alignment: .leading, spacing: 0) {
                ViewThatFits(in: .horizontal) {
                    HStack(spacing: 9) {
                        Text(player.name).font(.subheadline.bold()).foregroundStyle(palette.saddle)
                        Spacer(minLength: 0)
                        controls
                    }
                    VStack(alignment: .leading) {
                        Text(player.name).font(.subheadline.bold()).foregroundStyle(palette.saddle)
                        controls
                    }
                }
                if let briefing = appState.briefing {
                    Text(briefing).foregroundStyle(palette.ink)
                        .fixedSize(horizontal: false, vertical: true).padding(.bottom, 8)
                }
            }
        }
        .font(.subheadline)
        .padding(.horizontal, 12).padding(.vertical, 3)
        .background(palette.ochre.opacity(0.12), in: RoundedRectangle(cornerRadius: 5))
        .golfSurface(palette)
    }

    private var controls: some View {
        HStack(spacing: 10) {
            ParMute()
            Divider().frame(height: 20)
            Button("Ask Caddie", action: ask).frame(minHeight: 44)
        }.font(.subheadline.bold())
    }
}

struct ParFeedback: View {
    @Environment(\.clubPalette) private var palette
    let message: String

    var body: some View {
        CaddieCard {
            VStack(alignment: .leading, spacing: 7) {
                Text("Caddie’s take").clubLabel().foregroundStyle(palette.saddle)
                Text(message).font(.body).fixedSize(horizontal: false, vertical: true)
            }
        }
    }
}

struct ParRecap: View {
    @Environment(\.locale) private var locale
    @Environment(\.dismiss) private var dismiss
    @Environment(\.clubPalette) private var palette
    @Environment(\.caddie) private var caddie
    let round: GolfRound
    let slot: Int
    let hole: Int
    let edit: () -> Void

    var body: some View {
        ScrollView { content }
            .clubPage(palette, championshipBar: palette.theme.isAlmanac)
            .navigationTitle(round.courseName)
            .navigationBarTitleDisplayMode(.inline)
            .safeAreaInset(edge: .bottom) {
                VStack {
                    Button("Edit hole \(round.courseHoleNumber(for: hole))") {
                        edit()
                        dismiss()
                    }.frame(minHeight: 44)
                    Button { dismiss() } label: {
                        Label("Continue to hole \(round.courseHoleNumber(for: round.currentHole))", systemImage: "arrow.right")
                            .frame(maxWidth: .infinity, minHeight: 44)
                    }
                    .buttonStyle(.borderedProminent).tint(palette.fairway)
                }
                .padding(.horizontal).background(palette.paper)
            }
    }

    private var content: some View {
        let player = round.players[slot]
        let score = player.score
        let next = round.currentHole
        return VStack(alignment: .leading, spacing: 17) {
            HStack {
                Text("Hole \(round.courseHoleNumber(for: hole))").font(palette.displayFont(.title))
                if round.par[hole] > 0 { Text("Par \(round.par[hole])").font(.headline) }
                Spacer()
                ParMute().font(.subheadline.bold())
            }
            Text(player.name).clubLabel().foregroundStyle(palette.graphite)
            VStack(spacing: 0) {
                HStack {
                    GolfMetric("Strokes", "\(GolfStats.holeScore(round, score, hole: hole))")
                    Divider()
                    GolfMetric("Putts", "\(score.putts[hole])")
                    if GolfStats.fairwayEligible(round, hole: hole) {
                        Divider()
                        GolfMetric("Fairway", ClubL10n.text(score.fairways[hole].shortLabel, locale: locale))
                    }
                }.fixedSize(horizontal: false, vertical: true).padding(.vertical, 14)
                if palette.theme == .augusta {
                    MastersBoard(round: round, score: score, showsHole: false)
                } else {
                    Divider()
                    HStack {
                        GolfMetric("Gross", "\(GolfStats.score(round, score))")
                        Divider()
                        GolfMetric("Thru", "\(GolfStats.thru(round, score))/\(round.holeCount)")
                        Divider()
                        let delta = GolfStats.toPar(round, score)
                        GolfMetric("To Par", GolfStats.hasPar(round) ? GolfStats.formatToPar(delta) : "—")
                            .foregroundStyle(palette.scoreInk(delta, doubleAt: 10))
                    }.fixedSize(horizontal: false, vertical: true).padding(.vertical, 14)
                }
            }.golfSurface(palette)
            ParFeedback(message: ParAdvice.feedback(round, slot: slot, hole: hole, caddie: caddie))
            VStack(alignment: .leading, spacing: 8) {
                Text("Next tee").clubLabel().foregroundStyle(palette.graphite)
                Label("Hole \(round.courseHoleNumber(for: next))", systemImage: "flag.fill").font(.club(.title3))
                let info = [player.tee, round.par[next] > 0 ? String(localized: "Par \(round.par[next])", locale: locale) : nil,
                            player.yards[next] > 0 ? String(localized: "\(player.yards[next]) yd", locale: locale) : nil]
                Text(info.compactMap { $0 }.joined(separator: " · ")).font(.subheadline)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding().golfSurface(palette, textured: true)
        }
        .foregroundStyle(palette.ink).padding()
    }
}
