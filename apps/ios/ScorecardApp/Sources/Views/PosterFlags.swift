import ScorecardCore
import SwiftUI
import UIKit

@MainActor
enum PosterFlags {
    private struct Atlas: Decodable {
        let outlines: [String: [CGPoint]]
        let posters: [String: [Placement]]
    }

    private struct Placement: Decodable {
        let style: String
        let x, y, width: Double
        let ink: Int
        // Only the Par family cloth has an outline.
        let line: Double?
        let lineInk: Int?
        let origin: CGPoint
        let crop: CGRect
    }

    @MainActor private struct Flag {
        let placement: Placement
        let ground: Image
        let ink: Color
        let line: Color?
        let outline: [CGPoint]

        init?(_ placement: Placement, atlas: CGImage, outlines: [String: [CGPoint]]) {
            guard let patch = atlas.cropping(to: placement.crop), let points = outlines[placement.style] else { return nil }
            self.placement = placement
            outline = points
            ground = Image(decorative: patch, scale: 1)
            ink = Self.color(placement.ink)
            line = placement.lineInk.map(Self.color)
        }

        private static func color(_ rgb: Int) -> Color {
            Color(red: Double(rgb >> 16) / 255, green: Double(rgb >> 8 & 255) / 255,
                  blue: Double(rgb & 255) / 255)
        }

        func draw(in context: GraphicsContext, time: Double?) {
            var cloth = context
            let p = placement
            cloth.draw(ground, in: CGRect(origin: p.origin, size: p.crop.size))
            cloth.translateBy(x: p.x, y: p.y)
            cloth.scaleBy(x: p.style == "tent" ? p.width : -p.width, y: p.width)
            guard let time else {
                var still = Path()
                still.addLines(outline)
                cloth.fill(still, with: .color(ink))
                return
            }

            // A travelling fold grows away from the seam; both hoist vertices stay at x == 0.
            let gust = sin(time * 1.1 + p.x * 0.02)
            let phase = time * 4.2 + 0.65 * gust + p.x * 0.013
            let amplitude = 0.145 + 0.03 * gust
            var edge = Path()
            for (i, point) in outline.enumerated() {
                let u = point.x
                let wave = phase - 5.3 * u
                let lift = amplitude * u * (sin(wave) + 0.13 * sin(2 * wave + point.y))
                let v = CGPoint(x: u - 0.03 * u * u * (1 + cos(wave)), y: point.y + lift)
                if i == 0 { edge.move(to: v) } else { edge.addLine(to: v) }
            }
            edge.closeSubpath()
            cloth.fill(edge, with: .color(ink))
            let folds = (0...8).map { i -> Color in
                let light = cos(phase - 5.3 * Double(i) / 8)
                return light > 0 ? .white.opacity(0.18 * light) : .black.opacity(-0.22 * light)
            }
            cloth.fill(edge, with: .linearGradient(Gradient(colors: folds), startPoint: .zero, endPoint: CGPoint(x: 1, y: 0)))
            if let line, let width = p.line {
                cloth.stroke(edge, with: .color(line),
                             style: StrokeStyle(lineWidth: width / p.width, lineCap: .round, lineJoin: .round))
            }
        }
    }

    private static let flags = load("").merging(load(ClubTheme.parPrefix)) { classic, _ in classic }

    private static func load(_ prefix: String) -> [String: [Flag]] {
        guard let atlas = UIImage(named: prefix + "FlagGround")?.cgImage,
              let data = NSDataAsset(name: prefix + "FlagPositions")?.data,
              let entries = try? JSONDecoder().decode(Atlas.self, from: data) else { return [:] }
        return entries.posters.mapValues { placements in
            placements.compactMap { Flag($0, atlas: atlas, outlines: entries.outlines) }
        }
    }

    static func draw(_ name: String, in context: GraphicsContext, time: Double?) {
        if name == "LinksPoster" {
            context.draw(Image("LinksClubhouse"), in: CGRect(x: 800, y: 100, width: 590, height: 216))
        }
        for flag in flags[name] ?? [] { flag.draw(in: context, time: time) }
    }
}
