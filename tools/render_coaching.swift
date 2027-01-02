import ImageIO
import ScorecardCore
import SwiftUI
import UniformTypeIdentifiers

extension ClubPalette {
    static func clubTone(_ light: UInt32, _ dark: UInt32) -> Color {
        Color(nsColor: NSColor(name: nil) { appearance in
            let rgb = appearance.bestMatch(from: [.aqua, .darkAqua]) == .darkAqua ? dark : light
            return NSColor(srgbRed: CGFloat(rgb >> 16) / 255,
                           green: CGFloat((rgb >> 8) & 255) / 255,
                           blue: CGFloat(rgb & 255) / 255, alpha: 1)
        })
    }
}

/// Render shared production components with synthetic fixtures, without installing an iOS app.
@main
struct RenderCoaching {
    @MainActor
    static func main() throws {
        NSApplication.shared.setActivationPolicy(.prohibited)
        let output = URL(filePath: CommandLine.arguments[1])
        try FileManager.default.createDirectory(at: output, withIntermediateDirectories: true)
        let root = output.appendingPathComponent(UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: root) }
        let store = GolfLocalStore(rootURL: root)
        let start = Calendar(identifier: .gregorian).date(from: DateComponents(year: 2025, month: 1, day: 2, hour: 12))!
        let golfer = "Alex"
        var plan = CoachingPlan(title: "Build a steady putting routine",
                                recommendation: "Practise distance control for ten minutes. Record what you notice.",
                                focus: .putting, targetSessions: 3, caddie: .whippet, now: start)
        plan.recordPractice(minutes: 10, reflection: "A steadier pace.", now: start.addingTimeInterval(86400))
        plan.recordPractice(minutes: 15, reflection: "Still learning.", now: start.addingTimeInterval(2 * 86400))
        var older = CoachingPlan(title: "Find the fairway", focus: .accuracy, targetSessions: 2, caddie: .hound, now: start)
        older.recordPractice(minutes: 20, now: start)
        older.edit(title: older.title, recommendation: "Pick a generous target off the tee.", focus: .accuracy,
                   targetSessions: 2, status: .paused, reflection: "Return to this next month.")
        let plans = [older, CoachingPlan(title: "Hit more greens", focus: .approach, now: start), plan]
        var memory = CaddieMemory()
        memory.setFact("goal", value: "break 90")
        memory.setFact("miss", value: "right", source: .conversation)
        memory.setFact("strategy", value: "conservative play")
        for (name, distance) in [("driver", 230), ("5-wood", 190), ("6-iron", 160), ("7-iron", 142),
                                 ("9-iron", 120), ("pitching-wedge", 105), ("sand-wedge", 78)] {
            memory.setClub(CaddieMemory.Club(name: name, carry: distance, unit: name == "7-iron" ? .metres : .yards,
                                             miss: "right", confidence: "medium",
                                             source: name == "driver" ? .conversation : .confirmed)!)
        }
        var cards: [ArchivedRoundEntry] = []
        for day in 1...23 {
            let holes = day.isMultiple(of: 2) ? 9 : 18
            var round = GolfRound(courseName: "Bellwick Golf Club",
                                  dateYmd: GolfDateCodec.encode(year: 2025, month: 1, day: day)!, holeCount: holes,
                                  nines: [0, holes == 9 ? GolfLimits.noNine : 1], par: Array(repeating: 4, count: holes))
            round.players[0] = GolfPlayer(name: golfer, tee: "Club", holeCount: holes)
            for hole in 0..<(day == 23 ? 12 : holes) {
                let extra = (day + hole * 3) % 7 < day / 3 ? 0 : (day + hole) % 3
                round.players[0].score.in100[hole] = 2 + extra
                round.players[0].score.out100[hole] = 2
                round.players[0].score.putts[hole] = extra == 2 ? 3 : 2
                round.players[0].score.fairways[hole] = extra == 1 ? .missed : .hit
            }
            cards.append(ArchivedRoundEntry(filename: "synthetic-\(day)", round: round))
        }
        let history = store.playerHistoryGroups(archived: cards).first!
        let profile = GolfPerformanceProfile(history: history)
        let partial = GolfPerformanceProfile(history: store.playerHistoryGroups(archived: [cards.last!]).first!)
        let completeCards = Array(cards.dropLast())
        let completeProfile = GolfPerformanceProfile(history: store.playerHistoryGroups(archived: completeCards).first!)
        let evidence = CoachingEvidence(plan: plan, golfer: golfer, profile: profile)
        var group = cards.last!.round
        group.players[1] = group.players[0]
        group.players[0] = GolfPlayer(name: "Robin", tee: "Blue", holeCount: group.holeCount)
        _ = GolfRules.seedHoleAtPar(&group.players[0].score, hole: 0, par: 4)
        let synced = ArchivedRoundEntry(filename: cards.last!.filename, round: group)
        let comparison = CaddieRoundComparison(entry: synced, slot: 1, history: history)!
        let scope = ParChat.Scope(golfer: golfer, course: group.courseName,
                                  reviewID: CaddieRoundReview.reviewID(for: synced, slot: 1))
        let turn = ParChat(question: CaddieRoundReview.instruction, scope: scope)!.turns[0]
        let endpoint = "https://bridge.example.invalid/v1/caddie"
        for (name, theme, language, dark, width, size) in [
            ("club-light-en", ClubTheme.club, "en", false, CGFloat(393), DynamicTypeSize.large),
            ("club-dark-en", .club, "en", true, 320, .large),
            ("masters-light-zh-Hans", .augusta, "zh-Hans", false, 393, .large),
            ("pga-dark-zh-Hant", .pgaChampionship, "zh-Hant", true, 320, .accessibility2)
        ] {
            let palette = theme.palette
            let notebook = SwingThoughtStore(directory: root.appendingPathComponent(name))
            let lessons = SwingThoughtStore(directory: root.appendingPathComponent(name), notebook: .lessons)
            let instruction = language == "zh-Hans" ? "## 一号木\n\n1. 上杆顶点**停一拍**。\n2. 收杆保持平衡。" :
                language == "zh-Hant" ? "## 一號木\n\n1. 上桿頂點**停一拍**。\n2. 收桿保持平衡。" :
                "## Driver tempo\n\n1. **Pause** at the top.\n2. Finish in *balance*.\n\n> Keep the rhythm steady."
            let rough = language == "en" ? "一号木 上杆停 顶点 别急" : "driver pause top don't rush"
            let rewrite = SwingRewrite(response: instruction, to: SwingWriting(.rewrite, language: .match(language), text: rough)!)!
            let translated = language == "en" ? "一号木：上杆顶点停一下，收杆保持平衡。" : "Driver: pause at the top and maintain a steady tempo."
            let polished = SwingThoughtDraft(text: rough).approving(rewrite, translation: translated)!
            let lesson = try lessons.save(polished, for: golfer, now: start)
            let text = language == "zh-Hans" ? "今天一号木太急了。上杆顶点停一下。" :
                language == "zh-Hant" ? "今天一號木太快了，頂點停一拍。" : "I rushed my driver today. Pause at the top."
            let thought = try notebook.save(.init(text: text), for: golfer, now: start)
            let latest = MyGameRound(entry: dark ? completeCards.last! : cards.last!, slot: 0)
            let imported = dark ? MyGameRound(entry: cards[8], slot: 0) : latest
            let practice = CoachingDashboard(plans: plans, edit: { _ in }, log: { _ in }, manage: {})
            let starter = CoachingDashboard(plans: [], edit: { _ in }, log: { _ in }, manage: {})
            let screens: [(String, AnyView)] = [
                ("sync", AnyView(HomeSyncContent(round: group, slot: .constant(1), isMe: .constant(true),
                                                 onOpen: { _, _ in }))),
                ("dashboard", AnyView(MyGameSummary(memory: memory, profile: dark ? completeProfile : profile,
                    editMemory: { _ in }, showCourses: {}, coaching: AnyView(practice), golfer: golfer, isMe: true,
                    chooseGolfer: {}, showLessons: {}, showThoughts: {}, showVideos: {}, latest: latest, pending: imported, openRound: { _ in },
                    allRounds: {}, fullPerformance: { _ in }, scan: {}, score: {}))),
                ("form-details", AnyView(CaddiePage {
                    MyGameRecentForm(profile: dark ? completeProfile : profile, expanded: true) { _ in }
                })),
                ("form-partial", AnyView(CaddiePage {
                    MyGameRecentForm(profile: partial, expanded: true) { _ in }
                })),
                ("performance", AnyView(CaddiePage {
                    MyGamePerformance(profile: profile, window: .last5)
                })),
                ("first-visit", AnyView(MyGameSummary(memory: CaddieMemory(), profile: nil,
                    editMemory: { _ in }, showCourses: {}, coaching: AnyView(starter), chooseGolfer: {}, showLessons: {}, showThoughts: {},
                    showVideos: {}, openRound: { _ in }, allRounds: {}, fullPerformance: { _ in }, scan: {}, score: {}))),
                ("choose-golfer", AnyView(MyGameSummary(memory: CaddieMemory(), profile: nil,
                    editMemory: { _ in }, showCourses: {}, coaching: AnyView(starter), needsChoice: true,
                    chooseGolfer: {}, showLessons: {}, showThoughts: {}, showVideos: {}, openRound: { _ in }, allRounds: {},
                    fullPerformance: { _ in }, scan: {}, score: {}))),
                ("log-practice", AnyView(CoachingPracticeForm(golfer: golfer, plan: plan, save: { _, _ in }))),
                ("coaching", AnyView(CaddiePage {
                    CaddieSection(title: "Coaching") {
                        CoachingPlanProgress(plan: plan)
                        CoachingEvidenceView(evidence: evidence, expanded: true)
                    }
                    CoachingSharingPanel(progress: CoachingProgress(plans: [plan], evidence: [plan.id: evidence]),
                                         destination: endpoint, consent: .constant(false), expanded: true)
                })),
                ("edit", AnyView(CoachingPlanForm(golfer: golfer, plan: plan, evidence: evidence, save: { _ in }))),
                ("plans", AnyView(CaddiePage {
                    CoachingOverview(plans: plans, edit: { _ in }, remove: { _ in },
                        evidence: { CoachingEvidence(plan: $0, golfer: golfer, profile: profile) })
                })),
                ("notebook", AnyView(SwingThoughtsView(golfer: golfer, store: notebook))),
                ("lessons", AnyView(SwingThoughtsView(golfer: golfer, store: lessons))),
                ("lesson-editor", AnyView(SwingThoughtEditor(golfer: golfer, store: lessons, note: lesson))),
                ("rewrite", AnyView(CaddiePage {
                    SwingRewriteReview(proposal: rewrite, original: rough, translationFailed: false,
                                       approve: {}, revise: {})
                    CaddieAction(title: "Save Original", symbol: "iphone") {}
                })),
                ("swing-editor", AnyView(SwingThoughtEditor(golfer: golfer, store: notebook, note: thought))),
                ("memory", AnyView(CaddieMemoryReview(golfer: golfer, memory: memory, summary: memory.onlineSummary,
                    destination: endpoint, swing: SwingMemorySection(golfer: golfer, store: notebook, sharing: .constant(false)),
                    performanceRoundCount: profile.roundCount, performancePreview: profile.summary(for: ""),
                    onlinePerformance: .constant(false), onlineSummary: .constant(false), clear: {},
                    saveClub: { _ in }, saveFact: { _, _ in }, forget: { _ in }))),
                ("bag", AnyView(CaddieMemoryReview(golfer: golfer, memory: memory, summary: memory.onlineSummary,
                    destination: nil, sharingAvailable: false, showsProfile: false,
                    onlinePerformance: .constant(false), onlineSummary: .constant(false), clear: {},
                    saveClub: { _ in }, saveFact: { _, _ in }, forget: { _ in }))),
                ("empty-bag", AnyView(CaddieMemoryReview(golfer: golfer, memory: CaddieMemory(), summary: "",
                    destination: nil, sharingAvailable: false, showsProfile: false,
                    onlinePerformance: .constant(false), onlineSummary: .constant(false), clear: {},
                    saveClub: { _ in }, saveFact: { _, _ in }, forget: { _ in }))),
                ("profile", AnyView(CaddieMemoryReview(golfer: golfer, memory: memory, summary: memory.onlineSummary,
                    destination: nil, sharingAvailable: false, showsBag: false,
                    onlinePerformance: .constant(false), onlineSummary: .constant(false), clear: {},
                    saveClub: { _ in }, saveFact: { _, _ in }, forget: { _ in }))),
                ("edit-club", AnyView(CaddieClubEditor(club: memory.bag["7-iron"], save: { _ in }))),
                ("settings", AnyView(CaddieBridgeForm(enabled: .constant(true), endpoint: .constant(endpoint),
                                                       token: .constant(""), error: nil))),
                ("review", AnyView(CaddiePage {
                    CaddieReviewHeader(entry: synced, slot: 1)
                    CaddieLocalComparison(evidence: comparison)
                    CaddieUserBubble(turn: turn, reviewCourse: group.courseName)
                    CaddieReviewSharing(destination: endpoint, comparisons: false, memory: false)
                    CaddieRoundComparisonPanel(evidence: comparison, consent: .constant(false),
                                               destination: endpoint, expanded: true, showsSummary: false)
                }))
            ]
            for (screen, content) in screens {
                let view = content.frame(width: width).fixedSize(horizontal: false, vertical: true)
                    .background(palette.paper).environment(\.clubPalette, palette)
                    .environment(\.locale, Locale(identifier: language))
                    .environment(\.colorScheme, dark ? .dark : .light)
                    .environment(\.dynamicTypeSize, size)
                    .environment(\.displayScale, 2)
                let url = output.appendingPathComponent("\(screen)-\(name).png")
                guard let image = render(view, dark: dark),
                      let target = CGImageDestinationCreateWithURL(url as CFURL, UTType.png.identifier as CFString, 1, nil)
                else { throw CocoaError(.fileWriteUnknown) }
                CGImageDestinationAddImage(target, image, nil)
                guard CGImageDestinationFinalize(target) else { throw CocoaError(.fileWriteUnknown) }
                print(url.lastPathComponent)
            }
        }
    }

    @MainActor
    private static func render(_ view: some View, dark: Bool) -> CGImage? {
        // ImageRenderer substitutes yellow placeholders for native pickers, fields and steppers.
        let hosting = NSHostingView(rootView: view)
        hosting.appearance = NSAppearance(named: dark ? .darkAqua : .aqua)
        hosting.frame = CGRect(origin: .zero, size: hosting.fittingSize)
        hosting.wantsLayer = true
        hosting.layoutSubtreeIfNeeded()
        func setScale(_ layer: CALayer) {
            // SF Symbols already have raster contents; invalidating them offscreen can erase the glyph.
            if layer.bounds.width > 32, layer.contents == nil {
                layer.contentsScale = 2
                layer.setNeedsDisplay()
            }
            layer.sublayers?.forEach(setScale)
        }
        if let layer = hosting.layer { setScale(layer) }
        let bounds = hosting.bounds
        guard let bitmap = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: Int(bounds.width * 2),
            pixelsHigh: Int(bounds.height * 2), bitsPerSample: 8, samplesPerPixel: 4,
            hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)
        else { return nil }
        bitmap.size = bounds.size
        hosting.cacheDisplay(in: bounds, to: bitmap)
        return bitmap.cgImage
    }
}
