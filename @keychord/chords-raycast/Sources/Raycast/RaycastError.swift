import ApplicationServices

enum RaycastError: Error, CustomStringConvertible {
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
