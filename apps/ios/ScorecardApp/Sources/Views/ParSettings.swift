import ScorecardCore
import Security
import SwiftUI

struct ParConnection: Codable, Equatable {
    let endpoint: String
    let token: String

    private static var key: [String: Any] {
        [kSecClass as String: kSecClassGenericPassword,
         kSecAttrService as String: Bundle.main.bundleIdentifier! + ".par",
         kSecAttrAccount as String: "chat"]
    }

    static func load() -> Self? {
        var query = key
        query[kSecReturnData as String] = true
        var item: CFTypeRef?
        guard SecItemCopyMatching(query as CFDictionary, &item) == errSecSuccess,
              let data = item as? Data else { return nil }
        return try? JSONDecoder().decode(Self.self, from: data)
    }

    static func save(_ connection: Self?) -> Bool {
        guard let connection else {
            let status = SecItemDelete(key as CFDictionary)
            return status == errSecSuccess || status == errSecItemNotFound
        }
        guard let data = try? JSONEncoder().encode(connection) else { return false }
        let values: [String: Any] = [kSecValueData as String: data,
                                     kSecAttrAccessible as String: kSecAttrAccessibleWhenUnlockedThisDeviceOnly]
        let status = SecItemUpdate(key as CFDictionary, values as CFDictionary)
        if status != errSecItemNotFound { return status == errSecSuccess }
        return SecItemAdd(key.merging(values) { _, new in new } as CFDictionary, nil) == errSecSuccess
    }
}

struct CaddieBridgeForm: View {
    @Environment(\.locale) private var locale
    @Environment(\.clubPalette) private var palette
    @Binding var enabled: Bool
    @Binding var endpoint: String
    @Binding var token: String
    let error: LocalizedStringKey?

    var body: some View {
        CaddiePage {
            if locale.language.languageCode == .chinese {
                Text("Online chat, spoken feedback and dictation use English. Notebook rewrites support English and Chinese.")
                    .font(.subheadline).foregroundStyle(palette.graphite)
            }
            CaddieSection(title: "Caddie service") {
                CaddieToggle(title: "Caddie bridge", isOn: $enabled)
                    .font(palette.displayFont(.headline))
                if enabled {
                    Divider()
                    CaddieField(title: "Destination") {
                        TextField("https://example.com/v1/caddie", text: $endpoint, axis: .vertical)
                            #if os(iOS)
                            .keyboardType(.URL).textContentType(.URL)
                            #endif
                    }
                    CaddieField(title: "Access token") {
                        SecureField("", text: $token)
                    }
                }
                if let error { Text(error).foregroundStyle(palette.claret) }
                if enabled {
                    Text("Use a revocable bridge token, not a model provider key. Leave blank to keep the token for this URL. Turning off the bridge and saving removes the connection from Keychain. Questions stay unsent until you connect again.")
                        .font(.footnote).foregroundStyle(palette.graphite)
                }
            }
            #if os(iOS)
            .textInputAutocapitalization(.never)
            #endif
            .autocorrectionDisabled()
            VStack(alignment: .leading, spacing: 10) {
                CaddieHeading(title: "Memory & privacy")
                Text("Matching swing questions stay on this device. Other questions go to your Caddie bridge and its model. Don’t enter personal details.")
                    .font(.subheadline)
                Text("Memory, performance, comparison and coaching progress each require separate permission.")
                    .font(.subheadline).foregroundStyle(palette.graphite)
                DisclosureGroup("How sharing works") {
                    Text("Hound and Whippet check your coach’s lessons first, then remembered Swing Thoughts. Local answers are never sent to online chat.")
                        .font(.subheadline).foregroundStyle(palette.graphite)
                    Text("Save sends new drafts for rewriting, then translates after approval. Edits to bilingual entries are sent for translation only unless you choose Rewrite with Caddie.")
                        .font(.subheadline).foregroundStyle(palette.graphite)
                    Text("Online requests include sent text (including reviewed dictation), recent online messages and numeric context for the current or reviewed scorecard. Personal golf memory and saved-round performance stats require separate permission for this golfer, destination and visit. No audio, player names, IDs or full history are added. Automatic briefings and feedback stay on this device.")
                        .font(.subheadline).foregroundStyle(palette.graphite)
                }
            }
        }
    }
}

struct ParSettings: View {
    @Environment(\.dismiss) private var dismiss
    @State private var enabled = false
    @State private var endpoint = ""
    @State private var token = ""
    @State private var error: LocalizedStringKey?
    let saved: () -> Void

    var body: some View {
        CaddieBridgeForm(enabled: $enabled, endpoint: $endpoint, token: $token, error: error)
            .navigationTitle("Caddie Settings")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) { Button("Save", action: save) }
            }
            .onAppear {
                if let connection = ParConnection.load() {
                    endpoint = connection.endpoint
                    enabled = true
                }
            }
    }

    private func save() {
        var connection: ParConnection?
        if enabled {
            let url = endpoint.trimmingCharacters(in: .whitespacesAndNewlines)
            var access = token.trimmingCharacters(in: .whitespacesAndNewlines)
            if access.isEmpty, let old = ParConnection.load(), old.endpoint == url { access = old.token }
            guard ParChatService(endpoint: url, token: access) != nil else {
                error = "Enter a full HTTPS service URL and an access token."
                return
            }
            connection = ParConnection(endpoint: url, token: access)
        }
        guard ParConnection.save(connection) else {
            error = "Couldn’t update Keychain. Try again."
            return
        }
        saved()
        dismiss()
    }
}
