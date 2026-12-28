import ImageIO
import SwiftUI
import UniformTypeIdentifiers

/// Render the production Canvas with catalog sources, without installing an iOS app.
@main
struct RenderBellwick {
    @MainActor
    static func main() throws {
        let catalog = URL(filePath: CommandLine.arguments[1])
        let output = URL(filePath: CommandLine.arguments[2])
        func image(_ name: String) throws -> Image {
            let url = catalog.appending(path: "\(name).imageset/\(name).png")
            guard let source = CGImageSourceCreateWithURL(url as CFURL, nil),
                  let cg = CGImageSourceCreateImageAtIndex(source, 0, nil) else {
                throw CocoaError(.fileReadCorruptFile)
            }
            return Image(decorative: cg, scale: 1)
        }

        let samples = Int(CommandLine.arguments[3]) ?? 1
        for name in CommandLine.arguments.dropFirst(4) {
            let sky = try image("BellwickSky" + name)
            let land = try image("BellwickLand" + name)
            for frame in 0..<samples {
                let time = 8 * Double(frame) / Double(samples)
                let view = BellwickTerrace(artwork: name, sky: sky, land: land, time: time)
                    .frame(width: 900, height: 350)
                let url = output.appending(path: "\(name)-\(frame).png")
                guard let result = ImageRenderer(content: view).cgImage,
                      let dest = CGImageDestinationCreateWithURL(url as CFURL, UTType.png.identifier as CFString, 1, nil)
                else { throw CocoaError(.fileWriteUnknown) }
                CGImageDestinationAddImage(dest, result, nil)
                guard CGImageDestinationFinalize(dest) else { throw CocoaError(.fileWriteUnknown) }
            }
        }
    }
}
