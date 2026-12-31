import ScorecardCore
import SwiftUI

private enum EstateSheet: Identifiable, Hashable {
    case identity, roster, member(BellwickMember), hole(Int), rooms, play
    var id: Self { self }
}

struct LivingBellwickView: View {
    let club: CountryClub
    let season: ClubTheme
    @Environment(\.clubPalette) private var palette
    @Environment(\.seasonalEffectsActive) private var effects
    @Environment(\.accessibilityVoiceOverEnabled) private var voiceOver
    @Environment(\.dynamicTypeSize) private var typeSize
    @State private var game = LivingBellwick()
    @State private var sheet: EstateSheet?
    @State private var inspected: BellwickMember?
    @State private var atPendulum = true
    @State private var designing = false
    @State private var paused = false
    @State private var loaded = false
    @State private var failed = false
    @State private var started = Date.now
    @State private var elapsed = 0.0
    @State private var previous: LivingBellwick.Ledger?
    private let store = BellwickStore()

    private var running: Bool { loaded && effects && !voiceOver && !paused && sheet == nil && !designing && !failed }

    var body: some View {
        ZStack {
            if loaded {
                VStack(spacing: 0) {
                    status
                    ZStack(alignment: .top) {
                        let frozen = effects && !voiceOver ? elapsed : BellwickMapLife.interval
                        if atPendulum {
                            PendulumTheatre(game: $game, season: season, running: running,
                                            started: started, elapsed: frozen, inspect: { sheet = .member($0) })
                        } else {
                            BellwickMapLife(club: club, season: season, game: game, running: running, started: started,
                                            elapsed: frozen, inspect: { inspected = $0 }, select: select)
                                .accessibilityHint("Tap a member to visit, a tee to tend, or a building for facilities.")
                            if let inspected { inspection(inspected) }
                        }
                    }
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    actions
                }
            } else if failed {
                ContentUnavailableView {
                    Label("Cannot open the estate", systemImage: "exclamationmark.triangle")
                } actions: { Button("Try again", action: load) }
            } else {
                ProgressView()
            }
        }
        .foregroundStyle(palette.ink)
        .clubPage(palette)
        .navigationTitle("Living Bellwick")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ToolbarItem(placement: .principal) { masthead }
        }
        .onAppear { if !loaded { load() } }
        .onChange(of: game) { if loaded { save() } }
        .onChange(of: running) {
            previous = nil
            if running {
                started = Date.now.addingTimeInterval(-elapsed)
            } else {
                elapsed = min(BellwickMapLife.interval, max(0, Date.now.timeIntervalSince(started)))
            }
        }
        .task(id: running ? started : nil) {
            guard running else { return }
            let remaining = max(0, BellwickMapLife.interval - Date.now.timeIntervalSince(started))
            do { try await Task.sleep(for: .seconds(remaining)) }
            catch { return }
            advance()
        }
        .sheet(item: $sheet) { destination in
            NavigationStack {
                Group {
                    switch destination {
                    case .identity: ClubIdentityEditor(game: $game, draft: game.identity)
                    case .roster:
                        ScrollView { roster.padding() }
                            .navigationTitle("Meet the members")
                    case .hole(let number): HoleEditor(game: $game, club: club, season: season, number: number)
                    case .member(let member): MemberCard(game: $game, club: club, season: season, member: member)
                    case .rooms: EstateRooms(game: $game)
                    case .play: PendulumView(game: $game, season: season)
                    }
                }
                .toolbar {
                    ToolbarItem(placement: .cancellationAction) {
                        Button("Close") { sheet = nil }
                    }
                }
            }
            .tint(palette.accent)
            .presentationDetents(sheet == .play ? [.large] : [.medium, .large])
            .presentationDragIndicator(.visible)
        }
        // A full screen keeps drawing strokes from dragging a sheet away.
        .fullScreenCover(isPresented: $designing) {
            NavigationStack { HoleWorkshopView(game: $game, season: season) }
                .tint(palette.accent)
        }
        .safeAreaInset(edge: .bottom) {
            if failed && loaded {
                HStack {
                    Text("Game not saved")
                    Button("Try again", action: save)
                }.padding().background(palette.stock)
            }
        }
    }

    private func select(_ stop: ClubStop) {
        inspected = nil
        if case .hole(let index) = stop { sheet = .hole(index + 1) }
        else { sheet = .rooms }
    }

    private func inspection(_ member: BellwickMember) -> some View {
        let player = game.resident(member)
        return HStack {
            Button {
                inspected = nil
                sheet = .member(member)
            } label: {
                HStack {
                    member.figure(in: palette.theme).resizable().scaledToFit()
                        .frame(width: 48, height: 52).accessibilityHidden(true)
                    VStack(alignment: .leading, spacing: 3) {
                        Text(member.rawValue).font(palette.displayFont(.headline))
                        Text(game.visitors.contains(member) ? game.activity(member) : "Hole \(member.hole)")
                            .font(.caption)
                        Text("Satisfaction · \(player.satisfaction)/100").font(.caption)
                    }
                    Image(systemName: player.wish == nil ? "chevron.forward" : "envelope.fill")
                }
            }
            Button { inspected = nil } label: {
                Image(systemName: "xmark").frame(width: 44, height: 44)
            }.accessibilityLabel("Close")
        }
        .buttonStyle(.plain).padding(8).golfSurface(palette).shadow(radius: 4).padding(10)
    }

    private var actions: some View {
        HStack(spacing: 0) {
            Button {
                inspected = nil
                atPendulum.toggle()
            } label: {
                tool(atPendulum ? "Estate map" : "Hole 17", atPendulum ? "map.fill" : "flag.fill")
            }
            Menu {
                Button("Design a hole", systemImage: "pencil.and.ruler") {
                    inspected = nil
                    designing = true
                }
                Divider()
                ForEach(club.holes.indices, id: \.self) { i in
                    let title = "\(i + 1). \(club.holes[i].name)"
                    Button(title) { sheet = .hole(i + 1) }
                }
            } label: { tool("Design or tend a hole", "leaf.fill") }
            Button { sheet = .rooms } label: { tool("Facilities", "building.columns.fill") }
            Button { sheet = .roster } label: { tool("Meet the members", "person.2.fill") }
            Button { sheet = .play } label: {
                tool("Play or coach at No. 17", "figure.golf").foregroundStyle(palette.brass)
            }
        }
        .buttonStyle(.plain).foregroundStyle(palette.linen).background(palette.fairway)
    }

    private func tool(_ title: LocalizedStringKey, _ icon: String) -> some View {
        VStack(spacing: 4) {
            Image(systemName: icon).font(.system(size: 19))
            if !typeSize.isAccessibilitySize {
                Text(title).font(.caption.weight(.medium)).multilineTextAlignment(.center)
                    .lineLimit(2).minimumScaleFactor(0.8)
            }
        }
        .frame(maxWidth: .infinity, minHeight: 44).padding(.vertical, 7).contentShape(Rectangle())
        .accessibilityElement(children: .ignore).accessibilityLabel(title)
    }

    private var masthead: some View {
        Button { sheet = .identity } label: {
            HStack(spacing: 7) {
                Image(decorative: game.identity.emblem.rawValue).resizable().scaledToFit().frame(width: 30, height: 30)
                VStack(alignment: .leading) {
                    Text(verbatim: game.identity.name).font(palette.displayFont(.headline)).lineLimit(1)
                    if !game.identity.motto.isEmpty { Text(verbatim: game.identity.motto).font(.caption.italic()).lineLimit(1) }
                }
                Image(systemName: "pencil").font(.caption).accessibilityLabel("Club identity")
            }
            .frame(minHeight: 44)
        }
        .buttonStyle(.plain)
    }

    private var status: some View {
        ViewThatFits(in: .horizontal) {
            HStack(spacing: 24) { clock; Spacer(); ledger }
            VStack(spacing: 0) { clock; ledger.padding(.bottom, 6) }
        }
        .padding(.horizontal, 12)
        .background(palette.stock)
        .overlay(alignment: .bottom) { Rectangle().fill(palette.brass).frame(height: 1) }
        .zIndex(1)
    }

    private func balance(_ title: LocalizedStringKey, _ symbol: String, _ value: Int) -> some View {
        HStack(spacing: 4) {
            Image(systemName: symbol).foregroundStyle(palette.saddle)
            Text(value, format: .number).monospacedDigit()
        }
        .font(.subheadline.bold())
        .accessibilityElement(children: .ignore).accessibilityLabel(title).accessibilityValue(Text(value, format: .number))
    }

    private var ledger: some View {
        HStack(spacing: 16) {
            balance("Dues", "banknote", game.ledger.dues)
            balance("Goodwill", "heart.fill", game.ledger.goodwill)
            balance("Grounds", "leaf.fill", game.ledger.grounds)
        }.dynamicTypeSize(...DynamicTypeSize.xxxLarge)
    }

    private var clock: some View {
        HStack(spacing: 6) {
            VStack(alignment: .leading) {
                Text("Day \(game.day) · \(game.phase.clock)").font(palette.displayFont(.headline))
                Text(game.phase.title).font(.caption)
            }
            Spacer(minLength: 0)
            if effects && !voiceOver {
                Button { paused.toggle() } label: {
                    Image(systemName: paused ? "play.fill" : "pause.fill").frame(width: 44, height: 44)
                }
                .accessibilityLabel(paused ? Text("Resume day") : Text("Pause day"))
            }
            Button(action: advance) {
                Image(systemName: "forward.end.fill").frame(width: 44, height: 44)
            }.accessibilityLabel(game.phase == .lastCart ? Text("Next day") : Text("Next stop"))
        }
        .padding(.vertical, 4)
        .overlay(alignment: .bottom) {
            if let previous, previous != game.ledger, sheet == nil {
                Text("+\(game.ledger.dues - previous.dues) dues · +\(game.ledger.goodwill - previous.goodwill) goodwill · +\(game.ledger.grounds - previous.grounds) grounds")
                    .font(.caption.bold()).foregroundStyle(palette.linen)
                    .padding(6).background(palette.fairway, in: Capsule())
                    .offset(y: 20).allowsHitTesting(false)
                    .transition(.move(edge: .bottom).combined(with: .opacity))
                    .task(id: started) {
                        try? await Task.sleep(for: .seconds(3))
                        if !Task.isCancelled { self.previous = nil }
                    }
            }
        }
        .animation(running ? .easeOut(duration: 0.35) : nil, value: previous)
        .zIndex(1)
    }

    private var roster: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("Game progress is separate from your scorecards.").font(.footnote)
            ForEach(BellwickMember.allCases) { member in
                Button { sheet = .member(member) } label: {
                    HStack {
                        member.figure(in: palette.theme).resizable().scaledToFit()
                            .frame(width: 48, height: 52).accessibilityHidden(true)
                        VStack(alignment: .leading) {
                            Text(member.rawValue).font(.club(.headline))
                            if game.visitors.contains(member) { Text(game.activity(member)).font(.caption) }
                            else { Text("Hole \(member.hole)").font(.caption) }
                        }
                        Spacer()
                        if game.resident(member).wish != nil {
                            Image(systemName: "envelope.fill").accessibilityLabel("Member wish")
                        }
                        Image(systemName: "chevron.forward").accessibilityHidden(true)
                    }
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                Divider()
            }
        }
    }

    private func advance() {
        previous = game.ledger
        game.advance(season: season)
        elapsed = running ? 0 : BellwickMapLife.interval
        started = .now
    }

    private func load() {
        do {
            game = try store.load()
            loaded = true
            failed = false
        } catch { failed = true }
    }

    private func save() {
        do {
            try store.save(game)
            failed = false
        } catch { failed = true }
    }
}

extension LivingBellwick.Phase {
    var title: LocalizedStringKey {
        switch self {
        case .walk: "Morning walk"
        case .tee: "On the tee"
        case .green: "On the green"
        case .practice: "Putting practice"
        case .tea: "Tea in the lounge"
        case .lastCart: "Last cart home"
        }
    }
}

extension LivingBellwick {
    func activity(_ member: BellwickMember) -> LocalizedStringKey {
        if phase == .practice && !guests(.puttingGreen).contains(member) ||
            phase == .tea && !guests(.lounge).contains(member) { return "Coastal walk" }
        return phase.title
    }
}

private struct ClubIdentityEditor: View {
    @Environment(\.dismiss) private var dismiss
    @Binding var game: LivingBellwick
    @State var draft: LivingBellwick.Identity

    var body: some View {
        Form {
            Section("Club identity") {
                TextField("Club name", text: $draft.name)
                TextField("Motto", text: $draft.motto, axis: .vertical)
                Picker("Emblem", selection: $draft.emblem) {
                    Text("Oystercatcher").tag(LivingBellwick.Emblem.bird)
                    Text("Club crest").tag(LivingBellwick.Emblem.crest)
                    Text(verbatim: "3:45").tag(LivingBellwick.Emblem.clock)
                }
                Image(decorative: draft.emblem.rawValue).resizable().scaledToFit()
                    .frame(height: 90).frame(maxWidth: .infinity)
            }
            Button("Save") {
                game.rename(draft)
                dismiss()
            }
        }
        .navigationTitle("Club identity")
    }
}

private struct MemberCard: View {
    @Environment(\.clubPalette) private var palette
    @Binding var game: LivingBellwick
    let club: CountryClub
    let season: ClubTheme
    let member: BellwickMember

    var body: some View {
        let player = game.resident(member)
        let levels: [LocalizedStringKey] = ["Guest", "Bronze", "Silver", "Gold"]
        Form {
            Section {
                HStack(spacing: 16) {
                    member.figure(in: palette.theme).resizable().scaledToFit()
                        .frame(width: 100, height: 118).accessibilityHidden(true)
                    VStack(alignment: .leading, spacing: 8) {
                        Text(levels[player.standing]).font(palette.displayFont(.title3))
                        if game.visitors.contains(member) { Text(game.activity(member)) }
                        if player.inForm { Label("In form", systemImage: "sun.max.fill").foregroundStyle(palette.saddle) }
                    }
                }
                LabeledContent("Carry", value: "\(player.carry)")
                LabeledContent("Control", value: "\(player.control)")
                LabeledContent("Putting", value: "\(player.putting)")
                ProgressView(value: Double(player.satisfaction), total: 100) {
                    Text("Satisfaction · \(player.satisfaction)/100")
                }
            }
            Section {
                if let wish = player.wish {
                    LabeledContent("Member wish") { Text(wish.title) }
                    Button("Grant wish · +5 goodwill, +3 grounds") { game.grantWish(member) }
                        .disabled(!game.layout(member.hole).has(wish))
                }
                NavigationLink {
                    HoleEditor(game: $game, club: club, season: season, number: member.hole)
                } label: {
                    Text("Tend No. \(member.hole) · \(club.holes[member.hole - 1].name)")
                }
                NavigationLink {
                    PendulumView(game: $game, season: season, golfer: member)
                } label: { Text("Coach at No. 17") }
            } footer: {
                Text("Wishes arrive at 30, 70 and 100. Place the requested feature at their home hole, then grant the wish.")
            }
        }
        .navigationTitle(member.rawValue)
    }
}

private extension LivingBellwick.Feature {
    var title: LocalizedStringKey {
        switch self {
        case .pines: "Windswept pines"
        case .heather: "Heather bank"
        case .bell: "Brass bell post"
        case .bench: "Stone bench"
        }
    }
}

private struct HoleEditor: View {
    @Binding var game: LivingBellwick
    let club: CountryClub
    let season: ClubTheme
    let number: Int

    var body: some View {
        let ground = game.layout(number)
        Form {
            Section {
                HStack(spacing: 12) {
                    Image("ClubGuide" + String(format: "%02d", number) + EstateMap.landscape(season))
                        .resizable().scaledToFit().frame(maxHeight: 180).accessibilityHidden(true)
                    VStack(spacing: 8) {
                        LabeledContent("Charm", value: "\(ground.charm)")
                        LabeledContent("Challenge", value: "\(ground.challenge)")
                        LabeledContent("Dues", value: "\(ground.dues)")
                    }
                }
                if number == 17 {
                    NavigationLink {
                        PendulumView(game: $game, season: season)
                    } label: { Text("Play or coach at No. 17") }
                }
            }
            Section("Course preparation") {
                Toggle(number == 17 ? "Roll the shoulder" as LocalizedStringKey : "Roll the approach",
                       isOn: setting(\.rolled))
                Toggle(number == 17 ? "Rake the crescent" as LocalizedStringKey : "Rake the sand",
                       isOn: setting(\.raked))
                Picker("Pin", selection: setting(\.pin)) {
                    Text("Front").tag(LivingBellwick.Pin.front)
                    Text("Back").tag(LivingBellwick.Pin.back)
                }
            }
            Section {
                LabeledContent("Grounds", value: "\(game.ledger.grounds)")
                ForEach(LivingBellwick.Feature.allCases, id: \.self) { feature in
                    Button { game.place(feature, at: number) } label: {
                        HStack {
                            Text(feature.title)
                            Spacer()
                            if ground.has(feature) {
                                Image(systemName: "checkmark").accessibilityLabel("Installed")
                            } else { Text("2 grounds") }
                        }
                    }
                    .disabled(ground.has(feature) || game.ledger.grounds < 2)
                }
                if ground.paired {
                    Label(ground.planting == .pines ? "Pine shelter" as LocalizedStringKey : "Heather chimes",
                          systemImage: "seal.fill")
                }
            } header: { Text("Scenic pairings") } footer: {
                Text("Choose one planting and one fixture. Pair pines with a bench or heather with a bell for extra charm and grounds.")
            }
        }
        .navigationTitle(club.holes[number - 1].name)
    }

    private func setting<Value>(_ path: WritableKeyPath<LivingBellwick.Grounds, Value>) -> Binding<Value> {
        Binding(get: { game.layout(number)[keyPath: path] }, set: { value in
            var ground = game.layout(number)
            ground[keyPath: path] = value
            game.prepare(number, rolled: ground.rolled, raked: ground.raked, pin: ground.pin)
        })
    }
}

private struct EstateRooms: View {
    @Binding var game: LivingBellwick

    var body: some View {
        Form {
            Section {
                LabeledContent("Dues", value: "\(game.ledger.dues)")
                LabeledContent("Goodwill", value: "\(game.ledger.goodwill)")
                Text("Each upgrade costs 24 dues and 4 goodwill.").font(.footnote)
            }
            ForEach(LivingBellwick.Room.allCases, id: \.self) { room in
                let facility = game.facility(room)
                let lounge = room == .lounge
                Section {
                    Image(lounge ? "ClubLounge" : "ClubTerrace").resizable().scaledToFit().accessibilityHidden(true)
                    Text(lounge ? "Tea earns goodwill." as LocalizedStringKey : "Practice improves putting.")
                    Text("Visits · \(facility.visits)")
                    Text(verbatim: game.guests(room).map(\.rawValue).joined(separator: " · ")).font(.footnote)
                    Group {
                        Button("Improve quality · \(facility.quality)/4") { game.upgrade(room, .quality) }
                            .disabled(facility.quality == 4)
                        Button("Add capacity · \(facility.capacity)/6") { game.upgrade(room, .capacity) }
                            .disabled(facility.capacity == 6)
                    }
                    .disabled(game.ledger.dues < 24 || game.ledger.goodwill < 4)
                } header: { Text(lounge ? "Lounge" as LocalizedStringKey : "Putting green") }
            }
        }
        .navigationTitle("Facilities")
    }
}
