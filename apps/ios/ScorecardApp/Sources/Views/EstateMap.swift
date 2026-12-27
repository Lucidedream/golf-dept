import ScorecardCore
import SwiftUI

enum ClubStop: Hashable {
    case hole(Int), house, green, range, barn

    static let places: [Self] = [.house, .green, .range, .barn]

    var title: String {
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
        case .house: return CGPoint(x: 480, y: 510)
        case .green: return CGPoint(x: 794, y: 565)
        case .range: return CGPoint(x: 854, y: 395)
        case .barn: return CGPoint(x: 271, y: 464)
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
                .accessibilityLabel(zoom > 1 ? "Fit course" : "Zoom into course")
                .padding(6)
            }
        }
        .aspectRatio(1000.0 / 1200, contentMode: .fit)
        .clipShape(RoundedRectangle(cornerRadius: 12))
        .overlay { RoundedRectangle(cornerRadius: 12).strokeBorder(palette.brass) }
    }

    private func plate(width: CGFloat) -> some View {
        let unit = width / 1000
        return ZStack(alignment: .topLeading) {
            Image("ClubMap" + Self.landscape(season)).resizable()
                .grayscale(palette.isMonochrome ? 1 : 0)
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
        .frame(width: width, height: width * 1.2)
    }

    private func marker(_ place: ClubStop, unit: CGFloat) -> some View {
        let point = place.point(in: club)
        let size = min(36, max(25, 67 * unit))
        return Button { stop = place } label: {
            Group {
                if case .hole(let index) = place {
                    Text("\(index + 1)").font(.system(size: size * 0.57, weight: .bold, design: .serif))
                        .frame(width: size, height: size)
                        .foregroundStyle(palette.linen)
                        .background(index == 16 ? Color(red: 0.68, green: 0.2, blue: 0.12) : palette.fairway, in: Circle())
                        .overlay { Circle().strokeBorder(palette.linen, lineWidth: 1.5) }
                        .accessibilityLabel("\(place.title), \(club.holes[index].name)")
                } else {
                    Image(systemName: place.symbol).font(.system(size: size * 0.54))
                        .frame(width: size + 3, height: size + 3)
                        .foregroundStyle(palette.fairway).background(palette.linen, in: Circle())
                        .overlay { Circle().strokeBorder(palette.fairway, lineWidth: 1.5) }
                        .accessibilityLabel(place.title)
                }
            }
            .shadow(color: .black.opacity(0.25), radius: 2, y: 2)
            .frame(width: 44, height: 44).contentShape(Circle())
        }
        .buttonStyle(.plain)
        .position(x: point.x * unit, y: point.y * unit)
    }

    private func weather(time: Double, unit: CGFloat) -> some View {
        let trip = time.truncatingRemainder(dividingBy: 24) / 24
        let t = 1 - abs(trip * 2 - 1)
        let season = Self.landscape(season)
        return Canvas { context, size in
            let cart = context.resolve(Image("ClubCart"))
            var road = context
            road.translateBy(x: (218 + 504 * t + 42 * t * t) * unit, y: (720 - 86 * t + 44 * t * t) * unit)
            road.scaleBy(x: trip < 0.5 ? unit : -unit, y: unit)
            road.draw(cart, in: CGRect(x: -43, y: -55, width: 86, height: 60))
            for i in 0..<3 {
                let x = (time * 13 + Double(i * 427)).truncatingRemainder(dividingBy: 1220) - 120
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
                let x = (phase * 7).truncatingRemainder(dividingBy: 1000) + 28 * sin(time + phase)
                let y = (time * (44 + Double(i % 5) * 9) + phase * 11).truncatingRemainder(dividingBy: 1200)
                let flake = CGRect(x: x * unit, y: y * unit, width: 8 * unit, height: (season == "Winter" ? 8 : 4) * unit)
                context.fill(Path(ellipseIn: flake), with: .color(color.opacity(0.82)))
            }
        }
    }
}
