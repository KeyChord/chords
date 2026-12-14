// swift-tools-version: 6.2

import PackageDescription

// The menu add-on, a Rex module: Rex's macros generate its Node-API functions (RexNodeAPI, under
// REX_NODE).
let package = Package(
    name: "ChordsMenu",
    platforms: [.macOS("15.0")],
    products: [
        .library(name: "KeychordChordsMenuNativeMenu", type: .dynamic, targets: ["KeychordChordsMenuNativeMenu"]),
    ],
    dependencies: [
        .package(path: "node_modules/@improvelabs/rex/apple"),
        .package(url: "https://github.com/apple/swift-algorithms.git", exact: "1.2.1"),
        .package(path: "node_modules/@keychord/config"),
    ],
    targets: [
        .target(
            name: "KeychordChordsMenuNativeMenu",
            dependencies: [
                .product(name: "RexCore", package: "apple"),
                .product(name: "RexNodeAPI", package: "apple"),
                .product(name: "Algorithms", package: "swift-algorithms"),
                .product(name: "AXorcistRuntime", package: "config"),
            ],
            swiftSettings: [.define("REX_NODE")]
        ),
    ],
    swiftLanguageModes: [.v6]
)
