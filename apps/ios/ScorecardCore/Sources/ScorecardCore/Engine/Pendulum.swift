import Foundation

public enum Pendulum {
    public enum Route: CaseIterable, Sendable {
        case running, direct

        public var target: Int { self == .running ? 128 : 150 }
    }

    public struct Shot: Equatable, Sendable {
        public let route: Route
        public let yards: Int
        public let bunker: Bool
        public let miss: Int
        public let lateral: Int
        public var feet: Int { max(1, Int((hypot(Double(miss), Double(lateral)) * 3).rounded())) }
    }

    public static func preferredRoute(for member: BellwickMember, wind: Int) -> Route {
        if member == .hound { return .running }
        if member == .whippet { return .direct }
        return wind < 0 ? .running : .direct
    }

    /// Whippet tries to skim the lip in practice. A tended bunker changes the recovery,
    /// not whether the tee shot cleared it.
    public static func practiceShot(for member: BellwickMember, grounds: LivingBellwick.Grounds,
                                    wind: Int, drift: Int) -> Shot {
        let route = preferredRoute(for: member, wind: wind)
        let carry = route == .running ? 128 - wind / 2 : 138 - wind
        return swing(route: route, carry: carry, wind: wind, grounds: grounds,
                     aim: -drift / 2, crosswind: drift)
    }

    // The low running line feels half the breeze. A prepared shoulder feeds the ball another four yards.
    public static func swing(route: Route, carry: Int, wind: Int, grounds: LivingBellwick.Grounds,
                             aim: Int = 0, crosswind: Int = 0) -> Shot {
        let breeze = max(-9, min(wind, 9))
        let yards = min(165, max(110, carry)) + (route == .running ? breeze / 2 : breeze)
        let pin = grounds.pin == .back ? 158 : 150
        let bunker = route == .direct && yards < 141
        let finish = switch route {
        case .running: yards + (grounds.rolled ? 22 : 18)
        case .direct: bunker ? pin - (grounds.raked ? 2 : 6) : yards
        }
        let lateral = max(-8, min(aim, 8)) + max(-8, min(crosswind, 8))
        return Shot(route: route, yards: yards, bunker: bunker, miss: finish - pin, lateral: bunker ? 0 : lateral)
    }

    public struct Putt: Equatable, Sendable {
        public let distance: Int
        public let roll: Int
        public var remaining: Int {
            let gap = abs(distance - roll)
            return gap <= 1 ? 0 : gap
        }
    }

    public struct Visit: Equatable, Sendable {
        public let shot: Shot
        public private(set) var remaining: Int
        public private(set) var strokes: Int
        public var finished: Bool { remaining == 0 }

        public init(shot: Shot) {
            self.shot = shot
            remaining = shot.feet
            // A bunker landing includes the recovery onto the green.
            strokes = shot.bunker ? 2 : 1
        }

        @discardableResult
        public mutating func putt(feet: Int) -> Putt? {
            guard !finished, feet > 0 else { return nil }
            let stroke = Putt(distance: remaining, roll: min(feet, remaining + 15))
            remaining = stroke.remaining
            strokes += 1
            return stroke
        }

        @discardableResult
        public mutating func finish(putting: Int) -> [Putt] {
            var putts: [Putt] = []
            if remaining > max(3, putting / 7), let lag = putt(feet: remaining - 3) { putts.append(lag) }
            if let last = putt(feet: remaining) { putts.append(last) }
            return putts
        }
    }
}
