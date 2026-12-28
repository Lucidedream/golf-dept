/// Only a real background transition starts the return timer. Inactive
/// interruptions leave both the timer and any current playback alone.
public enum OpeningPolicy: Equatable, Sendable {
    case launch, playing, fading, finished
    case away(ContinuousClock.Instant)

    public mutating func enterBackground(at now: ContinuousClock.Instant = .now) {
        switch self {
        case .launch, .away: break
        case .playing, .fading, .finished: self = .away(now)
        }
    }

    public mutating func activate(hasRound: Bool, at now: ContinuousClock.Instant = .now) {
        switch self {
        case .launch:
            self = hasRound ? .finished : .playing
        case .away(let since):
            self = !hasRound && since.duration(to: now) >= .seconds(300) ? .playing : .finished
        case .playing, .fading, .finished:
            break
        }
    }
}
