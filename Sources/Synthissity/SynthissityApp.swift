import SwiftUI

@main
struct SynthissityApp: App {
    @StateObject private var studio = StudioViewModel()

    var body: some Scene {
        WindowGroup {
            MainStudioView()
                .environmentObject(studio)
                .preferredColorScheme(.dark)
        }
    }
}
