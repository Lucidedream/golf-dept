import ScorecardCore
import SwiftUI

extension EnvironmentValues {
    @Entry var seasonalEffectsActive = false
}

struct SeasonalEffects: ViewModifier {
    @Environment(\.scenePhase) private var scenePhase
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @AppStorage("seasonalEffects") private var enabled = true
    @State private var lowPower = ProcessInfo.processInfo.isLowPowerModeEnabled
    @State private var onScreen = false
    let visible: Bool

    func body(content: Content) -> some View {
        content
            .environment(\.seasonalEffectsActive, visible && onScreen && enabled && !reduceMotion &&
                         !lowPower && scenePhase == .active)
            .onAppear {
                lowPower = ProcessInfo.processInfo.isLowPowerModeEnabled
                onScreen = true
            }
            .onDisappear { onScreen = false }
            .onChange(of: scenePhase) {
                if scenePhase == .active { lowPower = ProcessInfo.processInfo.isLowPowerModeEnabled }
            }
            .onReceive(NotificationCenter.default.publisher(for: .NSProcessInfoPowerStateDidChange)) { _ in
                lowPower = ProcessInfo.processInfo.isLowPowerModeEnabled
            }
    }
}

struct HomeAtmosphere: View {
    let theme: ClubTheme
    // A nil photo is the paper behind the scroll view, never the foreground controls.
    let photo: String?
    @Environment(\.colorScheme) private var scheme
    @Environment(\.seasonalEffectsActive) private var active
    @AppStorage("homeEffects") private var homeEffects = true
    @State private var inViewport = false
    @State private var attached = false

    var body: some View {
        Color.clear.overlay {
            if active && attached && theme.isAlmanac &&
                (photo == nil ? homeEffects : inViewport && HomePhotoDeck.isPoster(photo)) {
                TimelineView(.animation(minimumInterval: 1.0 / 24)) { tick in
                    frame(at: tick.date.timeIntervalSinceReferenceDate)
                }
            } else if theme.isMajor && photo == theme.classicPosters.first {
                // The shared Major JPEGs retain the older X4 art. Keep iOS corrections even at rest.
                frame(at: nil)
            }
        }
        .onGeometryChange(for: Bool.self) { proxy in
            guard let viewport = proxy.bounds(of: .scrollView) else { return false }
            return viewport.intersects(CGRect(origin: .zero, size: proxy.size))
        } action: { inViewport = $0 }
        // Lazy stacks can detach an entire series before sending its final geometry change.
        .onAppear { attached = true }
        .onDisappear { attached = false }
        .clipped()
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }

    private func frame(at time: Double?) -> some View {
        Canvas { context, size in
            guard size.width > 0, size.height > 0 else { return }
            guard let photo else {
                if let time { paper(context, size: size, time: time) }
                return
            }
            context.clip(to: Path(CGRect(origin: .zero, size: size).insetBy(dx: size.width * 0.014,
                                                                          dy: size.height * 0.03)))
            var print = context
            print.scaleBy(x: size.width / 1440, y: size.height / 612)
            PosterFlags.draw(photo, in: print, time: time)
            if let time { PosterDetails(photo, context: print, time: time).draw() }
            guard let time else { return }
            if theme == .frost {
                let center = CGPoint(x: size.width * (0.45 + 0.09 * sin(time * 0.31)),
                                     y: size.height * 0.66)
                var wash = context
                wash.translateBy(x: center.x, y: center.y)
                wash.scaleBy(x: 3.5, y: 1)
                let tint = Color(red: 0.48, green: 0.75, blue: 1)
                glow(&wash, radius: size.height * 0.39, tint: tint.opacity(0.24 + 0.06 * cos(time * 0.55)))
            }
            switch theme {
            case .christmas, .frost, .heart, .clover, .augusta, .spooky, .harvest: break
            default: return
            }
            if theme == .spooky { bat(context, size: size, time: time) }

            let snow = theme == .christmas || theme == .frost
            let area = size.width * size.height
            let count = snow ? min(Self.seeds.count, Int(area / 610)) : min(15, Int(area / 4800))
            for seed in Self.seeds.prefix(count) {
                let phase = seed.phase
                let speed = 0.043 + 0.076 * seed.depth
                let y = (seed.y + time * speed).truncatingRemainder(dividingBy: 1)
                let sway = sin(time * (0.51 + seed.depth * 0.48) + phase)
                let x = seed.x + 0.033 * sway + 0.023 * sin(time * 0.36 + y * 2)
                var opacity = min(1, min(y, 1 - y) * 14)
                // Leave a quiet window around the lettering printed into the sky.
                let side = max(0.12 - x, x - 0.82)
                opacity *= min(1, max(0, max(side, y - 0.26) * 16))
                guard opacity > 0 else { continue }
                var mark = context
                mark.translateBy(x: x * size.width, y: y * size.height)
                mark.opacity = opacity * (0.52 + 0.46 * seed.depth)
                if snow {
                    let radius = (1 + 1.65 * seed.depth * seed.depth) * (theme == .frost ? 0.76 : 1)
                    mark.scaleBy(x: radius, y: radius)
                    mark.fill(Self.disc, with: Self.snow)
                } else {
                    mark.rotate(by: .radians(phase + sway * 1.15))
                    let scale = 3 + 2.6 * seed.depth
                    mark.scaleBy(x: scale * (0.72 + 0.27 * sin(phase + time)), y: scale)
                    drift(&mark, alternate: seed.phase > 3)
                }
            }
        } symbols: {
            if photo == nil && theme == .clover {
                Image(.luckyClover)
                    .resizable()
                    .frame(width: 20, height: 20)
                    .foregroundStyle(scheme == .dark ? Color.mint : Color(red: 0.02, green: 0.48, blue: 0.29))
                    .tag(ClubTheme.clover)
            }
        }
    }

    private func paper(_ context: GraphicsContext, size: CGSize, time: Double) {
        let winter = theme == .frost || theme == .christmas
        let lateral = theme == .theOpen || theme == .spooky
        let tumbles = switch theme {
        case .heart, .clover, .augusta, .club, .harvest: true
        default: false
        }
        let dark = scheme == .dark
        let count = min(Self.seeds.count, Int(size.width * size.height / (winter ? 3100 : 8700)))
        let clover = theme == .clover ? context.resolveSymbol(id: ClubTheme.clover) : nil
        let gold = dark ? Color(red: 1, green: 0.84, blue: 0.39) : Color(red: 0.84, green: 0.54, blue: 0.09)
        for (index, seed) in Self.seeds.prefix(count).enumerated() {
            let phase = seed.phase + 1.8
            let sway = sin(time * (0.51 + seed.depth * 0.48) + phase)
            let speed = 0.015 + 0.027 * seed.depth
            let x, y: Double
            if lateral {
                x = (seed.x + time * (speed + 0.018)).truncatingRemainder(dividingBy: 1) * size.width
                y = seed.y * size.height + sway * (theme == .theOpen ? 5 : 16)
            } else {
                // Favor the exposed margins without tying marks to scrolling card positions.
                let inset = 10 + 4 * sway
                if index.isMultiple(of: 4) {
                    x = index.isMultiple(of: 8) ? inset : size.width - inset
                } else {
                    x = size.width * seed.x + 12 * sway
                }
                let pace = theme == .pgaChampionship || theme == .summer ? speed * 0.22 : speed
                y = (seed.y + time * pace).truncatingRemainder(dividingBy: 1) * size.height
            }
            let edge = min(y, size.height - y, lateral ? min(x, size.width - x) : 32)
            guard edge > 0 else { continue }
            var mark = context
            mark.translateBy(x: x, y: y)
            mark.opacity = min(1, edge / 28) * (0.42 + 0.31 * seed.depth)
            let pulse = 0.5 + 0.5 * sin(phase + time * (1.1 + seed.depth))
            if winter && !index.isMultiple(of: theme == .frost ? 7 : 13) {
                let radius = (1 + 1.65 * seed.depth * seed.depth) * (theme == .frost ? 0.76 : 1)
                mark.scaleBy(x: radius, y: radius)
                mark.fill(Self.disc, with: dark ? Self.moonlitSnow : Self.snow)
                continue
            }
            let radius = 5 + 3 * seed.depth
            let alternate = seed.phase > .pi
            if tumbles {
                mark.rotate(by: .radians(phase + sway * 0.95))
                mark.scaleBy(x: radius * (0.85 + 0.14 * sin(time + phase)), y: radius)
            }
            switch theme {
            case .frost, .christmas, .pgaChampionship:
                let tint = theme == .frost ? (dark ? Color.cyan : .blue) : gold
                let r = radius * (0.42 + 0.65 * pulse)
                mark.opacity *= 0.32 + 0.68 * pulse
                glow(&mark, radius: r * 1.5, tint: tint.opacity(0.35))
                mark.scaleBy(x: r, y: r)
                mark.fill(theme == .christmas ? Self.star : Self.glint, with: .color(tint))
            case .heart:
                mark.fill(Self.petal, with: .color(alternate ? .pink : Color(red: 1, green: 0.42, blue: 0.5)))
            case .clover:
                if let clover {
                    mark.draw(clover, in: CGRect(x: -1.2, y: -1.2, width: 2.4, height: 2.4))
                }
            case .augusta:
                mark.fill(Self.blossom, with: .color(alternate ? .pink : Color(red: 0.95, green: 0.42, blue: 0.68)))
                mark.scaleBy(x: 0.11, y: 0.11)
                mark.fill(Self.disc, with: .color(.yellow))
            case .club:
                mark.fill(Self.laurel, with: .color(dark ? Color(red: 1, green: 0.72, blue: 0.4)
                                                         : Color(red: 0.61, green: 0.33, blue: 0.12)))
            case .harvest:
                drift(&mark, alternate: alternate)
            case .usOpen:
                let navy = dark ? Color(red: 0.41, green: 0.64, blue: 0.93) : Color(red: 0.09, green: 0.22, blue: 0.41)
                let tint = index % 3 == 0 ? navy : index % 3 == 1 ? .red : (dark ? .white : .gray)
                mark.rotate(by: .radians(0.28 * sway))
                mark.scaleBy(x: radius * 0.8, y: radius * 0.8)
                mark.fill(Self.star, with: .color(tint))
            case .theOpen, .summer:
                let breeze = theme == .theOpen
                let tint = breeze ? (dark ? Color.cyan : .teal) : (alternate ? .orange : .yellow)
                mark.opacity *= 0.4 + 0.6 * pulse
                mark.scaleBy(x: (breeze ? 1.25 : 0.5 + pulse) * radius / 7, y: 1)
                mark.stroke(breeze ? Self.breeze : Self.shimmer, with: .color(tint),
                            style: StrokeStyle(lineWidth: breeze ? 1.3 : 2, lineCap: .round))
            case .spooky:
                mark.scaleBy(x: radius / 6, y: 1.1 + 0.45 * sin(time * 4 + phase))
                mark.fill(Self.batSilhouette, with: .color(dark ? Color(red: 0.84, green: 0.59, blue: 1)
                                                              : Color(red: 0.25, green: 0.14, blue: 0.33)))
            case .warmHeritage, .monochrome: return
            }
        }
    }

    private static let glint = Path { path in
        path.addLines([CGPoint(x: 0, y: -1.2), CGPoint(x: 0.2, y: -0.2), CGPoint(x: 0.9, y: 0),
                       CGPoint(x: 0.2, y: 0.2), CGPoint(x: 0, y: 1.2), CGPoint(x: -0.2, y: 0.2),
                       CGPoint(x: -0.9, y: 0), CGPoint(x: -0.2, y: -0.2)])
        path.closeSubpath()
    }

    private static let star = Path { path in
        path.addLines((0..<10).map { i in
            let angle = Double(i) * .pi / 5
            let r = i.isMultiple(of: 2) ? 1.0 : 0.46
            return CGPoint(x: sin(angle) * r, y: -cos(angle) * r)
        })
        path.closeSubpath()
    }

    private static let blossom = Path { path in
        for i in 0..<5 {
            let angle = Double(i) * .pi * 0.4
            path.addEllipse(in: CGRect(x: 0.54 * sin(angle) - 0.47, y: 0.54 * cos(angle) - 0.47,
                                       width: 0.94, height: 0.94))
        }
        path.addEllipse(in: CGRect(x: 0.51, y: -0.04, width: 0.65, height: 0.65))
        path.addEllipse(in: CGRect(x: 0.88, y: -0.35, width: 0.5, height: 0.5))
    }

    private static let batSilhouette = Path { path in
        path.move(to: CGPoint(x: -8, y: -3))
        path.addQuadCurve(to: CGPoint(x: -1, y: -1), control: CGPoint(x: -4, y: -4))
        path.addLines([CGPoint(x: -1, y: -3), CGPoint(x: 0, y: -2),
                       CGPoint(x: 1, y: -3), CGPoint(x: 1, y: -1)])
        path.addQuadCurve(to: CGPoint(x: 8, y: -3), control: CGPoint(x: 4, y: -4))
        path.addLines([CGPoint(x: 6, y: 0), CGPoint(x: 4, y: 0), CGPoint(x: 3, y: 2),
                       CGPoint(x: 2, y: 1), CGPoint(x: 0, y: 4), CGPoint(x: -2, y: 1),
                       CGPoint(x: -3, y: 2), CGPoint(x: -4, y: 0), CGPoint(x: -6, y: 0)])
        path.closeSubpath()
    }

    private static let laurel = Path { path in
        path.addRect(CGRect(x: -0.055, y: -0.8, width: 0.11, height: 2))
        for i in 0..<3 {
            for side in [-1.0, 1.0] {
                let y = Double(i) * 0.53 - 0.32
                path.move(to: CGPoint(x: 0, y: y))
                path.addQuadCurve(to: CGPoint(x: side * 0.65, y: y - 0.64),
                                  control: CGPoint(x: side * 0.58, y: y))
                path.addQuadCurve(to: CGPoint(x: 0, y: y),
                                  control: CGPoint(x: 0, y: y - 0.64))
            }
        }
    }

    private static let breeze = Path { path in
        path.move(to: CGPoint(x: -21, y: 1))
        path.addCurve(to: CGPoint(x: 21, y: -2), control1: CGPoint(x: 0, y: 5), control2: CGPoint(x: 7, y: -7))
        path.move(to: CGPoint(x: -6, y: 5))
        path.addQuadCurve(to: CGPoint(x: 14, y: 1), control: CGPoint(x: 8, y: 0))
    }

    private static let shimmer = Path { path in
        path.move(to: CGPoint(x: -10, y: -2))
        path.addLine(to: CGPoint(x: 6, y: -2))
        path.move(to: CGPoint(x: 0, y: 2))
        path.addLine(to: CGPoint(x: 10, y: 2))
    }

    // Distribute across the width, then vary depth, height and sway once, not every frame.
    private struct Seed {
        let x, y, depth, phase: Double
    }

    private static let seeds: [Seed] = {
        var state: UInt32 = 31
        func sample() -> Double {
            state = state &* 1_664_525 &+ 1_013_904_223
            return Double(state) / Double(UInt32.max)
        }
        return (1...110).map { index in
            Seed(x: (Double(index) * 0.618034).truncatingRemainder(dividingBy: 1),
                 y: sample(), depth: sample(), phase: sample() * 2 * .pi)
        }
    }()

    private static let disc = Path(ellipseIn: CGRect(x: -2, y: -2, width: 4, height: 4))
    private static let snow = flake(shade: Color(red: 0.24, green: 0.47, blue: 0.64))
    private static let moonlitSnow = flake(shade: .white)

    private static func flake(shade: Color) -> GraphicsContext.Shading {
        .radialGradient(Gradient(stops: [
            .init(color: .white, location: 0),
            .init(color: .white.opacity(0.97), location: 0.29),
            .init(color: Color(red: 0.79, green: 0.88, blue: 0.97).opacity(0.76), location: 0.45),
            .init(color: shade.opacity(0.29), location: 0.61),
            .init(color: shade.opacity(0), location: 1)
        ]), center: .zero, startRadius: 0, endRadius: 2)
    }

    private func glow(_ context: inout GraphicsContext, radius: Double, tint: Color) {
        let disc = Path(ellipseIn: CGRect(x: -radius, y: -radius, width: 2 * radius, height: 2 * radius))
        context.fill(disc, with: .radialGradient(Gradient(colors: [tint, tint.opacity(0)]),
                                                 center: .zero, startRadius: 0, endRadius: radius))
    }

    private static let petal = Path { path in
        path.move(to: CGPoint(x: 0, y: 1))
        path.addCurve(to: CGPoint(x: 0, y: -0.8), control1: CGPoint(x: -1.5, y: 0.2),
                      control2: CGPoint(x: -0.8, y: -1.45))
        path.addCurve(to: CGPoint(x: 0, y: 1), control1: CGPoint(x: 0.7, y: -1.3),
                      control2: CGPoint(x: 1.2, y: 0.08))
    }

    private static let maple = Path { path in
        let side = [CGPoint(x: 0, y: -1.1), CGPoint(x: 0.28, y: -0.49), CGPoint(x: 0.51, y: -0.63),
                    CGPoint(x: 0.37, y: -0.04), CGPoint(x: 0.86, y: -0.4), CGPoint(x: 0.81, y: -0.12),
                    CGPoint(x: 1.1, y: -0.07), CGPoint(x: 0.53, y: 0.42), CGPoint(x: 0.63, y: 0.63),
                    CGPoint(x: 0.07, y: 0.56), CGPoint(x: 0.04, y: 1.1)]
        path.addLines(side + side.reversed().map { CGPoint(x: -$0.x, y: $0.y) })
        path.closeSubpath()
    }

    private func drift(_ context: inout GraphicsContext, alternate: Bool) {
        switch theme {
        case .heart, .augusta:
            let pink = theme == .heart ? Color(red: 0.88, green: 0.22, blue: 0.36)
                                       : Color(red: 1, green: 0.45, blue: 0.63)
            context.fill(Self.petal, with: .color(alternate ? pink : Color(red: 1, green: 0.81, blue: 0.85)))
        case .harvest:
            context.fill(Self.maple, with: .color(alternate ? .orange : Color(red: 0.81, green: 0.22, blue: 0.08)))
        case .clover, .spooky:
            let symbol = theme == .clover ? "suit.club.fill" : "leaf.fill"
            let tint = theme == .clover ? (alternate ? Color.mint : .green) : (alternate ? Color.orange : .red)
            var leaf = context.resolve(Image(systemName: symbol))
            leaf.shading = .color(tint)
            context.draw(leaf, in: CGRect(x: -1, y: -1, width: 2, height: 2))
        default: break
        }
    }

    private func bat(_ context: GraphicsContext, size: CGSize, time: Double) {
        let flight = time.truncatingRemainder(dividingBy: 22) / 6
        guard flight < 1 else { return }
        var mark = context
        mark.translateBy(x: size.width * flight, y: size.height * (0.39 + 0.06 * sin(flight * 10)))
        mark.opacity = min(0.78, min(flight, 1 - flight) * 6)
        mark.scaleBy(x: 1, y: 0.78 + 0.28 * sin(time * 8))
        mark.fill(Self.wings, with: .color(Color(red: 0.12, green: 0.08, blue: 0.18)))
    }

    private static let wings = Path { path in
        path.move(to: CGPoint(x: -7, y: -3))
        path.addQuadCurve(to: .zero, control: CGPoint(x: -3, y: -3))
        path.addQuadCurve(to: CGPoint(x: 7, y: -3), control: CGPoint(x: 3, y: -3))
        path.addLines([CGPoint(x: 5, y: 0), CGPoint(x: 3, y: 0), CGPoint(x: 0, y: 3),
                       CGPoint(x: -3, y: 0), CGPoint(x: -5, y: 0)])
        path.closeSubpath()
    }
}
