import SwiftUI

struct MainStudioView: View {
    @EnvironmentObject private var studio: StudioViewModel

    var body: some View {
        VStack(spacing: 0) {
            header
            TransportBarView()
            Divider().overlay(Color.white.opacity(0.08))
            Group {
                switch studio.selectedTab {
                case .arrangement: ArrangementView()
                case .mixer: MixerConsoleView()
                case .keys: PianoRollView()
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            BottomInspectorView()
            tabBar
        }
        .background(Color(red: 0.055, green: 0.065, blue: 0.085))
        .foregroundStyle(.white)
    }

    private var header: some View {
        HStack(spacing: 12) {
            Image(systemName: "waveform.path").font(.title2.weight(.bold)).foregroundStyle(.cyan)
            VStack(alignment: .leading, spacing: 1) {
                Text("SYNTHISSITY").font(.headline.weight(.black)).tracking(2.2)
                Text(studio.project.name).font(.caption).foregroundStyle(.secondary)
            }
            Spacer()
            Image(systemName: "icloud").foregroundStyle(.secondary)
            Button {} label: { Image(systemName: "ellipsis.circle").font(.title2) }
                .buttonStyle(.plain)
        }
        .padding(.horizontal, 20).padding(.vertical, 13)
        .background(Color.black.opacity(0.22))
    }

    private var tabBar: some View {
        HStack {
            ForEach(StudioTab.allCases, id: \.self) { tab in
                Button { studio.selectedTab = tab } label: {
                    Label(tab.rawValue, systemImage: tab.symbol)
                        .font(.subheadline.weight(.semibold))
                        .frame(maxWidth: .infinity).padding(.vertical, 13)
                        .foregroundStyle(studio.selectedTab == tab ? .cyan : .secondary)
                        .background(studio.selectedTab == tab ? Color.cyan.opacity(0.10) : .clear, in: RoundedRectangle(cornerRadius: 10))
                }.buttonStyle(.plain)
            }
        }.padding(.horizontal, 12).padding(.bottom, 5)
        .background(Color.black.opacity(0.28))
    }
}
