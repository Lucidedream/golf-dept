import AVFoundation
import ScorecardCore
import SwiftUI

@MainActor @Observable
private final class SwingReplay {
    private(set) var player: AVPlayer?
    private(set) var duration = 0.0
    private(set) var bounds = 0.0...0.0
    private(set) var position = 0.0
    private(set) var ready = false
    private(set) var failed = false
    private(set) var playing = false
    private(set) var seeking = false
    var interacted = false
    private(set) var aspect: CGFloat = 1
    var speed: Float = 1 {
        didSet {
            interacted = true
            if playing { player?.rate = speed }
        }
    }
    private var clock: Any?
    private var track: AVAssetTrack?
    private var status: NSKeyValueObservation?
    private var control: NSKeyValueObservation?
    private var seekID = 0
    private var resumeAtStart = false

    static func seconds(_ value: Double) -> String {
        String(format: "%.3f s", locale: Locale(identifier: "en_US_POSIX"), value)
    }

    func prepare(_ url: URL) async {
        close()
        failed = false
        let asset: AVURLAsset
        do {
            asset = try SwingVideoStore.localAsset(url)
            let (length, playable) = try await asset.load(.duration, .isPlayable)
            let tracks = try await asset.loadTracks(withMediaType: .video)
            try Task.checkCancellation()
            guard playable, tracks.count == 1, let video = tracks.first,
                  length.seconds.isFinite, length.seconds > 0 else {
                fail()
                return
            }
            let firstSample = video.makeSampleCursor(presentationTimeStamp: .zero)
            guard firstSample != nil else { fail(); return }
            track = video
            duration = length.seconds
            bounds = 0...duration
        } catch {
            if !Task.isCancelled { fail() }
            return
        }

        let item = AVPlayerItem(asset: asset)
        let player = AVPlayer(playerItem: item)
        player.isMuted = true
        player.allowsExternalPlayback = false
        player.audiovisualBackgroundPlaybackPolicy = .pauses
        self.player = player
        status = item.observe(\.status, options: [.initial, .new]) { [weak self] _, _ in
            Task { @MainActor in self?.updateStatus() }
        }
        control = player.observe(\.timeControlStatus, options: [.new]) { [weak self] _, _ in
            Task { @MainActor in
                guard let self, let current = self.player else { return }
                self.playing = current.timeControlStatus != .paused
                self.updateTime()
            }
        }
        clock = player.addPeriodicTimeObserver(forInterval: CMTime(value: 1, timescale: 60),
                                               queue: .main) { [weak self] _ in
            MainActor.assumeIsolated { self?.updateTime() }
        }
    }

    private func updateStatus() {
        guard let item = player?.currentItem else { return }
        if item.status == .failed { fail() }
        if item.status == .readyToPlay {
            let size = item.presentationSize
            if size.width > 0, size.height > 0 { aspect = size.width / size.height }
            ready = true
        }
    }

    func updateTime() {
        guard !seeking, let time = player?.currentTime().seconds, time.isFinite else { return }
        position = min(max(bounds.lowerBound, time), bounds.upperBound)
    }

    func select(_ range: ClosedRange<Double>?, preview: Double? = nil) {
        guard ready else { return }
        pause()
        reviseBounds(range ?? 0...duration)
        seek(to: preview ?? bounds.lowerBound, userInitiated: false)
    }

    func reviseBounds(_ range: ClosedRange<Double>) {
        guard ready, let item = player?.currentItem else { return }
        bounds = range.clamped(to: 0...duration)
        // The player item stops on the media clock, even if the main thread is busy.
        item.forwardPlaybackEndTime = CMTime(seconds: bounds.upperBound, preferredTimescale: 600_000)
        item.reversePlaybackEndTime = CMTime(seconds: bounds.lowerBound, preferredTimescale: 600_000)
    }

    func restart() {
        seek(to: bounds.lowerBound)
        resumeAtStart = true
    }

    func finished() {
        guard !seeking, let time = player?.currentTime().seconds, time >= bounds.upperBound - 0.05 else { return }
        pause()
        position = bounds.upperBound
    }

    func frameTime() -> Double? {
        guard ready, !seeking, let player, let track else { return nil }
        pause()
        guard let frame = SwingMarkers.sampleTime(in: track, at: player.currentTime(),
                                                  bounds: bounds, duration: duration) else { return nil }
        if abs(position - frame.seconds) > 0.00001 { seek(to: frame) }
        return frame.seconds
    }

    func pause() {
        resumeAtStart = false
        player?.pause()
        playing = false
        updateTime()
    }

    func togglePlayback() {
        interacted = true
        if playing { pause() }
        else if position >= bounds.upperBound - 0.00001 {
            restart()
        } else {
            player?.playImmediately(atRate: speed)
        }
    }

    func step(_ count: Int) {
        guard !seeking, let player else { return }
        interacted = true
        pause()
        guard let cursor = track?.makeSampleCursor(presentationTimeStamp: player.currentTime()),
              cursor.stepInPresentationOrder(byCount: Int64(count)) != 0 else { return }
        seek(to: cursor.presentationTimeStamp)
    }

    func seek(to time: Double, userInitiated: Bool = true) {
        guard time.isFinite else { return }
        if userInitiated { interacted = true }
        seek(to: CMTime(seconds: min(max(0, time), duration), preferredTimescale: 600_000))
    }

    func inspectFrame(at time: Double) {
        guard ready, bounds.contains(time), let track else { return }
        let target = CMTime(value: Int64(ceil(time * 600_000)), timescale: 600_000)
        guard let stamp = SwingMarkers.sampleTime(in: track, at: target, bounds: bounds, duration: duration) else { return }
        interacted = true
        seek(to: stamp)
    }

    private func seek(to time: CMTime) {
        guard let player, time.isNumeric else { return }
        let target = min(max(bounds.lowerBound, time.seconds), bounds.upperBound)
        pause()
        seeking = true
        position = target
        seekID += 1
        let id = seekID
        let clamped = target == time.seconds ? time : CMTime(seconds: target, preferredTimescale: 600_000)
        player.seek(to: clamped, toleranceBefore: .zero, toleranceAfter: .zero) { [weak self] finished in
            Task { @MainActor in
                guard let self, self.seekID == id else { return }
                self.seeking = false
                self.updateTime()
                if self.resumeAtStart && finished { self.player?.playImmediately(atRate: self.speed) }
                self.resumeAtStart = false
            }
        }
    }

    func fail() {
        close()
        failed = true
    }

    func close() {
        pause()
        seekID += 1
        seeking = false
        status = nil
        control = nil
        if let clock { player?.removeTimeObserver(clock) }
        clock = nil
        player?.currentItem?.cancelPendingSeeks()
        player?.replaceCurrentItem(with: nil)
        player = nil
        track = nil
        ready = false
        position = 0
    }
}

private struct SwingTransport: View {
    @Environment(\.clubPalette) private var palette
    @Bindable var replay: SwingReplay
    let poses: [SwingPoseFrame]
    @Binding var overlay: Bool
    let canMark: Bool
    let missing: SwingMark?
    let frameNotice: LocalizedStringKey?
    let setMarker: (SwingMark) -> Void

    private var pose: SwingPoseFrame? {
        guard overlay, !replay.seeking, !poses.isEmpty else { return nil }
        let time = replay.position
        var low = 0
        var high = poses.count
        while low < high {
            let mid = (low + high) / 2
            if poses[mid].time < time { low = mid + 1 } else { high = mid }
        }
        let near = poses[max(0, low - 1)..<min(poses.count, low + 1)]
        guard let best = near.min(by: { abs($0.time - time) < abs($1.time - time) }),
              abs(best.time - time) <= 0.022 else { return nil }
        return best
    }

    var body: some View {
        let item = replay.player?.currentItem
        VStack(spacing: 6) {
            SwingMovie(player: replay.player, pose: pose)
                .aspectRatio(max(0.78, replay.aspect), contentMode: .fit)
                .frame(maxHeight: 460)
                .clipShape(RoundedRectangle(cornerRadius: 12))
                .accessibilityHidden(true)
                .overlay(alignment: .topTrailing) {
                    if !poses.isEmpty {
                        Button { overlay.toggle() } label: {
                            Image(systemName: overlay ? "eye.fill" : "eye.slash.fill")
                                .foregroundStyle(.white).frame(width: 44, height: 44)
                                .background(.black.opacity(0.65), in: Circle())
                        }
                        .buttonStyle(.plain)
                        .padding(6)
                        .accessibilityLabel("Show pose overlay")
                        .accessibilityAddTraits(overlay ? .isSelected : [])
                    }
                }
            Slider(value: Binding(get: { replay.position }, set: { replay.seek(to: $0) }),
                   in: replay.bounds) { Text("Video position") }
                .labelsHidden()
                .accessibilityValue(Text(verbatim: SwingReplay.seconds(replay.position)))
            HStack {
                Text(verbatim: SwingReplay.seconds(replay.position))
                Spacer()
                Text(verbatim: SwingReplay.seconds(replay.bounds.upperBound))
            }
            .font(.caption.monospacedDigit()).foregroundStyle(palette.graphite)
            HStack(spacing: 12) {
                Button { replay.step(-1) } label: {
                    Image(systemName: "backward.frame.fill").frame(width: 48, height: 48)
                }
                .accessibilityLabel("Previous frame")
                .disabled(replay.position <= replay.bounds.lowerBound)
                Button(action: replay.togglePlayback) {
                    Image(systemName: replay.playing ? "pause.fill" : "play.fill")
                        .frame(width: 54, height: 54)
                        .background(palette.wash, in: Circle())
                }
                .accessibilityLabel(replay.playing ? Text("Pause") : Text("Play"))
                Button { replay.step(1) } label: {
                    Image(systemName: "forward.frame.fill").frame(width: 48, height: 48)
                }
                .accessibilityLabel("Next frame")
                .disabled(replay.position >= replay.bounds.upperBound)
                if canMark {
                    Menu {
                        ForEach(SwingMark.allCases, id: \.self) { mark in
                            Button(mark.title) { setMarker(mark) }
                        }
                    } label: {
                        Image(systemName: "flag").frame(width: 44, height: 44)
                    }
                    .menuIndicator(.hidden)
                    .accessibilityLabel("Set marker")
                    .disabled(replay.playing)
                }
            }
            .buttonStyle(.plain).foregroundStyle(palette.accent)
            .font(.title2).disabled(replay.seeking)
            if canMark, let missing {
                VStack(spacing: 4) {
                    Text(missing.cue).font(.footnote).multilineTextAlignment(.center)
                        .foregroundStyle(palette.graphite).fixedSize(horizontal: false, vertical: true)
                    Button { setMarker(missing) } label: {
                        Label("Set \(Text(missing.title))", systemImage: "flag.fill")
                            .frame(maxWidth: .infinity, minHeight: GolfSpace.target)
                            .foregroundStyle(palette.paper).background(palette.accent, in: RoundedRectangle(cornerRadius: 10))
                    }
                    .buttonStyle(.plain).disabled(replay.seeking).opacity(replay.seeking ? 0.5 : 1)
                    .accessibilityHint(Text(missing.cue))
                }
            }
            if let frameNotice {
                Text(frameNotice).font(.footnote).foregroundStyle(palette.claret)
            }
            Picker("Playback speed", selection: $replay.speed) {
                Text(verbatim: "0.25×").tag(Float(0.25))
                Text(verbatim: "0.5×").tag(Float(0.5))
                Text(verbatim: "1×").tag(Float(1))
            }
            .pickerStyle(.segmented)
            .labelsHidden()
        }
        .onReceive(NotificationCenter.default.publisher(for: AVPlayerItem.timeJumpedNotification).receive(on: DispatchQueue.main)) { note in
            if let changed = note.object as? AVPlayerItem, changed === item { replay.updateTime() }
        }
    }
}

private struct SwingMovie: UIViewRepresentable {
    let player: AVPlayer?
    let pose: SwingPoseFrame?

    func makeUIView(context: Context) -> MovieSurface { MovieSurface() }

    func updateUIView(_ view: MovieSurface, context: Context) {
        if view.movie.player !== player { view.movie.player = player }
        if view.pose?.time != pose?.time {
            view.pose = pose
            view.setNeedsLayout()
        }
    }

    static func dismantleUIView(_ view: MovieSurface, coordinator: ()) { view.movie.player = nil }

    final class MovieSurface: UIView {
        override class var layerClass: AnyClass { AVPlayerLayer.self }
        var movie: AVPlayerLayer { layer as! AVPlayerLayer }
        var pose: SwingPoseFrame?
        private let bones = CAShapeLayer()
        private let dots = CAShapeLayer()
        private var rectangle: NSKeyValueObservation?
        private var display: NSKeyValueObservation?
        private static let edges = [
            ("nose", "neck"), ("neck", "root"), ("leftShoulder", "rightShoulder"),
            ("leftHip", "rightHip"), ("neck", "leftShoulder"), ("neck", "rightShoulder"),
            ("leftShoulder", "leftElbow"), ("leftElbow", "leftWrist"),
            ("rightShoulder", "rightElbow"), ("rightElbow", "rightWrist"),
            ("leftShoulder", "leftHip"), ("rightShoulder", "rightHip"),
            ("leftHip", "leftKnee"), ("leftKnee", "leftAnkle"),
            ("rightHip", "rightKnee"), ("rightKnee", "rightAnkle")
        ]

        init() {
            super.init(frame: .zero)
            backgroundColor = .black
            movie.videoGravity = .resizeAspect
            bones.strokeColor = UIColor.systemMint.cgColor
            bones.fillColor = nil
            bones.lineWidth = 2.5
            bones.shadowColor = UIColor.black.cgColor
            bones.shadowOpacity = 0.9
            bones.shadowRadius = 1
            bones.shadowOffset = .zero
            dots.strokeColor = UIColor.black.cgColor
            dots.fillColor = UIColor.white.cgColor
            layer.addSublayer(bones)
            layer.addSublayer(dots)
            rectangle = movie.observe(\.videoRect, options: [.new]) { [weak self] _, _ in
                Task { @MainActor in self?.setNeedsLayout() }
            }
            display = movie.observe(\.isReadyForDisplay, options: [.new]) { [weak self] _, _ in
                Task { @MainActor in self?.setNeedsLayout() }
            }
        }

        required init?(coder: NSCoder) { nil }

        override func layoutSubviews() {
            super.layoutSubviews()
            CATransaction.begin()
            CATransaction.setDisableActions(true)
            defer { CATransaction.commit() }
            // videoRect already includes the track transform and all aspect-fit bars.
            let rect = movie.videoRect
            guard let pose, movie.isReadyForDisplay, !rect.isEmpty else {
                bones.path = nil
                dots.path = nil
                return
            }
            bones.frame = rect
            dots.frame = rect
            let points = pose.joints.filter { (0...1).contains($0.value.x) && (0...1).contains($0.value.y) }
                .mapValues { CGPoint(x: $0.x * rect.width, y: $0.y * rect.height) }
            let lines = CGMutablePath()
            for (from, to) in Self.edges {
                guard let a = points[from], let b = points[to] else { continue }
                lines.move(to: a)
                lines.addLine(to: b)
            }
            let circles = CGMutablePath()
            for point in points.values {
                circles.addEllipse(in: CGRect(x: point.x - 3, y: point.y - 3, width: 6, height: 6))
            }
            bones.path = lines
            dots.path = circles
        }
    }
}

struct SwingVideoReview: View {
    let url: URL
    let clip: SwingVideo
    let initialSegmentID: UUID?
    let store: SwingVideoStore
    let golfer: String?
    let tabRoot: Bool
    let save: (SwingVideo, [SwingVideoSegment], SwingVideoAngle?, [ClosedRange<Double>]) throws -> SwingVideo

    var body: some View {
        SwingReviewPage(url: url, context: clip.context, caddie: clip.context.roundCaddie ?? .preferred(),
                        store: store, golfer: golfer, tabRoot: tabRoot, save: save,
                        session: SwingSession(clip: clip, initialSegmentID: initialSegmentID),
                        fullTrim: SwingVideoSegment(range: 0...clip.duration, id: clip.id))
            .id(url)
    }
}

private extension SwingMark {
    var title: LocalizedStringKey {
        switch self {
        case .takeaway: "Takeaway"
        case .top: "Top of swing"
        case .impact: "Approx. impact"
        }
    }

    var cue: LocalizedStringKey {
        switch self {
        case .takeaway: "Step to the first frame where your hands move away from address."
        case .top: "Step to the turn from backswing to downswing."
        case .impact: "Step to the hands’ return near address, not ball contact."
        }
    }
}

private struct SwingSession {
    var clip: SwingVideo
    let explicitlyOpened: Bool
    var angle: SwingVideoAngle?
    var segments: [SwingVideoSegment]
    var selectedID: UUID?
    var drafts: [UUID: SwingMarkers] = [:]
    var dismissed: [ClosedRange<Double>]
    let suppressLegacyEstimates: Bool

    init(clip: SwingVideo, initialSegmentID: UUID? = nil) {
        self.clip = clip
        explicitlyOpened = initialSegmentID != nil
        angle = clip.context.angle
        segments = clip.reviewSegments
        dismissed = clip.dismissedRanges ?? []
        selectedID = initialSegmentID ?? SwingVideoSegment.preferred(in: segments)
        suppressLegacyEstimates = segments.isEmpty && clip.clearedTiming == true
        for swing in segments {
            drafts[swing.id] = SwingMarkers(saved: swing.timing, edited: swing.clearedTiming)
        }
    }

    var selected: SwingVideoSegment? { segments.first { $0.id == selectedID } }
    var protectedTimes: [UUID: [Double]] { drafts.mapValues(\.manualValues) }

    mutating func reconcile(_ analysis: SwingVideoAnalysis?, angle newAngle: SwingVideoAngle?,
                            duration: Double, preferShot: Bool) {
        let previous = selected?.range
        let changedAngle = newAngle != angle
        if changedAngle {
            segments.removeAll { !$0.hasEdits && drafts[$0.id]?.edited != true }
            angle = newAngle
        }
        let matches = SwingVideoSegment.matching(newAngle.flatMap { analysis?.timings[$0] } ?? [],
                                                 keeping: segments, duration: duration,
                                                 suppressEstimates: suppressLegacyEstimates,
                                                 possible: analysis?.possible ?? [], dismissed: dismissed,
                                                 protecting: protectedTimes)
        segments = matches.segments
        var updated: [UUID: SwingMarkers] = [:]
        for swing in segments {
            var draft = drafts[swing.id] ?? SwingMarkers(saved: swing.timing, edited: swing.clearedTiming)
            if changedAngle { draft.discardEstimates() }
            draft.discardEstimates(outside: swing.range)
            if !draft.edited, let estimate = matches.estimates[swing.id] {
                draft.suggest(estimate.markers, in: swing.range)
            }
            updated[swing.id] = draft
        }
        drafts = updated
        if preferShot && !explicitlyOpened {
            selectedID = SwingVideoSegment.preferred(in: segments)
        } else if selected == nil {
            let sameSwing = previous.flatMap { range in
                segments.first { $0.range.contains((range.lowerBound + range.upperBound) / 2) }
            }
            selectedID = sameSwing?.id
        }
    }
}

private struct SwingTrimControls: View {
    @Environment(\.clubPalette) private var palette
    let replay: SwingReplay
    let segment: SwingVideoSegment
    let available: ClosedRange<Double>
    let markers: SwingMarkers
    let save: (ClosedRange<Double>) -> Bool
    var isolate: (() -> Void)?
    @State private var draft: ClosedRange<Double>?
    @State private var dragging = false
    @State private var expanded = false

    private var range: ClosedRange<Double> { draft ?? segment.range }

    var body: some View {
        if isolate != nil {
            ClubCard(title: "Adjust trim", spacing: 8) { controls }
        } else {
            DisclosureGroup("Adjust trim", isExpanded: $expanded) { controls }
                .onChange(of: expanded) { if expanded { replay.interacted = true } }
        }
    }

    @ViewBuilder private var controls: some View {
        let options = segment.trimOptions(in: available, protecting: markers.manualValues)
        endpoint(start: true, limits: options.start)
        endpoint(start: false, limits: options.end)
        CaddieAction(title: "Preview swing", symbol: "play.fill") { replay.restart() }
        if let isolate {
            CaddieAction(title: "Use this range", symbol: "scissors", action: isolate)
            Text("Set the start and end, then use this range to review it as a swing.")
                .font(.footnote).foregroundStyle(palette.graphite)
        }
        CaddieAction(title: "Reset trim", symbol: "arrow.uturn.backward") {
            apply(options.reset)
        }
        .disabled(segment.range == options.reset)
        Text("Saved and manual markers stay in range. Trimming never changes the original video.")
            .font(.footnote).foregroundStyle(palette.graphite)
    }

    @ViewBuilder private func endpoint(start: Bool, limits: ClosedRange<Double>) -> some View {
        let title: LocalizedStringKey = start ? "Trim start" : "Trim end"
        let current = start ? range.lowerBound : range.upperBound
        let value = Binding(get: { current }, set: { value in
            replay.interacted = true
            let next = start ? value...range.upperBound : range.lowerBound...value
            if dragging {
                draft = next
                replay.select(next, preview: value)
            } else {
                apply(next, preview: value)
            }
        })
        CaddieValue(title: title, value: SwingReplay.seconds(current))
        if limits.upperBound > limits.lowerBound {
            HStack {
                Slider(value: value, in: limits, onEditingChanged: { active in
                    dragging = active
                    if !active, let draft { apply(draft, preview: start ? draft.lowerBound : draft.upperBound) }
                }) { Text(title) }
                    .labelsHidden()
                    .accessibilityValue(Text(verbatim: SwingReplay.seconds(current)))
                Stepper(value: value, in: limits, step: 0.1) { Text(title) }
                    .labelsHidden().fixedSize()
                    .accessibilityValue(Text(verbatim: SwingReplay.seconds(current)))
            }
        }
    }

    private func apply(_ next: ClosedRange<Double>, preview: Double? = nil) {
        draft = nil
        if save(next) { replay.select(next, preview: preview) }
        else { replay.select(segment.range) }
    }
}

@MainActor @Observable
private final class SwingAdvice {
    enum State { case idle, sending, stopped, failed, complete }
    private(set) var state = State.idle
    private(set) var reply = ""
    private(set) var connection: ParConnection?
    private(set) var loaded = false
    private var pending: Task<Void, Never>?
    private var generation = 0

    private nonisolated static func readConnection() async -> ParConnection? {
        ParConnection.load()
    }

    func refresh() async {
        let current = await Self.readConnection()
        guard !Task.isCancelled else { return }
        if current != connection { reset() }
        connection = current
        loaded = true
    }

    func reset(stopped: Bool = false) {
        generation += 1
        pending?.cancel()
        pending = nil
        reply = ""
        state = stopped ? .stopped : .idle
    }

    func send(_ request: SwingVideoFeedback) {
        guard let approved = connection, state != .sending else { return }
        reset()
        state = .sending
        let id = generation
        pending = Task {
            let current = await Self.readConnection()
            guard generation == id, !Task.isCancelled else { return }
            guard current == approved,
                  let service = ParChatService(endpoint: approved.endpoint, token: approved.token) else {
                connection = current
                state = .failed
                pending = nil
                return
            }
            let config = URLSessionConfiguration.ephemeral
            config.urlCache = nil
            config.httpCookieStorage = nil
            config.urlCredentialStorage = nil
            config.timeoutIntervalForResource = 60
            let session = URLSession(configuration: config)
            defer { session.invalidateAndCancel() }
            let authorized: @MainActor @Sendable () -> Bool = {
                self.generation == id && self.connection == approved && !Task.isCancelled
            }
            let result = await request.send(using: service, session: session, authorized: authorized) { text in
                if authorized() { self.reply = text }
            }
            guard authorized() else { return }
            let latest = await Self.readConnection()
            guard authorized() else { return }
            pending = nil
            connection = latest
            if latest == approved, let result {
                reply = result
                state = .complete
            } else {
                reply = ""
                state = .failed
            }
        }
    }
}

private struct SwingAdvicePanel: View {
    @Environment(AppState.self) private var appState
    @Environment(\.locale) private var locale
    @Environment(\.clubPalette) private var palette
    @Environment(\.scenePhase) private var phase
    let golfer: String?
    let request: SwingVideoFeedback
    let caddie: Caddie
    let advice: SwingAdvice
    let pause: () -> Void
    @State private var expanded = false
    @State private var onlineExpanded = false
    @State private var settings = false

    var body: some View {
        DisclosureGroup("Ask Caddie", isExpanded: $expanded) {
            if let reference = SwingReference.lookup("Tempo", in: .init(golfer: golfer),
                                                     lessons: appState.swingLessons, thoughts: appState.swingThoughts,
                                                     language: ClubLanguage.match(locale.identifier)) {
                SwingReferenceLabel(citation: reference.citation)
                ParAnswer(notebook: reference.text).equatable()
                Divider()
                DisclosureGroup("Online", isExpanded: $onlineExpanded) { measurementFeedback }
            } else {
                measurementFeedback
            }
        }
        .padding(.horizontal, 14).padding(.vertical, 8).golfSurface(palette)
        .task(id: expanded && phase == .active && !settings) {
            if expanded, phase == .active, !settings { await advice.refresh() }
        }
        .onChange(of: expanded) {
            if !expanded { onlineExpanded = false; advice.reset() }
        }
        .onChange(of: onlineExpanded) { if !onlineExpanded { advice.reset() } }
        .onDisappear { advice.reset() }
        .sheet(isPresented: $settings) {
            NavigationStack { ParSettings {} }
        }
    }

    private var measurementFeedback: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("Optional · English tempo coaching from \(caddie.rawValue)")
                .font(.headline)
            Text("Send only these three measurements to your OpenClaw bridge and its model. No clip, audio, pose data, notes, history or memory. Clubhouse won’t save the reply.")
                .font(.subheadline).foregroundStyle(palette.graphite)
            CaddieValue(title: "Backswing", value: request.backswingSeconds + " s")
            CaddieValue(title: "Downswing", value: request.downswingSeconds + " s")
            CaddieValue(title: "Backswing : downswing", value: request.tempo)
            Divider()
            if advice.loaded {
                CaddieDestination(endpoint: advice.connection?.endpoint)
                if advice.state == .failed {
                    Text("No reply. Check the connection and review the destination before retrying.")
                        .foregroundStyle(palette.claret)
                } else if advice.state == .stopped {
                    Text("Request stopped").foregroundStyle(palette.graphite)
                }
                if advice.state == .sending {
                    HStack {
                        ProgressView()
                        CaddieAction(title: "Stop", symbol: "stop.fill") { advice.reset(stopped: true) }
                    }
                } else {
                    if advice.connection != nil {
                        CaddieAction(title: advice.state == .failed || advice.state == .stopped
                                     ? "Retry sending measurements" : "Send measurements",
                                     symbol: "paperplane") {
                            pause()
                            advice.send(request)
                        }
                        .disabled(phase != .active)
                    }
                    if advice.connection == nil || advice.state == .failed {
                        CaddieAction(title: "Caddie Settings", symbol: "gearshape") {
                            pause()
                            settings = true
                        }
                    }
                }
                if !advice.reply.isEmpty {
                    Text(verbatim: advice.reply).textSelection(.enabled).fixedSize(horizontal: false, vertical: true)
                }
            } else {
                ProgressView()
            }
        }
    }
}

private struct SwingReviewPage: View {
    private enum Scan: Equatable {
        case whole
        case focused(SwingMarkerFocus)

        var focus: SwingMarkerFocus? {
            if case let .focused(request) = self { return request }
            return nil
        }
    }

    @Environment(\.clubPalette) private var palette
    @Environment(\.scenePhase) private var phase
    @Environment(\.locale) private var locale
    let url: URL
    let context: SwingVideoContext
    let caddie: Caddie
    let store: SwingVideoStore
    let golfer: String?
    let tabRoot: Bool
    let save: (SwingVideo, [SwingVideoSegment], SwingVideoAngle?, [ClosedRange<Double>]) throws -> SwingVideo
    @State var session: SwingSession
    @State var fullTrim: SwingVideoSegment
    @State private var replay = SwingReplay()
    @State private var reload = 0
    @State private var analysis: SwingVideoAnalysis?
    @State private var analysisFailed = false
    @State private var scan: Scan? = .whole
    @State private var focusedAnalysis: SwingVideoAnalysis?
    @State private var attempts: [SwingMarkerFocus] = []
    @State private var issues: [UUID: SwingMarkerReport.Issue] = [:]
    @State private var frameNotice: LocalizedStringKey?
    @State private var scanNotice: LocalizedStringKey?
    @State private var removing: SwingVideoSegment?
    @State private var progress = 0.0
    @State private var overlay = true
    @State private var saveFailed = false
    @State private var feedback = SwingAdvice()
    @State private var comparing = false
    @State private var resumePosition: Double?

    private var markers: SwingMarkers {
        session.selectedID.flatMap { session.drafts[$0] } ?? SwingMarkers(saved: nil, edited: false)
    }

    private var focus: SwingMarkerFocus? {
        guard let swing = session.selected, let angle = session.angle else { return nil }
        return SwingMarkerFocus(swing: swing, angle: angle, in: session.segments, duration: replay.duration)
    }

    private var automaticFocus: SwingMarkerFocus? {
        guard !comparing, phase == .active, replay.ready, scan == nil, !analysisFailed, let analysis,
              let swing = session.selected, let focus, !session.suppressLegacyEstimates,
              !analysis.multiplePeople.contains(where: focus.selection.contains),
              focus.needsAutomaticPass(swing: swing, draft: markers, previous: attempts, retimed: analysis.retimed)
        else { return nil }
        return focus
    }

    private var header: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(verbatim: context.golfer ?? String(localized: "Guest · separate profile", locale: locale))
                .font(palette.displayFont(.headline))
            context.location.font(.subheadline).foregroundStyle(palette.saddle)
            SwingAnglePicker(angle: session.angle, select: changeAngle)
            if session.angle == nil {
                Text("Choose the camera angle to check for automatic timing.")
                    .font(.footnote).foregroundStyle(palette.graphite)
            }
            if replay.ready { scanStatus }
            if saveFailed {
                Text("Couldn’t save changes. Try again.").foregroundStyle(palette.claret)
            }
        }
    }

    @ViewBuilder private var scanStatus: some View {
        if let scan {
            ProgressView(value: progress) {
                Text(scan == .whole ? LocalizedStringKey("Finding swings…") : "Re-analyzing range…")
            }
            .font(.footnote).foregroundStyle(palette.graphite)
        } else if analysisFailed {
            Text("Analysis couldn’t finish. You can still mark the swing manually.")
                .font(.footnote).foregroundStyle(palette.claret)
        } else if session.segments.isEmpty, analysis != nil {
            Text("No swing found. Adjust the trim or isolate a swing at the playhead.")
                .font(.footnote).foregroundStyle(palette.graphite)
        }
        if !session.segments.isEmpty {
            segmentPicker
            if let swing = session.selected {
                shotActions(swing)
            } else if let preferred = SwingVideoSegment.preferred(in: session.segments) {
                Text("Swing ranges: \(session.segments.count)").font(.footnote)
                let pinned = session.segments.contains { $0.isMyShot == true }
                CaddieAction(title: pinned ? "Jump to my shot" : "Jump to latest swing",
                             symbol: "forward.end.fill") { select(preferred) }
            }
        }
        if let scanNotice { Text(scanNotice).font(.footnote).foregroundStyle(palette.graphite) }
    }

    private func shotActions(_ swing: SwingVideoSegment) -> some View {
        let pinned = swing.isMyShot == true
        let next = session.segments.first { $0.range.lowerBound >= swing.range.upperBound }
        let mark = Button {
            replay.interacted = true
            var updated = session
            updated.segments = SwingVideoSegment.marking(pinned ? nil : swing.id, in: session.segments)
            commit(updated)
        } label: {
            Label(pinned ? LocalizedStringKey("Unmark my shot") : "Mark as my shot",
                  systemImage: pinned ? "pin.slash" : "pin")
                .frame(minHeight: GolfSpace.target)
        }
        let advance = Button {
            if let next { select(next.id) }
            else {
                let end = min(swing.range.upperBound, swing.activityRange.upperBound + 0.35)
                select(nil, preview: end)
            }
        } label: {
            Label(next == nil ? LocalizedStringKey("Review after swing") : "Next swing", systemImage: "forward.end")
                .frame(minHeight: GolfSpace.target)
        }
        return ViewThatFits(in: .horizontal) {
            HStack { mark.fixedSize(); Spacer(minLength: 12); advance.fixedSize() }
            VStack(alignment: .leading, spacing: 0) { mark; advance }
        }
        .buttonStyle(.plain).font(.subheadline.weight(.medium)).foregroundStyle(palette.accent)
    }

    @ViewBuilder private var playback: some View {
        let allPoses = focusedAnalysis?.poses ?? analysis?.poses ?? []
        let poses = session.selected.map { swing in allPoses.filter { swing.range.contains($0.time) } } ?? allPoses
        SwingTransport(replay: replay, poses: poses, overlay: $overlay,
                       canMark: session.selectedID != nil, missing: markers.missing,
                       frameNotice: frameNotice, setMarker: setMarker)
        if let swing = session.selected {
            if let angle = session.angle {
                SwingPositionsView(url: url, range: swing.range, angle: angle,
                                   poses: poses,
                                   takeaway: markers.values[.takeaway], top: markers.values[.top],
                                   impact: markers.values[.impact], onInspect: {
                    replay.interacted = true
                    replay.pause()
                }) { time in
                    guard session.selectedID == swing.id, session.selected?.range.contains(time) == true else { return }
                    replay.inspectFrame(at: time)
                }
                .id(swing.id)
            }
            markerSection
            if let timing = markers.validated(duration: replay.duration) {
                measurements(timing)
            }
            ClubPanel {
                CaddieAction(title: "Compare swings", symbol: "rectangle.split.2x1", disclosure: true) {
                    replay.interacted = true
                    interrupt()
                    resumePosition = replay.position
                    comparing = true
                }
                Divider()
                SwingTrimControls(replay: replay, segment: swing,
                                  available: swing.available(in: session.segments, duration: replay.duration),
                                  markers: markers, save: { updateTrim($0, id: swing.id) })
                    .id(swing.id)
                Divider()
                focusedAction(swing)
            }
        } else {
            manualSwing
            SwingTrimControls(replay: replay, segment: fullTrim, available: fullTrim.original,
                              markers: markers, save: previewFullTrim, isolate: isolateTrim)
        }
        if scan == nil { analysisSection }
    }

    var body: some View {
        CaddiePage {
            header
            if replay.failed {
                Text("Couldn’t play this clip. Check that it’s available on this device.")
                    .foregroundStyle(palette.claret)
                CaddieAction(title: "Retry", symbol: "arrow.clockwise") { reload += 1 }
            } else if replay.ready {
                playback
            } else {
                ProgressView("Opening clip…").frame(maxWidth: .infinity, minHeight: 180)
            }
        }
        .navigationTitle("Swing replay")
        .navigationDestination(isPresented: $comparing) {
            if let swing = session.selected {
                SwingComparisonView(store: store, golfer: golfer, clip: session.clip, segment: swing,
                                    timing: markers.validated(duration: session.clip.duration))
                    .clubTabClearance(tabRoot)
            }
        }
        .task(id: reload) {
            guard (try? store.url(for: session.clip, golfer: golfer)) == url else {
                replay.fail()
                return
            }
            await replay.prepare(url)
        }
        .onChange(of: replay.ready) { _, ready in
            if ready {
                replay.select(session.selected?.range ?? fullTrim.range, preview: resumePosition)
                resumePosition = nil
            }
        }
        .task(id: !comparing && phase == .active && replay.ready ? scan : nil) {
            if !comparing, phase == .active, replay.ready, let scan { await analyze(scan) }
        }
        .task(id: automaticFocus) {
            guard let requested = automaticFocus else { return }
            // Don't launch a high-resolution pass for each entry while browsing.
            try? await Task.sleep(for: .milliseconds(400))
            guard !Task.isCancelled, automaticFocus == requested else { return }
            beginFocus(requested)
        }
        .alert("Remove this detection?", isPresented: Binding(get: { removing != nil }, set: {
            if !$0 { removing = nil }
        }), presenting: removing) { swing in
            Button("Remove", role: .destructive) { dismissDetection(swing) }
            Button("Cancel", role: .cancel) {}
        } message: { _ in
            Text("Clubhouse will skip this detection on future scans. You can still add a range manually.")
        }
        .onChange(of: phase) { _, value in
            if value != .active { interrupt() }
        }
        .onChange(of: replay.failed) { _, failed in
            if failed { interrupt() }
        }
        .onChange(of: caddie) { feedback.reset() }
        .onReceive(NotificationCenter.default.publisher(for: AVAudioSession.interruptionNotification).receive(on: DispatchQueue.main)) { _ in
            replay.pause()
        }
        .onReceive(NotificationCenter.default.publisher(for: AVAudioSession.mediaServicesWereResetNotification).receive(on: DispatchQueue.main)) { _ in
            if replay.player != nil { replay.fail() }
        }
        .onReceive(NotificationCenter.default.publisher(for: AVPlayerItem.failedToPlayToEndTimeNotification).receive(on: DispatchQueue.main)) { note in
            if let item = note.object as? AVPlayerItem, item === replay.player?.currentItem { replay.fail() }
        }
        .onReceive(NotificationCenter.default.publisher(for: AVPlayerItem.didPlayToEndTimeNotification).receive(on: DispatchQueue.main)) { note in
            if let item = note.object as? AVPlayerItem, item === replay.player?.currentItem { replay.finished() }
        }
        .onDisappear {
            interrupt()
            replay.close()
        }
    }

    private func interrupt() {
        replay.pause()
        feedback.reset()
    }

    private func analyze(_ job: Scan) async {
        progress = 0
        analysisFailed = false
        do {
            let result = try await SwingVideoAnalyzer.analyze(url: url, focus: job.focus) { value in
                if !Task.isCancelled, scan == job { progress = value }
            }
            try Task.checkCancellation()
            guard !comparing, scan == job, phase == .active, replay.ready else { return }
            scan = nil
            switch job {
            case .whole:
                analysis = result
                refresh(angle: session.angle)
            case let .focused(request):
                guard request == focus, let report = result.markerReport else { return }
                focusedAnalysis = result
                let id = request.id
                if markers.saved != nil || markers.cleared {
                    scanNotice = "Range checked. Your marker edits were kept."
                } else {
                    var draft = markers
                    if analysis?.multiplePeople.contains(where: request.selection.contains) == true {
                        issues[id] = .multiplePeople
                    } else if analysis?.retimed == true {
                        issues[id] = .retimed
                    } else {
                        issues[id] = report.issue
                        draft.suggest(report.values, in: request.selection)
                    }
                    if draft != markers {
                        feedback.reset()
                        session.drafts[id] = draft
                    } else if !draft.values.isEmpty {
                        scanNotice = "No new markers. Your existing times were kept."
                    }
                }
            }
        } catch {
            guard !Task.isCancelled, scan == job else { return }
            scan = nil
            analysisFailed = true
        }
    }

    private func clearFocus() {
        if case .focused = scan { scan = nil }
        if analysis != nil { analysisFailed = false }
        focusedAnalysis = nil
        scanNotice = nil
        frameNotice = nil
    }

    private func beginFocus(_ request: SwingMarkerFocus) {
        if !attempts.contains(request), attempts.count < 12 { attempts.append(request) }
        scanNotice = nil
        progress = 0
        scan = .focused(request)
    }

    private func focusedAction(_ swing: SwingVideoSegment) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            if scan?.focus != nil {
                ProgressView(value: progress) { Text("Re-analyzing range…") }
            } else if let scanNotice {
                Text(scanNotice).font(.footnote).foregroundStyle(palette.graphite)
            }
            if session.angle != nil {
                if let focus {
                    CaddieAction(title: "Re-analyze range", symbol: "viewfinder") {
                        replay.pause()
                        feedback.reset()
                        clearFocus()
                        beginFocus(focus)
                    }
                    .disabled(scan?.focus != nil)
                } else {
                    Text("Trim to 12 seconds or less to re-analyze this range.")
                        .font(.footnote).foregroundStyle(palette.graphite)
                }
            }
            if swing.automatic, swing.isMyShot != true, swing.timing == nil, markers.manualValues.isEmpty {
                CaddieAction(title: "Remove detection", symbol: "minus.circle", destructive: true) {
                    removing = swing
                }
            }
        }
    }

    private func changeAngle(_ newValue: SwingVideoAngle) {
        clearFocus()
        issues.removeAll()
        if session.selectedID != nil { replay.interacted = true }
        refresh(angle: newValue)
    }

    private func refresh(angle: SwingVideoAngle?) {
        let preferShot = SwingVideoSegment.shouldPreferShot(
            playing: replay.playing, interacted: replay.interacted, position: replay.position, start: replay.bounds.lowerBound
        )
        let previous = session.selected
        var next = session
        next.reconcile(analysis, angle: angle, duration: replay.duration, preferShot: preferShot)
        guard commit(next) else { return }
        if previous?.id != next.selectedID {
            replay.select(next.selected?.range)
        } else if let range = next.selected?.range, previous?.range != range {
            replay.reviseBounds(range)
        }
    }

    @discardableResult private func commit(_ next: SwingSession) -> Bool {
        guard !comparing else { return false }
        var next = next
        do {
            if next.segments != session.segments || next.angle != session.angle || next.dismissed != session.dismissed {
                next.clip = try save(session.clip, next.segments, next.angle, next.dismissed)
            }
            feedback.reset()
            session = next
            saveFailed = false
            return true
        } catch {
            saveFailed = true
            return false
        }
    }

    private func segmentTitle(_ id: UUID?) -> Text {
        guard let index = session.segments.firstIndex(where: { $0.id == id }) else { return Text("Full video") }
        let swing = session.segments[index]
        var detail = String(format: "%.2f–%.2f s", swing.range.lowerBound, swing.range.upperBound)
        let timing = session.drafts[swing.id]?.validated(duration: replay.duration)
        if let timing {
            detail += String(format: " · %.2f:1", timing.ratio)
        }
        if swing.isMyShot == true {
            return Text("My shot · \(index + 1) of \(session.segments.count) · \(detail)")
        }
        if swing.possible == true, timing == nil {
            return Text("Possible swing \(index + 1) of \(session.segments.count) · \(detail)")
        }
        return Text("Swing \(index + 1) of \(session.segments.count) · \(detail)")
    }

    private var segmentPicker: some View {
        CaddieChoice(title: "Playback", selection: Binding(get: { session.selectedID }, set: { select($0) })) {
            segmentTitle(session.selectedID)
        } choices: {
            Text("Full video").tag(UUID?.none)
            ForEach(session.segments) { swing in
                segmentTitle(swing.id).tag(Optional(swing.id))
            }
        }
        .font(.subheadline)
        .accessibilityLabel("Playback")
        .accessibilityValue(segmentTitle(session.selectedID))
    }

    private func select(_ id: UUID?, preview: Double? = nil) {
        clearFocus()
        feedback.reset()
        replay.interacted = true
        session.selectedID = id
        fullTrim.range = fullTrim.original
        replay.select(session.selected?.range, preview: id == nil ? (preview ?? replay.position) : nil)
    }

    private var manualSwing: some View {
        VStack(alignment: .leading, spacing: 6) {
            CaddieAction(title: "Isolate swing here", symbol: "scissors") {
                replay.pause()
                if let manual = SwingVideoSegment.manual(at: replay.position, in: session.segments,
                                                        duration: replay.duration, protecting: session.protectedTimes) {
                    add(manual)
                } else if let current = session.segments.first(where: { $0.range.contains(replay.position) }) {
                    select(current.id)
                } else {
                    scanNotice = "Choose a longer range outside existing swings."
                }
            }
            if session.segments.count >= SwingVideoSegment.limit {
                Text("This video has reached the limit of \(SwingVideoSegment.limit) swings.")
                    .font(.footnote).foregroundStyle(palette.claret)
            } else {
                Text("Scrub to the start of a swing, then isolate it. Playback pauses automatically.")
                    .font(.footnote).foregroundStyle(palette.graphite)
            }
        }
    }

    private func previewFullTrim(_ range: ClosedRange<Double>) -> Bool {
        guard session.selectedID == nil else { return false }
        replay.interacted = true
        scanNotice = nil
        fullTrim.range = range
        return true
    }

    private func isolateTrim() {
        replay.pause()
        let range = fullTrim.range
        if add(SwingVideoSegment(range: range)) { return }
        let overlaps = session.segments.filter {
            range.lowerBound < $0.range.upperBound && range.upperBound > $0.range.lowerBound
        }
        if overlaps.count == 1, let existing = overlaps.first,
           existing.automatic, !existing.hasEdits, session.drafts[existing.id]?.manualValues.isEmpty == true {
            // A scan can finish while the golfer is choosing the endpoints.
            // Use their trim instead of blocking it with a fresh suggestion.
            select(existing.id)
            if updateTrim(range, id: existing.id) { replay.select(range) }
            return
        }
        scanNotice = "Choose a longer range outside existing swings."
    }

    @discardableResult private func add(_ swing: SwingVideoSegment) -> Bool {
        guard let segments = SwingVideoSegment.fitted(session.segments + [swing], duration: replay.duration,
                                                      protecting: session.protectedTimes) else {
            scanNotice = "Choose a longer range outside existing swings."
            return false
        }
        var next = session
        next.segments = segments
        next.drafts[swing.id] = SwingMarkers(saved: nil, edited: false)
        guard commit(next) else { return false }
        select(swing.id)
        return true
    }

    private func updateTrim(_ range: ClosedRange<Double>, id: UUID) -> Bool {
        guard session.selectedID == id, let index = session.segments.firstIndex(where: { $0.id == id }),
              markers.manualValues.allSatisfy(range.contains) else { return false }
        clearFocus()
        replay.interacted = true
        var next = session
        issues[id] = nil
        next.drafts[id]?.discardEstimates(outside: range)
        next.segments[index].range = range
        return commit(next)
    }

    private func dismissDetection(_ swing: SwingVideoSegment) {
        guard swing.automatic, session.selected == swing, swing.timing == nil, markers.manualValues.isEmpty else { return }
        var next = session
        next.dismissed.append(swing.activityRange)
        next.segments.removeAll { $0.id == swing.id }
        next.drafts[swing.id] = nil
        next.selectedID = nil
        if commit(next) { select(nil) }
    }

    private func removeManualSwing() {
        guard let swing = session.selected, !swing.automatic, swing.timing == nil else { return }
        var next = session
        next.segments.removeAll { $0.id == swing.id }
        next.drafts[swing.id] = nil
        next.selectedID = nil
        if commit(next) { select(nil) }
    }

    private var markerSection: some View {
        ClubCard(title: "Swing markers", spacing: 4) {
            if let frameNotice { Text(frameNotice).foregroundStyle(palette.claret) }
            if let reason = markerReason {
                Text(reason).font(.footnote).foregroundStyle(palette.graphite)
            }
            if markers.saved != nil, markers.validated(duration: replay.duration) == markers.saved {
                Text("Saved on this device").font(.footnote).foregroundStyle(palette.graphite)
            } else if !markers.estimated.isEmpty {
                Text("Estimated markers · Check each frame before saving.")
                    .font(.footnote).foregroundStyle(palette.graphite)
            }
            ForEach(SwingMark.allCases, id: \.self) { mark in
                markerRow(mark)
                Divider()
            }
            if markers.values.count == 3 {
                if let timing = markers.validated(duration: replay.duration) {
                    if markers.saved != timing {
                        CaddieAction(title: "Save markers", symbol: "checkmark") { persist(timing) }
                    }
                } else {
                    Text("Not saved. Mark takeaway, top and impact in order, at least 0.1 seconds apart.")
                        .foregroundStyle(palette.claret)
                }
            }
            if saveFailed {
                Text("Couldn’t save changes. Try again.").foregroundStyle(palette.claret)
            }
            DisclosureGroup("How markers work") {
                Text("Tap a time to jump. Set markers at the current frame. Complete manual sets save automatically.")
            }.font(.subheadline).foregroundStyle(palette.graphite)
            if !markers.values.isEmpty {
                CaddieAction(title: "Clear markers", symbol: "xmark.circle", destructive: true) {
                    feedback.reset()
                    persist(nil)
                }
            } else if let swing = session.selected, !swing.automatic, swing.isMyShot != true, !swing.clearedTiming {
                CaddieAction(title: "Remove empty range", symbol: "minus.circle", destructive: true,
                             action: removeManualSwing)
            }
        }
    }

    private var markerReason: LocalizedStringKey? {
        guard let swing = session.selected, markers.missing != nil else { return nil }
        if markers.cleared { return "Markers cleared. Set a frame to start again." }
        if scan?.focus != nil || automaticFocus != nil { return "Checking this swing for markers…" }
        if scan == .whole { return "Finding swings…" }
        if session.angle == nil { return "Choose the camera angle to check for automatic timing." }
        if analysisFailed { return "Analysis couldn’t finish. You can still mark the swing manually." }
        if analysis?.retimed == true || issues[swing.id] == .retimed {
            return "Automatic timing is unavailable for edited playback speeds. Set markers manually."
        }
        if analysis?.multiplePeople.contains(where: swing.range.contains) == true || issues[swing.id] == .multiplePeople {
            return "More than one person was visible. Set the markers for your swing manually."
        }
        if issues[swing.id] == .multipleSwings { return "Several swings are visible. Trim to one swing and re-analyze." }
        if !markers.estimated.isEmpty { return "Check the suggested times and use Set for each missing frame." }
        if issues[swing.id] == .missingPose {
            return "The wrists weren’t visible clearly enough to time this swing. Step through the video and tap Set."
        }
        return "A swing range doesn’t identify exact frames. Use the frame buttons and tap Set."
    }

    private func markerRow(_ mark: SwingMark) -> some View {
        let value = markers.values[mark]
        let label = VStack(alignment: .leading, spacing: 2) {
            Text(mark.title).font(.subheadline.weight(.medium))
            if markers.estimated.contains(mark) {
                Text("Estimated").font(.caption).foregroundStyle(palette.graphite)
            }
        }
        let time = value.map { Text(verbatim: SwingReplay.seconds($0)) } ?? Text("Not set")
        let actions = HStack(spacing: 12) {
            Button {
                if let value { replay.inspectFrame(at: value) }
            } label: {
                time.monospacedDigit().frame(minWidth: 44, minHeight: 44)
            }
            .accessibilityLabel(Text(mark.title))
            .accessibilityValue(time)
            .accessibilityHint("Jump to this marker")
            .disabled(value == nil)
            Button("Set") { setMarker(mark) }
                .buttonStyle(.bordered).frame(minWidth: 44, minHeight: 44)
                .accessibilityLabel("Set \(Text(mark.title))")
                .accessibilityHint("Use the current frame")
                .disabled(replay.seeking)
        }
        return ViewThatFits(in: .horizontal) {
            HStack { label.fixedSize(); Spacer(minLength: 4); actions.fixedSize() }
            VStack(alignment: .leading, spacing: 0) { label; actions }
        }
    }

    private func setMarker(_ mark: SwingMark) {
        guard let swing = session.selected else { return }
        guard let time = replay.frameTime(), swing.range.contains(time) else {
            frameNotice = "Wait for seeking to finish or step to a nearby frame, then tap Set again."
            return
        }
        if case .focused = scan { scan = nil }
        frameNotice = nil
        replay.interacted = true
        feedback.reset()
        scanNotice = nil
        saveFailed = false
        var draft = markers
        draft.set(mark, time: time)
        session.drafts[swing.id] = draft
        if draft.estimated.isEmpty, let timing = draft.validated(duration: replay.duration) { persist(timing) }
    }

    private func persist(_ timing: SwingVideoTiming?) {
        guard let index = session.segments.firstIndex(where: { $0.id == session.selectedID }) else { return }
        if case .focused = scan { scan = nil }
        frameNotice = nil
        replay.interacted = true
        var next = session
        scanNotice = nil
        next.segments[index].timing = timing
        next.segments[index].clearedTiming = timing == nil
        next.drafts[next.segments[index].id] = SwingMarkers(saved: timing, edited: true)
        commit(next)
    }

    private var analysisSection: some View {
        ClubCard(title: "On-device analysis", spacing: 6) {
            if !(focusedAnalysis?.poses ?? analysis?.poses ?? []).isEmpty {
                CaddieToggle(title: "Show pose overlay", isOn: $overlay)
                DisclosureGroup("Details") {
                    Text("Dots are estimates. Gaps mean no reliable pose near this frame. Automatic impact timing uses the wrists’ return near address, not detected contact.")
                }.font(.subheadline).foregroundStyle(palette.graphite)
            } else if !session.segments.isEmpty {
                Text("No reliable pose overlay. You can still trim and mark the swing manually.")
                    .font(.footnote).foregroundStyle(palette.graphite)
            }
            if analysisFailed || analysis == nil {
                CaddieAction(title: "Scan full video", symbol: "arrow.clockwise") {
                    clearFocus()
                    scan = .whole
                }
            }
            if analysis?.limited == true || focusedAnalysis?.limited == true {
                Text("Some frames couldn’t be checked. Use Full video to add any missed swings.")
            }
            if analysis?.retimed == true {
                Text("Automatic timing is unavailable for edited playback speeds. Set markers manually.")
            } else if analysis != nil, session.angle != nil,
                      session.segments.isEmpty || (session.selected?.automatic == true && !markers.edited && markers.values.isEmpty) {
                Text("No reliable automatic timing. Set the markers manually.")
            }
            if analysisFailed || (analysis != nil && session.segments.isEmpty) {
                Text("Keep the camera steady and one golfer’s full body and club in frame. Pause at address before each swing.")
                    .font(.footnote).foregroundStyle(palette.graphite)
            }
        }
    }

    @ViewBuilder private func measurements(_ timing: SwingVideoTiming) -> some View {
        let request = SwingVideoFeedback(timing: timing, caddie: caddie)
        ClubCard(title: "Tempo", spacing: 8) {
            CaddieValue(title: "Backswing", value: SwingReplay.seconds(timing.backswing))
            CaddieValue(title: "Downswing", value: SwingReplay.seconds(timing.downswing))
            CaddieValue(title: "Backswing : downswing", value: String(format: "%.2f:1", timing.ratio))
            DisclosureGroup("How timing works") {
                Text("These are estimates on the video timeline. Slow-motion or retimed clips may change durations and tempo. Replay speed doesn’t change the measurements.")
            }.font(.subheadline).foregroundStyle(palette.graphite)
        }
        if markers.saved != timing || !markers.estimated.isEmpty {
            Text("Provisional tempo. Check and save all three markers before asking Caddie.")
                .font(.footnote).foregroundStyle(palette.graphite)
        } else if let request {
            SwingAdvicePanel(golfer: golfer, request: request, caddie: caddie, advice: feedback, pause: replay.pause)
                .id(session.selectedID)
        } else {
            Text("Check the markers. These measurements are outside the range for Caddie feedback.")
                .font(.footnote).foregroundStyle(palette.graphite)
        }
    }
}
