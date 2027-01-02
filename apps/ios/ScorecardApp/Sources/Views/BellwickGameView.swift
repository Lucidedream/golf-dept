import SwiftUI
import UniformTypeIdentifiers
import WebKit

struct BellwickGameView: View {
    @Environment(\.dismiss) private var dismiss
    @Environment(\.scenePhase) private var scenePhase
    @Environment(\.clubPalette) private var palette
    @State private var browser = WKWebView()
    @State private var failed = false
    @State private var course: BellwickFile?
    @State private var exporting = false
    @State private var exportFailed = false

    var body: some View {
        ZStack(alignment: .topTrailing) {
            if failed {
                ContentUnavailableView {
                    Label("Couldn’t open Bellwick.", systemImage: "gamecontroller")
                } actions: {
                    Button("Try Again") { failed = false }
                }
            } else {
                BellwickPage(browser: browser) {
                    failed = true
                } export: { data in
                    course = BellwickFile(data: data)
                    exporting = true
                }
                .ignoresSafeArea(.container)
            }
            Button {
                browser.evaluateJavaScript("window.App?.save()") { _, _ in dismiss() }
            } label: {
                Label("Close", systemImage: "xmark")
                    .labelStyle(.iconOnly)
                    .font(.system(size: 15, weight: .bold))
                    .foregroundStyle(.white)
                    .frame(width: 32, height: 32)
                    .background(.black.opacity(0.65), in: Circle())
                    .frame(width: 44, height: 44)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
        }
        .clubPage(palette)
        .statusBarHidden()
        .persistentSystemOverlays(.hidden)
        .onChange(of: scenePhase) { _, phase in
            if phase != .active { browser.evaluateJavaScript("window.App?.save()") }
        }
        .fileExporter(isPresented: $exporting, document: course, contentType: .json, defaultFilename: "Bellwick") { result in
            if case .failure = result { exportFailed = true }
        }
        .alert("Couldn’t export the course.", isPresented: $exportFailed) {}
    }
}

private struct BellwickFile: FileDocument {
    static let readableContentTypes: [UTType] = [.json]
    let data: Data

    init(data: Data) { self.data = data }

    init(configuration: ReadConfiguration) throws {
        guard let contents = configuration.file.regularFileContents else { throw CocoaError(.fileReadCorruptFile) }
        data = contents
    }

    func fileWrapper(configuration: WriteConfiguration) throws -> FileWrapper {
        FileWrapper(regularFileWithContents: data)
    }
}

private struct BellwickPage: UIViewRepresentable {
    let browser: WKWebView
    let failed: () -> Void
    let export: (Data) -> Void

    func makeCoordinator() -> Coordinator { Coordinator(failed: failed, export: export) }

    func makeUIView(context: Context) -> WKWebView {
        browser.navigationDelegate = context.coordinator
        browser.configuration.userContentController.add(context.coordinator, name: "bellwickExport")
        browser.scrollView.isScrollEnabled = false
        browser.scrollView.contentInsetAdjustmentBehavior = .never
        if let url = Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "planner") {
            browser.loadFileURL(url, allowingReadAccessTo: url.deletingLastPathComponent())
        } else {
            DispatchQueue.main.async { failed() }
        }
        return browser
    }

    func updateUIView(_ view: WKWebView, context: Context) {}

    static func dismantleUIView(_ view: WKWebView, coordinator: Coordinator) {
        view.configuration.userContentController.removeScriptMessageHandler(forName: "bellwickExport")
        view.navigationDelegate = nil
        view.stopLoading()
    }

    @MainActor
    final class Coordinator: NSObject, WKNavigationDelegate, WKScriptMessageHandler {
        let failed: () -> Void
        let export: (Data) -> Void

        init(failed: @escaping () -> Void, export: @escaping (Data) -> Void) {
            self.failed = failed
            self.export = export
        }

        func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
            webView.evaluateJavaScript("!!window.App") { [weak self] ready, _ in
                if ready as? Bool != true { self?.failed() }
            }
        }

        func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
            failed()
        }

        func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
            failed()
        }

        func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
            guard message.frameInfo.isMainFrame, message.frameInfo.request.url?.isFileURL == true,
                  let json = message.body as? String else { return }
            export(Data(json.utf8))
        }
    }
}
