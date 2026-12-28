import ScorecardCore
import SwiftUI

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

    static func landscape(_ season: ClubTheme) -> String {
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
