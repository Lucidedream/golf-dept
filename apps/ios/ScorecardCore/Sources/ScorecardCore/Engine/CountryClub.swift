import Foundation

/// The illustrated estate is optional, not a course imported into the player's library.
public struct CountryClub: Sendable {
    public struct Hole: Decodable, Sendable {
        public let name, note: String
        public let par, yards, x, y: Int
    }

    public let holes: [Hole]
    public let course: GolfCourse

    public init?(data: Data) {
        guard let holes = try? JSONDecoder().decode([Hole].self, from: data),
              holes.count == 18, holes.allSatisfy({
                  (3...5).contains($0.par) && $0.yards > 0 &&
                  (0..<1000).contains($0.x) && (0..<1200).contains($0.y)
              }) else { return nil }
        self.holes = holes
        let out = holes.prefix(9)
        let back = holes.suffix(9)
        course = GolfCourse(name: "Golf Dept. Country Club", nines: [
            GolfCourseNine(name: "Out", par: out.map(\.par)),
            GolfCourseNine(name: "In", par: back.map(\.par))
        ], tees: [
            GolfCourseTee(name: "Club", hasYards: true, yards: [out.map(\.yards), back.map(\.yards)])
        ])
    }
}
