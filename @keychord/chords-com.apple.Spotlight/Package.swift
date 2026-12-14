// swift-tools-version: 6.2
//
// The Rex add-on for `@keychord/chords-com.apple.Spotlight`. `@keychord/config` builds the
// dynamic product and stages it as `spotlight.node`; Rex's macros generate its Node-API functions
// (RexNodeAPI, under REX_NODE). Product names are the Swift module names `@RexModule` registers,
// and must stay unique across every chord package loaded together. Rex comes from the
// installed @improvelabs/rex.
import PackageDescription

let package = Package(
    name: "ChordsComAppleSpotlight",
    platforms: [.macOS("15.0")],
    products: [
        .library(name: "KeychordChordsComAppleNativeSpotlight", type: .dynamic,
                 targets: ["KeychordChordsComAppleNativeSpotlight"]),
    ],
    dependencies: [
        .package(path: "node_modules/@improvelabs/rex/apple"),
    ],
    targets: [
        .target(
            name: "KeychordChordsComAppleNativeSpotlight",
            dependencies: [
                .product(name: "RexCore", package: "apple"),
                .product(name: "RexNodeAPI", package: "apple"),
            ],
            swiftSettings: [.define("REX_NODE")]
        ),
    ],
    swiftLanguageModes: [.v6]
)
