import Foundation

/// A hole drawn on a grid for Living Bellwick. It never becomes a scorecard course.
public struct HoleDesign: Codable, Equatable, Sendable {
    public static let columns = 9
    public static let rows = 16
    public static let yardsPerTile = 30

    public enum Tile: String, Codable, CaseIterable, Sendable {
        case rough, fairway, green, bunker, pond, pine, heather

        /// Dues to lay one tile. Returning a tile to rough costs one.
        public var cost: Int {
            switch self {
            case .rough, .fairway: 1
            case .green, .bunker, .pine, .heather: 3
            case .pond: 5
            }
        }

        var upkeep: Int {
            switch self {
            case .green: 2
            case .fairway, .bunker, .pond: 1
            case .rough, .pine, .heather: 0
            }
        }

        var scenery: Int {
            switch self {
            case .heather: 3
            case .pine, .pond: 2
            case .rough, .fairway, .green, .bunker: 0
            }
        }
    }

    public struct Spot: Codable, Hashable, Sendable {
        public let column: Int
        public let row: Int

        public init(_ column: Int, _ row: Int) {
            self.column = column
            self.row = row
        }

        public var center: Point { Point(x: Double(column) + 0.5, y: Double(row) + 0.5) }
        var inside: Bool { (0..<HoleDesign.columns).contains(column) && (0..<HoleDesign.rows).contains(row) }
        var neighbors: [Spot] {
            [Spot(column, row - 1), Spot(column + 1, row), Spot(column, row + 1), Spot(column - 1, row)].filter(\.inside)
        }
    }

    /// A position in tiles from the top left corner.
    public struct Point: Equatable, Sendable {
        public var x: Double
        public var y: Double

        public init(x: Double, y: Double) {
            self.x = x
            self.y = y
        }

        public func distance(to other: Point) -> Double { hypot(other.x - x, other.y - y) }
        public var spot: Spot { Spot(Int(x.rounded(.down)), Int(y.rounded(.down))) }
    }

    /// Features that work together, found from the layout alone.
    public enum Combo: String, CaseIterable, Sendable {
        case islandGreen, greatDune, pineAvenue, heatherDunes

        public var fee: Int { self == .islandGreen ? 3 : self == .heatherDunes ? 2 : 1 }
        public var scenery: Int {
            switch self {
            case .islandGreen: 15
            case .greatDune: 0
            case .pineAvenue: 10
            case .heatherDunes: 12
            }
        }
        public var difficulty: Int {
            switch self {
            case .islandGreen: 15
            case .greatDune: 12
            case .pineAvenue: 6
            case .heatherDunes: 0
            }
        }
    }

    private var tiles: [Tile]
    public private(set) var tee: Spot
    public private(set) var cup: Spot

    /// A plain par 4, so the first group has somewhere to play.
    public init() {
        tiles = Array(repeating: .rough, count: Self.columns * Self.rows)
        tee = Spot(4, 14)
        cup = Spot(4, 3)
        for row in 5...12 {
            for column in 3...5 { tiles[Self.index(Spot(column, row))] = .fairway }
        }
        for row in 2...4 {
            for column in 3...5 { tiles[Self.index(Spot(column, row))] = .green }
        }
    }

    private static func index(_ spot: Spot) -> Int { spot.row * columns + spot.column }

    public static var spots: [Spot] {
        (0..<rows).flatMap { row in (0..<columns).map { Spot($0, row) } }
    }

    public subscript(_ spot: Spot) -> Tile { spot.inside ? tiles[Self.index(spot)] : .rough }

    // MARK: Editing

    /// The tee and cup keep their ground. Move them before reshaping it.
    @discardableResult
    public mutating func paint(_ tile: Tile, at spot: Spot) -> Bool {
        guard spot.inside, spot != tee, self[spot] != tile, spot != cup else { return false }
        tiles[Self.index(spot)] = tile
        return true
    }

    @discardableResult
    public mutating func moveTee(to spot: Spot) -> Bool {
        guard spot.inside, spot != tee, [.rough, .fairway].contains(self[spot]),
              Self.length(from: spot, to: cup) >= Self.shortest else { return false }
        tee = spot
        return true
    }

    @discardableResult
    public mutating func moveCup(to spot: Spot) -> Bool {
        guard spot.inside, spot != cup, self[spot] == .green,
              Self.length(from: tee, to: spot) >= Self.shortest else { return false }
        cup = spot
        return true
    }

    static let moveCost = 4

    /// Only the difference is charged, so a plan can be changed freely before it is built.
    public func cost(from built: HoleDesign) -> Int {
        zip(tiles, built.tiles).reduce(0) { $0 + ($1.0 == $1.1 ? 0 : $1.0.cost) } +
            (tee == built.tee ? 0 : Self.moveCost) + (cup == built.cup ? 0 : Self.moveCost)
    }

    var valid: Bool {
        tiles.count == Self.columns * Self.rows && tee.inside && cup.inside && self[cup] == .green &&
            [.rough, .fairway].contains(self[tee]) && yards >= Self.shortest
    }

    // MARK: Rating

    private static let shortest = 90

    private static func length(from tee: Spot, to cup: Spot) -> Int {
        Int((tee.center.distance(to: cup.center) * Double(yardsPerTile)).rounded())
    }

    public var yards: Int { Self.length(from: tee, to: cup) }
    public var par: Int { yards <= 250 ? 3 : yards <= 420 ? 4 : 5 }

    public var scenery: Int {
        // Fifteen of a kind is a garden. More of the same adds nothing.
        let planted = Tile.allCases.reduce(0) { total, tile in
            total + min(15, tiles.filter { $0 == tile }.count) * tile.scenery
        }
        return min(100, planted + combos.reduce(0) { $0 + $1.scenery })
    }

    public var difficulty: Int {
        let hazards = Self.spots.reduce(0) { total, spot in
            let near = lineDistance(spot.center) <= 2
            return switch self[spot] {
            case .pond: total + (near ? 4 : 1)
            case .bunker: total + (near ? 3 : 1)
            case .pine: total + (near ? 2 : 0)
            default: total
            }
        }
        return min(100, yards / 30 + hazards + combos.reduce(0) { $0 + $1.difficulty })
    }

    /// What each visitor pays to play.
    public var fee: Int { 1 + (scenery + difficulty) / 30 + combos.reduce(0) { $0 + $1.fee } }

    /// Dues spent on mowing and raking each time a group plays.
    public var upkeep: Int { (tiles.reduce(0) { $0 + $1.upkeep } + 9) / 10 }

    /// Distance in tiles from the straight line every golfer aims along.
    private func lineDistance(_ point: Point) -> Double {
        let start = tee.center, end = cup.center
        let dx = end.x - start.x, dy = end.y - start.y
        let along = ((point.x - start.x) * dx + (point.y - start.y) * dy) / (dx * dx + dy * dy)
        let t = max(0, min(1, along))
        return point.distance(to: Point(x: start.x + dx * t, y: start.y + dy * t))
    }

    private func patch(from start: Spot) -> Set<Spot> {
        var found: Set<Spot> = [start], queue = [start]
        while let spot = queue.popLast() {
            for next in spot.neighbors where self[next] == self[start] && found.insert(next).inserted {
                queue.append(next)
            }
        }
        return found
    }

    public var combos: [Combo] { Combo.allCases.filter(has) }

    private func has(_ combo: Combo) -> Bool {
        switch combo {
        case .islandGreen:
            let green = patch(from: cup)
            return green.allSatisfy { $0.neighbors.allSatisfy { green.contains($0) || self[$0] == .pond } }
        case .greatDune:
            return Self.spots.contains { self[$0] == .bunker && patch(from: $0).count >= 4 }
        case .pineAvenue:
            let lined = (0..<Self.rows).filter { row in
                let pines = (0..<Self.columns).filter { self[Spot($0, row)] == .pine }
                return pines.contains { $0 < tee.column && tee.column - $0 <= 3 } &&
                    pines.contains { $0 > tee.column && $0 - tee.column <= 3 }
            }
            return lined.count >= 4
        case .heatherDunes:
            return Self.spots.filter { spot in
                self[spot] == .heather && spot.neighbors.contains { self[$0] == .bunker }
            }.count >= 3
        }
    }
}

// MARK: Play

extension HoleDesign {
    public struct Golfer: Equatable, Sendable {
        public let carry: Int
        public let control: Int
        public let putting: Int

        public init(carry: Int, control: Int, putting: Int) {
            self.carry = carry
            self.control = control
            self.putting = putting
        }

        var skill: Int { (carry + control + putting) / 3 }
    }

    public struct Stroke: Equatable, Sendable {
        public enum Kind: Equatable, Sendable { case shot, splash, putt }
        public let kind: Kind
        public let from: Point
        public let to: Point
        /// Where the ball finished. After a splash it is replayed from `from`.
        public let lie: Tile
    }

    /// One golfer's trip down the hole. The animation draws these strokes, so it cannot disagree with the score.
    public struct Visit: Equatable, Sendable {
        public let par: Int
        public internal(set) var strokes: [Stroke] = []
        public internal(set) var holed = false

        /// A splash costs the stroke and one more. Golfers pick up at double par.
        public var score: Int {
            let played = strokes.reduce(0) { $0 + ($1.kind == .splash ? 2 : 1) }
            return holed ? min(played, par * 2) : par * 2
        }
    }

    /// Everyone aims straight at the flag, so the ground on that line decides the hole.
    public func play(_ golfer: Golfer, seed: UInt64) -> Visit {
        var dice = Dice(state: seed)
        var visit = Visit(par: par)
        var ball = tee.center
        var splashes = 0
        while !visit.holed && visit.score(soFar: 1) <= par * 2 {
            let lie = self[ball.spot]
            let remaining = ball.distance(to: cup.center)
            if lie == .green {
                putt(from: ball, golfer: golfer, visit: &visit)
                break
            }
            let grip: Double = switch lie {
            case .bunker: 0.55
            case .pine: 0.6
            case .rough, .heather: ball == tee.center ? 1.0 : 0.85
            default: 1.0
            }
            let reach = Double(130 + golfer.carry) * grip / Double(Self.yardsPerTile)
            // After a splash, lay up a little shorter each time.
            let distance = min(reach, remaining) * pow(0.7, Double(splashes))
            let spread = distance * (0.6 - Double(golfer.control) * 0.004)
            let ux = (cup.center.x - ball.x) / remaining, uy = (cup.center.y - ball.y) / remaining
            let long = distance + dice.roll() * spread * 0.6, wide = dice.roll() * spread
            let landing = Point(x: min(Double(Self.columns) - 0.01, max(0, ball.x + ux * long - uy * wide)),
                                y: min(Double(Self.rows) - 0.01, max(0, ball.y + uy * long + ux * wide)))
            let ground = self[landing.spot]
            if ground == .pond {
                visit.strokes.append(Stroke(kind: .splash, from: ball, to: landing, lie: .pond))
                splashes += 1
            } else {
                visit.strokes.append(Stroke(kind: .shot, from: ball, to: landing, lie: ground))
                ball = landing
                splashes = 0
            }
        }
        return visit
    }

    private func putt(from ball: Point, golfer: Golfer, visit: inout Visit) {
        let feet = ball.distance(to: cup.center) * Double(Self.yardsPerTile) * 3
        let putts = feet <= Double(4 + golfer.putting / 8) ? 1 : feet <= Double(40 + golfer.putting) ? 2 : 3
        var from = ball
        for left in stride(from: putts - 1, through: 0, by: -1) {
            guard visit.score(soFar: 1) <= visit.par * 2 else { return }
            // Each miss leaves a tenth of the distance.
            let share = left == 0 ? 0 : 0.1
            let to = Point(x: cup.center.x + (from.x - cup.center.x) * share,
                           y: cup.center.y + (from.y - cup.center.y) * share)
            visit.strokes.append(Stroke(kind: .putt, from: from, to: to, lie: .green))
            from = to
        }
        visit.holed = true
    }

    /// 0...100. Beautiful holes please everyone; a hole far above a golfer's skill does not.
    public func enjoyment(of golfer: Golfer, visit: Visit) -> Int {
        let result = visit.score <= visit.par ? 15 : visit.score >= visit.par + 3 ? -15 : 0
        return max(0, min(100, 40 + scenery / 2 + result - max(0, difficulty - golfer.skill) / 2))
    }

    public static func hearts(for enjoyment: Int) -> Int {
        enjoyment >= 70 ? 3 : enjoyment >= 50 ? 2 : enjoyment >= 30 ? 1 : 0
    }

    // SplitMix64 keeps a shot the same on every device and in every test.
    private struct Dice {
        var state: UInt64

        private mutating func next() -> Double {
            state &+= 0x9E37_79B9_7F4A_7C15
            var z = state
            z = (z ^ (z >> 30)) &* 0xBF58_476D_1CE4_E5B9
            z = (z ^ (z >> 27)) &* 0x94D0_49BB_1331_11EB
            return Double((z ^ (z >> 31)) >> 11) / 9_007_199_254_740_992
        }

        /// -1...1, usually near the middle.
        mutating func roll() -> Double { next() + next() - 1 }
    }
}

private extension HoleDesign.Visit {
    /// Strokes counted so far plus some more, before the pick-up limit applies.
    func score(soFar extra: Int) -> Int {
        strokes.reduce(extra) { $0 + ($1.kind == .splash ? 2 : 1) }
    }
}
