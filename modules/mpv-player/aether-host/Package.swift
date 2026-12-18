// swift-tools-version: 6.1
import PackageDescription

// AetherEngine behind a dynamic framework of its own. MPVKit is a static archive that exports
// FFmpeg and libdovi under their plain names, so AetherEngine linked straight into the app would
// bind its av_* and dovi_* calls to MPVKit's copies (another FFmpeg major) and crash at runtime.
// Inside this dylib they bind, at its own link, to the Aether-prefixed FFmpegBuild frameworks.
let package = Package(
    name: "StreamyfinAether",
    platforms: [.iOS("17.4"), .tvOS("17.4")],
    products: [
        .library(name: "StreamyfinAether", type: .dynamic, targets: ["StreamyfinAether"]),
    ],
    dependencies: [
        .package(url: "https://github.com/superuser404notfound/AetherEngine", exact: "7.84.0"),
    ],
    targets: [
        .target(
            name: "StreamyfinAether",
            dependencies: [.product(name: "AetherEngine", package: "AetherEngine")],
            // With library evolution its internal imports stay out of its module, so the pod that
            // imports it never has to find AetherEngine's FFmpeg modules.
            swiftSettings: [.unsafeFlags(["-enable-library-evolution"])]
        ),
    ]
)
