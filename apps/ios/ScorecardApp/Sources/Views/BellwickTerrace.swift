import SwiftUI

/// Both plates and the moving details share the original 900 x 350 print coordinates.
struct BellwickTerrace: View {
    let artwork: String
    let sky, land: Image
    let time: Double

    private var phase: Double { time.truncatingRemainder(dividingBy: 8) * .pi / 4 }

    var body: some View {
        Canvas { context, size in
            let bounds = CGRect(x: 0, y: 0, width: 900, height: 350)
            context.scaleBy(x: size.width / bounds.width, y: size.height / bounds.height)
            context.draw(sky, in: bounds)
            breeze(context, phase)
            context.draw(land, in: bounds)
            flag(context, phase)
            grass(context, phase)
            weather(context, phase)
        }
    }

    private func ink(_ rgb: Int) -> Color {
        Color(red: Double(rgb >> 16) / 255, green: Double(rgb >> 8 & 255) / 255,
              blue: Double(rgb & 255) / 255)
    }

    private func flag(_ context: GraphicsContext, _ t: Double) {
        let colors: [Int] = switch artwork {
        case "Summer", "Us", "Clover": [0x00656C, 0x20C4BE, 0x009C9E, 0x29C7BC]
        case "Christmas", "Spooky": [0x0B3038, 0x22616A, 0x12444D, 0x296970]
        default: [0xA66C12, 0xEDB738, 0xCE921F, 0xF0BA42]
        }
        let wave = 5 * t
        let width = 28 + cos(wave)
        let a = 3.5 * sin(wave), b = 4.2 * sin(wave - 1.9), fly = 2.5 * sin(wave - 3.8)
        var cloth = Path()
        cloth.move(to: .zero)
        cloth.addCurve(to: CGPoint(x: width, y: fly), control1: CGPoint(x: 9, y: a), control2: CGPoint(x: 19, y: b))
        cloth.addLine(to: CGPoint(x: width, y: 21 + fly))
        cloth.addCurve(to: CGPoint(x: 0, y: 21), control1: CGPoint(x: 19, y: 21 + b), control2: CGPoint(x: 9, y: 21 + a))
        cloth.closeSubpath()
        let stops = zip(colors, [0, 0.21, 0.56 + 0.16 * sin(wave - 0.8), 1]).map {
            Gradient.Stop(color: ink($0), location: $1)
        }
        var pin = context
        pin.translateBy(x: 348, y: 202)
        pin.fill(cloth, with: .linearGradient(Gradient(stops: stops), startPoint: .zero,
                                               endPoint: CGPoint(x: width, y: 1.26)))
    }

    private static let cloud = Path { p in
        p.move(to: .zero)
        p.addLine(to: CGPoint(x: 41, y: -4))
        p.addQuadCurve(to: CGPoint(x: 54, y: -12), control: CGPoint(x: 43, y: -14))
        p.addQuadCurve(to: CGPoint(x: 86, y: -14), control: CGPoint(x: 66, y: -36))
        p.addQuadCurve(to: CGPoint(x: 112, y: -8), control: CGPoint(x: 105, y: -19))
        p.addLine(to: CGPoint(x: 160, y: -5))
    }

    private func breeze(_ context: GraphicsContext, _ t: Double) {
        let dark = artwork == "Christmas" || artwork == "Spooky"
        let clouds: [(Double, Double, Double, Double)] = [(72, 60, 1, 23), (527, 88, 0.6, 14),
                                                          (730, 41, 0.7, 32), (269, 44, 0.48, 19)]
        for (j, (x, y, scale, drift)) in clouds.enumerated() {
            var c = context
            c.translateBy(x: x + drift * sin(t + Double(j) * 1.6), y: y)
            c.scaleBy(x: scale, y: scale)
            c.fill(Self.cloud, with: .color(ink(dark ? 0x51818A : 0xFFF5DD)))
        }
        let birds: [(Double, Double, Double)] = [(561, 52, 1), (594, 37, 0.78), (609, 62, 0.62)]
        for (j, (x, y, scale)) in birds.enumerated() {
            let i = Double(j)
            let flap = 4 + 5 * sin(6 * t + 2 * i) * (0.65 + 0.35 * cos(2 * t + i))
            var wings = Path()
            wings.move(to: CGPoint(x: -15, y: -flap))
            wings.addQuadCurve(to: .zero, control: CGPoint(x: -6, y: -flap - 2))
            wings.addQuadCurve(to: CGPoint(x: 15, y: -flap - 1), control: CGPoint(x: 6, y: -flap - 3))
            wings.addQuadCurve(to: CGPoint(x: 0, y: 5), control: CGPoint(x: 6, y: -flap + 2))
            wings.addQuadCurve(to: CGPoint(x: -15, y: -flap), control: CGPoint(x: -7, y: -flap + 2))
            var c = context
            c.translateBy(x: x + 37 * sin(t + 0.2 * i), y: y + 8 * cos(2 * t + i))
            c.scaleBy(x: scale, y: scale)
            c.fill(wings, with: .color(ink(dark ? 0xFFF2CE : 0x103946)))
        }
        var glints = Path()
        for seed in Self.seeds.prefix(34) {
            let x = 900 * seed.x + 8 * sin(3 * t + seed.angle)
            let h = 1.6 + 1.2 * sin(4 * t + seed.angle)
            glints.addEllipse(in: CGRect(x: x, y: 162 + 56 * seed.y, width: 10 + 70 * seed.depth, height: h))
        }
        context.fill(glints, with: .color(ink(0xFFF5DD)))
        if artwork == "Summer" {
            var c = context
            c.translateBy(x: 661 + 10 * sin(t), y: 180 + 1.5 * cos(4 * t))
            c.rotate(by: .degrees(3 * sin(3 * t)))
            c.fill(Self.polygon([(-15, 0), (16, 0), (11, 5), (-9, 5)]), with: .color(ink(0x063F4A)))
            c.fill(Self.polygon([(-12, -3), (1, -32), (1, -3)]), with: .color(ink(0xFFF5DD)))
            c.fill(Self.polygon([(4, -23), (14, -3), (4, -3)]), with: .color(ink(0xFF8052)))
        }
    }

    private static func polygon(_ points: [(Double, Double)]) -> Path {
        Path { $0.addLines(points.map { CGPoint(x: $0.0, y: $0.1) }) }
    }

    private static let tuft = polygon([(0, 0), (-6, -23), (2, -9), (15, -32), (5, -4), (17, -14), (9, 0)])

    private struct Seed {
        let x, y, depth, angle: Double
    }

    private static let seeds: [Seed] = {
        var state: UInt32 = 345
        func next() -> Double {
            state = state &* 1_664_525 &+ 1_013_904_223
            return Double(state) / Double(UInt32.max)
        }
        return (0..<104).map { _ in Seed(x: next(), y: next(), depth: next(), angle: next() * 2 * .pi) }
    }()

    private func grass(_ context: GraphicsContext, _ t: Double) {
        let colors: [Int] = switch artwork {
        case "Christmas", "Frost": [0x092F33, 0x60938B, 0xE9EDCF]
        case "Heart", "Spooky", "Harvest": [0x452338, 0x985944, 0xD7A369]
        case "Masters", "Clover": [0x073F30, 0x58884C, 0xB9C965]
        default: [0x063F4A, 0x62A36C, 0xE1C363]
        }
        let wind = artwork == "Summer" || artwork == "Links" ? 10.0 : 7.0
        for (j, seed) in Self.seeds.prefix(84).enumerated() {
            let x = j.isMultiple(of: 2) ? 146 * seed.x : 900 - 127 * seed.x
            let scale = 0.35 + 0.95 * seed.depth
            var c = context
            c.translateBy(x: x, y: 326 + 35 * seed.y)
            c.rotate(by: .degrees(wind * sin(3 * t - x * 0.04) + 3 * sin(5 * t + seed.angle)))
            c.scaleBy(x: scale, y: scale)
            c.fill(Self.tuft, with: .color(ink(colors[j % 3])))
        }
    }

    private func weather(_ context: GraphicsContext, _ t: Double) {
        if artwork == "Christmas" || artwork == "Frost" {
            var snow = Path()
            for seed in Self.seeds.prefix(artwork == "Christmas" ? 104 : 42) {
                let y = (seed.y + t / (2 * .pi)).truncatingRemainder(dividingBy: 1) * 370 - 10
                let x = seed.x * 900 + 15 * sin(2 * t + seed.angle) + 6 * cos(3 * t + seed.angle)
                let clearDial = min(1, max(0, (hypot(x - 450, y - 142) - 24) / 14))
                let r = (0.9 + seed.depth * 1.6) * clearDial
                snow.addEllipse(in: CGRect(x: x - r, y: y - r, width: 2 * r, height: 2 * r))
            }
            context.fill(snow, with: .color(ink(0xFFF5DD)))
        } else if ["Masters", "Heart", "Harvest"].contains(artwork) {
            for (j, seed) in Self.seeds.prefix(13).enumerated() {
                let f = (seed.y + t / (2 * .pi)).truncatingRemainder(dividingBy: 1)
                let x = 160 * seed.x - 50 + 115 * f + 12 * sin(3 * t + seed.angle)
                var c = context
                c.translateBy(x: x + (j.isMultiple(of: 2) ? 0 : 724), y: 191 + 134 * f + 8 * sin(2 * t + seed.angle))
                c.rotate(by: .radians(2 * t + seed.angle))
                let size = sin(.pi * f)
                c.scaleBy(x: size, y: size)
                c.fill(Path(ellipseIn: CGRect(x: -5, y: -2.8, width: 10, height: 5.6)),
                       with: .color(ink(artwork == "Harvest" ? 0xDB7929 : 0xFFA391)))
            }
        }
    }
}
