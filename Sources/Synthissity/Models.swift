import Foundation
import SwiftUI

struct DAWProject: Identifiable {
    let id = UUID()
    var name = "Untitled Session"
    var tempo: Double = 124
    var timeSignature = "4/4"
    var tracks: [TrackModel] = TrackModel.demoTracks
}

struct TrackModel: Identifiable {
    let id: UUID
    var name: String
    var kind: TrackKind
    var color: Color
    var volume: Double
    var isMuted = false
    var isSolo = false

    init(id: UUID = UUID(), name: String, kind: TrackKind, color: Color, volume: Double = 0.8, isMuted: Bool = false, isSolo: Bool = false) {
        self.id = id; self.name = name; self.kind = kind; self.color = color
        self.volume = volume; self.isMuted = isMuted; self.isSolo = isSolo
    }

    static let demoTracks: [TrackModel] = [
        .init(name: "Analog Keys", kind: .instrument, color: Color(red: 0.35, green: 0.68, blue: 1)),
        .init(name: "Deep Bass", kind: .instrument, color: Color(red: 0.72, green: 0.43, blue: 1)),
        .init(name: "Drum Machine", kind: .drums, color: Color(red: 1, green: 0.55, blue: 0.30)),
        .init(name: "Atmosphere", kind: .audio, color: Color(red: 0.30, green: 0.82, blue: 0.68))
    ]
}

enum TrackKind: String, CaseIterable {
    case audio = "Audio", instrument = "Instrument", drums = "Drums"
    var symbol: String {
        switch self { case .audio: "waveform"; case .instrument: "pianokeys"; case .drums: "metronome" }
    }
}

struct ClipModel: Identifiable {
    let id = UUID()
    var title: String
    var startBeat: Double
    var length: Double
    var color: Color
}
