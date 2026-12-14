import AppKit
import AXorcistRuntime
import ApplicationServices
import Algorithms

@MainActor
func press(_ element: Element, operation: String) throws -> Bool {
    do {
        try element.performAction(.press)
        return true
    } catch let error as AccessibilitySystemError {
        switch error.axError {
        case .cannotComplete:
            // A callback can run despite a timeout. JS observes the outcome
            // without repeating an action that may already have been dispatched.
            return true
        case .invalidUIElement: return false
        default: throw RaycastError.accessibility(operation, error.axError)
        }
    }
}

@MainActor
private func labels(_ element: Element) throws -> [String] {
    let texts = try [kAXTitleAttribute, kAXDescriptionAttribute, kAXValueAttribute]
        .compactMap { try attribute(element, $0) as? String }
    return Array(texts.filter { !$0.isEmpty }.uniqued())
}

/// The view Raycast shows instead of Root Search: its Back button and what it displays.
@MainActor
func navigation(deadline: TimeInterval) throws -> (back: Element, fingerprint: String)? {
    let deadline = min(deadline, ProcessInfo.processInfo.systemUptime + 1)
    guard AXPermissionHelpers.hasAccessibilityPermissions() else { throw RaycastError.accessibilityDenied }
    guard let app = NSRunningApplication.runningApplications(withBundleIdentifier: bundleId).first else { return nil }
    let application = AXApp(app).element
    application.setMessagingTimeout(0.1)
    guard let window = try elementAttribute(application, kAXFocusedWindowAttribute),
          try labels(window).contains("Main Window") else { return nil }
    var texts: [String] = []
    var back: Element?
    var stack: [(Element, Int)] = [(window, 0)]
    var visited = Set<Element>()
    while let (element, depth) = stack.popLast() {
        try checkDeadline(deadline)
        // Element equality uses CFEqual, including when two AX hashes collide.
        guard visited.insert(element).inserted else { continue }
        guard visited.count <= 512, depth <= 32 else { throw RaycastError.treeTooLarge }
        element.setMessagingTimeout(0.1)
        let text = try labels(element)
        texts += text
        if try attribute(element, kAXRoleAttribute) as? String == "AXButton", text.contains("Back"),
           try attribute(element, kAXEnabledAttribute) as? Bool != false {
            back = element
        }
        let children = (try attribute(element, kAXChildrenAttribute) as? [AXUIElement] ?? []).map(Element.init)
        // Preserve displayed order in the fingerprint.
        stack += children.reversed().map { ($0, depth + 1) }
    }
    guard let back else { return nil }
    return (back, try encode(texts))
}

private func encode<T: Encodable>(_ value: T) throws -> String {
    String(decoding: try JSONEncoder().encode(value), as: UTF8.self)
}
