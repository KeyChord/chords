import AppKit
import Darwin

@MainActor
final class SpaceFixture: NSObject, NSApplicationDelegate {
    let output = ProcessInfo.processInfo.environment["CHORD_FIXTURE_OUTPUT"]!
    let library = dlopen("/System/Library/PrivateFrameworks/SkyLight.framework/SkyLight", RTLD_LAZY)!
    var window: NSWindow!
    /// Takes focus once the selected window leaves the visible Space.
    var companion: NSWindow!
    var timer: Timer?

    func symbol<T>(_ name: String, _: T.Type) -> T { unsafeBitCast(dlsym(library, name)!, to: T.self) }
    var connection: Int32 { symbol("SLSMainConnectionID", (@convention(c) () -> Int32).self)() }

    func desktops() -> [UInt64] {
        let copy = symbol("SLSCopyManagedDisplaySpaces", (@convention(c) (Int32) -> Unmanaged<CFArray>?).self)
        let displays = copy(connection)!.takeRetainedValue() as! [[String: Any]]
        return displays.flatMap { ($0["Spaces"] as! [[String: Any]]).compactMap { space in
            (space["type"] as! NSNumber).intValue == 0 ? (space["id64"] as! NSNumber).uint64Value : nil
        } }
    }

    func snapshot() {
        let copy = symbol("SLSCopySpacesForWindows", (@convention(c) (Int32, Int32, CFArray) -> Unmanaged<CFArray>?).self)
        func spaces(_ window: NSWindow) -> [NSNumber] {
            copy(connection, 7, [NSNumber(value: window.windowNumber)] as CFArray)!.takeRetainedValue() as! [NSNumber]
        }
        let active = symbol("SLSGetActiveSpace", (@convention(c) (Int32) -> UInt64).self)(connection)
        let state: [String: Any] = [
            "spaces": spaces(window), "desktops": desktops(), "activeSpace": active,
            "windowId": window.windowNumber, "companionSpaces": spaces(companion),
            "frontmostAppId": NSWorkspace.shared.frontmostApplication?.bundleIdentifier ?? "",
            "frame": [window.frame.minX, window.frame.minY, window.frame.width, window.frame.height],
        ]
        try! JSONSerialization.data(withJSONObject: state).write(to: URL(fileURLWithPath: output), options: .atomic)
    }

    func applicationDidFinishLaunching(_ notification: Notification) {
        companion = NSWindow(contentRect: NSRect(x: 450, y: 100, width: 300, height: 400),
                             styleMask: [.titled, .resizable, .closable], backing: .buffered, defer: false)
        companion.title = "Chord window Space fixture companion"
        companion.isReleasedWhenClosed = false
        companion.orderFront(nil)
        window = NSWindow(contentRect: NSRect(x: 100, y: 100, width: 300, height: 400),
                          styleMask: [.titled, .resizable, .closable], backing: .buffered, defer: false)
        window.title = "Chord window Space fixture"
        window.isReleasedWhenClosed = false
        window.makeKeyAndOrderFront(nil)
        NSApplication.shared.activate(ignoringOtherApps: true)
        snapshot()
        try! String(ProcessInfo.processInfo.processIdentifier).write(toFile: output + ".pid", atomically: true, encoding: .utf8)
        timer = Timer.scheduledTimer(withTimeInterval: 0.02, repeats: true) { [weak self] _ in
            MainActor.assumeIsolated { self?.snapshot() }
        }
    }
}

@main
struct Main {
    @MainActor
    static func main() {
        let app = NSApplication.shared
        let delegate = SpaceFixture()
        app.setActivationPolicy(.regular)
        app.delegate = delegate
        withExtendedLifetime(delegate) { app.run() }
    }
}
