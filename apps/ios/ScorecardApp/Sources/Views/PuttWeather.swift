import ScorecardCore
import SwiftUI

struct PuttWeather {
    let season: ClubTheme
    let sky: Color

    private var winter: Bool { season == .frost || season == .heart || season == .christmas }

    private var horizon: Color {
        switch season {
        case .heart, .club: Color(hex: 0xFFBD89)
        case .pgaChampionship, .harvest: Color(hex: 0xFFE6AA)
        case .theOpen: Color(hex: 0xB4C5C9)
        case .spooky: Color(hex: 0xCD7497)
        case .christmas: Color(hex: 0x72ACBD)
        default: Color(hex: 0xF2F5EA)
        }
    }

    // Pair the putting surface and the far bank explicitly; keep the same
    // perspective and camera transform whether the season is automatic or selected.
    private var layers: (course: String, trees: String) {
        switch season {
        case .frost: ("PuttWinterCourse", "PuttWinterTrees")
        case .heart: ("PuttHeartCourse", "PuttThaw")
        case .clover: ("PuttCloverCourse", "PuttCloverTrees")
        case .augusta: ("PuttMastersCourse", "PuttBlossoms")
        case .pgaChampionship, .warmHeritage, .monochrome: ("PuttCourse", "PuttTrees")
        case .usOpen: ("PuttUsCourse", "PuttUsTrees")
        case .theOpen: ("PuttLinksCourse", "PuttLinksDunes")
        case .summer: ("PuttSummerCourse", "PuttSummerTrees")
        case .club: ("PuttClubCourse", "PuttGold")
        case .spooky: ("PuttSpookyCourse", "PuttAutumn")
        case .harvest: ("PuttHarvestCourse", "PuttBare")
        case .christmas: ("PuttChristmasCourse", "PuttWinterTrees")
        }
    }

    func flagWave(at time: Double) -> Double {
        switch season {
        case .theOpen: 18 * sin(9 * time) + 4 * sin(17 * time)
        case .pgaChampionship, .harvest: 14 * sin(7 * time)
        default: 10 * sin(5 * time)
        }
    }

    // The sky, sun and distant features share the course camera, not the player's coordinates.
    func landscape(in context: GraphicsContext, time: Double) {
        let bounds = CGRect(x: -400, y: 0, width: 2500, height: 2180)
        context.fill(Path(bounds), with: .linearGradient(Gradient(colors: [sky, horizon]),
            startPoint: CGPoint(x: 0, y: 320), endPoint: CGPoint(x: 0, y: 660)))
        switch season {
        case .frost:
            orb(in: context, x: 910, y: 497, radius: 44, color: .white)
        case .heart:
            orb(in: context, x: 749, y: 550, radius: 77, color: Color(hex: 0xFFE2B2))
        case .clover:
            for (i, color) in [Color.red, .orange, .yellow, .green, .blue, .purple].enumerated() {
                var arc = Path()
                arc.addArc(center: CGPoint(x: 828, y: 761), radius: 340 - Double(i) * 9,
                           startAngle: .degrees(180), endAngle: .degrees(360), clockwise: false)
                context.stroke(arc, with: .color(color.opacity(0.42)), lineWidth: 9)
            }
            clouds(in: context, time: time)
        case .augusta:
            orb(in: context, x: 683, y: 468, radius: 46, color: Color(hex: 0xFFF1B4))
        case .pgaChampionship:
            orb(in: context, x: 931, y: 550, radius: 73, color: Color(hex: 0xFFD785))
            birds(in: context, time: time)
        case .usOpen:
            clouds(in: context, time: time)
            birds(in: context, time: time)
        case .theOpen:
            clouds(in: context, time: time)
        case .summer:
            orb(in: context, x: 944, y: 457, radius: 64, color: Color(hex: 0xFFF5AD))
        case .club:
            orb(in: context, x: 655, y: 559, radius: 80, color: Color(hex: 0xFFE59A))
            birds(in: context, time: time)
        case .spooky:
            orb(in: context, x: 911, y: 486, radius: 73, color: Color(hex: 0xFFCF83))
            birds(in: context, time: time)
        case .harvest:
            clouds(in: context, time: time)
        case .christmas:
            orb(in: context, x: 958, y: 468, radius: 40, color: Color(hex: 0xFFF5DC))
        case .warmHeritage, .monochrome: break
        }
        let background = layers
        context.draw(Image(decorative: background.course),
                     in: CGRect(x: -400, y: 780, width: 2500, height: 1400))
        context.draw(Image(decorative: background.trees), in: CGRect(x: -400, y: 500, width: 2500, height: 300))
        if season == .pgaChampionship {
            for x in [408.0, 762, 830, 1176, 1244, 1580] {
                context.fill(Path(CGRect(x: x, y: 742, width: 2, height: 78)), with: .color(Color(hex: 0xF6E6BA)))
                context.fill(Path(CGRect(x: x, y: 742, width: 20, height: 51)), with: .color(Color(hex: 0x153257)))
                context.fill(Path(CGRect(x: x, y: 781, width: 20, height: 4)), with: .color(Color(hex: 0xD1AA5C)))
                context.fill(Path(ellipseIn: CGRect(x: x+5, y: 752, width: 10, height: 10)), with: .color(Color(hex: 0xF0DA90)))
            }
        }
        let tint: Color = switch season {
        case .theOpen: Color(hex: 0x1F425A).opacity(0.18)
        case .spooky: Color(hex: 0x221638).opacity(0.37)
        case .christmas: Color(hex: 0x143B61).opacity(0.22)
        case .summer, .usOpen: Color(hex: 0xFFCE57).opacity(0.09)
        default: .clear
        }
        context.fill(Path(CGRect(x: -400, y: 490, width: 2500, height: 1690)), with: .linearGradient(
            Gradient(colors: [.clear, tint, tint]), startPoint: CGPoint(x: 0, y: 490), endPoint: CGPoint(x: 0, y: 900)))
        if season == .christmas { lights(in: context, time: time) }
        if season == .theOpen {
            orb(in: context, x: 846, y: 570, radius: 7 + 2 * sin(time * 3), color: Color(hex: 0xFFF6CC))
        }
        if season == .summer || season == .usOpen || season == .spooky {
            reflections(in: context, time: time)
        }
    }

    private func orb(in context: GraphicsContext, x: Double, y: Double, radius: Double, color: Color) {
        let center = CGPoint(x: x, y: y)
        let disc = CGRect(x: x - radius, y: y - radius, width: 2 * radius, height: 2 * radius)
        context.fill(Path(ellipseIn: disc.insetBy(dx: -2 * radius, dy: -2 * radius)),
                     with: .radialGradient(Gradient(colors: [color.opacity(0.72), .clear]),
                                           center: center, startRadius: radius, endRadius: 3 * radius))
        context.fill(Path(ellipseIn: disc), with: .color(color))
    }

    private func clouds(in context: GraphicsContext, time: Double) {
        let storm = season == .theOpen
        for i in 0..<10 {
            let x = Double(i * 231 - 440) + time * (storm ? 42 : 10)
            let y = Double(410 + i * 117 % 160)
            let width = storm ? 195.0 : 96.0
            let color = storm ? Color(hex: 0x2F4358) : .white
            var cloud = Path()
            cloud.addEllipse(in: CGRect(x: x - width, y: y, width: width * 2, height: width * 0.32))
            cloud.addEllipse(in: CGRect(x: x - width * 0.65, y: y - width * 0.2,
                                        width: width, height: width * 0.5))
            cloud.addEllipse(in: CGRect(x: x, y: y - width * 0.11, width: width * 0.7, height: width * 0.4))
            context.fill(cloud, with: .color(color.opacity(storm ? 0.34 : 0.63)))
        }
    }

    private func birds(in context: GraphicsContext, time: Double) {
        let bats = season == .spooky
        for i in 0..<5 {
            let x = 540 + time * (bats ? 100 : 68) + Double(i) * 61
            let y = Double(468 + i * 43 % 109) + 9 * sin(time * 2 + Double(i))
            let span = Double(14 + i % 3 * 4)
            let lift = span * (0.28 + 0.45 * sin(time * (bats ? 12 : 5) + Double(i)))
            var path = Path()
            for side in [-1.0, 1.0] {
                path.move(to: CGPoint(x: x, y: y))
                path.addQuadCurve(to: CGPoint(x: x + span * side, y: y - lift),
                                  control: CGPoint(x: x + span * side * 0.5, y: y - 10))
                if bats {
                    path.addQuadCurve(to: CGPoint(x: x, y: y + 6),
                                      control: CGPoint(x: x + span * side * 0.66, y: y - lift * 0.45))
                }
            }
            if bats { context.fill(path, with: .color(Color(hex: 0x221638))) }
            else { context.stroke(path, with: .color(Color(hex: 0x1E3D4B)), lineWidth: 3) }
        }
    }

    private func lights(in context: GraphicsContext, time: Double) {
        for i in 0..<80 {
            let x = Double(i * 31 - 386)
            let y = 703 + 36 * sin(x / 54) + 11 * sin(x / 11)
            let color = i.isMultiple(of: 4) ? Color(hex: 0xFF6244) : Color(hex: 0xFFD17A)
            orb(in: context, x: x, y: y, radius: 5 + 1.4 * sin(time * 2.4 + x), color: color)
        }
    }

    // Across the far water, between the bank and the top of the putting surface.
    private func reflections(in context: GraphicsContext, time: Double) {
        let moonlit = season == .spooky
        let color = moonlit ? Color(hex: 0xFFDDA0) : .white
        let center = moonlit ? 911.0 : season == .summer ? 944 : 718
        for i in 0..<16 {
            let phase = Double(i) * 2.4
            let x = center + sin(phase) * Double(32 + i * 5) + 12 * sin(time + phase)
            let y = Double(842 + i * 31 % 49)
            let pulse = 0.5 + 0.5 * cos(phase + time * 3)
            let w = (season == .summer ? 22 : 16) * pulse
            context.fill(Path(ellipseIn: CGRect(x: x - w, y: y, width: 2*w, height: 3)),
                         with: .color(color.opacity(0.8 * pulse)))
        }
    }

    // Low-discrepancy starting positions keep the same flakes and drops moving between frames.
    func air(in context: GraphicsContext, size: CGSize, time: Double) {
        let count: Int = switch season {
        case .theOpen: 174
        case .frost, .christmas: 100
        case .heart: 60
        case .augusta, .harvest: 25
        case .clover, .pgaChampionship, .usOpen, .summer, .club, .spooky, .warmHeritage, .monochrome: 0
        }
        for i in 0..<count {
            let phase = Double(i) * 2.39996
            let depth = Double(i * 47 % 101) / 101
            let u = (Double(i) * 0.618034).truncatingRemainder(dividingBy: 1)
            let v = (Double(i) * 0.754878).truncatingRemainder(dividingBy: 1)
            let speed = season == .theOpen ? 0.75 + 0.7 * depth : 0.09 + 0.09 * depth
            let y = (v + time * speed).truncatingRemainder(dividingBy: 1) * size.height
            let drift = season == .theOpen ? time * speed * 0.48 : 0.04 * sin(time * 1.8 + phase) + 0.09 * time
            let x = (u + drift + 1).truncatingRemainder(dividingBy: 1) * size.width
            var mark = context
            guard y < size.height * 0.8 else { continue }
            mark.opacity = min(1, (0.8 - y / size.height) * 7) * (0.42 + depth * 0.5)
            mark.translateBy(x: x, y: y)
            if season == .theOpen {
                let length = 6 + 12 * depth
                var rain = Path()
                rain.move(to: .zero)
                rain.addLine(to: CGPoint(x: length * 0.29, y: length))
                mark.stroke(rain, with: .color(.white.opacity(0.64)), lineWidth: 0.65 + depth * 0.7)
            } else if winter {
                let radius = 0.8 + depth * 2
                mark.fill(Path(ellipseIn: CGRect(x: -radius, y: -radius, width: 2 * radius, height: 2 * radius)),
                          with: .color(.white))
            } else {
                let leaf = season == .harvest
                let radius = 3 + depth * (leaf ? 5 : 3)
                mark.rotate(by: .radians(phase + time * 2))
                mark.scaleBy(x: radius, y: radius * (0.65 + 0.25 * cos(time * 3 + phase)))
                let tint = leaf ? (i.isMultiple(of: 2) ? 0xB94014 : 0xF5A019) : (i.isMultiple(of: 2) ? 0xFF8EBA : 0xFFDCE6)
                var shape = Path()
                shape.move(to: CGPoint(x: -1, y: 0))
                shape.addQuadCurve(to: CGPoint(x: 1, y: 0), control: CGPoint(x: 0, y: -1.5))
                shape.addQuadCurve(to: CGPoint(x: -1, y: 0), control: CGPoint(x: 0.5, y: 1.4))
                mark.fill(shape, with: .color(Color(hex: UInt32(tint))))
            }
        }
    }
}
