// swift-tools-version: 6.2
//
// The Rex add-on for the `@keychord/chords-web` chord package.
//
// `@keychord/config` builds each dynamic library product as a Rex add-on and stages it at
// `target/<triple>/<name>/<name>.node`. Rex's macros generate the Node-API functions (RexNodeAPI,
// under REX_NODE).
//
// Product names are the Swift module names `@RexModule` registers, and must stay unique across
// every chord package loaded together.
import PackageDescription

let package = Package(
    name: "ChordsWeb",
    platforms: [.macOS("15.0")],
    products: [
        .library(name: "KeychordChordsWebNativeWeb", type: .dynamic, targets: ["KeychordChordsWebNativeWeb"]),
    ],
    dependencies: [
        .package(path: "node_modules/@improvelabs/rex/apple"),
        // The next upstream revision declares a SystemEventsScripting target without sources.
        .package(url: "https://github.com/rhx/swift-scripting-bridge.git", revision: "1934001eaccb2fe15fb8dbf71b570b8805432326"),
    ],
    targets: [
        .target(
            name: "KeychordChordsWebNativeWeb",
            dependencies: [
                .product(name: "RexCore", package: "apple"),
                .product(name: "RexNodeAPI", package: "apple"),
            ],
            swiftSettings: [.define("REX_NODE")],
            plugins: [.plugin(name: "GenerateScriptingInterface", package: "swift-scripting-bridge")]
        ),
    ],
    swiftLanguageModes: [.v6]
)
