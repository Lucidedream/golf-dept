import ScorecardCore
import SwiftUI
import UIKit

struct CountryClubView: View {
    static let club = NSDataAsset(name: "CountryClub").flatMap { CountryClub(data: $0.data) }
    let club: CountryClub
    let today: Date
    @Binding var playerName: String?
    let openScoring: () -> Void
    @Environment(AppState.self) private var appState
    @Environment(\.caddie) private var caddie
    @Environment(\.clubPalette) private var palette
    @Environment(\.colorScheme) private var colorScheme
    @State private var stop: ClubStop?
    @State private var setup = false

    private var season: ClubTheme {
        ClubAlmanac(on: today).openingSeason(for: palette.theme)
    }

    var body: some View {
        ScrollView {
            VStack(spacing: 16) {
                HStack(spacing: 16) {
                    Image(decorative: "ClubOystercatcher").resizable().scaledToFit().frame(width: 56)
                    Image(decorative: "ClubWordmark").resizable().scaledToFit().frame(maxWidth: 202)
                }
                .frame(maxWidth: .infinity).padding(.vertical, 12)
                .background(colorScheme == .dark ? Color(red: 0.063, green: 0.224, blue: 0.275)
                                                 : Color(red: 0.99, green: 0.96, blue: 0.89),
                            in: RoundedRectangle(cornerRadius: 10))
                .accessibilityElement(children: .ignore).accessibilityLabel(club.course.name)
                EstateMap(club: club, season: season, stop: $stop)
                Text("Tap a numbered tee, flag or building. Pinch to zoom, then drag to explore.")
                    .font(.footnote).foregroundStyle(palette.graphite)
                NavigationLink {
                    LivingBellwickView(club: club, season: season)
                } label: {
                    HStack(spacing: 12) {
                        Image(decorative: "ClubCart").resizable().scaledToFit().frame(width: 58)
                        VStack(alignment: .leading, spacing: 4) {
                            Text("Living Bellwick").font(palette.displayFont(.title3))
                            Text("Manage the club or play No. 17. Game only.")
                                .font(.footnote).foregroundStyle(palette.graphite)
                        }
                        Spacer()
                        Image(systemName: "chevron.forward").accessibilityHidden(true)
                    }
                    .padding(12).golfSurface(palette, textured: true)
                }
                .buttonStyle(.plain)
                HStack {
                    GolfMetric("Holes", "\(club.course.holeCount)")
                    GolfMetric("Par", "\(club.course.defaultPar)")
                    GolfMetric("Yards", "\(club.course.tees[0].totalYards(for: [0, 1]))")
                }
                if appState.activeRound == nil {
                    Button { setup = true } label: {
                        Label("Tee Off at Bellwick", systemImage: "flag.fill")
                            .foregroundStyle(palette.linen)
                            .frame(maxWidth: .infinity, minHeight: 44)
                    }
                    .buttonStyle(.borderedProminent).tint(palette.fairway)
                } else {
                    Button(appState.isEditingArchivedRound ? "Resume Editing" as LocalizedStringKey : "Resume Round", action: openScoring)
                        .foregroundStyle(palette.linen)
                        .buttonStyle(.borderedProminent).tint(palette.fairway)
                }
                Text("A fictional course. Rounds played here count in your history.")
                    .font(.footnote).foregroundStyle(palette.graphite)
                destinations
                residents
            }
            .foregroundStyle(palette.ink)
            .padding(16).frame(maxWidth: 650)
        }
        .clubPage(palette)
        .navigationTitle(club.course.name)
        .navigationBarTitleDisplayMode(.inline)
        .navigationDestination(item: $stop) { place in
            switch place {
            case .hole(let index): HoleWalk(club: club, season: season, index: index)
            case .house: rooms
            case .barn: CartBarn()
            case .green, .range: PracticeGround(putting: place == .green)
            }
        }
        .navigationDestination(isPresented: $setup) {
            RoundSetupView(course: club.course) {
                setup = false
                openScoring()
            }
        }
        .toolbar {
            Menu {
                ForEach(ClubStop.places, id: \.self) { place in
                    Button(place.title, systemImage: place.symbol) { stop = place }
                }
                Section("Out") { holeButtons(0..<9) }
                Section("In") { holeButtons(9..<18) }
            } label: {
                Label("Course directory", systemImage: "list.number")
            }
        }
    }

    private func holeButtons(_ holes: Range<Int>) -> some View {
        ForEach(holes, id: \.self) { index in
            let title = "\(index + 1). \(club.holes[index].name)"
            Button(title) { stop = .hole(index) }
        }
    }

    private var destinations: some View {
        LazyVGrid(columns: [GridItem(.adaptive(minimum: 142), spacing: 10)], spacing: 10) {
            ForEach(ClubStop.places, id: \.self) { place in
                Button { stop = place } label: {
                    Label(place.title, systemImage: place.symbol).font(.club(.subheadline))
                        .frame(maxWidth: .infinity, minHeight: 52)
                        .golfSurface(palette)
                }
                .buttonStyle(.plain)
            }
        }
    }

    private var residents: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("Meet the members").font(palette.displayFont(.title2))
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 10) {
                    ForEach(BellwickMember.allCases) { member in
                        Button { stop = .hole(member.hole - 1) } label: {
                            VStack(spacing: 6) {
                                member.figure(in: palette.theme).resizable().scaledToFit()
                                    .frame(width: 112, height: 109).accessibilityHidden(true)
                                Text(member.rawValue).font(.club(.headline))
                                    .lineLimit(1).minimumScaleFactor(0.75)
                                Text("Hole \(member.hole)").clubLabel().foregroundStyle(palette.graphite)
                            }
                            .frame(width: 142).padding(.vertical, 12).golfSurface(palette, textured: true)
                        }
                        .buttonStyle(.plain)
                    }
                }
            }
        }
    }

    private var rooms: some View {
        ScrollView {
            VStack(spacing: 16) {
                Image("ClubTerrace").resizable().scaledToFit().accessibilityHidden(true)
                NavigationLink {
                    HistoryView(onStartEdit: openScoring)
                } label: {
                    room("Library", art: "ClubLibrary", action: "History", host: ParCharacter.four.figure(in: palette.theme))
                }
                NavigationLink {
                    WardrobeView(today: today, playerName: $playerName)
                } label: {
                    room("Locker room", art: "ClubLockers", action: "Par’s Wardrobe", host: ParCharacter.five.figure(in: palette.theme))
                }
                if !appState.isEditingArchivedRound {
                    NavigationLink {
                        ParChatView()
                    } label: {
                        room("Lounge", art: "ClubLounge", action: "Ask Caddie", host: caddie.figure(in: palette.theme))
                    }
                }
                NavigationLink {
                    CoursesView()
                } label: {
                    Label("Starter’s desk · Courses", systemImage: "map").frame(minHeight: 44)
                }
                Image(decorative: "ClubOystercatcher").resizable().scaledToFit().frame(width: 105)
            }
            .buttonStyle(.plain)
            .frame(maxWidth: 620).padding()
        }
        .clubPage(palette).navigationTitle("Inside the Clubhouse")
    }

    private func room(_ title: LocalizedStringKey, art: String, action: LocalizedStringKey, host: Image) -> some View {
        VStack(spacing: 0) {
            Image(art).resizable().scaledToFit()
                .overlay(alignment: .bottomLeading) {
                    host.resizable().scaledToFit()
                        .padding(.vertical, 12).padding(.leading, 24)
                }
                .accessibilityHidden(true)
            HStack {
                Text(title).font(.club(.headline))
                Spacer()
                Text(action).font(.subheadline)
                Image(systemName: "chevron.right")
            }
            .foregroundStyle(palette.linen).padding(12).background(palette.fairway)
        }
        .clipShape(RoundedRectangle(cornerRadius: 8))
    }
}

extension BellwickMember {
    func figure(in theme: ClubTheme) -> Image {
        switch self {
        case .three: ParCharacter.three.figure(in: theme)
        case .four: ParCharacter.four.figure(in: theme)
        case .five: ParCharacter.five.figure(in: theme)
        case .hound: Caddie.hound.figure(in: theme)
        case .whippet: Caddie.whippet.figure(in: theme)
        case .par: ScoreReaction.Character.par.figure(in: theme)
        case .albatross: ScoreReaction.Character.albatross.figure(in: theme)
        case .eagle: ScoreReaction.Character.eagle.figure(in: theme)
        case .birdie: ScoreReaction.Character.birdie.figure(in: theme)
        case .bogey: ScoreReaction.Character.bogey.figure(in: theme)
        case .doubleBogey: ScoreReaction.Character.doubleBogey.figure(in: theme)
        case .tripleBogey: ScoreReaction.Character.tripleBogey.figure(in: theme)
        case .quadrupleBogey: ScoreReaction.Character.quadrupleBogey.figure(in: theme)
        case .doublePar: ScoreReaction.Character.doublePar.figure(in: theme)
        }
    }
}

private struct HoleWalk: View {
    @Environment(\.locale) private var locale
    let club: CountryClub
    let season: ClubTheme
    @State var index: Int
    @Environment(\.clubPalette) private var palette

    var body: some View {
        let hole = club.holes[index]
        let member = BellwickMember.allCases.first { $0.hole == index + 1 }
        ScrollView {
            VStack(spacing: 16) {
                Text(hole.name).font(palette.displayFont(.title))
                Text("Par \(hole.par)  ·  \(hole.yards) yards").clubLabel().foregroundStyle(palette.graphite)
                yardageBook(hole)
                HStack(spacing: 12) {
                    VStack {
                        if let member {
                            member.figure(in: palette.theme).resizable().scaledToFit()
                            Text(member.rawValue).font(.caption.bold()).multilineTextAlignment(.center)
                        } else {
                            ParCharacter(par: hole.par).figure(in: palette.theme).resizable().scaledToFit()
                            Text(verbatim: "Par \(hole.par)").font(.caption.bold())
                        }
                    }
                    .frame(width: 92, height: 126)
                    Text(ClubL10n.text(hole.note, locale: locale)).font(.body).frame(maxWidth: .infinity, alignment: .leading)
                }
                .padding().golfSurface(palette, textured: true)
                if index == 16 || index == 17 {
                    Image(index == 16 ? "ClubPendulum" : "ClubTerrace")
                        .resizable().scaledToFit().accessibilityLabel("View from the tee")
                }
                if index == 16 {
                    Image("ClubPlan").resizable().scaledToFit().accessibilityLabel("No. 17 yardage plan")
                    Image("ClubParGreen").resizable().scaledToFit().accessibilityLabel("Par 3 at The Pendulum")
                }
            }
            .foregroundStyle(palette.ink).padding().frame(maxWidth: 640)
        }
        .id(index)
        .clubPage(palette)
        .navigationTitle("Hole \(index + 1) of 18")
        .safeAreaInset(edge: .bottom) {
            HStack {
                Button("Previous", systemImage: "chevron.left") { index -= 1 }.disabled(index == 0)
                Spacer()
                Button("Next hole", systemImage: "chevron.right") { index += 1 }.disabled(index == 17)
            }
            .frame(minHeight: 48).padding(.horizontal).background(palette.paper)
        }
    }

    private func yardageBook(_ hole: CountryClub.Hole) -> some View {
        let suffix = String(format: "%02d", index + 1) + EstateMap.landscape(season)
        return VStack(alignment: .leading, spacing: 12) {
            let legend: LocalizedStringKey = index == 16
                ? "Solid: running line · Dashed: direct carry" : "Arcs: yards to pin · Red: carry from tee"
            Text(legend)
                .font(.footnote.weight(.medium)).foregroundStyle(palette.graphite)
                .frame(maxWidth: .infinity)
            Image("ClubGuide" + suffix).resizable().scaledToFit()
                .frame(maxWidth: 420).frame(maxWidth: .infinity)
                .clipShape(RoundedRectangle(cornerRadius: 8))
                .accessibilityLabel("Hole \(index + 1), Club tee to green")

            VStack(alignment: .leading, spacing: 10) {
                Text("From the Club tee").clubLabel().foregroundStyle(palette.graphite)
                ForEach(hole.carries, id: \.title) { carry in
                    HStack {
                        Text(ClubL10n.text(carry.title, locale: locale))
                        Spacer()
                        Text("\(carry.yards) yd").bold().monospacedDigit()
                    }
                    .accessibilityElement(children: .combine)
                }
            }
            .padding().golfSurface(palette)

            Text("The green").font(palette.displayFont(.title2))
            Image("ClubGreen" + suffix).resizable().scaledToFit()
                .clipShape(RoundedRectangle(cornerRadius: 8))
                .accessibilityLabel("Putting contours and pin location")
            HStack {
                GolfMetric("Width", String(localized: "\(hole.green.width) yd", locale: locale))
                GolfMetric("Depth", String(localized: "\(hole.green.depth) yd", locale: locale))
                GolfMetric("Pin in", String(localized: "\(hole.green.pinIn) yd", locale: locale))
                    .accessibilityLabel("Pin \(hole.green.pinIn) yards from the front")
            }
        }
    }
}

private struct CartBarn: View {
    @Environment(\.clubPalette) private var palette
    @State private var gear = 0

    var body: some View {
        ScrollView {
            VStack(spacing: 18) {
                Picker("Equipment", selection: $gear) {
                    Text("Cart").tag(0)
                    Text("Bag").tag(1)
                    Text("Ball").tag(2)
                }
                .pickerStyle(.segmented)
                Group {
                    if gear == 2 {
                        Circle()
                            .fill(.radialGradient(colors: [.white, .white, .gray.opacity(0.4)],
                                                  center: .topLeading, startRadius: 25, endRadius: 220))
                            .overlay {
                                Image(decorative: "ClubOystercatcher").renderingMode(.template)
                                    .resizable().scaledToFit().padding(48)
                                    .foregroundStyle(Color(red: 0.063, green: 0.224, blue: 0.275))
                            }
                    } else {
                        Image(gear == 0 ? "ClubCart" : "ClubBag").resizable().scaledToFit()
                    }
                }
                .frame(height: 200).padding(24).frame(maxWidth: .infinity)
                .background(Color(red: 0.93, green: 0.87, blue: 0.71), in: RoundedRectangle(cornerRadius: 12))
                .accessibilityHidden(true)
                let descriptions: [LocalizedStringKey] = [
                    "The last cart returns to the terrace at 3:45.",
                    "A red staff bag with a brass band and a set of irons.",
                    "Bellwick’s oystercatcher marks the club ball."
                ]
                Text(descriptions[gear])
                    .font(.club(.headline)).multilineTextAlignment(.center)
                Image("ClubKit").resizable().scaledToFit()
                    .accessibilityLabel("Bellwick yardage book, bag tag and golf ball")
            }
            .foregroundStyle(palette.ink).padding().frame(maxWidth: 600)
        }
        .clubPage(palette).navigationTitle("Cart Barn")
    }
}

private struct PracticeBall: View, Animatable {
    let distance: CGFloat
    let putting: Bool
    var progress: Double

    nonisolated var animatableData: Double {
        get { progress }
        set { progress = newValue }
    }

    var body: some View {
        let lift = putting ? 0 : 78 * sin(.pi * progress)
        Circle().fill(.white).frame(width: 13, height: 13).shadow(radius: 1)
            .position(x: 24 + distance * progress, y: 168 - lift)
    }
}

private struct PracticeGround: View {
    @Environment(\.locale) private var locale
    let putting: Bool
    @Environment(\.clubPalette) private var palette
    @Environment(\.seasonalEffectsActive) private var animated
    @State private var targetIndex = 0
    @State private var power = 50.0
    @State private var shot: Double?
    @State private var playing = false
    @State private var progress = 0.0

    private var targets: [Int] { putting ? [6, 12, 17] : [90, 150, 210] }
    private var unit: String { ClubL10n.text(putting ? "ft" : "yd", locale: locale) }
    private var reach: Double { putting ? 20 : 250 }
    private var target: Int { targets[targetIndex] }

    var body: some View {
        ScrollView {
            VStack(spacing: 18) {
                Text("Target · \(target) \(unit)").font(palette.displayFont(.title))
                GeometryReader { proxy in
                    let width = proxy.size.width - 48
                    ZStack(alignment: .topLeading) {
                        Image(putting ? "ClubTerrace" : "ClubPendulum").resizable().scaledToFill()
                            .frame(width: proxy.size.width, height: 132).clipped()
                        Rectangle().fill(Color(red: 0.47, green: 0.65, blue: 0.34))
                            .frame(height: 86).offset(y: 132)
                        Ellipse().fill(palette.fairway).frame(width: 23, height: 7)
                            .position(x: 24 + width * Double(target) / reach, y: 173)
                        Image(systemName: "flag.fill").foregroundStyle(.red).font(.title)
                            .position(x: 33 + width * Double(target) / reach, y: 158)
                        PracticeBall(distance: width * (shot ?? 0) / reach, putting: putting, progress: progress)
                    }
                }
                .frame(height: 218).clipShape(RoundedRectangle(cornerRadius: 12))
                .accessibilityHidden(true)
                if let shot, !playing {
                    let difference = Int(shot.rounded()) - target
                    let result: LocalizedStringKey = difference == 0 ? "On target!" :
                        (difference < 0 ? "\(abs(difference)) \(unit) short" : "\(difference) \(unit) long")
                    Text(result)
                        .font(palette.displayFont(.title2))
                }
                Text("Full power · \(Int(reach)) \(unit)").clubLabel()
                Slider(value: $power, in: 0...100, step: 1) { Text("Power") }
                    .accessibilityValue("\(Int(power)) percent")
                Button {
                    progress = 0
                    shot = reach * power / 100
                    playing = true
                } label: {
                    let action: LocalizedStringKey = putting ? "Putt · \(Int(power))%" : "Swing · \(Int(power))%"
                    Text(action)
                        .foregroundStyle(palette.linen)
                        .frame(maxWidth: .infinity, minHeight: 44)
                }
                .buttonStyle(.borderedProminent).tint(palette.fairway)
                Button("Next target", systemImage: "arrow.right") {
                    targetIndex = (targetIndex + 1) % targets.count
                    shot = nil
                }
                .frame(minHeight: 44)
                Text("Practice shots don’t count toward your scorecard.").font(.footnote)
            }
            .disabled(playing)
            .foregroundStyle(palette.ink).padding().frame(maxWidth: 600)
        }
        .clubPage(palette)
        .navigationTitle(putting ? Text("Putting Green") : Text("Driving Range"))
        .task(id: playing) {
            guard playing else { return }
            withAnimation(animated ? .easeOut(duration: 0.7) : nil) { progress = 1 }
            if animated { try? await Task.sleep(for: .milliseconds(700)) }
            playing = false
        }
    }
}
