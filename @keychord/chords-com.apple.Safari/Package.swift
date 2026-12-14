// swift-tools-version: 6.2
//
// The Rex add-on for the `@keychord/chords-com.apple.Safari` chord package.
//
// `@keychord/config` builds each dynamic library product as a Rex add-on and stages it at
// `target/<triple>/<name>/<name>.node`. Rex's macros generate the Node-API functions (RexNodeAPI,
// under REX_NODE).
//
// Product names are the Swift module names `@RexModule` registers, and must stay unique across
// every chord package loaded together.
import PackageDescription

let package = Package(
    name: "ChordsComAppleSafari",
    platforms: [.macOS("15.0")],
    products: [
        .library(name: "KeychordChordsComAppleNativeSafari", type: .dynamic, targets: ["KeychordChordsComAppleNativeSafari"]),
    ],
    dependencies: [
        .package(path: "node_modules/@improvelabs/rex/apple"),
        // The next upstream revision declares a SystemEventsScripting target without sources.
        .package(url: "https://github.com/rhx/swift-scripting-bridge.git", revision: "1934001eaccb2fe15fb8dbf71b570b8805432326"),
        .package(path: "node_modules/@keychord/config"),
    ],
    targets: [
        .target(
            name: "KeychordChordsComAppleNativeSafari",
            dependencies: [
                .product(name: "RexCore", package: "apple"),
                .product(name: "RexNodeAPI", package: "apple"),
                .product(name: "AXorcistRuntime", package: "config"),
            ],
            swiftSettings: [.define("REX_NODE")],
            plugins: [.plugin(name: "GenerateScriptingInterface", package: "swift-scripting-bridge")]
        ),
    ],
    swiftLanguageModes: [.v6]
)
