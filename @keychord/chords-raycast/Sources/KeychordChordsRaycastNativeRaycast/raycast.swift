import AppKit
import Algorithms
import AXorcistRuntime
import ApplicationServices
import ChordNodeSupport
import Foundation
import NodeAPI

// The search runs on Raycast's own events, never on a timer. Raycast posts accessibility
// notifications as its window opens, its search field takes the keyboard and its text
// changes, and `nextChange` resolves with the next one. The handler reads the few
// attributes it needs after each (`readState`), so no step waits longer than Raycast takes.
//
// Raycast orders the query and Return itself: a Return that reaches its search field while
// a search is pending is held until that search's results are applied (dropped after
// 300 ms). So Return is sent as soon as the field is seen to hold the query, and to
// Raycast's process only: it cannot land in another app.
#NodeModule(exports: [
    "watch": try NodeFunction { () throws -> NodePromise in
        try mainActorPromise { try RaycastEvents.shared.start() }
    },
    "unwatch": try NodeFunction { () throws -> NodePromise in
        try mainActorPromise { RaycastEvents.shared.stop() }
    },
    "nextChange": try NodeFunction { (remainingMs: Double) throws -> NodePromise in
        let deadline = ProcessInfo.processInfo.systemUptime + remainingMs / 1000
        return try mainActorPromise { await RaycastEvents.shared.next(before: deadline) ? "true" : "false" }
    },
    "open": try NodeFunction { () throws -> NodePromise in
        try mainActorPromise {
            guard let url = NSWorkspace.shared.urlForApplication(withBundleIdentifier: bundleId) else {
                throw RaycastError.notInstalled
            }
            // What `open -b` does, without a process to start and wait for.
            _ = try await NSWorkspace.shared.openApplication(at: url, configuration: NSWorkspace.OpenConfiguration())
        }
    },
    "readState": try NodeFunction { () throws -> NodePromise in
        try mainActorPromise { try encode(snapshot().state) }
    },
    "setSearch": try NodeFunction { (query: String, remainingMs: Double) throws -> NodePromise in
        let deadline = ProcessInfo.processInfo.systemUptime + remainingMs / 1000
        return try mainActorPromise {
            let input = try snapshot().searchInput()
            try checkDeadline(deadline)
            // WebKit's accessibility setter dispatches the input change as one edit. It
            // returns before Raycast has applied it: the handler waits to read it back.
            do {
                try input.setValue(query)
            } catch let error as AccessibilitySystemError {
                throw RaycastError.accessibility("set search text", error.axError)
            }
            return ""
        }
    },
    "navigateBack": try NodeFunction { (previous: String, remainingMs: Double) throws -> NodePromise in
        let deadline = ProcessInfo.processInfo.systemUptime + remainingMs / 1000
        return try mainActorPromise {
            // Only a view other than Root Search gets here, so this is the one place
            // that still reads Raycast's whole window.
            guard let view = try navigation(deadline: deadline) else { return "" }
            guard view.fingerprint != previous else { return view.fingerprint }
            try checkDeadline(deadline)
            return try press(view.back, operation: "return to Root Search") ? view.fingerprint : ""
        }
    },
    "activateSearch": try NodeFunction { (query: String, remainingMs: Double) throws -> NodePromise in
        let deadline = ProcessInfo.processInfo.systemUptime + remainingMs / 1000
        return try mainActorPromise {
            let current = try snapshot()
            _ = try current.searchInput()
            guard current.state.value == query else { throw RaycastError.queryChanged }
            guard let processId = current.processId else { throw RaycastError.searchNotFocused }
            try checkDeadline(deadline)
            // A key press, not AXPress on the action button: Raycast holds a key until the
            // search it follows has been applied, where a click acts on the old results.
            for keyDown in [true, false] {
                guard let event = CGEvent(keyboardEventSource: nil, virtualKey: returnKey, keyDown: keyDown) else {
                    throw RaycastError.keyUnavailable
                }
                // Whatever keys are held for the chord are not part of this Return.
                event.flags = []
                event.postToPid(processId)
            }
            return ""
        }
    },
])

private let bundleId = "com.raycast.macos"
private let returnKey: CGKeyCode = 36

private struct State: Encodable {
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

private struct Snapshot {
    var state: State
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

private enum RaycastError: Error, CustomStringConvertible {
    case accessibilityDenied
    case accessibility(String, AXError)
    case searchNotFocused
    case queryChanged
    case treeTooLarge
    case deadlineExceeded
    case notInstalled
    case keyUnavailable

    var description: String {
        switch self {
        case .accessibilityDenied:
            return "Chord needs Accessibility access to search Raycast"
        case .accessibility(let operation, let error):
            return "Unable to \(operation) in Raycast (AX error \(error.rawValue))"
        case .searchNotFocused:
            return "Raycast's main search input is no longer focused"
        case .queryChanged:
            return "Raycast's search text changed before activating a result"
        case .treeTooLarge:
            return "Raycast's accessibility tree exceeded the bounded search limit"
        case .deadlineExceeded:
            return "Raycast's accessibility operation exceeded its deadline"
        case .notInstalled:
            return "Raycast is not installed"
        case .keyUnavailable:
            return "Unable to create the Return key press for Raycast"
        }
    }
}

/// Raycast's accessibility notifications, as a stream the handler takes one change from at
/// a time. A change that arrives while nothing is waiting is kept for the next wait, so
/// none is lost between reading Raycast's state and waiting for it to change.
@MainActor
private final class RaycastEvents {
    static let shared = RaycastEvents()

    private var observer: AXObserver?
    private var observedProcess: pid_t?
    private var workspaceObservers: [NSObjectProtocol] = []
    private var changed = false
    /// The text field a notification last came from. Raycast announces its search field
    /// this way some time before the application reports a focused element at all.
    private(set) var textField: Element?
    private var waiter: CheckedContinuation<Bool, Never>?
    private var expiry: DispatchWorkItem?
    private var watchers = 0

    // What Raycast posts as its window opens, its search field takes the keyboard (as a
    // selection change in the field), its text changes, its view is replaced and it
    // steps aside. `AXLayoutComplete` is WebKit's "the page drew".
    private static let notifications = [
        kAXFocusedUIElementChangedNotification, kAXFocusedWindowChangedNotification,
        kAXSelectedTextChangedNotification, kAXValueChangedNotification,
        kAXApplicationActivatedNotification, kAXApplicationDeactivatedNotification,
        kAXApplicationHiddenNotification, "AXLayoutComplete",
    ]

    func start() throws {
        guard AXPermissionHelpers.hasAccessibilityPermissions() else { throw RaycastError.accessibilityDenied }
        watchers += 1
        guard watchers == 1 else { return }
        changed = false
        textField = nil
        let center = NSWorkspace.shared.notificationCenter
        // Raycast starting, or any app coming to the front, changes what a state read says.
        for name in [NSWorkspace.didLaunchApplicationNotification, NSWorkspace.didActivateApplicationNotification] {
            workspaceObservers.append(center.addObserver(forName: name, object: nil, queue: .main) { _ in
                MainActor.assumeIsolated {
                    RaycastEvents.shared.attach()
                    RaycastEvents.shared.record()
                }
            })
        }
        attach()
    }

    func stop() {
        guard watchers > 0 else { return }
        watchers -= 1
        guard watchers == 0 else { return }
        detach()
        for observer in workspaceObservers { NSWorkspace.shared.notificationCenter.removeObserver(observer) }
        workspaceObservers = []
        changed = false
        textField = nil
        settle(false)
    }

    /// Resolves `true` at Raycast's next change, or `false` at `deadline`.
    func next(before deadline: TimeInterval) async -> Bool {
        if changed {
            changed = false
            return true
        }
        let remaining = deadline - ProcessInfo.processInfo.systemUptime
        guard remaining > 0, watchers > 0 else { return false }
        // One wait at a time: an earlier one gives way.
        settle(false)
        return await withCheckedContinuation { continuation in
            waiter = continuation
            let expiry = DispatchWorkItem { MainActor.assumeIsolated { RaycastEvents.shared.settle(false) } }
            self.expiry = expiry
            DispatchQueue.main.asyncAfter(deadline: .now() + remaining, execute: expiry)
        }
    }

    fileprivate func record(_ element: Element? = nil) {
        if let element, let role = try? attribute(element, kAXRoleAttribute) as? String,
           role == "AXTextField" || role == "AXSearchField" {
            element.setMessagingTimeout(0.1)
            textField = element
        }
        if waiter != nil {
            settle(true)
        } else {
            changed = true
        }
    }

    private func settle(_ value: Bool) {
        expiry?.cancel()
        expiry = nil
        waiter?.resume(returning: value)
        waiter = nil
    }

    /// Observes the running Raycast, again if it has restarted.
    private func attach() {
        let processId = NSRunningApplication.runningApplications(withBundleIdentifier: bundleId).first?.processIdentifier
        guard processId != observedProcess else { return }
        detach()
        guard let processId else { return }
        var created: AXObserver?
        guard AXObserverCreate(processId, raycastChanged, &created) == .success, let created else { return }
        let application = AXUIElementCreateApplication(processId)
        for name in Self.notifications {
            // One Raycast does not post is refused; the others still arrive.
            _ = AXObserverAddNotification(created, application, name as CFString, nil)
        }
        CFRunLoopAddSource(CFRunLoopGetMain(), AXObserverGetRunLoopSource(created), .defaultMode)
        observer = created
        observedProcess = processId
    }

    private func detach() {
        if let observer {
            CFRunLoopRemoveSource(CFRunLoopGetMain(), AXObserverGetRunLoopSource(observer), .defaultMode)
        }
        observer = nil
        observedProcess = nil
        textField = nil
    }
}

/// Runs on the main run loop, where the observer's source was added.
private func raycastChanged(
    _ observer: AXObserver, _ element: AXUIElement, _ name: CFString, _ context: UnsafeMutableRawPointer?
) {
    // The callback runs on the main thread; the element goes no further than this call.
    nonisolated(unsafe) let element = element
    MainActor.assumeIsolated { RaycastEvents.shared.record(Element(element)) }
}

private func encode<T: Encodable>(_ value: T) throws -> String {
    String(decoding: try JSONEncoder().encode(value), as: UTF8.self)
}

@MainActor
private func press(_ element: Element, operation: String) throws -> Bool {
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

// AXorcist's optional getters erase AX errors. Keep this read to distinguish
// revoked permission/unexpected failures from transient WebKit proxy disappearance.
@MainActor
private func attribute(_ element: Element, _ name: String) throws -> CFTypeRef? {
    var value: CFTypeRef?
    let error = AXUIElementCopyAttributeValue(element.underlyingElement, name as CFString, &value)
    switch error {
    case .success: return value
    case .noValue, .attributeUnsupported, .invalidUIElement, .cannotComplete: return nil
    case .apiDisabled: throw RaycastError.accessibilityDenied
    default: throw RaycastError.accessibility("read \(name)", error)
    }
}

@MainActor
private func elementAttribute(_ element: Element, _ name: String) throws -> Element? {
    guard let value = try attribute(element, name), CFGetTypeID(value) == AXUIElementGetTypeID() else { return nil }
    return Element(unsafeDowncast(value, to: AXUIElement.self))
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

@MainActor
private func labels(_ element: Element) throws -> [String] {
    let texts = try [kAXTitleAttribute, kAXDescriptionAttribute, kAXValueAttribute]
        .compactMap { try attribute(element, $0) as? String }
    return Array(texts.filter { !$0.isEmpty }.uniqued())
}

@MainActor
private func checkDeadline(_ deadline: TimeInterval) throws {
    guard ProcessInfo.processInfo.systemUptime < deadline else { throw RaycastError.deadlineExceeded }
}

/// The view Raycast shows instead of Root Search: its Back button and what it displays.
@MainActor
private func navigation(deadline: TimeInterval) throws -> (back: Element, fingerprint: String)? {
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

/// What has the keyboard in Raycast, from a handful of attribute reads.
@MainActor
private func snapshot() throws -> Snapshot {
    guard AXPermissionHelpers.hasAccessibilityPermissions() else { throw RaycastError.accessibilityDenied }
    let frontmost = NSWorkspace.shared.frontmostApplication
    var current = Snapshot(state: State(bundleId: frontmost?.bundleIdentifier,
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
