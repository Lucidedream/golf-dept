import Foundation

/// The preview and the isolated request share the same rounded, bounded values.
public struct SwingVideoFeedback: Equatable, Sendable {
    public let backswingSeconds: String
    public let downswingSeconds: String
    public let tempo: String
    public let context: String

    public init?(timing: SwingVideoTiming, caddie: Caddie) {
        // Reject unusable measurements rather than silently clamping them for coaching.
        guard (0.001...60).contains(timing.backswing),
              (0.001...60).contains(timing.downswing),
              (0.01...100).contains(timing.ratio) else { return nil }
        let locale = Locale(identifier: "en_US_POSIX")
        backswingSeconds = String(format: "%.3f", locale: locale, timing.backswing)
        downswingSeconds = String(format: "%.3f", locale: locale, timing.downswing)
        tempo = String(format: "%.2f:1", locale: locale, timing.ratio)
        context = CaddiePersonality.profile(caddie).contextHeader
    }

    public var message: ParChatService.Message {
        .init(role: "user", content: """
        Give brief golf tempo coaching in English only, with one rhythm drill. Use only these estimated playback timings; marking error or retiming may distort them. You have not seen the clip. Never claim to have seen it or infer positions, mechanics, ball flight or results.
        Backswing: \(backswingSeconds) s
        Downswing: \(downswingSeconds) s
        Backswing:downswing: \(tempo)
        """)
    }

    public func send(using service: ParChatService, session: URLSession,
                     authorized: @escaping @MainActor @Sendable () -> Bool,
                     onPartial: @escaping @MainActor @Sendable (String) -> Void) async -> String? {
        await service.reply(messages: [message], context: context, session: session,
                            authorized: authorized, onPartial: onPartial)
    }
}
