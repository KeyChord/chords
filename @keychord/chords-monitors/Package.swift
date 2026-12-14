// swift-tools-version: 6.2
import PackageDescription

// The monitor add-on, a Rex module: Rex's macros generate its Node-API functions (RexNodeAPI, under
// REX_NODE).
let package = Package(
    name: "ChordsMonitors",
    platforms: [.macOS("15.0")],
    products: [
        .library(name: "KeychordChordsMonitorsNativeMonitor", type: .dynamic, targets: ["KeychordChordsMonitorsNativeMonitor"]),
    ],
    dependencies: [
        .package(path: "node_modules/@improvelabs/rex/apple"),
        .package(path: "node_modules/@keychord/config"),
    ],
    targets: [
        .target(
            name: "KeychordChordsMonitorsNativeMonitor",
            dependencies: [
                .product(name: "RexCore", package: "apple"),
                .product(name: "RexNodeAPI", package: "apple"),
                .product(name: "AXorcistRuntime", package: "config"),
            ],
            swiftSettings: [.define("REX_NODE")]
        ),
    ],
    swiftLanguageModes: [.v6]
)
