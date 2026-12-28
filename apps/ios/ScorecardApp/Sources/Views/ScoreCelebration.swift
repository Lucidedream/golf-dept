import ScorecardCore
import SwiftUI

/// One projected scene, in 360 × 460 drawing units, shared by scoring, recap and finish.
struct ScoreCelebration: View {
    static let duration = 2.7
    @Environment(\.locale) private var locale
    @Environment(\.clubPalette) private var palette
    let score: ScoreReaction
    let time: Double

    private let cream = Color(hex: 0xFFF2CE)
    private let ink = Color(hex: 0x102F2B)

    var body: some View {
        let pose = Flight(score.character, time)
        GeometryReader { proxy in
            let fit = min(1.3, proxy.size.width / 360, proxy.size.height / 460)
            ZStack {
                Canvas { context, _ in
                    landscape(context, pose)
                    green(context, pose)
                    accents(context, pose)
                }
                actor(pose)
                caption
            }
            .frame(width: 360, height: 460)
            .scaleEffect(fit)
            .position(x: proxy.size.width / 2, y: proxy.size.height / 2)
            .background(ink.opacity(0.39))
            .grayscale(palette.isMonochrome ? 1 : 0)
            .opacity(ease(time, 0, 0.2) * (1 - ease(time, 2.32, Self.duration)))
        }
        .clipped()
    }

    @ViewBuilder
    private func actor(_ pose: Flight) -> some View {
        let figure = score.character.figure(in: palette.theme)
        let projected = ZStack {
            if score.character == .eagle || score.character == .birdie {
                Canvas { context, size in
                    context.translateBy(x: size.width / 2, y: size.height / 2)
                    for side in [-1.0, 1.0] {
                        wing(context, side: side, flap: pose.flap)
                    }
                }
                .frame(width: 360, height: 320)
            }
            figure.resizable().scaledToFit()
                .frame(width: score.character == .albatross ? 234 : 194, height: 194, alignment: .bottom)
                .shadow(color: ink.opacity(0.44), radius: 1, x: 4, y: 7)
        }
        .frame(width: 360, height: 194)
        .scaleEffect(x: 1 + pose.squash, y: 1 - pose.squash, anchor: .bottom)
        .rotation3DEffect(.degrees(pose.yaw), axis: (0, 1, 0), perspective: 0.38)
        .rotation3DEffect(.degrees(pose.pitch), axis: (1, 0, 0), perspective: 0.4)
        .rotationEffect(.degrees(pose.roll))
        .scaleEffect(pose.scale, anchor: .bottom)
        .position(x: 180 + pose.x, y: 203 + pose.y)
        if pose.burrows {
            projected.mask(alignment: .top) { Rectangle().frame(height: 305) }
        } else {
            projected
        }
    }

    private var caption: some View {
        let reveal = ease(time, 0.33, 0.65)
        let exit = ease(time, 2.15, 2.55)
        return VStack(spacing: 1) {
            Text(score.localizedTitle(locale: locale))
                .font(.system(size: 45, weight: .black, design: .serif).italic())
                .lineLimit(1).minimumScaleFactor(0.51)
                .frame(width: 290, height: 65)
                .foregroundStyle(cream)
                .shadow(color: ink, radius: 0, x: 2, y: 3)
                .background {
                    Ribbon().fill(palette.fairway)
                        .overlay { Ribbon().stroke(cream, lineWidth: 2) }
                        .frame(width: 334)
                }
            HStack(spacing: 8) {
                Text(score.playerName).lineLimit(1).truncationMode(.tail)
                Text("·")
                Text("Hole \(score.holeNumber) · \(score.gross) on par \(score.par)").fixedSize()
            }
            .font(.system(size: 15, weight: .bold, design: .serif).monospacedDigit())
            .foregroundStyle(ink)
            .padding(.horizontal, 12).padding(.vertical, 7)
            .frame(maxWidth: 282)
            .background(cream)
        }
        .compositingGroup()
        .shadow(color: ink.opacity(0.6), radius: 1, x: 3, y: 5)
        .rotation3DEffect(.degrees(58 * (1 - reveal) - 38 * exit), axis: (1, 0, 0), perspective: 0.28)
        .scaleEffect(0.78 + 0.22 * reveal + 0.035 * beat(time, 0.52, 0.32))
        .opacity(reveal * (1 - exit))
        .position(x: 180, y: 377 + 22 * (1 - reveal + exit))
    }

    private struct Ribbon: Shape {
        func path(in rect: CGRect) -> Path {
            var path = Path()
            path.addLines([.zero, CGPoint(x: rect.maxX, y: 0), CGPoint(x: rect.maxX - 13, y: rect.midY),
                           CGPoint(x: rect.maxX, y: rect.maxY), CGPoint(x: 0, y: rect.maxY),
                           CGPoint(x: 13, y: rect.midY)])
            path.closeSubpath()
            return path
        }
    }

    private func green(_ context: GraphicsContext, _ pose: Flight) {
        var g = context
        let open = ease(time, 0, 0.34) * (1 - ease(time, 2.12, 2.5))
        g.translateBy(x: 180, y: 302)
        g.scaleBy(x: open, y: open)
        let disc = Path(ellipseIn: CGRect(x: -121, y: -25, width: 242, height: 50))
        g.fill(disc.offsetBy(dx: 0, dy: 7), with: .color(ink))
        g.fill(disc, with: .color(Color(hex: 0xA8C275)))
        g.stroke(disc, with: .color(ink), lineWidth: 3)
        g.stroke(disc, with: .color(cream), lineWidth: 1)
        let height = min(1, abs(pose.y) / 130)
        let shadow = pose.burrows ? 82 : 61 - height * 28
        let offset = pose.burrows ? 0 : pose.x * 0.45
        g.fill(Path(ellipseIn: CGRect(x: offset - shadow, y: -8, width: shadow * 2, height: 16)),
               with: .color(ink.opacity(pose.burrows ? 1 : 0.48 - height * 0.34)))
    }

    // Spread the primary feathers in a fan. The downstroke folds the wing toward the viewer.
    private func wing(_ context: GraphicsContext, side: Double, flap: Double) {
        var wing = context
        let span = score.character == .birdie ? 0.74 : 1.0
        wing.translateBy(x: 20 * side, y: 6)
        wing.scaleBy(x: side * span * (1 - 0.16 * flap * flap), y: span)
        wing.rotate(by: .degrees(-16 - 36 * flap))
        for i in (0..<5).reversed() {
            var feather = wing
            feather.rotate(by: .degrees(Double(i) * (9 + flap * 2) - 6))
            let tip = 125 - Double(i) * 10
            var shape = Path()
            shape.move(to: .zero)
            shape.addQuadCurve(to: CGPoint(x: tip - 9, y: -24),
                               control: CGPoint(x: tip * 0.6, y: -5))
            shape.addCurve(to: CGPoint(x: 0, y: 18), control1: CGPoint(x: tip + 22, y: -39),
                           control2: CGPoint(x: tip - 4, y: 28))
            shape.closeSubpath()
            feather.fill(shape, with: .color(i == 4 ? palette.brass : cream))
            feather.stroke(shape, with: .color(ink), lineWidth: 3.3)
        }
    }

    private func landscape(_ context: GraphicsContext, _ pose: Flight) {
        var g = context
        let open = ease(time, 0, 0.45) * (1 - ease(time, 2.16, 2.6))
        g.translateBy(x: 180, y: 190)
        g.scaleBy(x: open, y: open)
        let sky = Path(ellipseIn: CGRect(x: -141, y: -183, width: 282, height: 324))
        g.fill(sky.offsetBy(dx: 3, dy: 6), with: .color(ink.opacity(0.65)))
        g.stroke(sky, with: .color(ink), lineWidth: 14)
        g.stroke(sky, with: .color(cream), lineWidth: 9)
        g.clip(to: sky)
        g.fill(sky, with: .color(Color(hex: 0xB7D2D1)))
        g.fill(sky, with: .color(palette.fairway.opacity(0.12)))
        let drift = -pose.x * 0.14
        g.fill(Path(ellipseIn: CGRect(x: -105 + drift, y: -118 + pose.y * 0.08, width: 87, height: 87)),
               with: .color(cream))
        for (i, color) in [palette.brass, palette.fairway, ink].enumerated() {
            let x = (i == 1 ? 86.0 : -108.0) + drift * Double(i + 1)
            let hill = Path(ellipseIn: CGRect(x: x - 217, y: 12 + Double(i) * 27, width: 434, height: 191))
            g.fill(hill, with: .color(color))
            g.stroke(hill, with: .color(ink), lineWidth: 2)
        }
        for (base, top) in [(-126.0, -25.0), (-108, -6), (89, -11), (106, -43), (123, -21)] {
            let x = base + drift * 2
            g.fill(Path(ellipseIn: CGRect(x: x - 8, y: top, width: 16, height: 46 - top)), with: .color(ink))
            g.fill(Path(CGRect(x: x - 1.5, y: 42, width: 3, height: 26)), with: .color(ink))
        }
    }

    private func accents(_ context: GraphicsContext, _ pose: Flight) {
        var g = context
        g.translateBy(x: 180 + pose.x, y: 203 + pose.y)
        switch score.character {
        case .albatross, .birdie, .eagle:
            let lift = min(1, max(0, -pose.y / 75)) * ease(time, 0.4, 0.66)
            for side in [-1.0, 1.0] {
                for i in 0..<3 {
                    var trail = Path()
                    let x = side * (86 + 10 * Double(i))
                    let length = lift * (54 - Double(i) * 13 + 100 * ease(time, 2, 2.42))
                    trail.move(to: CGPoint(x: x, y: 82))
                    trail.addQuadCurve(to: CGPoint(x: x * 0.86, y: 82 + length),
                                       control: CGPoint(x: x * 1.08, y: 82 + length * 0.4))
                    g.stroke(trail, with: .color(cream.opacity(lift)), style: StrokeStyle(lineWidth: 3, lineCap: .round))
                }
            }
        case .tripleBogey:
            for i in 0..<3 {
                let angle = time * 6 + Double(i) * 2.094
                let star = Text("★").font(.system(size: 21 + 5 * sin(angle))).foregroundColor(ink)
                g.draw(star, at: CGPoint(x: 77 * cos(angle), y: -119 + 15 * sin(angle)))
            }
        case .doublePar:
            for i in 0..<3 {
                let drift = (time * 0.79 + Double(i) / 3).truncatingRemainder(dividingBy: 1)
                var bubble = g
                bubble.opacity = sin(.pi * drift)
                let z = Text("Z").font(.system(size: 16 + 23 * drift, weight: .black, design: .rounded)).foregroundColor(ink)
                bubble.draw(z, at: CGPoint(x: -72 - 43 * drift, y: -58 - 102 * drift))
            }
        case .par, .bogey, .quadrupleBogey, .doubleBogey:
            break
        }
    }
}

private func ease(_ time: Double, _ start: Double, _ end: Double) -> Double {
    let t = min(1, max(0, (time - start) / (end - start)))
    return t * t * (3 - 2 * t)
}

private func beat(_ time: Double, _ start: Double, _ duration: Double) -> Double {
    sin(.pi * min(1, max(0, (time - start) / duration)))
}

private struct Flight {
    var x = 0.0, y = 0.0, scale = 1.0
    var pitch = 0.0, yaw = 0.0, roll = 0.0
    var flap = 0.0, squash = 0.0
    var burrows = false

    init(_ character: ScoreReaction.Character, _ time: Double) {
        let arrive = ease(time, 0.04, 0.48)
        let exit = ease(time, 2.03, 2.67)
        let bounce = beat(time, 0.46, 0.38)
        let spin = 1 - arrive
        scale = 0.18 + 0.82 * arrive + 0.09 * bounce
        yaw = -66 * spin
        pitch = -28 * spin
        switch character {
        case .eagle:
            let stroke = (time - 0.5) * 4 * Double.pi
            flap = cos(stroke)
            let launch = ease(time, 0.5, 0.84)
            let bank = sin((time - 0.5) * 4) * launch
            x = 63 * spin - 12 * bank - 12 * exit
            y = -44 * spin - 67 * launch + 10 * sin(stroke) * launch - 510 * exit
            yaw += 19 * bank + 26 * exit
            pitch += 7 * flap - 14 * exit
            roll = -8 * bank - 12 * exit
            squash = 0.1 * beat(time, 0.32, 0.2)
            scale += 0.12 * launch + 0.16 * exit
        case .albatross:
            x = -146 * spin + 31 * cos(time * 3) + 325 * exit
            y = -58 + 32 * sin(time * 3) - 230 * exit
            roll = 14 * cos(time * 3)
            yaw += 34 * sin(time * 3)
            pitch += 12 * sin(time * 6)
            scale += 0.09 * beat(time, 0.66, 1.4)
        case .birdie:
            flap = sin(time * 28) * (1 - ease(time, 1.46, 1.65)) + ease(time, 1.94, 2.1)
            let hop = beat(time, 0.52, 0.52) + 0.72 * beat(time, 1.04, 0.43)
            x = -65 * spin + 23 * hop + 65 * exit
            y = -90 * hop - 12 * bounce - 415 * exit
            roll = 13 * hop + 12 * exit
            yaw += 21 * sin(time * 6)
            squash = 0.09 * (beat(time, 0.96, 0.16) + beat(time, 1.39, 0.16))
        case .par:
            let jump = beat(time, 0.62, 0.8)
            y = -80 * jump
            yaw += 360 * ease(time, 0.64, 1.37)
            squash = 0.13 * (beat(time, 0.42, 0.21) + beat(time, 1.4, 0.23))
            scale *= 1 - exit
        case .bogey:
            burrows = true
            y = 206 * spin + 56 * beat(time, 0.75, 0.62) + 212 * exit
            yaw += 24 * sin(time * 7)
            roll = 6 * sin(time * 6)
        case .quadrupleBogey:
            burrows = true
            let sink = ease(time, 0.82, 1.36)
            y = 206 * spin + 116 * sink - 36 * beat(time, 1.55, 0.53) + 212 * exit
            roll = -12 * sink + 15 * beat(time, 1.53, 0.55)
        case .doubleBogey:
            let skip = bounce + 0.6 * beat(time, 0.84, 0.3)
            x = -104 * spin - 28 + 56 * ease(time, 0.48, 1.14) + 236 * exit
            y = -95 * spin - 58 * skip - 70 * beat(time, 2.03, 0.64)
            roll = 17 * skip - 10 * beat(time, 1.14, 0.45)
            squash = 0.1 * (beat(time, 0.77, 0.14) + beat(time, 1.06, 0.16))
        case .tripleBogey:
            let stagger = sin(time * 12)
            x = 86 * spin + 14 * stagger - 275 * exit
            y = -126 * spin - 30 * bounce
            roll = 13 * stagger - 42 * exit
            yaw += 30 * stagger
            squash = 0.14 * beat(time, 0.35, 0.24)
        case .doublePar:
            let nod = (1 - cos(6 * time)) / 2
            x = -104 * spin
            y = -26 * bounce + 160 * exit
            roll = -13 * nod
            pitch += 16 * nod
            squash = 0.14 * nod
            scale *= 1 - exit
        }
    }
}
