// swift-tools-version: 6.2
import PackageDescription

// The navigation add-on, a Rex module: Rex's macros generate its Node-API functions (RexNodeAPI,
// under REX_NODE).
let package = Package(
    name: "ChordsNavigation",
    platforms: [.macOS("15.0")],
    products: [
        .library(name: "KeychordChordsNavigationNativeNavigation", type: .dynamic, targets: ["KeychordChordsNavigationNativeNavigation"]),
    ],
    dependencies: [
        .package(path: "node_modules/@improvelabs/rex/apple"),
        .package(path: "node_modules/@keychord/config"),
    ],
    targets: [
        .target(
            name: "KeychordChordsNavigationNativeNavigation",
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
