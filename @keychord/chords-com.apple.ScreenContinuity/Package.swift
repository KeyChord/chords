// swift-tools-version: 6.2
//
// The Rex add-on for the `@keychord/chords-com.apple.ScreenContinuity` chord package.
//
// `@keychord/config` builds each dynamic library product as a Rex add-on and stages it at
// `target/<triple>/<name>/<name>.node`. Rex's macros generate the Node-API functions (RexNodeAPI,
// under REX_NODE).
//
// Product names are the Swift module names `@RexModule` registers, and must stay unique across
// every chord package loaded together.
import PackageDescription

let package = Package(
    name: "ChordsComAppleScreenContinuity",
    platforms: [.macOS("15.0")],
    products: [
        .library(name: "KeychordChordsComAppleNativeScreenContinuity", type: .dynamic, targets: ["KeychordChordsComAppleNativeScreenContinuity"]),
    ],
    dependencies: [
        .package(path: "node_modules/@improvelabs/rex/apple"),
        .package(path: "node_modules/@keychord/config"),
    ],
    targets: [
        .target(
            name: "KeychordChordsComAppleNativeScreenContinuity",
            dependencies: [
                .product(name: "RexCore", package: "apple"),
                .product(name: "RexNodeAPI", package: "apple"),
                .product(name: "AXorcistRuntime", package: "config"),
            ],
            path: "src/swift/screen-continuity",
            swiftSettings: [.define("REX_NODE")]
        ),
    ],
    swiftLanguageModes: [.v6]
)
