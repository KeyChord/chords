// swift-tools-version: 6.2

import PackageDescription

// The Raycast add-on, a Rex module (`@RexModule`): Rex's macros generate its Node-API functions
// (RexNodeAPI, under REX_NODE), so Bun calls its Swift members directly. Rex comes from the
// installed @improvelabs/rex.
let package = Package(
    name: "ChordsRaycast",
    platforms: [.macOS("15.0")],
    products: [
        .library(name: "KeychordChordsRaycastNativeRaycast", type: .dynamic,
                 targets: ["KeychordChordsRaycastNativeRaycast"]),
    ],
    dependencies: [
        .package(path: "node_modules/@improvelabs/rex/apple"),
        .package(url: "https://github.com/apple/swift-algorithms.git", exact: "1.2.1"),
        .package(path: "node_modules/@keychord/config"),
    ],
    targets: [
        .target(
            name: "KeychordChordsRaycastNativeRaycast",
            dependencies: [
                .product(name: "RexCore", package: "apple"),
                .product(name: "RexNodeAPI", package: "apple"),
                .product(name: "Algorithms", package: "swift-algorithms"),
                .product(name: "AXorcistRuntime", package: "config"),
            ],
            path: "Sources/Raycast",
            swiftSettings: [.define("REX_NODE")]
        ),
    ],
    swiftLanguageModes: [.v6]
)
