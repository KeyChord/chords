import AppKit
import AXorcistRuntime
import ApplicationServices

/// Raycast's accessibility notifications, as a stream the handler takes one change from at
/// a time. A change that arrives while nothing is waiting is kept for the next wait, so
/// none is lost between reading Raycast's state and waiting for it to change.
@MainActor
final class RaycastEvents {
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
