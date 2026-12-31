import Foundation
import SwiftUI

@MainActor
final class StudioViewModel: ObservableObject {
    @Published var project = DAWProject()
    @Published var selectedTrackID: UUID?
    @Published var selectedTab: StudioTab = .arrangement
    @Published var isPlaying = false
    @Published var playhead = 0.0
    @Published var audio = AudioEngineManager()

    init() { selectedTrackID = project.tracks.first?.id }

    var selectedTrack: TrackModel? {
        project.tracks.first(where: { $0.id == selectedTrackID })
    }

    func togglePlayback() {
        isPlaying.toggle()
        if isPlaying { audio.start() } else { audio.stop() }
    }

    func addTrack(_ kind: TrackKind) {
        let palette: [Color] = [.cyan, .purple, .orange, .green, .pink]
        let track = TrackModel(name: "\(kind.rawValue) \(project.tracks.count + 1)",
                               kind: kind, color: palette[project.tracks.count % palette.count])
        project.tracks.append(track)
        selectedTrackID = track.id
    }

    func updateVolume(_ value: Double, for id: UUID) {
        guard let index = project.tracks.firstIndex(where: { $0.id == id }) else { return }
        project.tracks[index].volume = value
    }
}

enum StudioTab: String, CaseIterable {
    case arrangement = "Arrange", mixer = "Mixer", keys = "Keys"
    var symbol: String {
        switch self { case .arrangement: "rectangle.split.3x1"; case .mixer: "slider.vertical.3"; case .keys: "pianokeys" }
    }
}
