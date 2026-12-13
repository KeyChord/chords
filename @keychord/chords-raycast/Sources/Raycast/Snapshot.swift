import AppKit
import AXorcistRuntime
import ApplicationServices

struct Snapshot {
    var state: RaycastState
    var processId: pid_t?
    var input: Element?

    @MainActor
    func focusedElement() throws -> Element {
        guard state.bundleId == bundleId, state.focused, let input, let processId,
              try ownsKeyboardFocus(input, processId: processId) else { throw RaycastError.searchNotFocused }
        return input
    }

    @MainActor
    func searchInput() throws -> Element {
        let input = try focusedElement()
        let label = (state.placeholder?.isEmpty == false ? state.placeholder : state.description) ?? ""
        guard state.role == "AXTextField" || state.role == "AXSearchField",
              label.range(of: #"^Search for apps (?:and|or) commands(?:[.…]|$)"#,
                          options: [.regularExpression, .caseInsensitive]) != nil else {
            throw RaycastError.searchNotFocused
        }
        return input
    }
}

@MainActor
private func ownsKeyboardFocus(_ input: Element, processId: pid_t) throws -> Bool {
    guard try attribute(input, kAXFocusedAttribute) as? Bool == true else { return false }
    let system = Element.systemWide()
    system.setMessagingTimeout(0.1)
    if let application = try elementAttribute(system, kAXFocusedApplicationAttribute) {
        if application.pid() == processId { return true }
    }
    if let focused = try elementAttribute(system, kAXFocusedUIElementAttribute), focused == input { return true }
    // WebKit exposes different proxy elements through the app and system paths.
    // Its app-scoped focused field plus the foreground app establishes ownership.
    return NSWorkspace.shared.frontmostApplication?.processIdentifier == processId
}

/// What has the keyboard in Raycast, from a handful of attribute reads.
@MainActor
func snapshot() throws -> Snapshot {
    guard AXPermissionHelpers.hasAccessibilityPermissions() else { throw RaycastError.accessibilityDenied }
    let frontmost = NSWorkspace.shared.frontmostApplication
    var current = Snapshot(state: RaycastState(bundleId: frontmost?.bundleIdentifier,
                                              frontmostBundleId: frontmost?.bundleIdentifier))
    // Raycast's non-activating panel can own keyboard focus while NSWorkspace
    // still reports the underlying application. Inspect Raycast by bundle ID,
    // then establish ownership through the system-wide focused AX element.
    guard let app = NSRunningApplication.runningApplications(withBundleIdentifier: bundleId).first else {
        current.state.windowOpen = false
        return current
    }
    current.processId = app.processIdentifier
    let application = AXApp(app).element
    application.setMessagingTimeout(0.1)
    var focused = try elementAttribute(application, kAXFocusedUIElementAttribute)
    if focused == nil, let announced = RaycastEvents.shared.textField,
       try attribute(announced, kAXFocusedAttribute) as? Bool == true {
        focused = announced
    }
    if let input = focused {
        input.setMessagingTimeout(0.1)
        current.input = input
        current.state.role = try attribute(input, kAXRoleAttribute) as? String
        current.state.placeholder = try attribute(input, kAXPlaceholderValueAttribute) as? String
        current.state.description = try attribute(input, kAXDescriptionAttribute) as? String
        current.state.focused = try ownsKeyboardFocus(input, processId: app.processIdentifier)
        if current.state.focused { current.state.bundleId = bundleId }
        current.state.value = try attribute(input, kAXValueAttribute) as? String
    }
    if try elementAttribute(application, kAXFocusedWindowAttribute) != nil {
        current.state.windowOpen = true
    } else if let windows = try attribute(application, kAXWindowsAttribute) as? [AXUIElement] {
        current.state.windowOpen = !windows.isEmpty
    }
    return current
}
