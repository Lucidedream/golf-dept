import AVFoundation
import Observation
import Speech
import UIKit

@Observable
@MainActor
final class ParVoice {
    private let speaker = AVSpeechSynthesizer()
    private var engine: AVAudioEngine?
    private var recognizer: SFSpeechRecognizer?
    private var recognition: SFSpeechRecognitionTask?
    private var request: SFSpeechAudioBufferRecognitionRequest?
    private var timeout: Task<Void, Never>?
    private var captureID: UUID?
    private(set) var listening = false
    private(set) var finishing = false
    private(set) var transcript = ""
    private(set) var notice: String?
    var requesting: Bool { captureID != nil && !listening && !finishing }

    func speak(_ text: String) {
        guard captureID == nil, UIApplication.shared.applicationState == .active else { return }
        stopSpeaking()
        speaker.usesApplicationAudioSession = false
        let line = AVSpeechUtterance(string: text)
        line.voice = AVSpeechSynthesisVoice(language: "en-US")
        speaker.speak(line)
    }

    func stopSpeaking() {
        speaker.stopSpeaking(at: .immediate)
    }

    func stop() {
        stopSpeaking()
        resetCapture()
        transcript = ""
        notice = nil
    }

    func endListening() {
        guard listening, let id = captureID else { return }
        releaseMicrophone()
        listening = false
        finishing = true
        request?.endAudio()
        timeout?.cancel()
        timeout = Task { [weak self] in
            try? await Task.sleep(for: .seconds(2))
            guard !Task.isCancelled, self?.captureID == id else { return }
            self?.complete()
        }
    }

    private func releaseMicrophone() {
        if let engine {
            engine.stop()
            engine.inputNode.removeTap(onBus: 0)
            self.engine = nil
            try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
        }
    }

    private func resetCapture() {
        captureID = nil
        timeout?.cancel()
        timeout = nil
        releaseMicrophone()
        recognition?.cancel()
        recognition = nil
        recognizer = nil
        request = nil
        listening = false
        finishing = false
    }

    private func complete() {
        resetCapture()
        if transcript.isEmpty { notice = "No speech detected. Try again or type instead." }
    }

    func listen() async {
        guard captureID == nil else { return }
        stop()
        let id = UUID()
        captureID = id
        let allowed = await AVAudioApplication.requestRecordPermission()
        guard captureID == id else { return }
        guard allowed else { return unavailable("Microphone access is off.") }
        let authorized = await withCheckedContinuation { continuation in
            SFSpeechRecognizer.requestAuthorization { @Sendable in continuation.resume(returning: $0 == .authorized) }
        }
        guard captureID == id else { return }
        guard authorized else { return unavailable("Speech recognition access is off.") }
        guard UIApplication.shared.applicationState == .active else {
            return unavailable("Tap the microphone again when you’re ready.")
        }
        guard let recognizer = SFSpeechRecognizer(locale: Locale(identifier: "en-US")),
              recognizer.isAvailable, recognizer.supportsOnDeviceRecognition else {
            return unavailable("On-device English dictation isn’t available.")
        }
        let audio = AVAudioSession.sharedInstance()
        do {
            try audio.setCategory(.record, mode: .measurement)
            try audio.setActive(true)
            let engine = AVAudioEngine()
            let input = engine.inputNode
            let format = input.outputFormat(forBus: 0)
            guard format.sampleRate > 0, format.channelCount > 0 else {
                try? audio.setActive(false, options: .notifyOthersOnDeactivation)
                return unavailable("No audio input is available.")
            }
            let request = SFSpeechAudioBufferRecognitionRequest()
            request.requiresOnDeviceRecognition = true
            request.shouldReportPartialResults = true
            request.contextualStrings = ["par", "fairway", "bogey", "putts", "iron", "yards"]
            self.engine = engine
            self.recognizer = recognizer
            self.request = request
            input.installTap(onBus: 0, bufferSize: 1024, format: format, block: Self.capture(request))
            engine.prepare()
            try engine.start()
            listening = true
            recognition = recognizer.recognitionTask(with: request) { @Sendable [weak self] result, error in
                let text = result?.bestTranscription.formattedString
                let done = result?.isFinal == true || error != nil
                Task { @MainActor in
                    guard let self, self.captureID == id else { return }
                    if let text { self.transcript = text }
                    if done { self.complete() }
                }
            }
            timeout = Task { [weak self] in
                try? await Task.sleep(for: .seconds(45))
                guard !Task.isCancelled, self?.captureID == id else { return }
                self?.endListening()
            }
        } catch {
            unavailable("Couldn’t start the microphone.")
        }
    }

    private func unavailable(_ reason: String) {
        resetCapture()
        notice = reason + " You can type instead."
    }

    // The audio tap runs off the main actor.
    nonisolated private static func capture(_ request: SFSpeechAudioBufferRecognitionRequest) -> AVAudioNodeTapBlock {
        { buffer, _ in request.append(buffer) }
    }
}
