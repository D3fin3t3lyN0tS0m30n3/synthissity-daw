import Foundation
import AudioKit

@MainActor
final class AudioEngineManager: ObservableObject {
    private let engine = AudioEngine()
    private let oscillator = Oscillator()
    @Published private(set) var isRunning = false
    @Published var masterVolume: Double = 0.75 {
        didSet { oscillator.amplitude = AUValue(masterVolume) }
    }
    @Published var frequency: Double = 220 {
        didSet { oscillator.frequency = AUValue(frequency) }
    }

    init() {
        oscillator.amplitude = AUValue(masterVolume)
        oscillator.frequency = AUValue(frequency)
        engine.output = oscillator
    }

    func start() {
        do {
            try engine.start()
            oscillator.start()
            isRunning = true
        } catch {
            print("Synthissity audio engine failed: \(error)")
        }
    }

    func stop() {
        oscillator.stop()
        engine.stop()
        isRunning = false
    }

    func toggle() { isRunning ? stop() : start() }
    func playNote(_ midi: Int) {
        frequency = 440 * pow(2, (Double(midi) - 69) / 12)
        if !isRunning { start() }
        oscillator.start()
    }
}
