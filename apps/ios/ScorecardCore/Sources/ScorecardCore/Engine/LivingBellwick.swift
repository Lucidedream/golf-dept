import Foundation

public enum BellwickMember: String, CaseIterable, Codable, Sendable, Identifiable {
    case par = "Par", hound = "Hound", whippet = "Whippet"
    case three = "Par 3", four = "Par 4", five = "Par 5"
    case albatross = "Albatross", eagle = "Eagle", birdie = "Birdie", bogey = "Bogey"
    case doubleBogey = "Double Bogey", tripleBogey = "Triple Bogey"
    case quadrupleBogey = "Quadruple Bogey", doublePar = "Double Par"

    public var id: Self { self }
    public var hole: Int {
        switch self {
        case .par: 18
        case .hound: 9
        case .whippet: 6
        case .three: 17
        case .four: 1
        case .five: 2
        case .albatross: 15
        case .eagle: 3
        case .birdie: 7
        case .bogey: 5
        case .doubleBogey: 11
        case .tripleBogey: 4
        case .quadrupleBogey: 13
        case .doublePar: 12
        }
    }
}

public struct LivingBellwick: Codable, Equatable, Sendable {
    public enum Emblem: String, Codable, CaseIterable, Sendable {
        case bird = "ClubOystercatcher", crest = "ClubCrest", clock = "Clock345"
    }

    public struct Identity: Codable, Equatable, Sendable {
        public var name = CountryClub.courseName
        public var motto = ""
        public var emblem = Emblem.bird
    }

    public enum Phase: Int, Codable, CaseIterable, Sendable {
        case walk, tee, green, practice, tea, lastCart

        public var clock: String {
            switch self {
            case .walk: "9:00"
            case .tee: "10:15"
            case .green: "11:30"
            case .practice: "1:00"
            case .tea: "2:30"
            case .lastCart: "3:45"
            }
        }
    }

    public enum Feature: String, Codable, CaseIterable, Sendable {
        case pines, heather, bench, bell
        public var planting: Bool { self == .pines || self == .heather }
    }

    public enum Pin: String, Codable, CaseIterable, Sendable { case front, back }

    public struct Grounds: Equatable, Codable, Sendable {
        public fileprivate(set) var planting: Feature?
        public fileprivate(set) var furnishing: Feature?
        public var rolled = false
        public var raked = false
        public var pin = Pin.front

        public var paired: Bool {
            (planting == .pines && furnishing == .bench) || (planting == .heather && furnishing == .bell)
        }
        public var charm: Int {
            (planting == nil ? 0 : 2) + (furnishing == nil ? 0 : 1) + (paired ? 3 : 0)
        }
        public var challenge: Int { 3 + (pin == .back ? 2 : 0) - (rolled ? 1 : 0) - (raked ? 1 : 0) }
        public var dues: Int { 2 + charm + challenge }
        public func has(_ feature: Feature) -> Bool { planting == feature || furnishing == feature }
    }

    public struct Resident: Codable, Equatable, Sendable {
        public let member: BellwickMember
        public fileprivate(set) var carry: Int
        public fileprivate(set) var control: Int
        public fileprivate(set) var putting: Int
        public fileprivate(set) var satisfaction = 20
        public fileprivate(set) var standing = 0
        public fileprivate(set) var inForm = false

        fileprivate init(_ member: BellwickMember) {
            self.member = member
            carry = member == .whippet ? 84 : 48 + member.hole % 6 * 4
            control = member == .hound ? 85 : 51 + member.hole % 5 * 5
            putting = 48 + member.hole % 7 * 4
        }

        public var wish: Feature? {
            guard standing < 3, satisfaction >= [30, 70, 100][standing] else { return nil }
            return Feature.allCases[(member.hole + standing) % Feature.allCases.count]
        }

        fileprivate mutating func enjoy(_ amount: Int) {
            satisfaction = min(100, satisfaction + amount)
        }
    }

    public enum Room: String, CaseIterable, Codable, Sendable { case lounge, puttingGreen }
    public enum Upgrade: Sendable { case quality, capacity }

    public struct Facility: Equatable, Codable, Sendable {
        public fileprivate(set) var quality = 1
        public fileprivate(set) var capacity = 2
        public fileprivate(set) var visits = 0
    }

    public struct Ledger: Codable, Equatable, Sendable {
        public fileprivate(set) var dues = 36
        public fileprivate(set) var goodwill = 8
        public fileprivate(set) var grounds = 8
    }

    /// The hole on the drawing board, the one in play and the last day a group visited.
    public struct Workshop: Codable, Equatable, Sendable {
        public fileprivate(set) var plan = HoleDesign()
        public fileprivate(set) var built = HoleDesign()
        public fileprivate(set) var hosted = 0

        public var cost: Int { plan.cost(from: built) }
    }

    /// How a group's day on the designed hole went.
    public struct Outing: Equatable, Sendable {
        public struct Guest: Equatable, Sendable, Identifiable {
            public let member: BellwickMember
            public let visit: HoleDesign.Visit
            public let enjoyment: Int
            public var hearts: Int { HoleDesign.hearts(for: enjoyment) }
            public var id: BellwickMember { member }
        }

        public let guests: [Guest]
        /// Guests who leave without a heart get their money back.
        public var fees: Int { guests.filter { $0.hearts > 0 }.count * fee }
        public let fee: Int
        public let upkeep: Int
        public var goodwill: Int { guests.reduce(0) { $0 + $1.hearts } }
    }

    public private(set) var identity = Identity()
    public private(set) var day = 1
    public private(set) var phase = Phase.walk
    public private(set) var ledger = Ledger()
    private var residents = BellwickMember.allCases.map(Resident.init)
    private var holes = Array(repeating: Grounds(), count: 18)
    private var lounge = Facility()
    private var puttingGreen = Facility()
    // Optional so that an estate saved before the workshop opened still loads.
    private var drawingBoard: Workshop?

    public init() {}

    public mutating func rename(_ identity: Identity) {
        let name = identity.name.trimmingCharacters(in: .whitespacesAndNewlines)
        self.identity.name = name.isEmpty ? CountryClub.courseName : String(name.prefix(48))
        self.identity.motto = String(identity.motto.trimmingCharacters(in: .whitespacesAndNewlines).prefix(80))
        self.identity.emblem = identity.emblem
    }

    public func resident(_ member: BellwickMember) -> Resident {
        residents.first { $0.member == member }!
    }

    public var visitors: [BellwickMember] {
        let start = ((day - 1) * 5) % residents.count
        return (0..<6).map { residents[(start + $0) % residents.count].member }
    }

    public func layout(_ number: Int) -> Grounds {
        (1...18).contains(number) ? holes[number - 1] : Grounds()
    }

    public mutating func prepare(_ number: Int, rolled: Bool, raked: Bool, pin: Pin) {
        guard (1...18).contains(number) else { return }
        holes[number - 1].rolled = rolled
        holes[number - 1].raked = raked
        holes[number - 1].pin = pin
    }

    public mutating func place(_ feature: Feature, at number: Int) {
        guard (1...18).contains(number), !layout(number).has(feature), ledger.grounds >= 2 else { return }
        ledger.grounds -= 2
        if feature.planting { holes[number - 1].planting = feature }
        else { holes[number - 1].furnishing = feature }
    }

    public mutating func grantWish(_ member: BellwickMember) {
        guard let index = residents.firstIndex(where: { $0.member == member }),
              let wish = residents[index].wish, layout(member.hole).has(wish) else { return }
        residents[index].standing += 1
        ledger.goodwill += 5
        ledger.grounds += 3
    }

    public func facility(_ room: Room) -> Facility { room == .lounge ? lounge : puttingGreen }

    public mutating func upgrade(_ room: Room, _ upgrade: Upgrade) {
        var facility = facility(room)
        guard ledger.dues >= 24, ledger.goodwill >= 4 else { return }
        switch upgrade {
        case .quality:
            guard facility.quality < 4 else { return }
            facility.quality += 1
        case .capacity:
            guard facility.capacity < 6 else { return }
            facility.capacity += 1
        }
        ledger.dues -= 24
        ledger.goodwill -= 4
        if room == .lounge { lounge = facility } else { puttingGreen = facility }
    }

    public func guests(_ room: Room) -> [BellwickMember] {
        let group = room == .lounge ? Array(visitors.reversed()) : visitors
        return Array(group.prefix(facility(room).capacity))
    }

    public func wind(in season: ClubTheme) -> Int {
        let strength = switch season {
        case .theOpen, .frost, .christmas: 9
        case .summer, .heart, .augusta: 4
        default: 6
        }
        return (day * 7 + phase.rawValue * 3) % (2 * strength + 1) - strength
    }

    public func crosswind(in season: ClubTheme) -> Int {
        let gust = (day + phase.rawValue * 3) % 9 - 4
        return season == .theOpen ? gust * 2 : gust
    }

    public mutating func advance(season: ClubTheme) {
        let breeze = wind(in: season)
        let group = visitors
        switch phase {
        case .walk:
            phase = .tee
        case .tee:
            for index in residents.indices where group.contains(residents[index].member) {
                var player = residents[index]
                let ground = layout(player.member.hole)
                let skill = (player.control + player.carry + player.putting) / 3
                let touch = (day * 13 + player.member.hole * 7) % 25
                if player.member == .three {
                    let route = Pendulum.preferredRoute(for: .three, wind: breeze)
                    let shot = memberShot(player, route: route, season: season)
                    player.inForm = shot.feet <= 9 && !shot.bunker
                } else {
                    player.inForm = skill + touch >= 53 + ground.challenge * 4 + abs(breeze)
                }
                player.enjoy(5 + ground.charm + (player.inForm ? 6 : 0))
                ledger.dues += ground.dues + player.standing * 2 + (player.inForm ? 3 : 0)
                residents[index] = player
            }
            phase = .green
        case .green, .practice:
            let room: Room = phase == .green ? .puttingGreen : .lounge
            let guests = guests(room)
            for index in residents.indices where guests.contains(residents[index].member) {
                if room == .puttingGreen {
                    residents[index].putting = min(100, residents[index].putting + puttingGreen.quality)
                    puttingGreen.visits += 1
                } else {
                    ledger.goodwill += lounge.quality + (residents[index].inForm ? 2 : 0)
                    lounge.visits += 1
                }
                residents[index].enjoy(3 * facility(room).quality)
            }
            phase = room == .puttingGreen ? .practice : .tea
        case .tea:
            ledger.grounds += 4 + holes.filter(\.paired).count
            phase = .lastCart
        case .lastCart:
            for index in residents.indices { residents[index].inForm = false }
            day += 1
            phase = .walk
        }
    }

    private func memberShot(_ player: Resident, route: Pendulum.Route, season: ClubTheme) -> Pendulum.Shot {
        let breeze = wind(in: season)
        let correction = (route == .running ? breeze / 2 : breeze) * player.control / 100
        let distance = min(route.target - correction + (layout(17).pin == .back ? 8 : 0), 125 + player.carry / 2)
        let drift = crosswind(in: season)
        return Pendulum.swing(route: route, carry: distance, wind: breeze, grounds: layout(17),
                              aim: -drift * player.control / 100, crosswind: drift)
    }

    public mutating func coach(_ member: BellwickMember, route: Pendulum.Route, season: ClubTheme) -> Pendulum.Shot {
        let index = residents.firstIndex { $0.member == member }!
        let player = residents[index]
        let shot = memberShot(player, route: route, season: season)
        if route == .running { residents[index].control = min(100, player.control + 2) }
        else { residents[index].carry = min(100, player.carry + 2) }
        residents[index].inForm = shot.feet <= 9 && !shot.bunker
        residents[index].enjoy(residents[index].inForm ? 6 : 3)
        return shot
    }

    // MARK: Hole workshop

    public var workshop: Workshop { drawingBoard ?? Workshop() }

    /// Keeps the drawing without charging for it.
    public mutating func sketch(_ plan: HoleDesign) {
        guard plan.valid, plan != workshop.plan else { return }
        var next = workshop
        next.plan = plan
        drawingBoard = next
    }

    @discardableResult
    public mutating func buildPlan() -> Bool {
        var next = workshop
        let cost = next.cost
        guard cost > 0, ledger.dues >= cost else { return false }
        ledger.dues -= cost
        next.built = next.plan
        drawingBoard = next
        return true
    }

    /// One group a day pays to play. Trying a plan is always free.
    public var canHost: Bool { workshop.hosted < day }

    public func tryPlan(_ member: BellwickMember, attempt: Int) -> Outing.Guest {
        guest(member, on: workshop.plan, seed: UInt64(truncatingIfNeeded: attempt) &+ 1_000)
    }

    public mutating func host() -> Outing? {
        guard canHost else { return nil }
        var next = workshop
        let hole = next.built
        let outing = Outing(guests: visitors.map { guest($0, on: hole, seed: UInt64(day)) },
                            fee: hole.fee, upkeep: hole.upkeep)
        // A hole that costs more than it earns uses up savings, never more.
        ledger.dues = max(0, ledger.dues + outing.fees - outing.upkeep)
        ledger.goodwill += outing.goodwill
        for guest in outing.guests {
            guard let index = residents.firstIndex(where: { $0.member == guest.member }) else { continue }
            residents[index].enjoy(guest.hearts * 2)
        }
        next.hosted = day
        drawingBoard = next
        return outing
    }

    private func guest(_ member: BellwickMember, on hole: HoleDesign, seed: UInt64) -> Outing.Guest {
        let player = resident(member)
        let golfer = HoleDesign.Golfer(carry: player.carry, control: player.control, putting: player.putting)
        let visit = hole.play(golfer, seed: seed &* 100 &+ UInt64(member.hole))
        return Outing.Guest(member: member, visit: visit, enjoyment: hole.enjoyment(of: golfer, visit: visit))
    }

    public mutating func ringBell() {
        ledger.goodwill += layout(17).furnishing == .bell ? 3 : 1
    }

    private var workshopValid: Bool {
        guard let board = drawingBoard else { return true }
        return board.plan.valid && board.built.valid && (0...day).contains(board.hosted)
    }

    var valid: Bool {
        holes.count == 18 && residents.map(\.member) == BellwickMember.allCases &&
        (1...1_000_000_000).contains(day) && residents.allSatisfy {
            (0...3).contains($0.standing) && [$0.control, $0.carry, $0.putting, $0.satisfaction].allSatisfy {
                (0...100).contains($0)
            }
        } && [lounge, puttingGreen].allSatisfy {
            (1...4).contains($0.quality) && (2...6).contains($0.capacity) && (0...6 * day).contains($0.visits)
        } && [ledger.dues, ledger.goodwill, ledger.grounds].allSatisfy { (0...Int.max / 2).contains($0) } && workshopValid
    }
}
