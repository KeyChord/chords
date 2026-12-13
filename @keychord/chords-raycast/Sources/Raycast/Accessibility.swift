import AppKit
import AXorcistRuntime
import ApplicationServices

// AXorcist's optional getters erase AX errors. Keep this read to distinguish
// revoked permission/unexpected failures from transient WebKit proxy disappearance.
@MainActor
func attribute(_ element: Element, _ name: String) throws -> CFTypeRef? {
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
func elementAttribute(_ element: Element, _ name: String) throws -> Element? {
    guard let value = try attribute(element, name), CFGetTypeID(value) == AXUIElementGetTypeID() else { return nil }
    return Element(unsafeDowncast(value, to: AXUIElement.self))
}

@MainActor
func checkDeadline(_ deadline: TimeInterval) throws {
    guard ProcessInfo.processInfo.systemUptime < deadline else { throw RaycastError.deadlineExceeded }
}
