import ScorecardCore
import SwiftUI

struct PendulumTheatre: View {
    @Environment(\.clubPalette) private var palette
    @Binding var game: LivingBellwick
    let season: ClubTheme
    let running: Bool
    let started: Date
    let elapsed: Double
    let inspect: (BellwickMember) -> Void
    @State private var beat = 0
    @State private var wind = 0
    @State private var drift = 0
    @State private var preparedOnArrival = false

    var body: some View {
        let ground = game.layout(17)
        let practice = PuttScene(theme: palette.theme, season: season)
        TimelineView(.animation(minimumInterval: 1.0 / 24, paused: !running)) { tick in
            let seconds = running ? tick.date.timeIntervalSince(started) : elapsed
            let clock = !running && elapsed >= BellwickMapLife.interval
                ? [9.95, 19.5, 29.8, 37.9][beat] : Double(beat) * 10 + min(9.99, max(0, seconds))
            // Each golfer gets six seconds on the green before the wide shot resumes.
            let putting = (19..<25).contains(clock) || (32..<38).contains(clock)
            let time = clock < 25 ? min(clock, 19) : clock < 38 ? min(clock - 6, 26) : 26 + (clock - 38) * 2
            let golfer: BellwickMember = time < 20 ? .whippet : .hound
            let shot = preparedOnArrival && golfer == .whippet
                ? Pendulum.swing(route: .direct, carry: 150, wind: wind, grounds: ground, crosswind: drift)
                : Pendulum.practiceShot(for: golfer, grounds: ground, wind: wind, drift: drift)
            let frame = PendulumFrame(season: season, theme: palette.theme, practice: practice,
                                      ground: ground, time: time, golfer: golfer, shot: shot,
                                      visitsBunker: !preparedOnArrival)
            if putting {
                green(frame, seconds: clock < 25 ? clock - 19 : clock - 32)
            } else {
                wideShot(frame)
            }
        }
        .overlay(alignment: .bottom) {
            HStack(spacing: 10) {
                Image(decorative: "ClubOystercatcher").resizable().scaledToFit().frame(width: 26, height: 25)
                Text(verbatim: "17").font(palette.displayFont(.headline))
                Text("The Pendulum").font(palette.displayFont(.headline))
                Divider().frame(height: 16)
                Text("Par 3 · 150 yd").font(.caption.bold())
            }
            .foregroundStyle(palette.ink).padding(.vertical, 8).padding(.horizontal, 15)
            .background(palette.stock, in: Capsule()).shadow(radius: 3).padding(.bottom, 10)
            .allowsHitTesting(false)
        }
        .onChange(of: game.phase) { beat = (beat + 1) % 4 }
        .onChange(of: beat, initial: true) {
            if beat == 0 {
                wind = game.wind(in: season)
                drift = game.crosswind(in: season)
                preparedOnArrival = game.layout(17).raked
            }
        }
    }

    private func green(_ frame: PendulumFrame, seconds: Double) -> some View {
        var visit = Pendulum.Visit(shot: frame.shot)
        let putts = visit.finish(putting: game.resident(frame.golfer).putting)
        let progress = seconds / 6 * Double(putts.count)
        let index = min(Int(progress), putts.count - 1)
        let stroke = putts[index]
        let time = (progress - Double(index)) * PuttScene.duration
        return Button { inspect(frame.golfer) } label: {
            Canvas { context, size in frame.drawGreen(context, size: size, stroke: stroke, time: time) }
                .grayscale(palette.isMonochrome ? 1 : 0)
                .clipped()
                .overlay(alignment: .top) {
                    let feet = time < PuttScene.sunk ? stroke.distance : stroke.remaining
                    let label: LocalizedStringKey = feet == 0
                        ? "\(frame.golfer.rawValue) · Holed!" : "\(frame.golfer.rawValue) · \(feet) ft"
                    Text(label)
                        .font(.headline.monospacedDigit()).padding(10)
                        .background(palette.stock, in: Capsule()).padding(.top, 16)
                }
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
    }

    private func wideShot(_ frame: PendulumFrame) -> some View {
        GeometryReader { proxy in
            let view = PendulumFrame.viewport(proxy.size)
            ZStack(alignment: .top) {
                Canvas { context, size in frame.draw(context, size: size) }
                    .grayscale(palette.isMonochrome ? 1 : 0)
                    .accessibilityHidden(true)
                ForEach([BellwickMember.three, .hound, .whippet]) { member in
                    let p = frame.actor(member)
                    let size = max(44, view.a * p.height * 0.82)
                    Button { inspect(member) } label: {
                        Color.clear.frame(width: size, height: size).contentShape(Circle())
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel(Text(verbatim: member.rawValue))
                    .position(CGPoint(x: p.x, y: p.y - p.height * 0.48).applying(view))
                }
                if (9.2..<19).contains(frame.time) && frame.shot.bunker {
                    request(frame.ground).position(CGPoint(x: 600, y: 660).applying(view))
                } else if (20..<26).contains(frame.time) {
                    shoulder(frame.ground).position(CGPoint(x: 600, y: 636).applying(view))
                }
            }
            .clipped()
        }
    }

    private func request(_ ground: LivingBellwick.Grounds) -> some View {
        Button {
            game.prepare(17, rolled: ground.rolled, raked: true, pin: ground.pin)
        } label: {
            Label(ground.raked ? "Whippet · Only 6 ft left!" as LocalizedStringKey : "Whippet · Rake the crescent?",
                  systemImage: ground.raked ? "checkmark.circle.fill" : "bubble.left.fill")
                .font(.subheadline.bold()).padding(.horizontal, 14).frame(minHeight: 44)
                .foregroundStyle(palette.ink).background(palette.stock, in: RoundedRectangle(cornerRadius: 16))
                .shadow(color: .black.opacity(0.25), radius: 3, y: 3)
        }
        .buttonStyle(.plain).disabled(ground.raked)
        .sensoryFeedback(.success, trigger: ground.raked) { _, raked in running && raked }
    }

    private func shoulder(_ ground: LivingBellwick.Grounds) -> some View {
        Button {
            game.prepare(17, rolled: true, raked: ground.raked, pin: ground.pin)
        } label: {
            Label(ground.rolled ? "Hound · A lovely roll!" as LocalizedStringKey : "Hound · Roll the shoulder?",
                  systemImage: ground.rolled ? "checkmark.circle.fill" : "bubble.left.fill")
                .font(.subheadline.bold()).padding(.horizontal, 14).frame(minHeight: 44)
                .foregroundStyle(palette.ink).background(palette.stock, in: RoundedRectangle(cornerRadius: 16))
                .shadow(color: .black.opacity(0.25), radius: 3, y: 3)
        }
        .buttonStyle(.plain).disabled(ground.rolled)
    }
}

struct PendulumReplay: View {
    let season, theme: ClubTheme
    let ground: LivingBellwick.Grounds
    let golfer: BellwickMember
    let shot: Pendulum.Shot
    let remaining: Int
    let approach: Bool
    let putts: [Pendulum.Putt]
    let started: Date?
    static let flight = 4.6

    var body: some View {
        let practice = PuttScene(theme: theme, season: season)
        TimelineView(.animation(minimumInterval: 1.0 / 30, paused: started == nil)) { tick in
            let elapsed = started.map { max(0, tick.date.timeIntervalSince($0)) } ?? 0
            let greenTime = elapsed - (approach ? Self.flight : 0)
            let frame = PendulumFrame(season: season, theme: theme, practice: practice,
                                      ground: ground, time: 6.2 + elapsed, golfer: golfer, shot: shot, replay: true)
            Canvas { context, size in
                if started != nil && greenTime < 0 {
                    frame.draw(context, size: size)
                } else if putts.isEmpty {
                    frame.drawGreen(context, size: size, stroke: nil, time: 0, waitingDistance: remaining)
                } else {
                    let index = started == nil ? putts.count - 1 : min(Int(greenTime / PuttScene.duration), putts.count - 1)
                    let time = started == nil ? PuttScene.duration : greenTime - Double(index) * PuttScene.duration
                    frame.drawGreen(context, size: size, stroke: putts[index], time: time)
                }
            }
        }
        .aspectRatio(1.15, contentMode: .fit)
        .grayscale(theme == .monochrome ? 1 : 0)
        .clipShape(RoundedRectangle(cornerRadius: 12))
        .accessibilityHidden(true)
    }
}

private struct Actor {
    let x, y, height, stride: Double
}

private struct PendulumFrame {
    let season, theme: ClubTheme
    let practice: PuttScene
    let ground: LivingBellwick.Grounds
    let time: Double
    let golfer: BellwickMember
    let shot: Pendulum.Shot
    var visitsBunker = false
    var replay = false
    private let ink = Color(red: 0.046, green: 0.22, blue: 0.23)
    private let paper = Color(red: 1, green: 0.96, blue: 0.81)
    private var pin: CGPoint { CGPoint(x: 680, y: ground.pin == .back ? 420 : 460) }
    private var impact: Double { replay || golfer == .whippet ? 7.6 : 22 }

    // Keep both ends of the hole in the safe central strip, cropping only the side dunes.
    static func viewport(_ size: CGSize) -> CGAffineTransform {
        let scale = min(size.width / 780, size.height / 1140)
        return CGAffineTransform(translationX: size.width / 2, y: size.height / 2)
            .scaledBy(x: scale, y: scale).translatedBy(x: -600, y: -600)
    }

    private func ease(_ start: Double, _ end: Double) -> Double {
        let u = PuttScene.progress(time, start, end)
        return u * u * (3 - 2 * u)
    }

    private var cartX: Double { 328 - 1050 * (1 - ease(0, 3.1)) + 1580 * ease(27.4, 30) }

    func actor(_ member: BellwickMember) -> Actor {
        if member == .three { return Actor(x: 836, y: 866, height: 148, stride: 0) }
        let leader = member == .whippet
        let walk = ease(3.1, 5.7) - ease(24.7, 27.4)
        let approach = visitsBunker ? ease(12, 16.3) - ease(19.4, 24.7) : 0
        let turn = replay ? 0 : ease(16, 20.2)
        let returning = visitsBunker ? ease(19.4, 23.3) : turn
        let walkX = leader ? 573 + approach * 83 - 181 * returning : 404 + turn * 169
        let walkY = leader ? 896 - approach * 342 - (visitsBunker ? 0 : 132 * sin(turn * .pi)) : 882 + turn * 14
        let rideX = cartX + (leader ? 20 : -36)
        let stride = leader && visitsBunker ? approach : turn
        let step = (walk > 0 && walk < 1) || (stride > 0 && stride < 1)
        return Actor(x: rideX + (walkX - rideX) * walk, y: 979 + (walkY - 979) * walk,
                     height: 103 + walk * (69 - (leader ? 76 * approach : 0)),
                     stride: step ? sin(time * 16) : 0)
    }

    func draw(_ source: GraphicsContext, size: CGSize) {
        var context = source
        let view = Self.viewport(size)
        context.fill(Path(CGRect(origin: .zero, size: size)), with: .color(ink))
        context.concatenate(view)
        let bounds = CGRect(x: -600, y: 0, width: 2400, height: 1200)
        sky(&context, bounds: bounds)
        context.draw(Image("EstatePendulum" + EstateMap.landscape(season)), in: bounds)
        course(&context)
        let onTee = replay && golfer == .three
        let par = actor(.three)
        var practiceBox = context
        practiceBox.translateBy(x: onTee ? 651 : par.x, y: onTee ? 894 : par.y)
        let scale = onTee ? 0.15 : 0.124
        practiceBox.scaleBy(x: scale, y: scale)
        practiceBox.translateBy(x: -270, y: -1090)
        let cycle = onTee ? max(0, time - impact + PuttScene.impact) : time.truncatingRemainder(dividingBy: 5)
        practice.drawPar3(in: practiceBox, time: min(3, cycle))
        let roll = PuttScene.progress(cycle, 1.2, 2.5)
        if !onTee && cycle < 3.4 { ball(&context, CGPoint(x: 840 + 62 * roll, y: 866 - 12 * roll), radius: 5) }
        if !replay {
            for member in [BellwickMember.hound, .whippet] {
                player(&context, member: member, pose: actor(member))
            }
        } else if !onTee {
            player(&context, member: golfer, pose: Actor(x: 573, y: 896, height: 172, stride: 0))
        }
        context.draw(Image("ClubCart"), in: CGRect(x: cartX - 119, y: 882, width: 238, height: 166))
        shotFlight(&context)
    }

    func drawGreen(_ source: GraphicsContext, size: CGSize, stroke: Pendulum.Putt?, time: Double,
                   waitingDistance: Int = 0) {
        let holed = stroke?.remaining == 0
        // Compress long distances to keep the entire stroke in view, including a return putt.
        let feet = Double(stroke?.distance ?? waitingDistance)
        let reach = min(1, max(0.22, 4 * feet / (3 * (feet + 6))))
        let offset = (1300 - PuttScene.addressX) * (1 - reach)
        let zoom = holed ? PuttScene.progress(time, PuttScene.zoom, PuttScene.drop) : 0
        let push = zoom * zoom * (3 - 2 * zoom)
        let scale = min(size.width / 635, size.height / 520) * (1 + 0.42 * push)
        var context = source
        context.fill(Path(CGRect(origin: .zero, size: size)), with: .color(ink))
        context.translateBy(x: size.width / 2, y: size.height / 2)
        context.scaleBy(x: scale, y: scale)
        let focus = 514 + offset * 0.105
        context.translateBy(x: -(focus + (pin.x - focus) * push), y: -(pin.y - 98 + 54 * push))
        let bounds = CGRect(x: -600, y: 0, width: 2400, height: 1200)
        sky(&context, bounds: bounds)
        context.draw(Image("EstatePendulum" + EstateMap.landscape(season)), in: bounds)

        // Match the opening's putter face, ball and cup in its own drawing coordinates.
        context.translateBy(x: pin.x, y: pin.y)
        context.scaleBy(x: 0.21, y: 0.21)
        context.translateBy(x: -1300, y: -1100)
        var miss: CGPoint?
        if let stroke, !holed {
            let fraction = Double(stroke.roll) / Double(stroke.distance)
            let x = PuttScene.addressX + offset + (1300 - PuttScene.addressX - offset) * fraction
            miss = CGPoint(x: fraction > 1 ? min(1670, max(1410, x)) : min(1190, x), y: 1120)
        }
        practice.drawHole(in: context, time: time, rectangular: true, holed: holed)
        if golfer == .three {
            practice.drawPar3(in: context, time: time, miss: miss, offset: offset)
        } else {
            let pose = Actor(x: PuttScene.addressX + offset - 540, y: 1114, height: 930, stride: 0)
            player(&context, member: golfer, pose: pose, putting: time)
        }
        practice.drawBall(in: context, time: time, miss: miss, offset: offset)
    }

    private func sky(_ context: inout GraphicsContext, bounds: CGRect) {
        let sunset = Color(red: 1, green: 0.79, blue: 0.49)
        let gradient = Gradient(colors: [practice.sky, sunset, paper])
        context.fill(Path(bounds), with: .linearGradient(gradient, startPoint: .zero, endPoint: CGPoint(x: 0, y: 247)))
        context.fill(Path(ellipseIn: CGRect(x: 623, y: 59, width: 142, height: 142)), with: .color(paper))
        for i in 0..<6 {
            let x = Double(i * 238 - 190) + sin(time * .pi / 15 + Double(i)) * 26
            let y = 53 + Double(i * 39 % 98)
            var cloud = Path()
            cloud.move(to: CGPoint(x: x, y: y))
            cloud.addCurve(to: CGPoint(x: x + 143, y: y), control1: CGPoint(x: x + 81, y: y - 6),
                           control2: CGPoint(x: x + 85, y: y - 47))
            cloud.addLine(to: CGPoint(x: x + 205, y: y + 3))
            context.fill(cloud, with: .color(paper.opacity(0.69)))
        }
        let water = Gradient(colors: [Color(red: 0.27, green: 0.68, blue: 0.69), Color(red: 0, green: 0.39, blue: 0.46)])
        context.fill(Path(CGRect(x: -600, y: 207, width: 2400, height: 200)),
                     with: .linearGradient(water, startPoint: CGPoint(x: 0, y: 207), endPoint: CGPoint(x: 0, y: 388)))
        for i in 0..<84 {
            let x = 310 + Double(i * 117 % 538) + 12 * sin(time * .pi / 3 + Double(i))
            let y = 209.0 + Double(i * 31 % 134)
            let w = 14 + 11 * sin(time * .pi / 1.5 + Double(i))
            context.fill(Path(ellipseIn: CGRect(x: x, y: y, width: w, height: 2.4)), with: .color(paper.opacity(0.76)))
        }
        let x = 428 + (time / 30) * 430
        let y = 280 + 2 * sin(time * .pi)
        var sail = Path()
        sail.addLines([CGPoint(x: x, y: y), CGPoint(x: x + 21, y: y - 44), CGPoint(x: x + 21, y: y)])
        context.fill(sail, with: .color(paper))
        context.fill(Path(ellipseIn: CGRect(x: x - 6, y: y + 3, width: 43, height: 7)), with: .color(ink))
        for i in 0..<3 {
            let a = Double(i)
            let x = 500 + 47 * a + 55 * sin(time * .pi / 15)
            let y = 87 + 15 * cos(a * 4 + time * .pi / 5)
            let lift = 8 + 6 * sin(time * 2 * .pi + a)
            var wings = Path()
            wings.move(to: CGPoint(x: x - 18, y: y - lift))
            wings.addQuadCurve(to: CGPoint(x: x, y: y), control: CGPoint(x: x - 4, y: y - lift))
            wings.addQuadCurve(to: CGPoint(x: x + 18, y: y - lift), control: CGPoint(x: x + 5, y: y - lift))
            context.stroke(wings, with: .color(ink), lineWidth: 3)
        }
    }

    private func course(_ context: inout GraphicsContext) {
        let hole = CGRect(x: pin.x - 9, y: pin.y - 3, width: 18, height: 7)
        context.fill(Path(ellipseIn: hole), with: .color(ink))
        context.fill(Path(CGRect(x: pin.x - 2, y: pin.y - 119, width: 4, height: 119)), with: .color(ink))
        let flap = sin(time * .pi * 2)
        var cloth = Path()
        cloth.move(to: CGPoint(x: pin.x, y: pin.y - 119))
        cloth.addQuadCurve(to: CGPoint(x: pin.x + 48, y: pin.y - 119 - 4 * flap),
                           control: CGPoint(x: pin.x + 25, y: pin.y - 119 + 9 * flap))
        cloth.addLine(to: CGPoint(x: pin.x + 48, y: pin.y - 87 - 4 * flap))
        cloth.addQuadCurve(to: CGPoint(x: pin.x, y: pin.y - 87),
                           control: CGPoint(x: pin.x + 25, y: pin.y - 87 + 9 * flap))
        cloth.closeSubpath()
        context.fill(cloth, with: .color(practice.flag))
        context.stroke(cloth, with: .color(ink), lineWidth: 1.7)
        if ground.raked {
            for i in 0..<5 {
                let inset = Double(i) * 4
                var line = Path()
                line.move(to: CGPoint(x: 566, y: 574 - inset))
                line.addCurve(to: CGPoint(x: 818, y: 539 - inset / 3),
                              control1: CGPoint(x: 630, y: 509 - inset),
                              control2: CGPoint(x: 730, y: 543 - inset))
                context.stroke(line, with: .color(paper), lineWidth: 2.8)
            }
        } else {
            for i in 0..<12 {
                let x = 605 + Double(i * 47 % 152)
                let y = 542 - (x - 605) * 0.085 + 5 * cos(Double(i))
                context.fill(Path(ellipseIn: CGRect(x: x, y: y, width: 9, height: 4)), with: .color(.brown.opacity(0.52)))
            }
        }
        if ground.rolled {
            for i in 0..<6 {
                let x = 344 + Double(i * 12)
                var stripe = Path()
                stripe.move(to: CGPoint(x: x, y: 574))
                stripe.addQuadCurve(to: CGPoint(x: x + 56, y: 502), control: CGPoint(x: x - 5, y: 514))
                context.stroke(stripe, with: .color(paper.opacity(0.48)), lineWidth: 5)
            }
        }
        for x in [493.0, 745.0] {
            context.fill(Path(ellipseIn: CGRect(x: x - 23, y: 902, width: 36, height: 8)), with: .color(ink.opacity(0.35)))
            context.fill(Path(roundedRect: CGRect(x: x - 12, y: 889, width: 24, height: 16), cornerRadius: 5),
                         with: .color(ink))
            context.fill(Path(ellipseIn: CGRect(x: x - 12, y: 885, width: 24, height: 8)), with: .color(paper))
        }
    }

    private func player(_ context: inout GraphicsContext, member: BellwickMember, pose: Actor, putting: Double? = nil) {
        let playing = member == golfer && putting == nil
        let recovery = visitsBunker && member == .whippet && time > 14
        let strike = recovery ? 17 : impact
        let since = time - strike
        let landing = since - 1.6
        let reaction = playing && (0...1.8).contains(landing) ? sin(.pi * landing / 1.8) : 0
        let celebrating = !shot.bunker || ground.raked
        let jump = celebrating ? 22 * abs(sin(landing * 7)) * reaction : 0
        let swing = putting.map { -PuttScene.swing($0) * .pi / 180 } ?? (playing ? 1.25 * ease(strike - 1.3, strike - 0.3)
            - 1.25 * ease(strike - 0.3, strike) - 2.35 * ease(strike, strike + 0.44)
            + 2.35 * ease(strike + 0.9, strike + 1.55) : 0)
        let scale = pose.height / 600
        var puppet = context
        puppet.translateBy(x: pose.x, y: pose.y)
        puppet.scaleBy(x: scale, y: scale)
        puppet.fill(Path(ellipseIn: CGRect(x: -198, y: -17, width: 365, height: 40)), with: .color(ink.opacity(0.34)))
        puppet.translateBy(x: 0, y: -jump / scale - abs(pose.stride) * 19)
        puppet.rotate(by: .radians(0.035 * pose.stride - 0.073 * swing + (celebrating ? 0 : 0.19 * reaction)))
        let image = member.figure(in: theme)
        if member != .hound && member != .whippet {
            let figure = puppet.resolve(image)
            let unit = 600 / max(1, figure.size.width, figure.size.height)
            let w = figure.size.width * unit, h = figure.size.height * unit
            puppet.draw(figure, in: CGRect(x: -w / 2, y: -h, width: w, height: h))
            if putting == nil { return }
        } else {
            // Both caddies have a common 600-unit rig. Free the tool hand and move the shoes independently.
            let box = CGRect(x: 0, y: 0, width: 600, height: 600)
            var body = puppet
            body.scaleBy(x: -1, y: 1)
            body.translateBy(x: -289, y: -596)
            var upper = body
            upper.clip(to: Path(CGRect(x: 125, y: 0, width: 475, height: 481)), style: FillStyle(antialiased: false))
            upper.draw(image, in: box)
            for foot in [0, 1] {
                var leg = body
                let shift = pose.stride * (foot == 0 ? 1 : -1)
                leg.translateBy(x: 20 * shift, y: -max(0, shift) * 26)
                leg.clip(to: Path(CGRect(x: foot == 0 ? 151 : 289, y: 481, width: foot == 0 ? 138 : 141, height: 119)),
                         style: FillStyle(antialiased: false))
                leg.draw(image, in: box)
            }
        }
        let grip = CGPoint(x: 194 + swing * 30, y: -202 - abs(swing) * 37)
        var arm = Path()
        arm.move(to: CGPoint(x: 136, y: -217))
        arm.addLine(to: grip)
        puppet.stroke(arm, with: .color(ink), style: StrokeStyle(lineWidth: 42, lineCap: .round))
        var club = puppet
        club.translateBy(x: grip.x, y: grip.y)
        club.rotate(by: .radians(-0.49 - swing + pose.stride * 0.35))
        club.fill(Path(CGRect(x: -7, y: -49, width: 14, height: 272)), with: .color(ink))
        club.fill(Path(CGRect(x: -2, y: 20, width: 5, height: 188)), with: .color(paper))
        club.fill(Path(roundedRect: CGRect(x: -15, y: 205, width: 64, height: 29), cornerRadius: 10), with: .color(ink))
        let glove = Path(ellipseIn: CGRect(x: grip.x - 33, y: grip.y - 31, width: 66, height: 62))
        puppet.fill(glove, with: .color(.white))
        puppet.stroke(glove, with: .color(ink), lineWidth: 9)
        if reaction > 0 {
            let mark = Text(verbatim: celebrating ? "!" : "…").font(.system(size: 98, weight: .black, design: .rounded))
            puppet.draw(mark.foregroundColor(paper), at: CGPoint(x: 157, y: -604 - 25 * reaction))
        }
    }

    private func ball(_ context: inout GraphicsContext, _ p: CGPoint, radius: Double) {
        let shape = Path(ellipseIn: CGRect(x: p.x - radius, y: p.y - radius, width: radius * 2, height: radius * 2))
        context.fill(shape, with: .color(.white))
        context.stroke(shape, with: .color(ink), lineWidth: 1.8)
    }

    private func shotFlight(_ context: inout GraphicsContext) {
        if !replay && ((19..<20).contains(time) || time >= 26) { return }
        let t = time - impact
        let tee = CGPoint(x: 659, y: 894)
        let target = CGPoint(x: pin.x + Double(shot.lateral) * 8, y: pin.y - Double(shot.miss) * 4)
        let sand = CGPoint(x: 704, y: 534)
        let shoulder = CGPoint(x: 380, y: 552)
        let landing = shot.bunker ? sand : shot.route == .running ? shoulder : target
        let u = PuttScene.progress(t, 0, 1.6)
        func point(_ fraction: Double) -> CGPoint {
            let lift = (shot.route == .direct ? 277.0 : 109.0) * sin(.pi * fraction)
            return CGPoint(x: tee.x + (landing.x - tee.x) * fraction,
                           y: tee.y + (landing.y - tee.y) * fraction - lift)
        }
        var center = point(u)
        if t > 0 && u < 1 {
            var tail = Path()
            for i in 0...12 {
                let p = point(max(0, u - 0.14 + Double(i) * 0.14 / 12))
                if i == 0 { tail.move(to: p) } else { tail.addLine(to: p) }
            }
            context.stroke(tail, with: .color(.white.opacity(0.66)), style: StrokeStyle(lineWidth: 5, lineCap: .round))
        }
        if u == 1 && shot.route == .running {
            let roll = ease(impact + 1.6, impact + 3.1)
            center.x += (target.x - center.x) * roll
            center.y += (target.y - center.y) * roll - 65 * sin(roll * .pi)
        }
        if shot.bunker && u == 1 {
            let splash = min(1, (t - 1.6) * 1.7)
            for i in 0..<14 {
                let x = sand.x + Double(i - 7) * 7 * splash
                let y = sand.y - Double(24 + i * 13 % 49) * sin(splash * .pi)
                let d = 8 * (1 - splash)
                context.fill(Path(ellipseIn: CGRect(x: x, y: y, width: d, height: d)), with: .color(paper))
            }
            let recovery = replay ? ease(9.5, 10.7) : ease(17, 18.4)
            center.x += (target.x - center.x) * recovery
            center.y += (target.y - center.y) * recovery - 69 * sin(.pi * recovery)
        }
        ball(&context, center, radius: 10 - 3 * u)
    }
}
