import Foundation

/// The illustrated estate is optional, not a course imported into the player's library.
public struct CountryClub: Sendable {
    static let courseName = "Bellwick Golf Club"
    public static let mapWidth = 1260
    public static let mapHeight = 1510

    public struct Carry: Decodable, Sendable {
        public let title: String
        public let yards: Int
    }

    public struct Green: Decodable, Sendable {
        public let width, depth, pinIn: Int
    }

    public struct Hole: Decodable, Sendable {
        public let name, note: String
        public let par, yards, x, y, pinX, pinY: Int
        public let green: Green
        public let carries: [Carry]
    }

    public let holes: [Hole]
    public let course: GolfCourse

    public init?(data: Data) {
        guard let holes = try? JSONDecoder().decode([Hole].self, from: data),
              holes.count == 18, holes.allSatisfy({
                  (3...5).contains($0.par) && $0.yards > 0 &&
                  (0..<Self.mapWidth).contains($0.x) && (0..<Self.mapHeight).contains($0.y) &&
                  (0..<Self.mapWidth).contains($0.pinX) && (0..<Self.mapHeight).contains($0.pinY) &&
                  !$0.carries.isEmpty
              }) else { return nil }
        self.holes = holes
        let out = holes.prefix(9)
        let back = holes.suffix(9)
        course = GolfCourse(name: Self.courseName, nines: [
            GolfCourseNine(name: "Out", par: out.map(\.par)),
            GolfCourseNine(name: "In", par: back.map(\.par))
        ], tees: [
            GolfCourseTee(name: "Club", hasYards: true, yards: [out.map(\.yards), back.map(\.yards)])
        ])
    }
}
