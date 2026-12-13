import Foundation

struct RaycastState: Encodable {
    /// Raycast's when it has the keyboard, otherwise the app in front.
    var bundleId: String?
    var frontmostBundleId: String?
    var role: String?
    var placeholder: String?
    var description: String?
    var focused = false
    var value: String?
    /// Whether Raycast has a window open. `nil` when it could not be read.
    var windowOpen: Bool?
}
