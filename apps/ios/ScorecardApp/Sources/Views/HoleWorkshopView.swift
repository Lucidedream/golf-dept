import ScorecardCore
import SwiftUI

/// Draw a hole, try it for free, then build it and open it to the day's visitors.
struct HoleWorkshopView: View {
    enum Tool: Hashable { case tile(HoleDesign.Tile), tee, cup }

    private struct Showing {
        let guests: [LivingBellwick.Outing.Guest]
        var outing: LivingBellwick.Outing?
        var started: Date?
    }

    @Environment(\.clubPalette) private var palette
    @Environment(\.dismiss) private var dismiss
    @Environment(\.seasonalEffectsActive) private var effects
    @Binding var game: LivingBellwick
    let season: ClubTheme
    @State private var tool = Tool.tile(.fairway)
    @State private var showing: Showing?
    @State private var attempt = 0
    @State private var lastSpot: HoleDesign.Spot?

    private var workshop: LivingBellwick.Workshop { game.workshop }
    private var hole: HoleDesign { showing?.outing == nil ? workshop.plan : workshop.built }

    var body: some View {
        VStack(spacing: 10) {
            ratings
            board
            if let showing {
                if showing.started == nil { results(showing) } else { skip }
            } else {
                combos
                tools
                actions
            }
        }
        .foregroundStyle(palette.ink).padding(.horizontal, 12).padding(.bottom, 8)
        .clubPage(palette)
        .navigationTitle("Hole workshop")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ToolbarItem(placement: .cancellationAction) { Button("Close") { dismiss() } }
            ToolbarItem(placement: .primaryAction) {
                Button("Undo changes", systemImage: "arrow.uturn.backward") { game.sketch(workshop.built) }
                    .disabled(showing != nil || workshop.plan == workshop.built)
            }
        }
        .task(id: showing?.started) {
            guard let showing, showing.started != nil else { return }
            do { try await Task.sleep(for: .seconds(HoleBoard.duration(showing.guests))) } catch { return }
            self.showing?.started = nil
        }
        .onChange(of: effects) { if !effects { showing?.started = nil } }
    }

    private var ratings: some View {
        HStack {
            GolfMetric("Par", "\(hole.par)")
            GolfMetric("Yards", "\(hole.yards)")
            GolfMetric("Scenery", "\(hole.scenery)")
            GolfMetric("Challenge", "\(hole.difficulty)")
            GolfMetric("Fee", "\(hole.fee)")
            GolfMetric("Upkeep", "\(hole.upkeep)")
        }
        .padding(.vertical, 6)
    }

    private var board: some View {
        GeometryReader { proxy in
            let side = min(proxy.size.width / CGFloat(HoleDesign.columns), proxy.size.height / CGFloat(HoleDesign.rows))
            HoleBoard(hole: hole, season: season, theme: palette.theme, guests: showing?.guests ?? [],
                      started: showing?.started, editing: showing == nil)
                .frame(width: side * CGFloat(HoleDesign.columns), height: side * CGFloat(HoleDesign.rows))
                .contentShape(Rectangle())
                .gesture(DragGesture(minimumDistance: 0)
                    .onChanged { draw(to: $0.location, side: side) }
                    .onEnded { _ in lastSpot = nil }, including: showing == nil ? .all : .none)
                .accessibilityChildren { if showing == nil { spots } }
                .accessibilityLabel("Hole plan")
                .clipShape(RoundedRectangle(cornerRadius: 10))
                .overlay { RoundedRectangle(cornerRadius: 10).strokeBorder(palette.brass) }
                .frame(maxWidth: .infinity, maxHeight: .infinity)
        }
    }

    // VoiceOver reaches every tile, since it cannot paint by dragging.
    private var spots: some View {
        ForEach(HoleDesign.spots, id: \.self) { spot in
            Button { apply(at: spot) } label: { Text("Row \(spot.row + 1), column \(spot.column + 1)") }
                .accessibilityValue(spot == hole.tee ? Text("Tee") : spot == hole.cup ? Text("Cup") : Text(hole[spot].title))
        }
    }

    @ViewBuilder private var combos: some View {
        let found = hole.combos
        Group {
            if found.isEmpty {
                Text("Try water all around a green, four joined bunkers, a pine avenue, or heather beside sand.")
                    .foregroundStyle(palette.graphite)
            } else {
                HStack(spacing: 12) {
                    ForEach(found, id: \.self) { combo in Label(combo.title, systemImage: "seal.fill") }
                }
                .foregroundStyle(palette.saddle)
            }
        }
        .font(.footnote).lineLimit(2).minimumScaleFactor(0.8)
    }

    private var tools: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 8) {
                ForEach([HoleDesign.Tile.fairway, .green, .bunker, .pond, .pine, .heather, .rough], id: \.self) { tile in
                    button(.tile(tile), title: tile.title, cost: tile.cost) {
                        RoundedRectangle(cornerRadius: 5).fill(HoleBoard.color(tile, season: season))
                            .overlay { RoundedRectangle(cornerRadius: 5).strokeBorder(palette.ink.opacity(0.5)) }
                    }
                }
                button(.tee, title: "Tee", cost: 4) { Image(systemName: "figure.golf") }
                button(.cup, title: "Cup", cost: 4) { Image(systemName: "flag.fill") }
            }
            .padding(.vertical, 2)
        }
    }

    private func button<Icon: View>(_ choice: Tool, title: LocalizedStringKey, cost: Int,
                                    @ViewBuilder icon: () -> Icon) -> some View {
        Button { tool = choice } label: {
            VStack(spacing: 3) {
                icon().frame(width: 26, height: 26)
                Text(title).font(.caption.weight(.medium))
                Text(cost, format: .number).font(.caption2.monospacedDigit()).foregroundStyle(palette.graphite)
            }
            .frame(minWidth: 58, minHeight: 44).padding(.vertical, 5)
            .background(tool == choice ? palette.wash : palette.stock, in: RoundedRectangle(cornerRadius: 8))
            .overlay {
                RoundedRectangle(cornerRadius: 8).strokeBorder(tool == choice ? palette.brass : palette.rule,
                                                               lineWidth: tool == choice ? 2 : 1)
            }
        }
        .buttonStyle(.plain)
        .accessibilityElement(children: .ignore).accessibilityLabel(title).accessibilityValue("\(cost) dues")
        .accessibilityAddTraits(tool == choice ? [.isButton, .isSelected] : .isButton)
    }

    private var actions: some View {
        VStack(spacing: 8) {
            HStack {
                Menu {
                    ForEach(BellwickMember.allCases) { member in
                        Button(member.rawValue) { tryPlan(member) }
                    }
                } label: {
                    Label("Try it free", systemImage: "figure.golf").frame(maxWidth: .infinity, minHeight: 44)
                }
                .buttonStyle(.bordered)
                Button { game.buildPlan() } label: {
                    Text("Build · \(workshop.cost) dues").frame(maxWidth: .infinity, minHeight: 44)
                }
                .buttonStyle(.borderedProminent).tint(palette.fairway).foregroundStyle(palette.linen)
                .disabled(workshop.cost == 0 || workshop.cost > game.ledger.dues)
            }
            Button(action: host) {
                Text(game.canHost ? "Open to today’s visitors" as LocalizedStringKey : "Visitors return tomorrow")
                    .frame(maxWidth: .infinity, minHeight: 44)
            }
            .buttonStyle(.bordered).disabled(!game.canHost)
            Text("You have \(game.ledger.dues) dues. Visitors play the hole you have built, not the plan.")
                .font(.footnote).foregroundStyle(palette.graphite)
        }
    }

    private var skip: some View {
        Button("Skip to the result") { showing?.started = nil }.frame(minHeight: 44)
    }

    private func results(_ showing: Showing) -> some View {
        VStack(spacing: 8) {
            ScrollView {
                VStack(spacing: 6) {
                    ForEach(showing.guests) { guest in
                        HStack {
                            guest.member.figure(in: palette.theme).resizable().scaledToFit()
                                .frame(width: 34, height: 36).accessibilityHidden(true)
                            Text(verbatim: guest.member.rawValue).font(palette.displayFont(.headline))
                            Spacer()
                            if guest.visit.holed { Text("Strokes · \(guest.visit.score)") } else { Text("Picked up") }
                            HStack(spacing: 2) {
                                ForEach(0..<3, id: \.self) { index in
                                    Image(systemName: index < guest.hearts ? "heart.fill" : "heart")
                                }
                            }
                            .foregroundStyle(palette.claret)
                            .accessibilityElement(children: .ignore)
                            .accessibilityLabel("Goodwill").accessibilityValue(Text(guest.hearts, format: .number))
                        }
                        .font(.subheadline.monospacedDigit())
                    }
                }
            }
            .frame(maxHeight: 170).fixedSize(horizontal: false, vertical: true)
            if let outing = showing.outing {
                Text("Fees \(outing.fees) · Upkeep \(outing.upkeep) · Goodwill \(outing.goodwill)")
                    .font(.headline.monospacedDigit())
            } else {
                Text("A free trial. No dues or goodwill change hands.").font(.footnote).foregroundStyle(palette.graphite)
            }
            Button { self.showing = nil } label: { Text("Back to the plan").frame(maxWidth: .infinity, minHeight: 44) }
                .buttonStyle(.borderedProminent).tint(palette.fairway).foregroundStyle(palette.linen)
        }
    }

    /// Fills in tiles a quick drag jumps over.
    private func draw(to point: CGPoint, side: CGFloat) {
        guard showing == nil, side > 0 else { return }
        let spot = HoleDesign.Spot(Int((point.x / side).rounded(.down)), Int((point.y / side).rounded(.down)))
        guard spot != lastSpot else { return }
        let start = lastSpot ?? spot
        let steps = max(1, abs(spot.column - start.column), abs(spot.row - start.row))
        for step in 1...steps {
            let t = Double(step) / Double(steps)
            apply(at: HoleDesign.Spot(start.column + Int((Double(spot.column - start.column) * t).rounded()),
                                      start.row + Int((Double(spot.row - start.row) * t).rounded())))
        }
        lastSpot = spot
    }

    private func apply(at spot: HoleDesign.Spot) {
        var plan = workshop.plan
        let changed: Bool = switch tool {
        case .tile(let tile): plan.paint(tile, at: spot)
        case .tee: plan.moveTee(to: spot)
        case .cup: plan.moveCup(to: spot)
        }
        if changed { game.sketch(plan) }
    }

    private func tryPlan(_ member: BellwickMember) {
        attempt += 1
        showing = Showing(guests: [game.tryPlan(member, attempt: attempt)], started: effects ? .now : nil)
    }

    private func host() {
        guard let outing = game.host() else { return }
        showing = Showing(guests: outing.guests, outing: outing, started: effects ? .now : nil)
    }
}

extension HoleDesign.Tile {
    var title: LocalizedStringKey {
        switch self {
        case .rough: "Rough"
        case .fairway: "Fairway"
        case .green: "Green"
        case .bunker: "Bunker"
        case .pond: "Pond"
        case .pine: "Pine"
        case .heather: "Heather"
        }
    }
}

private extension HoleDesign.Combo {
    var title: LocalizedStringKey {
        switch self {
        case .islandGreen: "Island green"
        case .greatDune: "Great dune"
        case .pineAvenue: "Pine avenue"
        case .heatherDunes: "Heather dunes"
        }
    }
}

/// The plan from above, with each golfer's recorded strokes played over it.
private struct HoleBoard: View {
    let hole: HoleDesign
    let season, theme: ClubTheme
    let guests: [LivingBellwick.Outing.Guest]
    let started: Date?
    let editing: Bool
    private static let pace = 1.2
    private static let ink = Color(red: 0.046, green: 0.22, blue: 0.23)

    static func duration(_ guests: [LivingBellwick.Outing.Guest]) -> Double {
        Double(guests.map(\.visit.strokes.count).max() ?? 0) * pace + 0.8
    }

    static func color(_ tile: HoleDesign.Tile, season: ClubTheme) -> Color {
        let landscape = EstateMap.landscape(season)
        return switch tile {
        case .rough:
            switch landscape {
            case "Winter": Color(red: 0.80, green: 0.87, blue: 0.85)
            case "Autumn": Color(red: 0.62, green: 0.62, blue: 0.36)
            case "Spring": Color(red: 0.38, green: 0.62, blue: 0.42)
            default: Color(red: 0.27, green: 0.53, blue: 0.37)
            }
        case .fairway: Color(red: 0.49, green: 0.72, blue: 0.42)
        case .green: Color(red: 0.73, green: 0.86, blue: 0.51)
        case .bunker: Color(red: 0.97, green: 0.83, blue: 0.56)
        case .pond: Color(red: 0.13, green: 0.50, blue: 0.58)
        case .pine: Color(red: 0.07, green: 0.33, blue: 0.28)
        case .heather: Color(red: 0.61, green: 0.38, blue: 0.52)
        }
    }

    var body: some View {
        TimelineView(.animation(minimumInterval: 1.0 / 30, paused: started == nil)) { tick in
            // Without a start time the finished paths are shown.
            let time = started.map { max(0, tick.date.timeIntervalSince($0)) } ?? .infinity
            Canvas { context, size in
                context.scaleBy(x: size.width / CGFloat(HoleDesign.columns), y: size.height / CGFloat(HoleDesign.rows))
                ground(&context)
                for (index, guest) in guests.enumerated() { play(guest, index: index, time: time, in: &context) }
            }
        }
        .grayscale(theme == .monochrome ? 1 : 0)
    }

    private func ground(_ context: inout GraphicsContext) {
        let columns = HoleDesign.columns, rows = HoleDesign.rows
        let bounds = CGRect(x: 0, y: 0, width: columns, height: rows)
        context.fill(Path(bounds), with: .color(Self.color(.rough, season: season)))
        for tile in [HoleDesign.Tile.fairway, .green, .bunker, .pond] {
            let shape = outline(of: tile)
            context.stroke(shape, with: .color(Self.ink), lineWidth: 0.14)
            context.fill(shape, with: .color(Self.color(tile, season: season)))
        }
        if editing {
            var grid = Path()
            for column in 1..<columns {
                grid.move(to: CGPoint(x: column, y: 0))
                grid.addLine(to: CGPoint(x: column, y: rows))
            }
            for row in 1..<rows {
                grid.move(to: CGPoint(x: 0, y: row))
                grid.addLine(to: CGPoint(x: columns, y: row))
            }
            context.stroke(grid, with: .color(Self.ink.opacity(0.16)), lineWidth: 0.02)
        }
        let pine = context.resolve(Image("EstatePine" + EstateMap.landscape(season)))
        for spot in HoleDesign.spots {
            let x = Double(spot.column), y = Double(spot.row)
            switch hole[spot] {
            case .heather:
                for i in 0..<5 {
                    let tuft = CGRect(x: x + 0.08 + Double(i) * 0.16, y: y + (i.isMultiple(of: 2) ? 0.45 : 0.25),
                                      width: 0.3, height: 0.34)
                    context.fill(Path(ellipseIn: tuft), with: .color(Self.color(.heather, season: season)))
                    context.stroke(Path(ellipseIn: tuft), with: .color(Self.ink), lineWidth: 0.04)
                }
            case .pine:
                context.draw(pine, in: CGRect(x: x - 0.15, y: y - 0.35, width: 1.3, height: 1.3))
            default: break
            }
        }
        let tee = hole.tee.center
        for side in [-0.28, 0.28] {
            let marker = Path(ellipseIn: CGRect(x: tee.x + side - 0.12, y: tee.y - 0.12, width: 0.24, height: 0.24))
            context.fill(marker, with: .color(.white))
            context.stroke(marker, with: .color(Self.ink), lineWidth: 0.06)
        }
        let cup = hole.cup.center
        context.fill(Path(ellipseIn: CGRect(x: cup.x - 0.12, y: cup.y - 0.06, width: 0.24, height: 0.12)),
                     with: .color(Self.ink))
        context.fill(Path(CGRect(x: cup.x - 0.03, y: cup.y - 1.1, width: 0.06, height: 1.1)), with: .color(Self.ink))
        context.fill(Path(CGRect(x: cup.x, y: cup.y - 1.1, width: 0.6, height: 0.4)),
                     with: .color(Color(red: 0.82, green: 0.18, blue: 0.2)))
    }

    /// Joins neighbouring tiles of one kind into a rounded shape.
    private func outline(of tile: HoleDesign.Tile) -> Path {
        var path = Path()
        for spot in HoleDesign.spots where hole[spot] == tile {
            let x = Double(spot.column), y = Double(spot.row)
            path.addRoundedRect(in: CGRect(x: x, y: y, width: 1, height: 1), cornerSize: CGSize(width: 0.42, height: 0.42))
            if spot.column + 1 < HoleDesign.columns, hole[HoleDesign.Spot(spot.column + 1, spot.row)] == tile {
                path.addRect(CGRect(x: x + 0.5, y: y, width: 1, height: 1))
            }
            if spot.row + 1 < HoleDesign.rows, hole[HoleDesign.Spot(spot.column, spot.row + 1)] == tile {
                path.addRect(CGRect(x: x, y: y + 0.5, width: 1, height: 1))
            }
        }
        return path
    }

    private func play(_ guest: LivingBellwick.Outing.Guest, index: Int, time: Double, in context: inout GraphicsContext) {
        let strokes = guest.visit.strokes
        guard let first = strokes.first else { return }
        var ball = CGPoint(x: first.from.x, y: first.from.y)
        var stand = ball
        for (number, stroke) in strokes.enumerated() {
            let elapsed = (time - Double(number) * Self.pace) / (Self.pace * 0.75)
            guard elapsed > 0 else { break }
            let t = CGFloat(min(1, elapsed))
            let from = CGPoint(x: stroke.from.x, y: stroke.from.y), to = CGPoint(x: stroke.to.x, y: stroke.to.y)
            stand = from
            let lift: CGFloat = stroke.kind == .putt ? 0 : min(1.6, hypot(to.x - from.x, to.y - from.y) * 0.3)
            func point(_ u: CGFloat) -> CGPoint {
                let arc: CGFloat = lift * sin(CGFloat.pi * u)
                return CGPoint(x: from.x + (to.x - from.x) * u, y: from.y + (to.y - from.y) * u - arc)
            }
            var trail = Path()
            trail.move(to: from)
            for step in 1...12 { trail.addLine(to: point(t * CGFloat(step) / 12)) }
            context.stroke(trail, with: .color(.white.opacity(stroke.kind == .splash ? 0.4 : 0.8)),
                           style: StrokeStyle(lineWidth: 0.07, lineCap: .round,
                                              dash: stroke.kind == .splash ? [0.15, 0.15] : []))
            ball = point(t)
            if stroke.kind == .splash && t == 1 {
                let ring = CGRect(x: to.x - 0.35, y: to.y - 0.18, width: 0.7, height: 0.36)
                context.stroke(Path(ellipseIn: ring), with: .color(.white), lineWidth: 0.07)
                ball = from
            }
        }
        // Spread the group out so that nobody hides behind a friend.
        let offset: CGFloat = guests.count == 1 ? 0 : (CGFloat(index) - CGFloat(guests.count - 1) / 2) * 0.55
        let figure = context.resolve(guest.member.figure(in: theme))
        let unit = 1.5 / max(1, figure.size.width, figure.size.height)
        let width = figure.size.width * unit, height = figure.size.height * unit
        let corner = CGPoint(x: stand.x - 0.6 + offset - width / 2, y: stand.y + 0.2 - height)
        context.draw(figure, in: CGRect(origin: corner, size: CGSize(width: width, height: height)))
        let dot = Path(ellipseIn: CGRect(x: ball.x - 0.13, y: ball.y - 0.13, width: 0.26, height: 0.26))
        context.fill(dot, with: .color(.white))
        context.stroke(dot, with: .color(Self.ink), lineWidth: 0.05)
    }
}
