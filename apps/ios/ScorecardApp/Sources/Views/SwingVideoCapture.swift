import AVFoundation
import CoreTransferable
import ScorecardCore
import SwiftUI
import UniformTypeIdentifiers

struct SwingVideoTransfer: Transferable {
    let incoming: SwingVideoStore.Incoming

    static var transferRepresentation: some TransferRepresentation {
        FileRepresentation(importedContentType: .movie) { file in
            try await Self(incoming: SwingVideoStore.prepare(file.file))
        }
    }
}

struct SwingVideoCamera: UIViewControllerRepresentable {
    enum Failure: Error { case unavailable }

    let finished: @MainActor (Result<URL, Error>?) -> Void

    private static var device: UIImagePickerController.CameraDevice? {
        guard UIImagePickerController.isSourceTypeAvailable(.camera),
              UIImagePickerController.availableMediaTypes(for: .camera)?.contains(UTType.movie.identifier) == true
        else { return nil }
        return [UIImagePickerController.CameraDevice.rear, .front].first { device in
            UIImagePickerController.isCameraDeviceAvailable(device) &&
                UIImagePickerController.availableCaptureModes(for: device)?.contains {
                    $0.intValue == UIImagePickerController.CameraCaptureMode.video.rawValue
                } == true
        }
    }

    static var available: Bool { device != nil }

    func makeCoordinator() -> Coordinator { Coordinator(finished: finished) }

    func makeUIViewController(context: Context) -> UIViewController {
        guard let device = Self.device else {
            Task { @MainActor in finished(.failure(Failure.unavailable)) }
            return UIViewController()
        }
        let picker = UIImagePickerController()
        picker.delegate = context.coordinator
        picker.sourceType = .camera
        picker.cameraDevice = device
        picker.mediaTypes = [UTType.movie.identifier]
        picker.cameraCaptureMode = .video
        picker.videoQuality = .typeHigh
        picker.videoMaximumDuration = 60
        return picker
    }

    func updateUIViewController(_ picker: UIViewController, context: Context) {}

    @MainActor final class Coordinator: NSObject, UIImagePickerControllerDelegate, UINavigationControllerDelegate {
        private let finished: @MainActor (Result<URL, Error>?) -> Void

        init(finished: @escaping @MainActor (Result<URL, Error>?) -> Void) {
            self.finished = finished
        }

        func imagePickerControllerDidCancel(_ picker: UIImagePickerController) {
            finished(nil)
        }

        func imagePickerController(_ picker: UIImagePickerController,
                                   didFinishPickingMediaWithInfo info: [UIImagePickerController.InfoKey: Any]) {
            guard let url = info[.mediaURL] as? URL, url.isFileURL else {
                finished(.failure(SwingVideoStore.Failure.invalidMovie))
                return
            }
            finished(.success(url))
        }
    }
}
