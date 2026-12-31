import ScorecardCore
import SwiftUI

private struct EstateCamera {
    let viewport: CGSize
    let scale: CGFloat
    let center: CGPoint

    static func fit(_ size: CGSize) -> CGFloat {
        max(0.05, min(size.width / 2650, size.height / 1470))
    }

    init(size: CGSize, focus: CGPoint?, zoom: CGFloat?, drag: CGSize = .zero, pinch: CGFloat = 1,
         anchor: UnitPoint = .center) {
        viewport = size
        let base = zoom ?? max(0.84, min(1.4, size.width / 1060))
        let unit = min(2.4, max(Self.fit(size), base * pinch))
        scale = unit
        let origin = focus ?? CGPoint(x: 1570, y: 871)
        let x = origin.x - drag.width / unit + size.width * (anchor.x - 0.5) * (1 / base - 1 / unit)
        let y = origin.y - drag.height / unit + size.height * (anchor.y - 0.5) * (1 / base - 1 / unit)
        let dx = max(0, 1600 - size.width / (2 * unit))
        let dy = max(0, 900 - size.height / (2 * unit))
        center = CGPoint(x: 1600 + min(dx, max(-dx, x - 1600)), y: 900 + min(dy, max(-dy, y - 900)))
    }

    // Same 2:1 projection as tools/golf_bellwick_estate.py, without the map's 180-yard sky margin.
    static func project(_ point: CGPoint) -> CGPoint {
        let y = point.y - 180
        return CGPoint(x: 1600 + point.x - y, y: 240 + (point.x + y) / 2)
    }

    func screen(_ point: CGPoint) -> CGPoint {
        CGPoint(x: viewport.width / 2 + (point.x - center.x) * scale,
                y: viewport.height / 2 + (point.y - center.y) * scale)
    }
}

struct BellwickMapLife: View {
    static let interval = 10.0
    @Environment(\.clubPalette) private var palette
    @State private var focus: CGPoint?
    @State private var zoom: CGFloat?
    @GestureState private var drag = CGSize.zero
    @GestureState private var pinch: MagnifyGesture.Value?
    let club: CountryClub
    let season: ClubTheme
    let game: LivingBellwick
    let running: Bool
    let started: Date
    let elapsed: TimeInterval
    let inspect: (BellwickMember) -> Void
    let select: (ClubStop) -> Void

    private struct Tree: Decodable {
        let x, y, height: CGFloat
    }
    private static let trees = NSDataAsset(name: "EstateGrove").flatMap {
        try? JSONDecoder().decode([Tree].self, from: $0.data)
    } ?? []

    var body: some View {
        GeometryReader { proxy in
            let size = proxy.size
            let camera = EstateCamera(size: size, focus: focus, zoom: zoom, drag: drag,
                                      pinch: pinch?.magnification ?? 1, anchor: pinch?.startAnchor ?? .center)
            scene(camera)
                .contentShape(Rectangle())
                .simultaneousGesture(DragGesture(minimumDistance: 6)
                    .updating($drag) { value, state, _ in state = value.translation }
                    .onEnded { value in
                        focus = EstateCamera(size: size, focus: focus, zoom: zoom, drag: value.translation).center
                    })
                .simultaneousGesture(MagnifyGesture()
                    .updating($pinch) { value, state, _ in state = value }
                    .onEnded { value in
                        let end = EstateCamera(size: size, focus: focus, zoom: zoom, pinch: value.magnification,
                                               anchor: value.startAnchor)
                        focus = end.center
                        zoom = end.scale
                    })
                .overlay(alignment: .bottomTrailing) { cameraTools(camera) }
        }
        .clipped()
    }

    private func cameraTools(_ camera: EstateCamera) -> some View {
        HStack(spacing: 0) {
            Button {
                focus = CGPoint(x: 1600, y: 900)
                zoom = EstateCamera.fit(camera.viewport)
            } label: { Image(systemName: "map").frame(width: 44, height: 44) }
                .accessibilityLabel("Fit course")
            Button {
                focus = nil
                zoom = nil
            } label: { Image(systemName: "building.columns").frame(width: 44, height: 44) }
                .accessibilityLabel("Clubhouse")
            Button {
                let hole = club.holes[16]
                focus = EstateCamera.project(CGPoint(x: (hole.x + hole.pinX) / 2, y: (hole.y + hole.pinY) / 2))
                zoom = min(1.75, camera.viewport.width / 310)
            } label: { Text(verbatim: "17").font(.club(.headline)).frame(width: 44, height: 44) }
                .accessibilityLabel("Hole 17")
            Divider().frame(height: 18)
            Button { zoom = max(EstateCamera.fit(camera.viewport), camera.scale / 1.4) } label: {
                Image(systemName: "minus").frame(width: 44, height: 44)
            }.accessibilityLabel("Zoom out")
            Button { zoom = min(2.4, camera.scale * 1.4) } label: {
                Image(systemName: "plus").frame(width: 44, height: 44)
            }.accessibilityLabel("Zoom into course")
        }
        .buttonStyle(.plain).foregroundStyle(palette.fairway).background(palette.linen, in: Capsule())
        .shadow(color: .black.opacity(0.2), radius: 4, y: 2).padding(10)
    }

    private func scene(_ camera: EstateCamera) -> some View {
        TimelineView(.animation(minimumInterval: 1.0 / 16, paused: !running)) { tick in
            let seconds = running ? tick.date.timeIntervalSince(started) : elapsed
            let progress = min(1, max(0, seconds / Self.interval))
            let unit = camera.scale
            let theme = palette.theme
            ZStack(alignment: .topLeading) {
                terrain(camera, progress: progress)
                    .contentShape(Rectangle())
                    .onTapGesture { point in tap(point, camera: camera) }
                    .accessibilityHidden(true)
                Canvas { context, size in
                    if running { weather(&context, size: size, time: seconds) }
                    let origin = camera.screen(.zero)
                    context.translateBy(x: origin.x, y: origin.y)
                    context.scaleBy(x: unit, y: unit)
                    if game.phase == .tee {
                        for (index, member) in game.visitors.enumerated() {
                            let t = progress * 5 - Double(index) * 0.7
                            guard (0...1).contains(t) else { continue }
                            let hole = club.holes[member.hole - 1]
                            let from = EstateCamera.project(CGPoint(x: hole.x, y: hole.y))
                            let to = EstateCamera.project(CGPoint(x: hole.pinX, y: hole.pinY))
                            var trail = Path()
                            trail.move(to: from)
                            trail.addQuadCurve(to: to, control: CGPoint(x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 - 150))
                            let arc = trail.trimmedPath(from: 0, to: t)
                            context.stroke(arc, with: .color(.white.opacity(0.85)), lineWidth: 4)
                            if let ball = arc.currentPoint {
                                context.fill(Path(ellipseIn: CGRect(x: ball.x - 9, y: ball.y - 9, width: 18, height: 18)),
                                             with: .color(.white))
                            }
                        }
                    }
                }
                .allowsHitTesting(false).accessibilityHidden(true)
                ForEach(game.visitors) { member in
                    let point = camera.screen(EstateCamera.project(position(member, in: club, progress: progress)))
                    let size = min(108, max(22, 58 * unit))
                    Button { inspect(member) } label: {
                        Color.clear
                            .frame(width: size, height: size)
                            .frame(minWidth: 44, minHeight: 44).contentShape(Circle())
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel(Text(verbatim: member.rawValue))
                    .accessibilityValue(Text(game.activity(member)))
                    .position(x: point.x, y: point.y - size / 2)
                }
            }
            .grayscale(theme == .monochrome ? 1 : 0)
            .frame(width: camera.viewport.width, height: camera.viewport.height)
        }
    }

    private func tap(_ point: CGPoint, camera: EstateCamera) {
        var closest: ClubStop?
        var distance = CGFloat.infinity
        func consider(_ stop: ClubStop, _ location: CGPoint, height: CGFloat, radius: CGFloat) {
            let p = camera.screen(EstateCamera.project(location))
            let gap = hypot(point.x - p.x, point.y - p.y + height * camera.scale)
            if gap < max(23, radius * camera.scale), gap < distance {
                closest = stop
                distance = gap
            }
        }
        for (i, hole) in club.holes.enumerated() {
            consider(.hole(i), CGPoint(x: hole.x, y: hole.y), height: 0, radius: 28)
            consider(.hole(i), CGPoint(x: hole.pinX, y: hole.pinY), height: 16, radius: 36)
        }
        for place in ClubStop.places {
            consider(place, place.point(in: club), height: place == .house ? 32 : 12,
                     radius: place == .house ? 104 : 48)
        }
        if let closest { select(closest) }
    }

    private func terrain(_ camera: EstateCamera, progress: Double) -> some View {
        let landscape = EstateMap.landscape(season)
        let theme = palette.theme
        let flag = season.palette.brass
        return Canvas { context, size in
            let sea: Color = switch landscape {
            case "Winter": Color(red: 84 / 255, green: 138 / 255, blue: 160 / 255)
            case "Spring": Color(red: 71 / 255, green: 158 / 255, blue: 155 / 255)
            case "Autumn": Color(red: 84 / 255, green: 143 / 255, blue: 144 / 255)
            default: Color(red: 41 / 255, green: 142 / 255, blue: 160 / 255)
            }
            context.fill(Path(CGRect(origin: .zero, size: size)), with: .color(sea))
            let origin = camera.screen(.zero)
            context.translateBy(x: origin.x, y: origin.y)
            context.scaleBy(x: camera.scale, y: camera.scale)
            context.draw(Image("EstateGround" + landscape), in: CGRect(x: 0, y: 0, width: 3200, height: 1800))
            let pieces = scenery(progress: progress, camera: camera)
            var images: [String: GraphicsContext.ResolvedImage] = [:]
            for piece in pieces {
                var ink = context
                ink.translateBy(x: piece.point.x, y: piece.point.y)
                switch piece.kind {
                case .image(let name, let width, let height, let reverse):
                    if images[name] == nil { images[name] = context.resolve(Image(name)) }
                    if reverse { ink.scaleBy(x: -1, y: 1) }
                    if let image = images[name] {
                        let box = CGRect(x: -width * 0.5, y: -height, width: width, height: height)
                        shadow(&ink, width: width)
                        ink.draw(image, in: box)
                    }
                case .member(let member):
                    let side = min(108 / camera.scale, max(22 / camera.scale, 58))
                    shadow(&ink, width: side)
                    if game.resident(member).inForm {
                        ink.fill(Path(ellipseIn: CGRect(x: -side / 2, y: -side, width: side, height: side)),
                                 with: .color(.yellow.opacity(0.55)))
                    }
                    let image = ink.resolve(member.figure(in: theme))
                    let scale = side / max(1, image.size.width, image.size.height)
                    let w = image.size.width * scale, h = image.size.height * scale
                    ink.draw(image, in: CGRect(x: -w / 2, y: -h, width: w, height: h))
                case .feature(let feature):
                    drawFeature(feature, at: .zero, in: ink)
                case .pin:
                    ink.fill(Path(ellipseIn: CGRect(x: -5, y: -2, width: 10, height: 4)), with: .color(.black))
                    ink.fill(Path(CGRect(x: -1.5, y: -36, width: 3, height: 36)), with: .color(.black))
                    ink.fill(Path(CGRect(x: 1, y: -36, width: 19, height: 13)), with: .color(flag))
                    ink.stroke(Path(CGRect(x: 1, y: -36, width: 19, height: 13)), with: .color(.black.opacity(0.6)), lineWidth: 1)
                }
            }
            for (i, hole) in club.holes.enumerated() {
                let p = EstateCamera.project(CGPoint(x: hole.x, y: hole.y))
                let radius = min(18, max(9, 12 / camera.scale))
                let dot = Path(ellipseIn: CGRect(x: p.x - radius, y: p.y - radius, width: radius * 2, height: radius * 2))
                inkMarker(&context, dot: dot, point: p, radius: radius, number: i + 1)
            }
        }
    }

    private func inkMarker(_ ink: inout GraphicsContext, dot: Path, point: CGPoint, radius: CGFloat, number: Int) {
        let navy = Color(red: 0.06, green: 0.22, blue: 0.26)
        ink.fill(dot, with: .color(number == 17 ? .red : navy))
        ink.stroke(dot, with: .color(.white.opacity(0.9)), lineWidth: radius * 0.10)
        ink.draw(Text(verbatim: "\(number)").font(.system(size: radius * 1.16, weight: .bold, design: .serif))
            .foregroundColor(.white), at: point)
    }

    private func shadow(_ context: inout GraphicsContext, width: CGFloat) {
        context.fill(Path(ellipseIn: CGRect(x: -0.55 * width, y: -0.09 * width, width: width, height: 0.17 * width)),
                     with: .color(.black.opacity(0.18)))
    }

    private struct Piece {
        enum Kind {
            case image(String, CGFloat, CGFloat, Bool)
            case member(BellwickMember), feature(LivingBellwick.Feature), pin
        }
        let point: CGPoint
        let kind: Kind
    }

    private func scenery(progress: Double, camera: EstateCamera) -> [Piece] {
        var pieces = [Piece]()
        let visible = CGRect(origin: .zero, size: camera.viewport).insetBy(dx: -130 * camera.scale, dy: -105 * camera.scale)
        func add(_ point: CGPoint, _ kind: Piece.Kind) {
            let p = EstateCamera.project(point)
            if visible.contains(camera.screen(p)) { pieces.append(Piece(point: p, kind: kind)) }
        }
        let pine = "EstatePine" + EstateMap.landscape(season)
        for tree in Self.trees {
            add(CGPoint(x: tree.x, y: tree.y), .image(pine, tree.height, tree.height, tree.x.truncatingRemainder(dividingBy: 2) == 0))
        }
        add(ClubStop.house.point(in: club), .image("EstatePavilion", 240, 90, false))
        add(ClubStop.barn.point(in: club), .image("EstateBarn", 96, 64, false))
        add(ClubStop.green.point(in: club), .pin)
        add(ClubStop.range.point(in: club), .image("ClubBag", 29, 54, false))
        for (index, hole) in club.holes.enumerated() {
            let plot = game.layout(index + 1)
            let pin = CGPoint(x: hole.pinX, y: hole.pinY)
            add(pin, .pin)
            if let feature = plot.planting {
                add(CGPoint(x: hole.pinX - 36, y: hole.pinY + 14), .feature(feature))
            }
            if let feature = plot.furnishing {
                add(CGPoint(x: hole.pinX + 36, y: hole.pinY - 14), .feature(feature))
            }
        }
        for (i, destination) in [CGPoint(x: 980, y: 1070), CGPoint(x: 270, y: 470)].enumerated() {
            let barn = ClubStop.barn.point(in: club)
            let terrace = CGPoint(x: 545 + i * 126, y: 875)
            let fraction = (Double(game.phase.rawValue) + progress) / 6
            let point = fraction < 0.5 ? between(barn, destination, fraction * 2) : between(destination, terrace, fraction * 2 - 1)
            add(point, .image("ClubCart", 66, 46, (i == 0) == (fraction > 0.5)))
        }
        for member in game.visitors { add(position(member, in: club, progress: progress), .member(member)) }
        return pieces.sorted { $0.point.y < $1.point.y }
    }

    private func weather(_ ink: inout GraphicsContext, size: CGSize, time: Double) {
        let landscape = EstateMap.landscape(season)
        guard landscape != "Summer" || season == .theOpen else { return }
        let snow = landscape == "Winter"
        let color: Color = snow || season == .theOpen ? .white : landscape == "Spring" ? .pink : .orange
        let t = time / Self.interval
        for i in 0..<55 {
            let x = (Double(i) * 0.618 + 0.12 * sin(t * 2 * .pi + Double(i))).truncatingRemainder(dividingBy: 1)
            let y = (t * (season == .theOpen ? 5 : 1) + Double(i) * 0.73).truncatingRemainder(dividingBy: 1)
            let rect = CGRect(x: x * size.width, y: y * size.height, width: season == .theOpen ? 1 : 4,
                              height: season == .theOpen ? 10 : snow ? 4 : 2)
            ink.fill(Path(ellipseIn: rect), with: .color(color.opacity(0.72)))
        }
    }

    private func between(_ a: CGPoint, _ b: CGPoint, _ t: Double) -> CGPoint {
        CGPoint(x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t)
    }

    private func position(_ member: BellwickMember, in club: CountryClub, progress: Double) -> CGPoint {
        let index = game.visitors.firstIndex(of: member) ?? 0
        let hole = club.holes[member.hole - 1]
        let tee = CGPoint(x: hole.x + (hole.x > 940 ? -22 : 23), y: hole.y + (hole.x > 940 ? 24 : -21))
        let green = CGPoint(x: hole.pinX + 26, y: hole.pinY - 10)
        let home = CGPoint(x: 527 + index % 3 * 51, y: 846 + index / 3 * 75)
        let coast = CGPoint(x: 780 + index * 66, y: 1280 - index * 48)
        let practice = game.guests(.puttingGreen).contains(member)
            ? CGPoint(x: 715 + index % 3 * 46, y: 791 + index / 3 * 64) : coast
        let tea = game.guests(.lounge).contains(member) ? home : CGPoint(x: coast.x - 70, y: coast.y - 110)
        let t = min(1, progress * 1.3)
        switch game.phase {
        case .walk: return between(home, tee, t)
        case .tee: return tee
        case .green: return between(tee, green, t)
        case .practice: return between(green, practice, t)
        case .tea: return between(practice, tea, t)
        case .lastCart: return between(tea, home, t)
        }
    }

    private func drawFeature(_ feature: LivingBellwick.Feature, at point: CGPoint, in context: GraphicsContext) {
        var ink = context
        ink.translateBy(x: point.x, y: point.y)
        let navy = Color(red: 0.05, green: 0.22, blue: 0.26)
        let brass = Color(red: 0.95, green: 0.69, blue: 0.17)
        switch feature {
        case .pines:
            var tree = Path()
            tree.move(to: CGPoint(x: 0, y: 6))
            tree.addQuadCurve(to: CGPoint(x: -10, y: -30), control: CGPoint(x: 5, y: -20))
            ink.stroke(tree, with: .color(navy), lineWidth: 5)
            for i in 0..<3 {
                ink.fill(Path(ellipseIn: CGRect(x: -26 + i * 5, y: -42 + i * 8, width: 45, height: 15)), with: .color(navy))
            }
        case .heather:
            for i in 0..<5 {
                ink.fill(Path(ellipseIn: CGRect(x: -24 + i * 9, y: -13 - i % 2 * 10, width: 18, height: 16)),
                         with: .color(i.isMultiple(of: 2) ? .purple : .pink))
            }
        case .bench:
            for x in [-16, 12] { ink.fill(Path(CGRect(x: x, y: -18, width: 5, height: 22)), with: .color(navy)) }
            ink.fill(Path(CGRect(x: -22, y: -20, width: 44, height: 12)), with: .color(brass))
        case .bell:
            ink.fill(Path(CGRect(x: -12, y: -38, width: 6, height: 42)), with: .color(navy))
            ink.fill(Path(CGRect(x: -12, y: -38, width: 31, height: 5)), with: .color(navy))
            ink.fill(Path(ellipseIn: CGRect(x: 0, y: -33, width: 22, height: 26)), with: .color(brass))
            ink.fill(Path(CGRect(x: -3, y: -14, width: 28, height: 6)), with: .color(navy))
        }
    }
}

enum ClubStop: Hashable {
    case hole(Int), house, green, range, barn

    static let places: [Self] = [.house, .green, .range, .barn]

    var title: LocalizedStringKey {
        switch self {
        case .hole(let index): "Hole \(index + 1)"
        case .house: "Clubhouse"
        case .green: "Putting green"
        case .range: "Driving range"
        case .barn: "Cart barn"
        }
    }

    var symbol: String {
        switch self {
        case .hole: "flag.fill"
        case .house: "building.columns.fill"
        case .green: "flag.2.crossed.fill"
        case .range: "scope"
        case .barn: "car.side.fill"
        }
    }

    func point(in club: CountryClub) -> CGPoint {
        switch self {
        case .hole(let index):
            let hole = club.holes[index]
            return CGPoint(x: hole.x, y: hole.y)
        case .house: return CGPoint(x: 606, y: 834)
        case .green: return CGPoint(x: 730, y: 811)
        case .range: return CGPoint(x: 824, y: 688)
        case .barn: return CGPoint(x: 557, y: 660)
        }
    }
}

struct EstateMap: View {
    @Environment(\.seasonalEffectsActive) private var animated
    @Environment(\.clubPalette) private var palette
    let club: CountryClub
    let season: ClubTheme
    @Binding var stop: ClubStop?
    @State private var zoom = 1.0
    @GestureState private var magnification = 1.0
    private let mapWidth = CGFloat(CountryClub.mapWidth)
    private let mapHeight = CGFloat(CountryClub.mapHeight)

    nonisolated static func landscape(_ season: ClubTheme) -> String {
        switch season {
        case .christmas, .frost, .heart: "Winter"
        case .clover, .augusta, .pgaChampionship: "Spring"
        case .club, .spooky, .harvest: "Autumn"
        default: "Summer"
        }
    }

    var body: some View {
        GeometryReader { proxy in
            let scale = min(3, max(1, zoom * magnification))
            let width = proxy.size.width * scale
            ScrollView([.horizontal, .vertical], showsIndicators: false) {
                plate(width: width)
            }
            .defaultScrollAnchor(.center)
            .scrollDisabled(scale == 1)
            .simultaneousGesture(MagnifyGesture()
                .updating($magnification) { value, state, _ in state = value.magnification }
                .onEnded { zoom = min(3, max(1, zoom * $0.magnification)) })
            .overlay(alignment: .bottomTrailing) {
                Button {
                    zoom = zoom > 1 ? 1 : 2
                } label: {
                    Image(systemName: zoom > 1 ? "arrow.down.right.and.arrow.up.left" : "plus.magnifyingglass")
                        .font(.body.bold()).frame(width: 44, height: 44)
                        .foregroundStyle(palette.fairway).background(palette.linen, in: Circle())
                }
                .accessibilityLabel(zoom > 1 ? Text("Fit course") : Text("Zoom into course"))
                .padding(6)
            }
        }
        .aspectRatio(mapWidth / mapHeight, contentMode: .fit)
        .clipShape(RoundedRectangle(cornerRadius: 12))
        .overlay { RoundedRectangle(cornerRadius: 12).strokeBorder(palette.brass) }
    }

    private func plate(width: CGFloat) -> some View {
        let unit = width / mapWidth
        return ZStack(alignment: .topLeading) {
            Image("ClubMap" + Self.landscape(season)).resizable()
                .grayscale(palette.isMonochrome ? 1 : 0)
                .contentShape(Rectangle())
                .onTapGesture { location in
                    selectNearest(to: location, unit: unit)
                }
                .accessibilityHidden(true)
            if animated {
                TimelineView(.animation(minimumInterval: 1.0 / 20)) { tick in
                    weather(time: tick.date.timeIntervalSinceReferenceDate, unit: unit)
                }
                .allowsHitTesting(false)
                .accessibilityHidden(true)
            }
            ForEach(club.holes.indices, id: \.self) { index in
                marker(.hole(index), unit: unit)
            }
            ForEach(ClubStop.places, id: \.self) { place in
                marker(place, unit: unit)
            }
        }
        .frame(width: width, height: unit * mapHeight)
    }

    // Tees and the preceding greens can be closer than one finger on the fitted map.
    private func selectNearest(to tap: CGPoint, unit: CGFloat) {
        var nearest: ClubStop?
        var distance: CGFloat = 22
        func consider(_ place: ClubStop, at point: CGPoint) {
            let gap = hypot(point.x * unit - tap.x, point.y * unit - tap.y)
            if gap < distance {
                nearest = place
                distance = gap
            }
        }
        for (index, hole) in club.holes.enumerated() {
            consider(.hole(index), at: CGPoint(x: hole.x, y: hole.y))
            consider(.hole(index), at: CGPoint(x: hole.pinX, y: hole.pinY))
        }
        for place in ClubStop.places {
            consider(place, at: place.point(in: club))
        }
        if let nearest { stop = nearest }
    }

    private func marker(_ place: ClubStop, unit: CGFloat) -> some View {
        let point = place.point(in: club)
        let size = min(36, max(20, 55 * unit))
        return Button { stop = place } label: {
            Group {
                if case .hole(let index) = place {
                    Text("\(index + 1)").font(.system(size: size * 0.57, weight: .bold, design: .serif))
                        .frame(width: size, height: size)
                        .foregroundStyle(palette.linen)
                        .background(markerInk(index), in: Circle())
                        .overlay { Circle().strokeBorder(palette.linen, lineWidth: 1.5) }
                        .accessibilityLabel("Hole \(index + 1), \(club.holes[index].name)")
                } else {
                    Image(systemName: place.symbol).font(.system(size: size * 0.54))
                        .frame(width: size + 3, height: size + 3)
                        .foregroundStyle(palette.fairway).background(palette.linen, in: Circle())
                        .overlay { Circle().strokeBorder(palette.fairway, lineWidth: 1.5) }
                        .accessibilityLabel(place.title)
                }
            }
            .shadow(color: .black.opacity(0.25), radius: 2, y: 2)
            .contentShape(Circle())
        }
        .buttonStyle(.plain)
        .position(x: point.x * unit, y: point.y * unit)
    }

    private func markerInk(_ index: Int) -> Color {
        if index == 16 { return Color(red: 0.68, green: 0.2, blue: 0.12) }
        return index < 9 ? Color(red: 0.07, green: 0.24, blue: 0.2) : Color(red: 0.09, green: 0.24, blue: 0.33)
    }

    private func weather(time: Double, unit: CGFloat) -> some View {
        let trip = time.truncatingRemainder(dividingBy: 24) / 24
        let t = 1 - abs(trip * 2 - 1)
        let season = Self.landscape(season)
        return Canvas { context, size in
            let cart = context.resolve(Image("ClubCart"))
            var road = context
            road.translateBy(x: (1005 + 77 * t - 70 * t * t) * unit, y: (718 + 280 * t) * unit)
            road.scaleBy(x: trip < 0.5 ? 0.72 * unit : -0.72 * unit, y: 0.72 * unit)
            road.draw(cart, in: CGRect(x: -43, y: -55, width: 86, height: 60))
            for i in 0..<3 {
                let x = (time * 13 + Double(i * 460)).truncatingRemainder(dividingBy: mapWidth + 120) - 120
                let y = 20.0 + 25 * Double(i)
                for j in 0..<3 {
                    let box = CGRect(x: (x + Double(j * 30)) * unit, y: (y + (j == 1 ? -10 : 0)) * unit,
                                     width: 64 * unit, height: 23 * unit)
                    context.fill(Path(ellipseIn: box), with: .color(.white.opacity(0.45)))
                }
            }
            guard season != "Summer" else { return }
            let color: Color = season == "Winter" ? .white : season == "Autumn" ? .orange : .pink
            for i in 0..<35 {
                let phase = Double(i) * 47
                let x = (phase * 7).truncatingRemainder(dividingBy: mapWidth) + 28 * sin(time + phase)
                let y = (time * (44 + Double(i % 5) * 9) + phase * 11).truncatingRemainder(dividingBy: mapHeight)
                let flake = CGRect(x: x * unit, y: y * unit, width: 8 * unit, height: (season == "Winter" ? 8 : 4) * unit)
                context.fill(Path(ellipseIn: flake), with: .color(color.opacity(0.82)))
            }
        }
    }
}
