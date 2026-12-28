import ScorecardCore
import Security
import SwiftUI

struct ParConnection: Codable {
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

struct ParSettings: View {
    @Environment(\.dismiss) private var dismiss
    @Environment(\.locale) private var locale
    @State private var enabled = false
    @State private var endpoint = ""
    @State private var token = ""
    @State private var error: LocalizedStringKey?
    let saved: () -> Void

    var body: some View {
        Form {
            if locale.language.languageCode == .chinese {
                Text("Caddie advice, chat replies, spoken feedback and dictation are available in English only.")
                    .font(.subheadline)
            }
            Section {
                Toggle("Online chat", isOn: $enabled)
            } footer: {
                Text("Caddie answers locally first. For other questions, sent text (including dictation), recent online messages and a limited golf summary may go to your service and its model. No audio, player names, IDs or full history are added. Don’t type personal details. Briefings and feedback stay offline.")
            }
            if enabled {
                Section {
                    TextField("https://example.com/v1/caddie", text: $endpoint)
                        .keyboardType(.URL).textContentType(.URL)
                    SecureField("Access token", text: $token)
                } header: {
                    Text("Caddie service")
                } footer: {
                    Text("Use a revocable service token, not a model provider key. Leave blank to keep the token for this URL. Turning off online chat and saving removes it from Keychain.")
                }
                .textInputAutocapitalization(.never)
                .autocorrectionDisabled()
            }
            if let error { Text(error).foregroundStyle(.red) }
        }
        .navigationTitle("Caddie Settings")
        .navigationBarTitleDisplayMode(.inline)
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
