import ScorecardCore
import SwiftUI

/// Par 3 holes a putt in the selected theme's outfit. Tap to skip.
/// Artwork comes from `shared/artwork/par-family/source/par3-putting.sh`.
struct OpeningPutt: View {
    let theme: ClubTheme
    let season: ClubTheme
    let finish: () -> Void

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.scenePhase) private var scenePhase
    @State private var start: Date?

    var body: some View {
        let scene = PuttScene(theme: theme, season: season)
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
                        .shadow(color: .black.opacity(0.35), radius: 3, y: 1)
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
        .onChange(of: scenePhase) { _, phase in
            // Dismiss Settings' replay cover before a future automatic opening.
            if phase == .background { finish() }
        }
        .task {
            start = .now
            do {
                try await Task.sleep(for: .seconds(reduceMotion ? 1.2 : PuttScene.duration))
                finish()
            } catch {}
        }
    }
}

/// Draws one moment of the putt. Par and the ball share artwork units, with the cup at (1300, 1100).
struct PuttScene {
    // Seconds from the first frame.
    static let takeaway = 0.35, downswing = 0.95, impact = 1.2, followThrough = 1.5
    static let zoom = 1.8, drop = 2.75, sunk = 2.9, duration = 3.4
    private static let parOffset = -360.0
    // The putter face ends at x 612.5 including its outline; the ball's outer radius is 22.5.
    static let addressX = parOffset + 635
    private static let pinHeight = 1040.0

    static let paper = Color(hex: 0xFEF9F5)

    private struct Look {
        let suffix: String
        let ink, sleeve, flag, sky: UInt32
        var sunglasses = false
    }

    // Layer numbers identify outfits, not calendar slots: The Open can move to August.
    private static func look(for theme: ClubTheme) -> Look {
        switch theme {
        case .warmHeritage, .monochrome:
            Look(suffix: "Classic", ink: 0x104A2A, sleeve: 0xD24428, flag: 0xD24428, sky: 0xB2D7E7)
        case .frost: Look(suffix: "01", ink: 0x102C4B, sleeve: 0xE7F3F7, flag: 0x224E77, sky: 0x5E98BE)
        case .heart: Look(suffix: "02", ink: 0x5F1731, sleeve: 0xE89AAA, flag: 0x9F2946, sky: 0xCB7493)
        case .clover: Look(suffix: "03", ink: 0x073F30, sleeve: 0xF9EEC9, flag: 0x078657, sky: 0x6EBDB9)
        case .augusta: Look(suffix: "04", ink: 0x073E2D, sleeve: 0x008657, flag: 0x008856, sky: 0x95C9E1)
        case .pgaChampionship: Look(suffix: "05", ink: 0x081F3A, sleeve: 0xFFF6DD, flag: 0x173E67, sky: 0x738FB2)
        case .usOpen: Look(suffix: "06", ink: 0x0B274A, sleeve: 0x143F75, flag: 0xD92E42, sky: 0x368BC7)
        case .theOpen: Look(suffix: "07", ink: 0x032D46, sleeve: 0x126688, flag: 0xFFDD22, sky: 0x344C67)
        case .summer: Look(suffix: "08", ink: 0x063F4A, sleeve: 0xFF7752, flag: 0xFF7553, sky: 0x12B7DF, sunglasses: true)
        case .club: Look(suffix: "09", ink: 0x102F24, sleeve: 0xFAE8BF, flag: 0x743032, sky: 0xC37B5F)
        case .spooky: Look(suffix: "10", ink: 0x261C34, sleeve: 0x7847A0, flag: 0xFE852E, sky: 0x21173D)
        case .harvest: Look(suffix: "11", ink: 0x49261F, sleeve: 0xEDA140, flag: 0xB84D28, sky: 0xE79D59)
        case .christmas: Look(suffix: "12", ink: 0x113E32, sleeve: 0xCE303A, flag: 0xCE303A, sky: 0x112F54)
        }
    }

    let sky, flag: Color
    private let ink, sleeve: Color
    private let body, putter: Image
    private let hasSunglasses: Bool
    private let weather: PuttWeather

    init(theme: ClubTheme, season: ClubTheme) {
        let look = Self.look(for: theme)
        ink = Color(hex: look.ink)
        sleeve = Color(hex: look.sleeve)
        flag = Color(hex: look.flag)
        sky = Color(hex: Self.look(for: season).sky)
        weather = PuttWeather(season: season, sky: sky)
        body = Image(decorative: "Par3Body\(look.suffix)")
        putter = Image(decorative: "Par3Putter\(look.suffix)")
        hasSunglasses = look.sunglasses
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
    static func swing(_ time: Double) -> Double {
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
    private static func ball(_ time: Double, miss: CGPoint? = nil, offset: Double = 0) -> (center: CGPoint, radius: Double) {
        let u = 1 - pow(1 - progress(time, impact, drop), 1.7)
        func along(_ a: Double, _ b: Double, _ c: Double) -> Double {
            (1 - u) * (1 - u) * a + 2 * (1 - u) * u * b + u * u * c
        }
        let end = miss ?? CGPoint(x: 1300, y: 1100)
        let start = addressX + offset
        let bend = miss == nil ? 790 + offset / 2 : (start + end.x) / 2
        let breakY = 1114 + 96 * min(1, abs(end.x - start) / (1300 - addressX))
        return (CGPoint(x: along(start, bend, end.x), y: along(1114, breakY, end.y)), mix(20, 18, u))
    }

    func draw(in context: GraphicsContext, size: CGSize, time: Double) {
        let width = Double(size.width), height = Double(size.height)
        guard width > 0, height > 0 else { return }
        let scale = min(width / 1840, height / 4120)
        let ground = height * 0.61
        // Keep the course and golfer anchored to the cup throughout the camera move.
        let approach = Self.smooth(Self.progress(time, Self.zoom, Self.drop + 0.1))
        let zoom = Self.mix(1, width > height ? 1.35 : 1.74, approach)
        let pinOffset = 535 * scale
        var stage = context
        stage.translateBy(x: Self.mix(width / 2 + pinOffset, width / 2, approach),
                          y: Self.mix(ground, height * 0.545, approach))
        stage.scaleBy(x: zoom, y: zoom)

        // The artwork already contains perspective. Crop a closer view rather than stretching it.
        let courseScale = max(width / 2300, height / 1360)
        var course = stage
        course.scaleBy(x: courseScale, y: courseScale)
        course.translateBy(x: -790 - pinOffset / courseScale, y: -1150)
        weather.landscape(in: course, time: time)
        drawGlints(in: course, time: time)
        weather.air(in: context, size: size, time: time)

        stage.scaleBy(x: scale, y: scale)
        stage.translateBy(x: -1300, y: -1100)
        drawHole(in: stage, time: time)
        drawPar3(in: stage, time: time)
        drawBall(in: stage, time: time)

        // Keep the title legible as the near bank comes into view.
        let footer = CGRect(x: 0, y: height * 0.72, width: width, height: height * 0.28)
        context.fill(Path(footer), with: .linearGradient(
            Gradient(colors: [.clear, Self.shade.opacity(0.68 * approach)]),
            startPoint: CGPoint(x: 0, y: footer.minY), endPoint: CGPoint(x: 0, y: height * 0.94)))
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

    func drawHole(in context: GraphicsContext, time: Double, rectangular: Bool = false, holed: Bool = true) {
        context.fill(Self.ellipse(1300, 1100, 60, 20.5), with: .color(Color(hex: 0xEEF0E4)))
        context.fill(Self.cup, with: .color(Color(hex: 0x14251B)))
        let shadow = Path { path in
            path.move(to: CGPoint(x: 1360, y: 1106))
            path.addLine(to: CGPoint(x: 1425, y: 1118))
        }
        context.stroke(shadow, with: .color(Self.shade.opacity(0.28)), style: Self.stroke(11))
        let top = 1100 - Self.pinHeight
        let pole = Path { path in
            path.move(to: CGPoint(x: 1300, y: 1100))
            path.addLine(to: CGPoint(x: 1300, y: top))
        }
        context.stroke(pole, with: .color(ink), style: Self.stroke(15))
        context.stroke(pole, with: .color(Self.paper), style: Self.stroke(7))

        // The flag shakes when the putt drops.
        let since = max(0, time - Self.sunk)
        let shake = holed ? sin(since * 22) * 18 * exp(-since * 4) : 0
        let wave = weather.flagWave(at: time) + shake
        let pennant = Path { path in
            path.move(to: CGPoint(x: 1300, y: top + 2))
            path.addQuadCurve(to: CGPoint(x: 1510, y: top + (rectangular ? 2 : 66) + wave),
                              control: CGPoint(x: 1400, y: top - 5 + wave))
            if rectangular { path.addLine(to: CGPoint(x: 1510, y: top + 138 + wave)) }
            path.addQuadCurve(to: CGPoint(x: 1300, y: top + 138), control: CGPoint(x: 1400, y: top + 92 - wave * 0.4))
            path.closeSubpath()
        }
        context.fill(pennant, with: .color(flag))
        context.stroke(pennant, with: .color(ink), style: Self.stroke(11))
    }

    func drawPar3(in stage: GraphicsContext, time: Double, miss: CGPoint? = nil, offset: Double = 0) {
        var context = stage
        context.translateBy(x: Self.parOffset + offset, y: 0)
        context.fill(Self.ellipse(640, 1088, 330, 27), with: .color(Self.shade.opacity(0.3)))
        let rect = CGRect(x: 290, y: -150, width: 710, height: 1260)
        let angle = Angle.degrees(Self.swing(time)).radians
        // Split at the hips with complementary sharp clips so there is no translucent seam.
        let hips = 750.0
        let lower = Path(CGRect(x: rect.minX, y: hips, width: rect.width, height: rect.maxY - hips))
        var legs = context
        legs.clip(to: lower, style: FillStyle(antialiased: false))
        legs.draw(body, in: rect)
        let rock = CGAffineTransform(translationX: 592, y: hips)
            .rotated(by: angle * 0.13).translatedBy(x: -592, y: -hips)
        var torso = context
        torso.clip(to: lower, style: FillStyle(antialiased: false), options: .inverse)
        torso.concatenate(rock)
        torso.draw(body, in: rect)
        if !hasSunglasses {
            let target = Self.ball(time, miss: miss, offset: offset).center
            let local = CGPoint(x: target.x - Self.parOffset - offset, y: target.y)
            drawPupils(in: torso, target: local.applying(rock.inverted()))
        }

        // Shoulders follow the shirt, while hands and club share the original impact arc.
        let swing = CGAffineTransform(translationX: 592, y: 440)
            .rotated(by: angle).translatedBy(x: -592, y: -440)
        let arms = Path { path in
            func arm(from shoulder: CGPoint, to hand: CGPoint, bend: Double, reach: Double) {
                let start = shoulder.applying(rock), end = hand.applying(swing)
                path.move(to: start)
                path.addQuadCurve(to: end, control: CGPoint(x: Self.mix(start.x, end.x, bend),
                                                           y: Self.mix(start.y, end.y, reach)))
            }
            arm(from: CGPoint(x: 404, y: 640), to: CGPoint(x: 562, y: 784), bend: 0.12, reach: 0.8)
            arm(from: CGPoint(x: 778, y: 598), to: CGPoint(x: 620, y: 768), bend: 0.02, reach: 0.76)
        }
        context.stroke(arms, with: .color(ink), style: Self.stroke(64))
        context.stroke(arms, with: .color(sleeve), style: Self.stroke(38))

        var club = context
        club.concatenate(swing)
        club.draw(putter, in: CGRect(x: 512, y: 690, width: 160, height: 470))
    }

    /// The eyes hold the ball at address, then follow it to the hole.
    private func drawPupils(in context: GraphicsContext, target: CGPoint) {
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

    func drawBall(in context: GraphicsContext, time: Double, miss: CGPoint? = nil, offset: Double = 0) {
        guard miss != nil || time < Self.sunk else { return }
        let (spot, radius) = Self.ball(time, miss: miss, offset: offset)
        let x = Double(spot.x)
        let fall = miss == nil ? Self.progress(time, Self.drop, Self.sunk) : 0
        let y = Double(spot.y) + 56 * fall * fall

        var layer = context
        if miss == nil && time >= Self.drop {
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

        // The dimples rotate with the roll.
        layer.translateBy(x: x, y: y)
        layer.rotate(by: .radians((x - Self.addressX - offset) / (1300 - Self.addressX) * 16 * .pi))
        layer.scaleBy(x: radius / 25, y: radius / 25)
        layer.fill(Self.dimples, with: .color(Color(hex: 0x465A5A).opacity(0.2)))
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

extension Color {
    init(hex: UInt32) {
        self.init(red: Double(hex >> 16) / 255, green: Double((hex >> 8) & 255) / 255, blue: Double(hex & 255) / 255)
    }
}

#Preview {
    let almanac = ClubAlmanac(on: .now)
    OpeningPutt(theme: almanac.current, season: almanac.openingSeason(for: nil)) {}
}
