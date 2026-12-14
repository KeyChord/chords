// swift-tools-version: 6.2
import PackageDescription

// The application and Dock add-on, a Rex module: Rex's macros generate its Node-API functions
// (RexNodeAPI, under REX_NODE).
let package = Package(
    name: "ChordsDock",
    platforms: [.macOS("15.0")],
    products: [
        .library(name: "KeychordChordsDockNativeApplication", type: .dynamic, targets: ["KeychordChordsDockNativeApplication"]),
    ],
    dependencies: [
        .package(path: "node_modules/@improvelabs/rex/apple"),
    ],
    targets: [
        .target(
            name: "KeychordChordsDockNativeApplication",
            dependencies: [
                .product(name: "RexCore", package: "apple"),
                .product(name: "RexNodeAPI", package: "apple"),
            ],
            swiftSettings: [.define("REX_NODE")]
        ),
    ],
    swiftLanguageModes: [.v6]
)
