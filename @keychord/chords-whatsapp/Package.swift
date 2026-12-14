// swift-tools-version: 6.2
import PackageDescription

// The WhatsApp add-on, a Rex module: Rex's macros generate its Node-API functions (RexNodeAPI,
// under REX_NODE).
let package = Package(
    name: "ChordsWhatsApp",
    platforms: [.macOS("15.0")],
    products: [
        .library(name: "KeychordChordsWhatsAppNativeWhatsapp", type: .dynamic, targets: ["KeychordChordsWhatsAppNativeWhatsapp"]),
    ],
    dependencies: [
        .package(path: "node_modules/@improvelabs/rex/apple"),
        .package(path: "node_modules/@keychord/config"),
    ],
    targets: [
        .target(
            name: "KeychordChordsWhatsAppNativeWhatsapp",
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
