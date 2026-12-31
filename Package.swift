// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "Synthissity",
    platforms: [.iOS(.v17)],
    products: [.executable(name: "Synthissity", targets: ["Synthissity"])],
    dependencies: [
        .package(url: "https://github.com/AudioKit/AudioKit.git", from: "5.6.5")
    ],
    targets: [
        .executableTarget(
            name: "Synthissity",
            dependencies: [.product(name: "AudioKit", package: "AudioKit")],
            path: "Sources/Synthissity"
        )
    ]
)
