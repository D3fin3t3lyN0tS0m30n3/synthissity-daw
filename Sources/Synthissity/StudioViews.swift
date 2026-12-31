import SwiftUI

struct TransportBarView: View {
    @EnvironmentObject private var studio: StudioViewModel
    var body: some View {
        HStack(spacing: 18) {
            Button { studio.togglePlayback() } label: {
                Image(systemName: studio.isPlaying ? "stop.fill" : "play.fill")
                    .font(.title3.weight(.bold)).foregroundStyle(.black)
                    .frame(width: 46, height: 40).background(.cyan, in: RoundedRectangle(cornerRadius: 9))
            }.buttonStyle(.plain)
            Button {} label: { Image(systemName: "record.circle").font(.title2).foregroundStyle(.red) }.buttonStyle(.plain)
            VStack(alignment: .leading, spacing: 2) {
                Text("TEMPO").font(.system(size: 9, weight: .bold)).foregroundStyle(.secondary)
                HStack(spacing: 3) {
                    Text("\(Int(studio.project.tempo))").font(.system(.title3, design: .rounded).weight(.bold))
                    Text("BPM").font(.caption2).foregroundStyle(.secondary)
                }
            }
            Spacer()
            Text("4/4").font(.subheadline.weight(.semibold))
            Text("1.1.1").font(.system(.title3, design: .monospaced).weight(.semibold)).foregroundStyle(.cyan)
        }.padding(.horizontal, 18).padding(.vertical, 10)
    }
}

struct ArrangementView: View {
    @EnvironmentObject private var studio: StudioViewModel
    private let beats = 16
    var body: some View {
        VStack(spacing: 0) {
            HStack {
                Text("TRACKS").font(.caption.weight(.bold)).foregroundStyle(.secondary)
                Spacer()
                Menu {
                    ForEach(TrackKind.allCases, id: \.self) { kind in
                        Button("Add \(kind.rawValue)", systemImage: kind.symbol) { studio.addTrack(kind) }
                    }
                } label: { Label("ADD TRACK", systemImage: "plus").font(.caption.weight(.bold)).foregroundStyle(.cyan) }
            }.padding(.horizontal, 16).padding(.vertical, 12)
            ScrollView([.vertical, .horizontal]) {
                VStack(spacing: 1) {
                    HStack(spacing: 0) {
                        Color.clear.frame(width: 142, height: 28)
                        ForEach(1...4, id: \.self) { bar in
                            Text("\(bar)").font(.caption2.monospaced()).foregroundStyle(.secondary)
                                .frame(width: 176, height: 28, alignment: .leading)
                        }
                    }
                    ForEach(studio.project.tracks) { track in
                        HStack(spacing: 0) {
                            Button { studio.selectedTrackID = track.id } label: {
                                HStack(spacing: 8) {
                                    RoundedRectangle(cornerRadius: 2).fill(track.color).frame(width: 3, height: 34)
                                    Image(systemName: track.kind.symbol).foregroundStyle(track.color)
                                    Text(track.name).font(.caption.weight(.semibold)).lineLimit(1)
                                }.frame(width: 142, height: 72, alignment: .leading).padding(.leading, 8)
                                    .background(studio.selectedTrackID == track.id ? Color.white.opacity(0.08) : .clear)
                            }.buttonStyle(.plain)
                            ZStack(alignment: .leading) {
                                HStack(spacing: 0) {
                                    ForEach(0..<4) { _ in Rectangle().fill(Color.white.opacity(0.035)).frame(width: 175).overlay(alignment: .leading) { Rectangle().fill(Color.white.opacity(0.08)).frame(width: 1) } }
                                }
                                RoundedRectangle(cornerRadius: 6).fill(track.color.opacity(0.25))
                                    .overlay(RoundedRectangle(cornerRadius: 6).stroke(track.color.opacity(0.8), lineWidth: 1))
                                    .overlay(alignment: .leading) {
                                        HStack(spacing: 3) {
                                            ForEach(0..<34) { i in Capsule().fill(track.color.opacity(0.8)).frame(width: 2, height: CGFloat([12,20,30,17,25,10,22][i % 7])).padding(.vertical, 8) }
                                        }.padding(.horizontal, 8)
                                    }
                                    .frame(width: 300, height: 48).padding(.leading, 10)
                            }.frame(width: 704, height: 72)
                        }.background(Color.white.opacity(0.025))
                    }
                }
            }
            Spacer(minLength: 0)
        }
    }
}

struct MixerConsoleView: View {
    @EnvironmentObject private var studio: StudioViewModel
    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            Text("MIXER").font(.caption.weight(.bold)).foregroundStyle(.secondary)
            ScrollView(.horizontal) {
                HStack(alignment: .top, spacing: 10) {
                    ForEach(studio.project.tracks) { track in
                        VStack(spacing: 12) {
                            Text(track.name).font(.caption.weight(.semibold)).lineLimit(1).frame(width: 88)
                            HStack(spacing: 5) {
                                ForEach(0..<12) { n in Capsule().fill(n < 7 ? track.color.opacity(0.8) : Color.white.opacity(0.09)).frame(width: 5, height: 7) }
                            }
                            Slider(value: Binding(get: { track.volume }, set: { studio.updateVolume($0, for: track.id) }), in: 0...1)
                                .tint(track.color).rotationEffect(.degrees(-90)).frame(width: 130, height: 28)
                                .padding(.vertical, 46)
                            Text("\(Int(track.volume * 100))").font(.caption.monospacedDigit())
                            HStack(spacing: 8) {
                                Text("M").font(.caption.bold()).foregroundStyle(.secondary)
                                Text("S").font(.caption.bold()).foregroundStyle(.secondary)
                            }
                        }.padding(10).frame(width: 112, height: 290)
                            .background(Color.white.opacity(0.045), in: RoundedRectangle(cornerRadius: 12))
                    }
                    VStack(spacing: 18) {
                        Text("MASTER").font(.caption.bold())
                        Image(systemName: "speaker.wave.3.fill").font(.title2).foregroundStyle(.cyan)
                        Slider(value: $studio.audio.masterVolume, in: 0...1).tint(.cyan)
                            .rotationEffect(.degrees(-90)).frame(width: 130, height: 28).padding(.vertical, 46)
                        Text("\(Int(studio.audio.masterVolume * 100))%").font(.caption.monospacedDigit())
                    }.padding(10).frame(width: 112, height: 290).background(Color.cyan.opacity(0.08), in: RoundedRectangle(cornerRadius: 12))
                }
            }
            Spacer()
        }.padding(16)
    }
}

struct PianoRollView: View {
    @EnvironmentObject private var studio: StudioViewModel
    private let notes = ["C","D","E","F","G","A","B"]
    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("PERFORMANCE KEYS").font(.caption.weight(.bold)).foregroundStyle(.secondary)
            HStack(spacing: 3) {
                ForEach(0..<14, id: \.self) { index in
                    let midi = 60 + index
                    Button { studio.audio.playNote(midi) } label: {
                        VStack {
                            Spacer()
                            Text(noteName(midi)).font(.caption2.weight(.bold)).foregroundStyle(.black)
                        }.padding(.bottom, 10).frame(maxWidth: .infinity).frame(height: 190)
                            .background(isBlack(midi) ? Color(white: 0.16) : .white, in: RoundedRectangle(cornerRadius: 5))
                    }.buttonStyle(.plain)
                }
            }
            Text("Tap a key to audition the built-in AudioKit oscillator.").font(.caption).foregroundStyle(.secondary)
            Spacer()
        }.padding(16)
    }
    private func noteName(_ midi: Int) -> String {
        ["C","C♯","D","D♯","E","F","F♯","G","G♯","A","A♯","B"][midi % 12]
    }
    private func isBlack(_ midi: Int) -> Bool { [1,3,6,8,10].contains(midi % 12) }
}

struct BottomInspectorView: View {
    @EnvironmentObject private var studio: StudioViewModel
    var body: some View {
        HStack(spacing: 14) {
            Image(systemName: "slider.horizontal.3").foregroundStyle(.cyan)
            VStack(alignment: .leading, spacing: 2) {
                Text(studio.selectedTrack?.name ?? "No Selection").font(.caption.weight(.bold))
                Text("Track inspector · Volume \(Int((studio.selectedTrack?.volume ?? 0) * 100))%").font(.caption2).foregroundStyle(.secondary)
            }
            Spacer()
            Image(systemName: "waveform.path.ecg").foregroundStyle(.secondary)
            Image(systemName: "metronome").foregroundStyle(.secondary)
        }.padding(.horizontal, 18).padding(.vertical, 12)
            .background(Color.black.opacity(0.22))
    }
}
