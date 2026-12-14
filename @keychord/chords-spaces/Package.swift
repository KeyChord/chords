// swift-tools-version: 6.2
import PackageDescription

// The Spaces add-on, a Rex module: Rex's macros generate its Node-API functions (RexNodeAPI, under
// REX_NODE).
let package = Package(
    name: "ChordsSpaces",
    platforms: [.macOS("15.0")],
    products: [
        .library(name: "KeychordChordsSpacesNativeSpaces", type: .dynamic, targets: ["KeychordChordsSpacesNativeSpaces"]),
    ],
    dependencies: [
        .package(path: "node_modules/@improvelabs/rex/apple"),
    ],
    targets: [
        .target(
            name: "KeychordChordsSpacesNativeSpaces",
            dependencies: [
                .product(name: "RexCore", package: "apple"),
                .product(name: "RexNodeAPI", package: "apple"),
            ],
            swiftSettings: [.define("REX_NODE")]
        ),
    ],
    swiftLanguageModes: [.v6]
)
