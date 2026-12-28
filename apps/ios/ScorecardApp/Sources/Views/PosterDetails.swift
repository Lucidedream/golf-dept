import ScorecardCore
import SwiftUI

// Positions are in the same 1440 x 612 print space as the flag atlas.
struct PosterDetails {
    let context: GraphicsContext
    let time: Double
    private let poster: String
    private let isPar: Bool

    // Shared details follow the Par family inks.
    private static let parInks = [
        0x113E36: 0x073F30, 0x0B433B: 0x073F30, 0x143C31: 0x073F30, 0x602238: 0x5F1731,
        0x103E48: 0x063F4A, 0x093F4B: 0x063F4A, 0x1A354D: 0x102C4B, 0x251C38: 0x261C34,
        0x542B21: 0x49261F, 0x38291F: 0x081F3A, 0x0E3442: 0x0B274A, 0x112E40: 0x0B274A,
        0x068F96: 0x063F4A, 0xC8733D: 0xE27530, 0xF2C370: 0xFFD165
    ]

    init(_ name: String, context: GraphicsContext, time: Double) {
        self.context = context
        self.time = time
        isPar = name.hasPrefix(ClubTheme.parPrefix)
        poster = isPar ? String(name.dropFirst(ClubTheme.parPrefix.count)) : name
    }

    func draw() {
        switch poster {
        case "MastersPoster" where isPar:
            water(712, 450, 74, 11, 0xE0E6B5, 4.2)
            water(845, 425, 94, 15, 0xE0E6B5, 5.3)
        case "MastersPoster":
            water(492, 461, 154, 11, 0xF6EDBD, 4.2)
            water(845, 523, 139, 17, 0xB0DBBA, 5.3)
        case "MastersPoster2":
            panes([(653,133), (663,133), (676,133), (686,133), (699,133), (709,133)], 3, 7, 0xFFDF90)
            panes([(593,251), (604,251), (674,251), (685,251), (755,251), (766,251)], 4, 5, 0xFFE098)
        case "PgaPoster":
            grass([(478,469,446,404), (496,445,464,383), (504,432,482,390)], 13, 0xF2C370)
            water(800, 558, 63, 22, 0xFFF2C4, 4.8)
        case "PgaPoster2":
            if isPar {
                water(97, 295, 15, 6, 0xFFF4BC, 4.3)
            } else {
                water(264, 302, 112, 12, 0xFFF4BC, 4.3)
            }
            wings([(456,185,23), (504,160,17), (528,189,12)], 0x38291F)
        case "UsPoster":
            for (x, y) in [(198.0,503.0), (432,456), (678,534)] {
                let t = cycle(4.9, x / 900)
                var arc = Path()
                arc.move(to: CGPoint(x: x-98, y: y))
                arc.addQuadCurve(to: CGPoint(x: x+98, y: y), control: CGPoint(x: x, y: y+18+18*t))
                context.stroke(arc, with: .color(ink(0xD6F0E2, sin(t * .pi))), lineWidth: 4)
            }
            if isPar {
                wings([(416,180,23), (464,155,17), (488,184,12)], 0x0E3442)
            } else {
                wings([(482,194,20), (534,172,14), (550,198,10)], 0x0E3442)
            }
        case "UsPoster2":
            panes([(499,195), (518,195), (537,195), (586,195), (605,195), (624,195)], 6, 11, 0xFFDE8D)
            wings([(1043,177,23), (1091,152,17), (1115,181,12)], 0x112E40)
        case "LinksPoster":
            water(427, 568, isPar ? 35 : 84, 18, 0xFFF8D8, 4.7)
            panes([(1084,285), (1104,285), (1124,285), (1144,285), (1164,285)], 6, 16, 0xFFD78E)
        case "FrostPoster":
            glow(316, 127, 60, 47, 0xFFFFF4, 7.5)
            water(403, 476, 85, 20, 0xD6F4F3, 6.1)
        case "FrostPoster2" where isPar:
            panes([(116,88), (134,88)], 6, 11, 0xFFFBE0)
            water(956, 419, 60, 42, 0xFFDB96, 4.6)
        case "FrostPoster2":
            panes([(185,88), (203,88)], 6, 11, 0xFFFBE0)
            water(1115, 385, 91, 76, 0xFFDB96, 4.6)
        case "FrostPoster3":
            panes([(924,309), (940,309), (988,309), (1004,309)], 4, 11, 0xFFFCBB)
            steam(1012, 138, 1040, 78, 11, 0xD6ECE7)
        case "FrostPoster4":
            gleam(426, 398, 43, 33, 5.3)
            grass([(1171,567,1185,515), (1194,569,1211,505), (1216,569,1228,523)], 10, 0x1A354D)
        case "HeartPoster" where isPar:
            water(910, 463, 57, 40, 0xFFF1CB, 4.6)
            wings([(797,190,23), (845,165,17)], 0x602238)
        case "HeartPoster":
            water(986, 463, 93, 40, 0xFFF1CB, 4.6)
            wings([(765,191,23), (813,166,17)], 0x602238)
        case "HeartPoster2" where isPar:
            fall(123, 158, 142, 341, 0xFFAFB6, 5.4)
            fall(71, 137, 64, 309, 0xF47188, 6.8)
        case "HeartPoster2":
            fall(304, 217, 341, 389, 0xFFAFB6, 5.4)
            fall(200, 190, 179, 340, 0xF47188, 6.8)
        case "HeartPoster3":
            water(733, 455, 105, 20, 0xFFC3A4, 5.2)
            if isPar {
                glow(315, 136, 50, 20, 0xFFE9AD, 7.8)
            } else {
                glow(307, 166, 70, 39, 0xFFE9AD, 7.8)
            }
        case "HeartPoster4":
            glow(456, 438, 15, 13, 0xFFACC2, 2.5)
            glow(651, 427, 11, 9, 0xFFACC2, 2.5)
            gleam(208, 510, 57, 4, 5.1)
        case "CloverPoster":
            if isPar {
                water(462, 363, 57, 32, 0xB0EDC6, 4.6)
            } else {
                water(321, 363, 171, 58, 0xB0EDC6, 4.6)
            }
            wings([(510,167,23), (558,142,17)], 0x113E36)
        case "CloverPoster2":
            water(610, 522, 171, 45, 0xE8E393, 3.9)
            steam(361, 105, 331, 48, 10, 0xFFF0CC)
        case "CloverPoster3":
            grass([(169,520,192,443), (202,524,221,466), (222,529,248,447)], 13, 0x0B433B)
            if isPar {
                water(562, 293, 85, 13, 0xB9DEBB, 4.6)
            } else {
                water(648, 287, 121, 13, 0xB9DEBB, 4.6)
            }
        case "CloverPoster4" where isPar:
            wings([(585,191,29), (634,170,20), (666,198,15)], 0x143C31)
        case "CloverPoster4":
            wings([(668,210,23), (716,185,17), (740,214,12)], 0x143C31)
            water(629, 351, 94, 32, 0xF1CF74, 4.1)
        case "SummerPoster" where isPar:
            water(900, 356, 57, 11, 0xFFFCDC, 3.3)
            water(990, 382, 46, 11, 0xFFFCDC, 4.1)
            glow(1005, 228, 78, 32, 0xFFF1A2, 8.2)
        case "SummerPoster":
            water(1140, 361, 73, 11, 0xFFFCDC, 3.3)
            glow(1059, 157, 102, 92, 0xFFF1A2, 8.2)
        case "SummerPoster2":
            if isPar {
                water(512, 353, 62, 63, 0xFFFEDD, 3.6)
            } else {
                water(241, 353, 100, 63, 0xFFFEDD, 3.6)
            }
            wings([(489,191,23), (537,166,17)], 0x068F96)
        case "SummerPoster3":
            gleam(1217, 481, 15, 6, 4.8)
            grass([(310,194,331,247), (382,167,405,207)], 9, 0x093F4B)
        case "SummerPoster4":
            water(918, 325, 79, 16, 0xFFE997, 3.7)
            if !isPar { wings([(1060,157,23), (1108,132,17)], 0x103E48) }
        case "ClubPoster":
            gleam(556, 497, 9, 7, 5.6)
            panes([(789,219), (840,219), (891,219), (942,219)], 7, 11, 0xFFCB70)
        case "ClubPoster2" where isPar:
            glow(386, 166, 55, 26, 0xFFDF89, 7.1)
        case "ClubPoster2":
            gleam(384, 163, 8, 8, 4.5)
            glow(386, 196, 62, 46, 0xFFDF89, 7.1)
        case "ClubPoster3":
            gleam(369, 210, 134, 9, 5.8)
            water(1158, 400, 98, 46, 0xFFD473, 4.6)
        case "ClubPoster4":
            if isPar {
                gleam(1260, 359, 12, 3, 4.9)
            } else {
                gleam(1209, 310, 21, 4, 4.9)
            }
            glow(424, 288, 28, 37, 0xF4B85D, 6.7)
        case "SpookyPoster":
            wings([(901,137,38), (1012,89,24), (982,170,19)], 0x251C38)
            glow(1220, 512, 12, 7, 0xFFCF57, 3.3)
            glow(1284, 512, 12, 7, 0xFFCF57, 3.3)
        case "SpookyPoster2":
            blink([(824,309), (881,304)], 13, 24, 0xFFEBD1, 5.7)
        case "SpookyPoster3":
            var bolt = Path()
            bolt.addLines([CGPoint(x: 71, y: 179), CGPoint(x: 224, y: 193)])
            if isPar {
                bolt.addLine(to: CGPoint(x: 171, y: 240))
            } else {
                bolt.addLine(to: CGPoint(x: 154, y: 253))
                bolt.addLine(to: CGPoint(x: 365, y: 245))
                bolt.addLine(to: CGPoint(x: 328, y: 295))
            }
            context.stroke(bolt, with: .color(ink(0xFFF5C6, pulse(7.6))), lineWidth: 7)
            panes([(949,214), (979,214), (1009,214)], 6, 9, 0xFFF0A4)
        case "SpookyPoster4":
            blink([(270,216), (376,216)], 30, 41, 0xC8733D, 6.3)
            water(1213, 469, 74, isPar ? 24 : 36, 0xFFBC77, 5.7)
        case "HarvestPoster" where isPar:
            panes([(820,398), (863,393), (907,389), (950,384), (993,379), (1036,373)], 10, 8, 0xFFEAA0)
            water(496, 482, 79, 25, 0xFFCD78, 4.4)
        case "HarvestPoster":
            panes([(724,354), (778,348), (832,342), (886,336), (940,330), (994,323)], 14, 11, 0xFFEAA0)
            water(400, 482, 101, 31, 0xFFCD78, 4.4)
        case "HarvestPoster2":
            fall(595, 256, 554, 463, 0xCE561F, 6.3)
            gleam(1161, 447, 39, 3, 5.2)
        case "HarvestPoster3":
            grass([(691,579,704,539), (719,579,734,539), (750,579,767,539)], 11, 0x542B21)
            wings([(883,212,23), (931,187,17)], 0x542B21)
        case "HarvestPoster4":
            fall(202, 338, 242, 536, 0xD76932, 5.7)
            gleam(1236, isPar ? 448 : 428, 13, 5, 4.4)
        case "ChristmasPoster":
            panes([(718,345), (734,345), (762,345), (778,345), (806,345), (822,345)], 5, 20, 0xFFF1A7)
            glow(174, 63, 34, 34, 0xFFFCCD, 3.6)
            for (x, y) in [(145.0,194.0), (203,194), (174,282), (123,352), (225,352), (174,440)] {
                glow(x, y, 18, 18, 0xFFF3B2, 4.9)
            }
        case "ChristmasPoster2":
            panes([(1028,330), (1079,330), (1130,330), (1181,330), (1232,330)], 13, 26, 0xFFF7AB)
            water(1157, 542, 83, 28, 0xCEE4CE, 5.4)
        case "ChristmasPoster3" where isPar:
            // Leave the printed crossbars at y = 293 visible.
            for x in [279.0, 312, 345, 379, 523, 557, 590, 623] {
                panes([(x-8,287), (x+8,287), (x-8,299), (x+8,299)], 6, 4, 0xFFFFC8)
            }
        case "ChristmasPoster3":
            gleam(73, 181, 10, 15, 4.1)
            gleam(475, 182, 10, 15, 4.7)
            panes([(740,388), (750,388), (776,388), (787,388)], 3, 10, 0xFFFFC8)
        case "ChristmasPoster4":
            steam(386, 371, 384, 270, 15, 0xFFF4D1)
            panes(isPar ? [(460,304)] : [(460,304), (892,304), (1108,304)], 13, 13, 0xFFF4AF)
        default: break
        }
    }

    private func cycle(_ seconds: Double, _ offset: Double = 0) -> Double {
        (time / seconds + offset).truncatingRemainder(dividingBy: 1)
    }

    private func pulse(_ seconds: Double, _ offset: Double = 0) -> Double {
        0.5 - 0.5 * cos(2 * .pi * cycle(seconds, offset))
    }

    private func ink(_ color: Int, _ opacity: Double) -> Color {
        let rgb = isPar ? Self.parInks[color] ?? color : color
        return Color(red: Double(rgb >> 16) / 255, green: Double(rgb >> 8 & 255) / 255,
              blue: Double(rgb & 255) / 255, opacity: opacity)
    }

    private func water(_ x: Double, _ y: Double, _ rx: Double, _ ry: Double, _ color: Int, _ seconds: Double) {
        for i in 0..<5 {
            let t = cycle(seconds, Double(i) * 0.37)
            let swell = sin(.pi * t)
            let center = x + rx * (0.39 * sin(4.2 * Double(i)) + 0.58 * (t - 0.5))
            let level = y + ry * (Double(i) - 2) * 0.33
            let width = rx * (0.56 + 0.14 * cos(Double(i))) * swell
            let height = min(5.5, ry * 0.36)
            let ripple = CGRect(x: center - width / 2, y: level - height / 2, width: width, height: height)
            context.fill(Path(ellipseIn: ripple), with: .color(ink(color, swell * 0.88)))
        }
    }

    private func glow(_ x: Double, _ y: Double, _ rx: Double, _ ry: Double, _ color: Int, _ seconds: Double) {
        var light = context
        light.translateBy(x: x, y: y)
        light.scaleBy(x: rx, y: ry)
        let tint = ink(color, pulse(seconds, (x + y) / 130))
        let gradient = Gradient(colors: [tint, tint.opacity(0.7), tint.opacity(0)])
        light.fill(Path(ellipseIn: CGRect(x: -1, y: -1, width: 2, height: 2)),
                   with: .radialGradient(gradient, center: .zero, startRadius: 0, endRadius: 1))
    }

    private func panes(_ centers: [(Double, Double)], _ rx: Double, _ ry: Double, _ color: Int) {
        for (i, point) in centers.enumerated() {
            let rect = CGRect(x: point.0 - rx, y: point.1 - ry, width: rx * 2, height: ry * 2)
            context.fill(Path(rect), with: .color(ink(color, 0.84 * pulse(5.8, Double(i) * 0.08))))
        }
    }

    private func gleam(_ x: Double, _ y: Double, _ rx: Double, _ ry: Double, _ seconds: Double) {
        let t = cycle(seconds, 0.04) * 2.7
        guard t < 1 else { return }
        var glint = context
        glint.clip(to: Path(ellipseIn: CGRect(x: x-rx, y: y-ry, width: 2*rx, height: 2*ry)))
        glint.translateBy(x: x + rx * (2*t-1), y: y)
        glint.rotate(by: .degrees(22))
        let span = max(rx * 0.35, 8)
        glint.fill(Path(ellipseIn: CGRect(x: -span/2, y: -ry*2, width: span, height: ry*4)),
                   with: .color(.white.opacity(sin(t * .pi))))
    }

    private func grass(_ blades: [(Double, Double, Double, Double)], _ bend: Double, _ color: Int) {
        var tuft = Path()
        for (i, b) in blades.enumerated() {
            let tipX = b.2 + bend * sin(1.8 * time + Double(i) * 0.55)
            let mid = CGPoint(x: (b.0 + tipX) / 2, y: (b.1 + b.3) / 2)
            tuft.move(to: CGPoint(x: b.0 - 4, y: b.1))
            tuft.addQuadCurve(to: CGPoint(x: tipX, y: b.3), control: CGPoint(x: mid.x - 8, y: mid.y))
            tuft.addQuadCurve(to: CGPoint(x: b.0 + 4, y: b.1), control: mid)
        }
        context.fill(tuft, with: .color(ink(color, 0.94)))
    }

    private func steam(_ x: Double, _ y: Double, _ endX: Double, _ endY: Double, _ dx: Double, _ color: Int) {
        let t = cycle(4.3)
        var plume = Path()
        for i in 0...20 {
            let u = (Double(i) / 20 + t) / 2
            let drift = dx * sin(u * 8 - t * 5) * (0.5 + u)
            let point = CGPoint(x: x + (endX-x)*u + drift, y: y + (endY-y)*u)
            if i == 0 { plume.move(to: point) } else { plume.addLine(to: point) }
        }
        context.stroke(plume, with: .color(ink(color, 0.84 * sin(.pi * t))),
                       style: StrokeStyle(lineWidth: 6, lineCap: .round))
    }

    private func fall(_ x: Double, _ y: Double, _ endX: Double, _ endY: Double, _ color: Int, _ seconds: Double) {
        let t = cycle(seconds, x / 720)
        var petal = context
        petal.translateBy(x: x + (endX-x)*t + 22*sin(9*t), y: y + (endY-y)*t)
        petal.rotate(by: .radians(6*t))
        petal.fill(Path(ellipseIn: CGRect(x: -9, y: -14, width: 18, height: 28)),
                   with: .color(ink(color, sin(.pi*t))))
    }

    private func wings(_ birds: [(Double, Double, Double)], _ color: Int) {
        for (x, y, span) in birds {
            let beat = pulse(0.86, x / 100) * pulse(4.2)
            var wings = Path()
            for side in [-1.0, 1.0] {
                wings.move(to: CGPoint(x: x, y: y))
                wings.addQuadCurve(to: CGPoint(x: x + side*span, y: y - span*(0.28 + beat*0.56)),
                                   control: CGPoint(x: x + side*span*0.56, y: y-span*0.32))
                wings.addLine(to: CGPoint(x: x + side*span*0.89, y: y-span*0.15))
            }
            context.fill(wings, with: .color(ink(color, 0.94)))
        }
    }

    private func blink(_ eyes: [(Double, Double)], _ rx: Double, _ ry: Double, _ color: Int, _ seconds: Double) {
        let t = abs(cycle(seconds) - 0.5) * seconds
        guard t < 0.24 else { return }
        for (x, y) in eyes {
            var lids = context
            let eye = CGRect(x: x-rx, y: y-ry, width: 2*rx, height: 2*ry)
            lids.clip(to: Path(ellipseIn: eye))
            let height = ry * (1 - t / 0.24)
            lids.fill(Path(eye.offsetBy(dx: 0, dy: height - 2*ry)), with: .color(ink(color, 1)))
            lids.fill(Path(eye.offsetBy(dx: 0, dy: 2*ry - height)), with: .color(ink(color, 1)))
        }
    }
}
