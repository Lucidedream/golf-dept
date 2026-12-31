import SwiftUI

struct CaddiePage<Content: View>: View {
    @Environment(\.clubPalette) private var palette
    var tabRoot = false
    @ViewBuilder let content: () -> Content

    var body: some View {
        #if os(iOS)
        Group {
            if tabRoot {
                ClubTabRoot { page }
            } else {
                ScrollView { page }
            }
        }
        .scrollDismissesKeyboard(.interactively)
        .clubPage(palette)
        .navigationBarTitleDisplayMode(.inline)
        #else
        page
        #endif
    }

    private var page: some View {
        VStack(alignment: .leading, spacing: 22, content: content)
            .padding(20).frame(maxWidth: 680).frame(maxWidth: .infinity)
            .foregroundStyle(palette.ink).tint(palette.accent)
            .disclosureGroupStyle(CaddieDisclosureStyle())
    }
}

struct CaddieHeading: View {
    @Environment(\.clubPalette) private var palette
    let title: LocalizedStringKey

    var body: some View {
        HStack(spacing: 12) {
            Text(title).clubLabel().foregroundStyle(palette.graphite)
                .fixedSize(horizontal: false, vertical: true)
                .layoutPriority(1).accessibilityAddTraits(.isHeader)
            Rectangle().fill(palette.brass).frame(height: 1)
        }
    }
}

struct CaddieSection<Content: View>: View {
    @Environment(\.clubPalette) private var palette
    let title: LocalizedStringKey
    @ViewBuilder let content: () -> Content

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            CaddieHeading(title: title)
            VStack(alignment: .leading, spacing: 8, content: content)
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.horizontal, 14).padding(.vertical, 10)
                .golfSurface(palette)
        }
    }
}

struct CaddieAction: View {
    @Environment(\.clubPalette) private var palette
    @Environment(\.isEnabled) private var enabled
    let title: LocalizedStringKey
    var symbol: String?
    var disclosure = false
    var destructive = false
    let action: () -> Void

    var body: some View {
        Button(role: destructive ? .destructive : nil, action: action) {
            HStack(spacing: 10) {
                if let symbol {
                    Image(systemName: symbol).frame(width: 22)
                        .foregroundStyle(destructive ? palette.claret : palette.accent).accessibilityHidden(true)
                }
                Text(title).foregroundStyle(destructive ? palette.claret : palette.ink)
                    .multilineTextAlignment(.leading).fixedSize(horizontal: false, vertical: true)
                Spacer(minLength: 0)
                if disclosure {
                    Image(systemName: "chevron.forward").font(.subheadline.weight(.semibold))
                        .foregroundStyle(palette.graphite).accessibilityHidden(true)
                }
            }
            .frame(minHeight: GolfSpace.target).contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .opacity(enabled ? 1 : 0.55)
    }
}

struct CaddieDisclosureStyle: DisclosureGroupStyle {
    @Environment(\.clubPalette) private var palette

    func makeBody(configuration: Configuration) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            Button { configuration.isExpanded.toggle() } label: {
                HStack(spacing: 8) {
                    configuration.label.font(palette.displayFont(.headline))
                        .fixedSize(horizontal: false, vertical: true).multilineTextAlignment(.leading)
                    Spacer(minLength: 0)
                    Image(systemName: configuration.isExpanded ? "chevron.down" : "chevron.forward")
                        .font(.subheadline.weight(.semibold)).accessibilityHidden(true)
                }
                .foregroundStyle(palette.accent).frame(minHeight: GolfSpace.target).contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityValue(configuration.isExpanded ? Text("Expanded") : Text("Collapsed"))
            if configuration.isExpanded {
                VStack(alignment: .leading, spacing: 10) { configuration.content }
                    .frame(maxWidth: .infinity, alignment: .leading).padding(.bottom, 6)
            }
        }
    }
}

struct CaddieValue: View {
    @Environment(\.clubPalette) private var palette
    let title: LocalizedStringKey
    let value: String

    var body: some View {
        let label = Text(title).foregroundStyle(palette.graphite)
        let number = Text(verbatim: value).monospacedDigit().fontWeight(.medium)
        ViewThatFits(in: .horizontal) {
            HStack(spacing: 8) { label.fixedSize(); Spacer(minLength: 0); number.fixedSize() }
            VStack(alignment: .leading, spacing: 2) { label; number }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .fixedSize(horizontal: false, vertical: true)
        .accessibilityElement(children: .combine)
    }
}

struct CaddieChoice<Selection: Hashable, Value: View, Choices: View>: View {
    @Environment(\.clubPalette) private var palette
    let title: LocalizedStringKey
    @Binding var selection: Selection
    @ViewBuilder let value: () -> Value
    @ViewBuilder let choices: () -> Choices

    var body: some View {
        Menu {
            Picker(title, selection: $selection, content: choices)
        } label: {
            HStack(spacing: 8) {
                let label = Text(title).foregroundStyle(palette.ink)
                let current = value().foregroundStyle(palette.accent).fontWeight(.medium)
                ViewThatFits(in: .horizontal) {
                    HStack {
                        label.fixedSize()
                        Spacer(minLength: 4)
                        current.fixedSize()
                    }
                    VStack(alignment: .leading, spacing: 3) { label; current }
                        .frame(maxWidth: .infinity, alignment: .leading)
                }
                Image(systemName: "chevron.up.chevron.down").font(.caption)
                    .foregroundStyle(palette.graphite).accessibilityHidden(true)
            }
            .multilineTextAlignment(.leading).frame(minHeight: GolfSpace.target).contentShape(Rectangle())
        }
        .menuIndicator(.hidden)
        .buttonStyle(.plain)
    }
}

struct CaddieField<Input: View>: View {
    @Environment(\.clubPalette) private var palette
    @FocusState private var focused: Bool
    let title: LocalizedStringKey
    @ViewBuilder let input: () -> Input

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(title).font(.subheadline.weight(.medium)).foregroundStyle(palette.graphite)
                .accessibilityHidden(true)
            input().textFieldStyle(.plain).focused($focused)
                .padding(.horizontal, 10).padding(.vertical, 8)
                .frame(maxWidth: .infinity, minHeight: GolfSpace.target, alignment: .leading)
                .background(palette.wash, in: RoundedRectangle(cornerRadius: 5))
                .contentShape(Rectangle()).onTapGesture { focused = true }
                .accessibilityLabel(Text(title))
        }
    }
}

struct CaddieStepper: View {
    let title: LocalizedStringKey
    @Binding var value: Int
    let range: ClosedRange<Int>

    var body: some View {
        let stepper = Stepper(title, value: $value, in: range).labelsHidden().fixedSize()
            .accessibilityLabel(Text(title))
        ViewThatFits(in: .horizontal) {
            HStack {
                Text(title).fixedSize().accessibilityHidden(true)
                Spacer(minLength: 4)
                stepper
            }
            VStack(alignment: .leading, spacing: 6) {
                Text(title).fixedSize(horizontal: false, vertical: true).accessibilityHidden(true)
                stepper
            }
        }
        .frame(maxWidth: .infinity, minHeight: GolfSpace.target, alignment: .leading)
        .monospacedDigit()
    }
}

struct CaddieToggle: View {
    let title: LocalizedStringKey
    @Binding var isOn: Bool

    var body: some View {
        Toggle(isOn: $isOn) {
            Text(title).fixedSize(horizontal: false, vertical: true)
        }
        .toggleStyle(.switch)
        .frame(minHeight: GolfSpace.target)
    }
}

struct CaddieDestination: View {
    @Environment(\.clubPalette) private var palette
    let endpoint: String?

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text("Destination").clubLabel().foregroundStyle(palette.graphite)
            if let endpoint {
                Text(verbatim: endpoint).font(.subheadline.monospaced()).textSelection(.enabled)
                    .fixedSize(horizontal: false, vertical: true)
            } else {
                Text("Not connected").foregroundStyle(palette.graphite)
            }
        }
    }
}
