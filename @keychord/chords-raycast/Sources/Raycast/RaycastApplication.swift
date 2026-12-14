import AppKit

let bundleId = "com.raycast.macos"

/// What `open -b` does, without a process to start and wait for.
@MainActor
func openRaycast() async throws {
    guard let url = NSWorkspace.shared.urlForApplication(withBundleIdentifier: bundleId) else {
        throw RaycastError.notInstalled
    }
    _ = try await NSWorkspace.shared.openApplication(at: url, configuration: NSWorkspace.OpenConfiguration())
}
