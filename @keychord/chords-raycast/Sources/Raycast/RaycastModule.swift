import AppKit
import AXorcistRuntime
import ApplicationServices
import ChordNodeSupport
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
            try await openRaycast()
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
            let returnKey: CGKeyCode = 36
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
