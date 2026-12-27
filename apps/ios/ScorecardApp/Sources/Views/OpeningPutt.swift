import SwiftUI

/// Par 3 holes a putt in the month's outfit while the app opens. Tap to skip.
/// Artwork comes from `shared/artwork/par-family/source/par3-putting.sh`.
struct OpeningPutt: View {
    let month: Int
    let finish: () -> Void

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var start: Date?

    var body: some View {
        let scene = PuttScene(month: month)
        TimelineView(.animation(paused: reduceMotion)) { timeline in
            // Reduce Motion shows one still: the ball reaching the hole.
            let time = reduceMotion ? PuttScene.drop : start.map { max(0, timeline.date.timeIntervalSince($0)) } ?? 0
            Canvas { context, size in
                scene.draw(in: context, size: size, time: time)
            }
            .overlay {
                GeometryReader { proxy in
                    Text("Clubhouse")
                        .font(.club(.largeTitle))
                        .foregroundStyle(PuttScene.paper)
                        .position(x: proxy.size.width / 2, y: proxy.size.height * 0.9)
                }
            }
            .opacity(PuttScene.progress(time, 0, 0.25))
        }
        .background(Color("LaunchBackground"))
        .ignoresSafeArea()
        .contentShape(Rectangle())
        .onTapGesture(perform: finish)
        .accessibilityElement()
        .accessibilityLabel("Clubhouse")
        .accessibilityHint("Skips the opening animation")
        .accessibilityAddTraits(.isButton)
        .accessibilityAction { finish() }
        .task {
            start = .now
            do {
                try await Task.sleep(for: .seconds(reduceMotion ? 1.2 : PuttScene.duration))
                finish()
            } catch {}
        }
    }
}

/// Draws one moment of the putt. Coordinates are Par 3 artwork units: feet at y 1098, hands at x 592, hole at (1300, 1100).
private struct PuttScene {
    // Seconds from the first frame.
    static let takeaway = 0.35, downswing = 0.95, impact = 1.2, followThrough = 1.5
    static let zoom = 1.8, drop = 2.75, sunk = 2.9, duration = 3.4

    static let paper = Color(hex: 0xFEF9F5)

    private struct Look {
        let ink, sleeve, flag, sky: UInt32
    }

    // January through December, sampled from each month's Par 3 artwork.
    private static let looks = [
        Look(ink: 0x102C4B, sleeve: 0xE7F3F7, flag: 0x224E77, sky: 0xB4D7EA),
        Look(ink: 0x5F1731, sleeve: 0xE89AAA, flag: 0x9F2946, sky: 0xF6B9BF),
        Look(ink: 0x073F30, sleeve: 0xF9EEC9, flag: 0x078657, sky: 0xF6DC90),
        Look(ink: 0x073E2D, sleeve: 0x008657, flag: 0x008856, sky: 0xFFDD54),
        Look(ink: 0x081F3A, sleeve: 0xFFF6DD, flag: 0x173E67, sky: 0xE6BC6A),
        Look(ink: 0x0B274A, sleeve: 0x143F75, flag: 0xD92E42, sky: 0xACD3F4),
        Look(ink: 0x032D46, sleeve: 0x126688, flag: 0xFFDD22, sky: 0x69CBD1),
        Look(ink: 0x063F4A, sleeve: 0xFF7752, flag: 0xFF7553, sky: 0xFFDF6C),
        Look(ink: 0x102F24, sleeve: 0xFAE8BF, flag: 0x743032, sky: 0xDDC288),
        Look(ink: 0x261C34, sleeve: 0x7847A0, flag: 0xFE852E, sky: 0xB7A2D7),
        Look(ink: 0x49261F, sleeve: 0xEDA140, flag: 0xB84D28, sky: 0xFFD192),
        Look(ink: 0x113E32, sleeve: 0xCE303A, flag: 0xCE303A, sky: 0xC1E0CE),
    ]

    private let ink, sleeve, flag, sky: Color
    private let body, putter: Image
    private let hasSunglasses: Bool

    init(month: Int) {
        let look = Self.looks[month - 1]
        ink = Color(hex: look.ink)
        sleeve = Color(hex: look.sleeve)
        flag = Color(hex: look.flag)
        sky = Color(hex: look.sky)
        let suffix = month < 10 ? "0\(month)" : "\(month)"
        body = Image(decorative: "Par3Body\(suffix)")
        putter = Image(decorative: "Par3Putter\(suffix)")
        hasSunglasses = month == 8
    }

    static func progress(_ time: Double, _ from: Double, _ to: Double) -> Double {
        min(1, max(0, (time - from) / (to - from)))
    }

    private static func mix(_ a: Double, _ b: Double, _ amount: Double) -> Double {
        a + (b - a) * amount
    }

    private static func smooth(_ u: Double) -> Double {
        u * u * (3 - 2 * u)
    }

    /// Putter angle in degrees. Positive is behind the ball.
    private static func swing(_ time: Double) -> Double {
        if time < downswing {
            return 17 * smooth(progress(time, takeaway, downswing - 0.05))
        }
        if time < impact {
            let u = progress(time, downswing, impact)
            return 17 * (1 - u * u)
        }
        return -13 * sin(progress(time, impact, followThrough) * .pi / 2)
    }

    /// Center and radius of the ball. The roll slows toward the hole along a gentle break.
    private static func ball(_ time: Double) -> (center: CGPoint, radius: Double) {
        let u = 1 - pow(1 - progress(time, impact, drop), 1.7)
        func along(_ a: Double, _ b: Double, _ c: Double) -> Double {
            (1 - u) * (1 - u) * a + 2 * (1 - u) * u * b + u * u * c
        }
        return (CGPoint(x: along(634, 980, 1300), y: along(1114, 1200, 1094)), mix(30, 25, u))
    }

    func draw(in context: GraphicsContext, size: CGSize, time: Double) {
        let width = Double(size.width), height = Double(size.height)
        let scale = min(width / 1250, height / 1900)
        guard scale > 0 else { return }
        let ground = height * 0.66
        context.fill(Path(CGRect(x: 0, y: 0, width: width, height: height)), with: .linearGradient(
            Gradient(stops: [.init(color: sky, location: 0), .init(color: Color(hex: 0xF2F5EA), location: 0.85)]),
            startPoint: .zero, endPoint: CGPoint(x: 0, y: ground)))

        // The camera moves in on the hole as the ball gets close.
        let approach = Self.smooth(Self.progress(time, Self.zoom, Self.drop + 0.1))
        let zoom = scale * (1 + 1.1 * approach)
        var stage = context
        stage.translateBy(x: Self.mix(width / 2 + 440 * scale, width * 0.55, approach),
                          y: Self.mix(ground, height * 0.6, approach))
        stage.scaleBy(x: zoom, y: zoom)
        stage.translateBy(x: -1300, y: -1098)

        if width / scale > 2300 {
            // Wide screens show more water on both sides, with the tree line mirrored.
            stage.draw(Image(decorative: "PuttWide"), in: CGRect(x: -1400, y: 780, width: 4500, height: 1400))
            for edge in [-800.0, 4200.0] {
                var side = stage
                side.translateBy(x: edge, y: 0)
                side.scaleBy(x: -1, y: 1)
                drawTrees(in: side)
            }
        }
        stage.draw(Image(decorative: "PuttCourse"), in: CGRect(x: -400, y: 780, width: 2500, height: 1400))
        drawTrees(in: stage)
        drawGlints(in: stage, time: time)
        drawHole(in: stage, time: time)
        drawPar3(in: stage, time: time)
        drawBall(in: stage, time: time)
    }

    private func drawTrees(in context: GraphicsContext) {
        context.draw(Image(decorative: "PuttTrees"), in: CGRect(x: -400, y: 500, width: 2500, height: 300))
    }

    private func drawGlints(in context: GraphicsContext, time: Double) {
        for index in 0..<14 {
            let x = Double(index * 397 % 1900) - 60 + time * 12
            let y = Double(1480 + index * 173 % 470)
            let glint = Path { path in
                path.move(to: CGPoint(x: x, y: y))
                path.addLine(to: CGPoint(x: x + 40 + Double(index % 4 * 18), y: y))
            }
            let opacity = max(0, sin(time * 2.6 + Double(index) * 1.7)) * 0.5
            context.stroke(glint, with: .color(.white.opacity(opacity)), style: Self.stroke(4))
        }
    }

    private static let shade = Color(hex: 0x102C10)
    private static let cup = ellipse(1300, 1101.5, 56, 18)

    private static func ellipse(_ x: Double, _ y: Double, _ radiusX: Double, _ radiusY: Double) -> Path {
        Path(ellipseIn: CGRect(x: x - radiusX, y: y - radiusY, width: radiusX * 2, height: radiusY * 2))
    }

    private static func stroke(_ width: Double) -> StrokeStyle {
        StrokeStyle(lineWidth: width, lineCap: .round, lineJoin: .round)
    }

    private func drawHole(in context: GraphicsContext, time: Double) {
        context.fill(Self.ellipse(1300, 1100, 60, 20.5), with: .color(Color(hex: 0xEEF0E4)))
        context.fill(Self.cup, with: .color(Color(hex: 0x14251B)))
        let shadow = Path { path in
            path.move(to: CGPoint(x: 1360, y: 1106))
            path.addLine(to: CGPoint(x: 1425, y: 1118))
        }
        context.stroke(shadow, with: .color(Self.shade.opacity(0.28)), style: Self.stroke(11))
        let pole = Path { path in
            path.move(to: CGPoint(x: 1300, y: 1100))
            path.addLine(to: CGPoint(x: 1300, y: 560))
        }
        context.stroke(pole, with: .color(ink), style: Self.stroke(15))
        context.stroke(pole, with: .color(Self.paper), style: Self.stroke(7))

        // The flag shakes when the putt drops.
        let since = max(0, time - Self.sunk)
        let wave = sin(time * 5) * 9 + sin(since * 22) * 16 * exp(-since * 4)
        let pennant = Path { path in
            path.move(to: CGPoint(x: 1300, y: 562))
            path.addQuadCurve(to: CGPoint(x: 1450, y: 618 + wave), control: CGPoint(x: 1372, y: 556 + wave))
            path.addQuadCurve(to: CGPoint(x: 1300, y: 682), control: CGPoint(x: 1372, y: 640 - wave * 0.4))
            path.closeSubpath()
        }
        context.fill(pennant, with: .color(flag))
        context.stroke(pennant, with: .color(ink), style: Self.stroke(11))
    }

    private func drawPar3(in context: GraphicsContext, time: Double) {
        context.fill(Self.ellipse(640, 1088, 330, 27), with: .color(Self.shade.opacity(0.3)))
        context.draw(body, in: CGRect(x: 290, y: -150, width: 710, height: 1260))
        if !hasSunglasses { drawPupils(in: context, time: time) }

        // Hands and putter turn as one about the chest; the arms stretch from fixed shoulders to meet them.
        let angle = Angle.degrees(Self.swing(time))
        func hand(_ x: Double, _ y: Double) -> CGPoint {
            let dx = x - 592, dy = y - 440
            return CGPoint(x: 592 + dx * cos(angle.radians) - dy * sin(angle.radians),
                           y: 440 + dx * sin(angle.radians) + dy * cos(angle.radians))
        }
        let near = hand(562, 784), far = hand(620, 768)
        let arms = Path { path in
            path.move(to: CGPoint(x: 404, y: 640))
            path.addQuadCurve(to: near, control: CGPoint(x: Self.mix(404, near.x, 0.12), y: Self.mix(640, near.y, 0.8)))
            path.move(to: CGPoint(x: 778, y: 598))
            path.addQuadCurve(to: far, control: CGPoint(x: Self.mix(778, far.x, 0.02), y: Self.mix(598, far.y, 0.76)))
        }
        context.stroke(arms, with: .color(ink), style: Self.stroke(64))
        context.stroke(arms, with: .color(sleeve), style: Self.stroke(38))

        var club = context
        club.translateBy(x: 592, y: 440)
        club.rotate(by: angle)
        club.translateBy(x: -592, y: -440)
        club.draw(putter, in: CGRect(x: 512, y: 690, width: 160, height: 470))
    }

    /// The eyes hold the ball at address, then follow it to the hole.
    private func drawPupils(in context: GraphicsContext, time: Double) {
        let target = Self.ball(time).center
        for (x, y, height) in [(571.0, 197.0, 44.0), (660.0, 212.0, 45.0)] {
            let dx = Double(target.x) - 615, dy = (Double(target.y) - y) * 0.35
            let length = hypot(dx, dy)
            let lookX = dx / length * 13, lookY = dy / length * 22
            var eye = context
            eye.translateBy(x: x, y: y)
            eye.rotate(by: .degrees(4))
            eye.clip(to: Self.ellipse(0, 0, 26, height))
            eye.fill(Self.ellipse(lookX, lookY, 17, 25), with: .color(ink))
            eye.fill(Self.ellipse(lookX - 6, lookY - 11, 4.5, 6.5), with: .color(Self.paper))
        }
    }

    private func drawBall(in context: GraphicsContext, time: Double) {
        guard time < Self.sunk else { return }
        let (spot, radius) = Self.ball(time)
        let x = Double(spot.x)
        let fall = Self.progress(time, Self.drop, Self.sunk)
        let y = Double(spot.y) + 56 * fall * fall

        var layer = context
        if time >= Self.drop {
            // Hide the ball behind the front lip of the cup.
            var opening = Self.cup
            opening.addRect(CGRect(x: 1200, y: 900, width: 200, height: 200))
            layer.clip(to: opening)
        } else {
            layer.fill(Self.ellipse(x + 9, y + radius * 0.9, radius * 1.15, radius * 0.36),
                       with: .color(Self.shade.opacity(0.35)))
        }
        let ball = Self.ellipse(x, y, radius, radius)
        layer.fill(ball, with: .radialGradient(
            Gradient(stops: [.init(color: .white, location: 0), .init(color: Color(hex: 0xF8F9F6), location: 0.6),
                             .init(color: Color(hex: 0xC9D2CF), location: 1)]),
            center: CGPoint(x: x - radius * 0.35, y: y - radius * 0.4), startRadius: radius * 0.1, endRadius: radius * 1.35))
        layer.stroke(ball, with: .color(ink), style: Self.stroke(5))

        // The markings turn with the roll: four full turns, so they finish upright at the cup.
        layer.translateBy(x: x, y: y)
        layer.rotate(by: .radians((x - 634) / 666 * 8 * .pi))
        layer.scaleBy(x: radius / 25, y: radius / 25)
        layer.fill(Self.dimples, with: .color(Color(hex: 0x465A5A).opacity(0.2)))
        layer.draw(Text("Titleist").font(.system(size: 10.5, weight: .bold, design: .serif).italic())
            .foregroundStyle(Color(hex: 0x141414)), at: CGPoint(x: 0, y: -5))
        layer.draw(Text("Pro V1").font(.system(size: 8.5, weight: .bold))
            .foregroundStyle(Color(hex: 0x141414)), at: CGPoint(x: 0, y: 7))
    }

    private static let dimples = Path { path in
        for row in -3...3 {
            for column in -3...3 {
                let x = Double(column) * 7 + (row.isMultiple(of: 2) ? 0 : 3.5), y = Double(row) * 6.2
                if x * x + y * y < 400 {
                    path.addEllipse(in: CGRect(x: x - 1.5, y: y - 1.5, width: 3, height: 3))
                }
            }
        }
    }
}

private extension Color {
    init(hex: UInt32) {
        self.init(red: Double(hex >> 16) / 255, green: Double((hex >> 8) & 255) / 255, blue: Double(hex & 255) / 255)
    }
}

#Preview {
    OpeningPutt(month: Calendar(identifier: .gregorian).component(.month, from: .now)) {}
}
