import AVFoundation
import PhotosUI
import ScorecardCore
import SwiftUI

extension SwingVideoAngle {
    var title: LocalizedStringKey {
        switch self {
        case .downTheLine: "Down the Line (DTL)"
        case .faceOn: "Face On"
        }
    }

    var filmingTip: LocalizedStringKey {
        switch self {
        case .downTheLine:
            "Set the camera behind your hands at hand height, clear of the swing. Aim parallel to the target line."
        case .faceOn:
            "Set the camera opposite you at hand height. Center yourself in frame and aim perpendicular to the target line."
        }
    }
}

struct SwingAnglePicker: View {
    let angle: SwingVideoAngle?
    let select: (SwingVideoAngle) -> Void

    var body: some View {
        let title = angle?.title ?? "Angle not set"
        CaddieChoice(title: "Camera angle", selection: Binding(get: { angle }, set: { newValue in
            if let newValue, newValue != angle { select(newValue) }
        })) {
            Text(title)
        } choices: {
            if angle == nil { Text("Angle not set").tag(SwingVideoAngle?.none).disabled(true) }
            ForEach(SwingVideoAngle.allCases, id: \.self) { choice in
                Text(choice.title).tag(Optional(choice))
            }
        }
        .font(.subheadline)
        .accessibilityLabel("Camera angle")
        .accessibilityValue(Text(title))
    }
}

extension SwingVideoContext {
    var location: Text {
        if let course, let hole {
            return course.isEmpty ? Text("Hole \(hole)") : Text("\(course) · Hole \(hole)")
        }
        return Text("Off-course practice")
    }
}

struct SwingVideosView: View {
    @Environment(AppState.self) private var appState
    @Environment(\.clubPalette) private var palette
    private let scoring: GolfRound?
    private let tabRoot: Bool
    @State private var choice: GolferSessionChoice

    init(golfer: String?, tabRoot: Bool) {
        scoring = nil
        self.tabRoot = tabRoot
        _choice = State(initialValue: golfer.map(GolferSessionChoice.named) ?? .guest)
    }

    init(round: GolfRound) {
        scoring = round
        tabRoot = false
        let solo = round.enabledPlayerSlots.count == 1 ? GolferSelectionPolicy.liveGolfer(in: round, caddieSlot: nil) : nil
        _choice = State(initialValue: solo.map(GolferSessionChoice.named) ?? .unresolved)
    }

    var body: some View {
        Group {
            switch choice {
            case .unresolved:
                if let scoring { chooser(scoring) }
            case .named(let name):
                library(name)
            case .guest:
                library(nil)
            }
        }
        .navigationTitle("Swing Videos")
        .clubTabClearance(tabRoot)
        .onAppear { appState.voice.stop() }
    }

    private func chooser(_ round: GolfRound) -> some View {
        CaddiePage {
            Text("\(round.courseName) · Hole \(round.courseHoleNumber(for: round.currentHole))")
                .font(palette.displayFont(.title2))
            CaddieSection(title: "Who is swinging?") {
                ForEach(round.enabledPlayerSlots, id: \.self) { slot in
                    let name = round.players[slot].name
                    if GolferSelectionPolicy.uniqueSlot(in: round, golfer: name) == slot {
                        Button { choice = .named(name) } label: {
                            HStack {
                                Text(verbatim: name).font(palette.displayFont(.headline))
                                Spacer()
                                if slot == round.currentPlayer {
                                    Text("Current player").font(.caption).foregroundStyle(palette.graphite)
                                }
                                Image(systemName: "chevron.forward").accessibilityHidden(true)
                            }.frame(minHeight: GolfSpace.target).contentShape(Rectangle())
                        }.buttonStyle(.plain)
                    }
                }
                if round.enabledPlayerSlots.contains(where: {
                    GolferSelectionPolicy.uniqueSlot(in: round, golfer: round.players[$0].name) == nil
                }) {
                    Text("Blank or duplicate names can’t identify a golfer. Choose Guest to keep this swing separate.")
                        .font(.footnote).foregroundStyle(palette.graphite)
                }
                CaddieAction(title: "Guest · separate profile", symbol: "person", disclosure: true) {
                    choice = .guest
                }
            }
        }
    }

    private func library(_ golfer: String?) -> some View {
        SwingVideoLibrary(golfer: golfer, scoring: scoring != nil, tabRoot: tabRoot,
                          changeGolfer: scoring == nil ? nil : { choice = .unresolved })
            .id(golfer.map { Data($0.utf8) })
    }
}

struct SwingVideoRoute: Hashable {
    let session = UUID()
    let id: UUID
    let segmentID: UUID?
    let url: URL

    @MainActor init(clip: SwingVideo, segmentID: UUID?, store: SwingVideoStore, golfer: String?) throws {
        if let segmentID, !clip.reviewSegments.contains(where: { $0.id == segmentID && $0.timing != nil }) {
            throw SwingVideoStore.Failure.missingOrChanged
        }
        url = try store.url(for: clip, golfer: golfer)
        id = clip.id
        self.segmentID = segmentID
    }
}

private struct SwingVideoLibrary: View {
    @Environment(AppState.self) private var appState
    @Environment(\.clubPalette) private var palette
    @Environment(\.locale) private var locale
    let golfer: String?
    let scoring: Bool
    let tabRoot: Bool
    let changeGolfer: (() -> Void)?
    @State private var clips: [SwingVideo] = []
    @State private var loaded = false
    @State private var loadFailed = false
    @State private var reload = UUID()
    @State private var review: SwingVideoRoute?
    @State private var showingTrends = false
    @State private var trendReview: SwingVideoRoute?
    @State private var removing: SwingVideo?
    @State private var angle: SwingVideoAngle = .downTheLine
    @State private var context: SwingVideoContext?
    @State private var confirmingGolfer = false
    @State private var usingCamera = false
    @State private var picking = false
    @State private var selection: PhotosPickerItem?
    @State private var recording = false
    @State private var recorded: SwingVideo?
    @State private var work: Task<Void, Never>?
    @State private var notice: LocalizedStringKey?

    private var store: SwingVideoStore { appState.swingVideos }
    private var name: String { golfer ?? String(localized: "Guest · separate profile", locale: locale) }

    private var snapshot: SwingVideoContext? {
        let live = appState.isEditingArchivedRound ? nil : appState.activeRound
        if let live {
            if scoring || golfer == nil || live.enabledPlayerSlots.contains(where: { live.players[$0].name == golfer }) {
                return SwingVideoContext(golfer: golfer, round: live, options: appState.par?.options, angle: angle)
            }
        }
        return scoring ? nil : SwingVideoContext(golfer: golfer, angle: angle)
    }

    var body: some View {
        CaddiePage {
            VStack(alignment: .leading, spacing: 6) {
                Text(verbatim: name).font(palette.displayFont(.title2)).accessibilityAddTraits(.isHeader)
                if let snapshot {
                    snapshot.location.foregroundStyle(palette.saddle)
                } else {
                    Text("Choose a golfer again before recording.").foregroundStyle(palette.claret)
                }
                if let changeGolfer {
                    CaddieAction(title: "Choose a golfer", symbol: "person.2", action: changeGolfer)
                        .disabled(work != nil)
                }
            }
            if work != nil {
                progress
            } else {
                acquisition.disabled(snapshot == nil)
            }
            if let notice {
                Label(notice, systemImage: "exclamationmark.triangle").foregroundStyle(palette.claret)
            }
            library.disabled(work != nil)
        }
        .task(id: reload) { await load() }
        .onDisappear { if !recording { cancel() } }
        .confirmationDialog("Save this swing for \(name)?", isPresented: $confirmingGolfer,
                            titleVisibility: .visible, presenting: context) { snapshot in
            Button(LocalizedStringKey(usingCamera ? "Record swing" : "Import from Photos")) {
                begin(snapshot)
            }
            Button("Cancel", role: .cancel) {}
        } message: { snapshot in
            snapshot.location
        }
        .photosPicker(isPresented: $picking, selection: $selection, matching: .videos, preferredItemEncoding: .current)
        .onChange(of: selection) { _, selected in
            guard let selected, let context else { return }
            selection = nil
            acquire(context) {
                guard let transfer = try await selected.loadTransferable(type: SwingVideoTransfer.self) else {
                    throw SwingVideoStore.Failure.invalidMovie
                }
                return transfer.incoming
            }
        }
        .fullScreenCover(isPresented: $recording, onDismiss: {
            if let recorded { open(recorded) }
            recorded = nil
        }) {
            SwingVideoCamera { result in
                guard let result, let context else { recording = false; return }
                acquire(context) {
                    let url = try result.get()
                    defer { try? FileManager.default.removeItem(at: url) }
                    return try await SwingVideoStore.prepare(url)
                }
            }
            .ignoresSafeArea()
            .allowsHitTesting(work == nil)
            .overlay {
                if work != nil {
                    progress.padding().background(.regularMaterial, in: RoundedRectangle(cornerRadius: 14)).padding()
                }
            }
        }
        .navigationDestination(item: $review) { reviewPage($0) }
        .navigationDestination(isPresented: $showingTrends) {
            SwingTrendsView(store: store, golfer: golfer) { clip, id in
                open(clip, segmentID: id)
            }
            .clubTabClearance(tabRoot)
            .navigationDestination(item: $trendReview) { reviewPage($0) }
        }
        .alert("Delete this swing video?", isPresented: Binding(get: { removing != nil }, set: {
            if !$0 { removing = nil }
        }), presenting: removing) { clip in
            Button("Delete", role: .destructive) {
                do {
                    try store.delete(clip, golfer: golfer)
                    clips.removeAll { $0.id == clip.id }
                    notice = nil
                } catch {
                    notice = "Couldn’t delete this video. Try again."
                    reload = UUID()
                }
            }
            Button("Cancel", role: .cancel) {}
        } message: { _ in
            Text("The video and its saved timing will be removed from Clubhouse. This can’t be undone.")
        }
    }

    private var progress: some View {
        HStack {
            ProgressView("Preparing video…")
            Spacer()
            Button("Cancel", action: cancel).frame(minHeight: GolfSpace.target)
        }
    }

    private var acquisition: some View {
        ClubCard(title: "Add video") {
            SwingAnglePicker(angle: angle) { angle = $0 }
            Divider()
            CaddieAction(title: "Record swing", symbol: "video.fill", disclosure: true) {
                request(camera: true)
            }
            Divider()
            CaddieAction(title: "Import from Photos", symbol: "photo.on.rectangle", disclosure: true) {
                request(camera: false)
            }
            if AVCaptureDevice.default(for: .audio) == nil ||
                [.denied, .restricted].contains(AVCaptureDevice.authorizationStatus(for: .audio)) {
                Text("Microphone access is off. Videos may be silent.").font(.footnote).foregroundStyle(palette.saddle)
            }
            Divider()
            DisclosureGroup("Filming tips & limits") {
                Text(angle.filmingTip)
                Text("Keep the camera steady and one golfer’s full body and club in frame. Pause at address before each swing.")
                Text("Record up to 1 minute or import up to 3 minutes and 512 MB. Clubhouse finds swings without changing the original.")
                Text("Clubhouse keeps its copy on this device, out of Photos and backups. Only measurements can be shared with Caddie.")
            }.font(.subheadline).foregroundStyle(palette.graphite)
        }
    }

    @ViewBuilder private var library: some View {
        ClubCard(title: "Saved swings") {
            CaddieAction(title: "Swing trends", symbol: "chart.xyaxis.line", disclosure: true) {
                appState.voice.stop()
                showingTrends = true
            }
            if loadFailed {
                Text("Couldn’t load these videos.")
                Button("Try Again") { reload = UUID() }
            } else if !loaded {
                ProgressView()
            } else if clips.isEmpty {
                Text("No videos yet. Record a swing or choose a video to review it here.")
                    .font(.subheadline).foregroundStyle(palette.graphite).padding(.bottom, 8)
            }
        }
        if loaded && !loadFailed && !clips.isEmpty {
            LazyVStack(spacing: 12) {
                ForEach(clips) { clip in
                    HStack(spacing: 8) {
                        Button { open(clip) } label: {
                            HStack(spacing: 12) {
                                Image(systemName: "play.circle.fill").font(.title).foregroundStyle(palette.accent)
                                VStack(alignment: .leading, spacing: 5) {
                                    clip.context.location.font(palette.displayFont(.headline))
                                    Text(clip.context.angle?.title ?? "Angle not set")
                                        .font(.subheadline.weight(.medium)).foregroundStyle(palette.saddle)
                                    Text(clip.context.date, format: .dateTime.year().month().day().hour().minute())
                                        .font(.subheadline).foregroundStyle(palette.graphite)
                                    if !clip.reviewSegments.isEmpty {
                                        Text("Swing ranges: \(clip.reviewSegments.count)").font(.caption)
                                    }
                                    if clip.reviewSegments.contains(where: { $0.timing != nil }) {
                                        Label("Timing saved", systemImage: "stopwatch").font(.caption)
                                    }
                                }
                                Spacer(minLength: 0)
                            }.contentShape(Rectangle())
                        }.accessibilityHint("Play and review this swing")
                        Button(role: .destructive) { removing = clip } label: {
                            Image(systemName: "trash").foregroundStyle(palette.claret)
                                .frame(width: GolfSpace.target, height: GolfSpace.target).contentShape(Rectangle())
                        }
                        .accessibilityLabel("Delete swing video")
                        .accessibilityValue(Text(clip.context.date, format: .dateTime.month().day().hour().minute().second()))
                    }
                    .buttonStyle(.plain).padding(16).golfSurface(palette, textured: true)
                }
            }
        }
    }

    @ViewBuilder private func reviewPage(_ item: SwingVideoRoute) -> some View {
        if let clip = clips.first(where: { $0.id == item.id }) {
            SwingVideoReview(url: item.url, clip: clip, initialSegmentID: item.segmentID, store: store,
                             golfer: golfer, tabRoot: tabRoot) { previous, segments, angle, dismissed in
                guard (item.segmentID == nil ? review : trendReview) == item,
                      let index = clips.firstIndex(of: previous) else {
                    throw SwingVideoStore.Failure.missingOrChanged
                }
                let saved = try store.saveReview(segments, angle: angle, dismissed: dismissed,
                                                 for: previous, golfer: golfer)
                clips[index] = saved
                return saved
            }
            .id(item.session)
            .clubTabClearance(tabRoot)
        } else {
            Text("This swing changed or is unavailable. Open it again from Swing Videos.")
        }
    }

    private func load() async {
        do {
            let saved = try await store.videos(for: golfer)
            try Task.checkCancellation()
            guard review == nil, trendReview == nil else { return }
            clips = saved
            loaded = true
            loadFailed = false
        } catch {
            if !Task.isCancelled { loadFailed = true }
        }
    }

    private func open(_ clip: SwingVideo, segmentID: UUID? = nil) {
        appState.voice.stop()
        do {
            let route = try SwingVideoRoute(clip: clip, segmentID: segmentID, store: store, golfer: golfer)
            if segmentID != nil {
                guard showingTrends, trendReview == nil else { return }
                // Trends read a fresh, checked revision while the library is offscreen.
                if let index = clips.firstIndex(where: { $0.id == clip.id }) { clips[index] = clip }
                else { clips.append(clip) }
                trendReview = route
            } else {
                review = route
            }
            notice = nil
        } catch {
            notice = "This video is missing or unavailable. Try again or delete the entry."
        }
    }

    private func request(camera: Bool) {
        guard let snapshot else { return }
        appState.voice.stop()
        notice = nil
        context = snapshot
        usingCamera = camera
        if !scoring, snapshot.hole != nil, let round = appState.activeRound, round.enabledPlayerSlots.count > 1 {
            confirmingGolfer = true
        } else {
            begin(snapshot)
        }
    }

    private func begin(_ snapshot: SwingVideoContext) {
        guard usingCamera else { picking = true; return }
        guard SwingVideoCamera.available else {
            notice = "Camera unavailable. Import a video from Photos instead."
            return
        }
        work = Task {
            let allowed = await AVCaptureDevice.requestAccess(for: .video)
            if allowed, !Task.isCancelled, AVCaptureDevice.default(for: .audio) != nil,
               AVCaptureDevice.authorizationStatus(for: .audio) == .notDetermined {
                _ = await AVCaptureDevice.requestAccess(for: .audio)
            }
            guard !Task.isCancelled else { return }
            work = nil
            guard allowed, SwingVideoCamera.available else {
                notice = "Allow camera access in Settings to record, or import from Photos."
                return
            }
            context = snapshot
            recording = true
        }
    }

    private func cancel() {
        work?.cancel()
        work = nil
        recording = false
    }

    private func acquire(_ context: SwingVideoContext,
                         prepare: @escaping () async throws -> SwingVideoStore.Incoming) {
        work = Task {
            defer {
                if !Task.isCancelled {
                    work = nil
                    recording = false
                }
            }
            do {
                let incoming = try await prepare()
                try Task.checkCancellation()
                let clip = try store.save(incoming, context: context)
                clips.insert(clip, at: 0)
                if recording { recorded = clip } else { open(clip) }
            } catch {
                guard !Task.isCancelled, !(error is CancellationError) else { return }
                switch error {
                case SwingVideoCamera.Failure.unavailable:
                    notice = "Camera unavailable. Import a video from Photos instead."
                case CocoaError.fileWriteOutOfSpace, POSIXError.ENOSPC:
                    notice = "Not enough storage. Free up space and try again."
                case SwingVideoStore.Failure.tooLarge:
                    notice = "Choose a shorter video, up to 3 minutes and 512 MB."
                case SwingVideoStore.Failure.invalidMovie:
                    notice = "Choose a playable MOV, MP4 or M4V video."
                default:
                    notice = "Couldn’t save the video. Check free space and make sure the video is downloaded from iCloud."
                }
            }
        }
    }
}
