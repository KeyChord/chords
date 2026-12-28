import AVFoundation
// Native (Swift) implementation of the macOS menu bar handler.
//
// Behaviour mirrors the query language documented in `readme.md`, talking to the Accessibility
// API through AXorcist, in-process without an `osascript` round trip.
//
// `@keychord/config` builds this package's Package.swift into a Rex add-on at
// `target/<triple>/menu/menu.node`; `src/js/*.ts` load it through `src/js/generated/menu.ts`.
//
// Rex returns a Promise to Chord's JS worker. Accessibility work runs on MainActor;
// both the desktop app and the updated Chord CLI service the main run loop.

import AppKit
import AXorcistRuntime
import ApplicationServices
import Foundation
import RexCore
#if REX_NODE
import RexNodeAPI
#endif

// The members are declared in `rex/src/rex.rs`; rex-codegen writes their Spec, `MenuSpec`, into
// `generated/`.
@RexModule
public final class MenuModule: MenuSpec {
    /// Presses a brightness or volume key (`BRIGHTNESS_UP`, `VOLUME_MUTE`, ...).
    @MainActor public func pressMediaKey(action: String) async throws {
        try postMediaKey(action)
    }

    /// Acts on a menu bar item selected by `scope`, `index` and `steps`; `focusedAppId` is the app the menu belongs to.
    @MainActor public func runMenuBarAction(
        focusedAppId: String?, scope: String, index: String, steps: String, clickType: String
    ) async throws {
        let selection = try MenuBarSelection(scope: scope, index: index, steps: steps, clickType: clickType)
        try await selection.run(focusedAppId: focusedAppId)
    }

    /// Acts on a menu bar extra or system item.
    @MainActor public func runTrayAction(kind: String, value: String, action: String) async throws {
        let command = try TrayAction(type: kind, value: value, action: action)
        try await performTrayAction(command)
    }

    /// Drives an application's menu bar: `processName`, else the app `focusedAppId` identifies, else
    /// the frontmost app.
    @MainActor public func runMenuAction(
        processName: String?, focusedAppId: String?, action: String, value: String
    ) async throws {
        try await performMenuAction(
            processName: processName, focusedAppId: focusedAppId, action: action, value: value
        )
    }
}

public enum MenuError: Error, CustomStringConvertible {
    case invalidAction(String)
    case invalidMediaKey(String)
    case applicationNotFound(String)
    case noFrontmostApplication
    case accessibility(String)
    case indexOutOfRange(index: Int, count: Int)
    case invalidIndex(String)
    case invalidPath(String)
    case invalidFolderPath(String)
    case folderNotFound(String)
    case pathComponentNotFound(component: String, path: [String], available: [String])
    case pathItemDisabled(component: String, path: [String])
    case audioInputRequired(path: [String])
    case visibleControl(String)
    case emptyQuery
    case invalidQuery(String)
    case noTopLevelMatch(prefix: String, occurrence: Int, found: Int)
    case noExpandedMenu(query: String)
    case noExpandedMatch(pattern: String, occurrence: Int, found: Int)
    case searchNotFound(String)
    case ambiguousSearch(String, [String])

    public var description: String {
        switch self {
        case .searchNotFound(let query):
            return "No menu item contains \"\(query)\""
        case .ambiguousSearch(let query, let paths):
            return "Menu search \"\(query)\" is ambiguous: \(paths.joined(separator: ", ")). Include a menu path such as Window > Center."
        case .invalidAction(let action):
            return "unknown menu action \"\(action)\" (expected \"BY_INDEX\", \"BY_LETTERS\", \"BY_PATH\", \"BY_POPUP\", \"BY_FIRST_PATH\", \"BY_PATH_WITH_AUDIO_INPUT\", \"BY_KEY\", \"SEARCH\", \"FOCUS\", \"CLICK_TOOLBAR_BUTTON\", \"CLICK_RADIO_BUTTON\", \"SELECT_ROW\", \"REQUIRE_CONTROL_ABSENT\", or \"FOLDER_ACTIONS\")"
        case .invalidMediaKey(let key):
            return "unknown media key \"\(key)\" (expected \"BRIGHTNESS_UP\", \"BRIGHTNESS_DOWN\", \"VOLUME_UP\", \"VOLUME_DOWN\", or \"VOLUME_MUTE\")"
        case .applicationNotFound(let name):
            return "application \"\(name)\" is not running and could not be launched"
        case .noFrontmostApplication:
            return "no frontmost application"
        case .accessibility(let label):
            return "Failed at: \(label)"
        case .indexOutOfRange(let index, let count):
            return "menuIndex \(index) out of range; found \(count) menu bar items"
        case .invalidIndex(let value):
            return "invalid menu index \"\(value)\""
        case .invalidPath(let reason):
            return "Invalid menu path: \(reason)"
        case .invalidFolderPath(let path):
            return "Enter an absolute folder path or a path starting with ~/. Got: \(path)"
        case .folderNotFound(let path):
            return "Folder not found: \(path)"
        case .pathComponentNotFound(let component, let path, let available):
            let renderedPath = path.joined(separator: " > ")
            return "Menu path \"\(renderedPath)\" has no component \"\(component)\". Available items: \(available)."
        case .pathItemDisabled(let component, let path):
            return "Menu item \"\(component)\" in path \"\(path.joined(separator: " > "))\" is disabled."
        case .audioInputRequired(let path):
            return "Cannot invoke \"\(path.joined(separator: " > "))\" without an audio input device."
        case .visibleControl(let message):
            return message
        case .emptyQuery:
            return "Expected a non-empty lowercase query"
        case .invalidQuery(let query):
            return "Invalid menu query \"\(query)\". Expected lowercase letters/hyphens with optional trailing number."
        case .noTopLevelMatch(let prefix, let occurrence, let found):
            return "No top-level menu match #\(occurrence) for prefix \"\(prefix)\". Found \(found)."
        case .noExpandedMenu(let query):
            return "Query \"\(query)\" targets expanded menu items, but no top-level menu appears to be expanded."
        case .noExpandedMatch(let pattern, let occurrence, let found):
            return "No expanded menu item match #\(occurrence) for pattern \"\(pattern)\". Found \(found)."
        }
    }
}

// MARK: - Accessibility helpers

@MainActor
private func log(_ message: String) {
    print("[menu] \(message)")
}

@MainActor
private func axChildren(_ element: Element) -> [Element] {
    // Preserve AXChildren order exactly: AXorcist's children() also discovers alternative
    // relationships. Menu indices and occurrence queries rely on the original AX hierarchy.
    let children: [AXUIElement] = element.attribute(Attribute<[AXUIElement]>(kAXChildrenAttribute)) ?? []
    return children.map(Element.init)
}

@MainActor
private func axPress(_ element: Element, label: String) throws {
    do {
        try element.performAction(.press)
    } catch let error as AccessibilitySystemError {
        throw MenuError.accessibility("\(label) (AXPress returned \(error.axError.rawValue))")
    }
}

// MARK: - Query semantics

private let invisibleCharacters: CharacterSet = {
    var set = CharacterSet()
    for scalar in [0x200B, 0x200C, 0x200D, 0x200E, 0x200F, 0xFEFF, 0x202A, 0x202B, 0x202C, 0x202D, 0x202E] {
        set.insert(Unicode.Scalar(scalar)!)
    }
    return set
}()

@MainActor
private func cleanTitle(_ value: String) -> String {
    String(value.unicodeScalars.filter { !invisibleCharacters.contains($0) })
        .trimmingCharacters(in: .whitespacesAndNewlines)
}

@MainActor
private func normalize(_ value: String) -> String {
    cleanTitle(value)
        .lowercased()
}

@MainActor
private func title(of element: Element) -> String {
    cleanTitle((element.title() ?? ""))
}

@MainActor
private func name(of element: Element) -> String {
    normalize((element.title() ?? ""))
}

@MainActor
private func isRepeatedLettersQuery(_ query: String) -> Bool {
    guard let first = query.first, query.allSatisfy({ $0.isASCII && $0.isLowercase && $0.isLetter }) else {
        return false
    }
    return query.allSatisfy { $0 == first }
}

@MainActor
private func parseExpandedItemQuery(_ query: String) throws -> (pattern: String, occurrence: Int) {
    // ^([a-z-]+?)(\d+)?$
    var pattern = Substring(query)
    var digits = Substring("")
    while let last = pattern.last, last.isASCII, last.isNumber {
        digits = Substring(String(last) + digits)
        pattern = pattern.dropLast()
    }
    guard !pattern.isEmpty, pattern.allSatisfy({ ($0.isASCII && $0.isLowercase && $0.isLetter) || $0 == "-" }) else {
        throw MenuError.invalidQuery(query)
    }
    let occurrence = digits.isEmpty ? 1 : Int(digits) ?? 0
    guard occurrence >= 1 else {
        throw MenuError.invalidQuery(query)
    }
    return (String(pattern), occurrence)
}

@MainActor
private func matchesWordAbbreviation(_ name: String, _ pattern: String) -> Bool {
    let words = name.split(whereSeparator: { $0.isWhitespace }).map(String.init)
    let parts = pattern.split(separator: "-").map(String.init)
    if parts.isEmpty || parts.count > words.count {
        return false
    }
    for (index, part) in parts.enumerated() where !words[index].hasPrefix(part) {
        return false
    }
    return true
}

@MainActor
private func matchesExpandedPattern(_ name: String, _ pattern: String) -> Bool {
    pattern.contains("-") ? matchesWordAbbreviation(name, pattern) : name.hasPrefix(pattern)
}

@MainActor
private func isSeparatorLike(_ item: Element) -> Bool {
    if !name(of: item).isEmpty {
        return false
    }
    return normalize((item.roleDescription() ?? "")).contains("separator")
}

@MainActor
private func collectMenuItemsDepthFirst(_ menu: Element) -> [Element] {
    var out: [Element] = []
    func walk(_ menu: Element) {
        for item in axChildren(menu) {
            if !isSeparatorLike(item) {
                out.append(item)
            }
            if let submenu = axChildren(item).first {
                walk(submenu)
            }
        }
    }
    walk(menu)
    return out
}

@MainActor
private func selectedTopLevelMenu(_ menuBarItems: [Element]) -> (menuBarItem: Element, menu: Element)? {
    for item in menuBarItems where (item.attribute(Attribute<Bool>(kAXSelectedAttribute)) ?? false) {
        if let menu = axChildren(item).first {
            return (item, menu)
        }
    }
    return nil
}

// MARK: - Actions

@MainActor
private func clickTopLevelMenu(_ items: [Element], index: Int) throws {
    guard index >= 0, index < items.count else {
        throw MenuError.indexOutOfRange(index: index, count: items.count)
    }
    let item = items[index]
    log("Clicking top-level menu #\(index): \((item.title() ?? ""))")
    try axPress(item, label: "menuBarItems[\(index)]")
}

@MainActor
private func clickTopLevelMenu(_ items: [Element], repeatedLetters query: String) throws {
    let prefix = String(query.first!)
    let occurrence = query.count
    // Index zero is the system Apple menu, regardless of its localized AX title.
    // Reserve it for numeric selection; it must not consume a letter occurrence.
    let matches = items.dropFirst().filter { name(of: $0).hasPrefix(prefix) }
    log("Top-level repeated-letter query \"\(query)\" -> prefix \"\(prefix)\", occurrence \(occurrence)")
    log("Top-level matches: \(matches.map { ($0.title() ?? "") })")
    guard matches.count >= occurrence else {
        throw MenuError.noTopLevelMatch(prefix: prefix, occurrence: occurrence, found: matches.count)
    }
    let item = matches[occurrence - 1]
    log("Clicking top-level menu: \((item.title() ?? ""))")
    try axPress(item, label: "menu bar item \"\(prefix)\" #\(occurrence)")
}

@MainActor
private func clickExpandedMenuItem(_ items: [Element], query: String) throws {
    guard let selected = selectedTopLevelMenu(items) else {
        throw MenuError.noExpandedMenu(query: query)
    }
    let (pattern, occurrence) = try parseExpandedItemQuery(query)
    log("Expanded menu context: \"\((selected.menuBarItem.title() ?? ""))\"")
    log("Expanded-item query \"\(query)\" -> pattern \"\(pattern)\", occurrence \(occurrence)")

    let candidates = collectMenuItemsDepthFirst(selected.menu).filter { item in
        guard (item.isEnabled() ?? true) else {
            return false
        }
        let itemName = name(of: item)
        return !itemName.isEmpty && matchesExpandedPattern(itemName, pattern)
    }
    log("Expanded matches: \(candidates.map { ($0.title() ?? "") })")
    guard candidates.count >= occurrence else {
        throw MenuError.noExpandedMatch(pattern: pattern, occurrence: occurrence, found: candidates.count)
    }
    let item = candidates[occurrence - 1]
    log("Clicking expanded menu item: \((item.title() ?? ""))")
    try axPress(item, label: "menu item \"\(pattern)\" #\(occurrence)")
}

@MainActor
private func parseMenuPath(_ value: String) throws -> [String] {
    let path: [String]
    do {
        path = try JSONDecoder().decode([String].self, from: Data(value.utf8))
    } catch {
        throw MenuError.invalidPath("expected a JSON array of strings")
    }
    return try cleanMenuPath(path)
}

@MainActor
private func cleanMenuPath(_ path: [String]) throws -> [String] {
    guard !path.isEmpty else {
        throw MenuError.invalidPath("expected at least a top-level menu")
    }
    let cleanedPath = path.map(cleanTitle)
    guard cleanedPath.allSatisfy({ !$0.isEmpty }) else {
        throw MenuError.invalidPath("components must be non-empty strings")
    }
    return cleanedPath
}

@MainActor
private func menuItem(_ menuBarItems: [Element], path: [String]) throws -> Element {
    func find(_ component: String, in items: [Element]) throws -> Element {
        guard let item = items.first(where: { title(of: $0) == component }) else {
            let available = items.map(title).filter { !$0.isEmpty }
            throw MenuError.pathComponentNotFound(component: component, path: path, available: available)
        }
        return item
    }

    var item = try find(path[0], in: menuBarItems)
    for component in path.dropFirst() {
        guard let menu = axChildren(item).first else {
            throw MenuError.pathComponentNotFound(component: component, path: path, available: [])
        }
        item = try find(component, in: axChildren(menu))
    }
    guard (item.isEnabled() ?? true) else {
        throw MenuError.pathItemDisabled(component: path.last!, path: path)
    }
    return item
}

@MainActor
private func clickMenuItem(_ items: [Element], path: [String]) throws {
    let label = path.joined(separator: " > ")
    log("Clicking menu path: \(label)")
    try axPress(menuItem(items, path: path), label: "menu path \"\(label)\"")
}

@MainActor
private func clickFirstMenuPath(_ items: [Element], value: String) throws {
    guard let paths = try? JSONDecoder().decode([[String]].self, from: Data(value.utf8)),
          !paths.isEmpty else {
        throw MenuError.invalidPath("expected one or more exact menu paths")
    }
    let candidates = try paths.map { try cleanMenuPath($0) }
    var firstError: Error?
    for path in candidates {
        let item: Element
        do {
            item = try menuItem(items, path: path)
        } catch {
            if firstError == nil { firstError = error }
            continue
        }
        let label = path.joined(separator: " > ")
        try axPress(item, label: "menu path \"\(label)\"")
        return
    }
    throw firstError ?? MenuError.invalidPath("no matching menu path")
}

@MainActor
private func focusToolbarControl(in application: Element, target: NSRunningApplication, subrole: String) async throws {
    func search(_ element: Element, depth: Int) -> Element? {
        if element.subrole() == subrole, element.isEnabled() != false { return element }
        if depth == 0 { return nil }
        for child in axChildren(element) {
            if let match = search(child, depth: depth - 1) { return match }
        }
        return nil
    }
    guard let window = application.focusedWindow() ?? application.mainWindow(),
          let toolbar = axChildren(window).first(where: { $0.role() == kAXToolbarRole }),
          let control = search(toolbar, depth: 4), target.isActive else {
        throw MenuError.accessibility("the focused window has no enabled \(subrole) toolbar control")
    }
    _ = try? control.setAttributeValue(true, forAttribute: kAXFocusedAttribute)
    try await Task.sleep(for: .milliseconds(100))
    if application.focusedUIElement()?.subrole() == subrole { return }
    guard target.isActive, let frame = control.frame(), !frame.isEmpty else {
        throw MenuError.accessibility("the \(subrole) toolbar control has no visible frame")
    }
    let point = CGPoint(x: frame.midX, y: frame.midY)
    var element: AXUIElement?
    var pid: pid_t = 0
    guard AXUIElementCopyElementAtPosition(AXUIElementCreateSystemWide(), Float(point.x), Float(point.y), &element) == .success,
          let element, AXUIElementGetPid(element, &pid) == .success, pid == target.processIdentifier else {
        throw MenuError.accessibility("the \(subrole) toolbar control is covered")
    }
    try await click(at: point, type: .left)
    let deadline = ContinuousClock.now + .seconds(1)
    repeat {
        if application.focusedUIElement()?.subrole() == subrole { return }
        try await Task.sleep(for: .milliseconds(30))
    } while target.isActive && ContinuousClock.now < deadline
    throw MenuError.accessibility("the \(subrole) toolbar control did not receive focus")
}

@MainActor
private func descendants(_ element: Element, depth: Int, matching predicate: (Element) -> Bool) -> [Element] {
    if predicate(element) { return [element] }
    guard depth > 0 else { return [] }
    return axChildren(element).flatMap { descendants($0, depth: depth - 1, matching: predicate) }
}

@MainActor
private func focusedWindowOwnsPoint(_ frame: CGRect, pid: pid_t, point: CGPoint) -> Bool {
    guard frame.contains(point),
          let windows = CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID)
              as? [[String: Any]] else { return false }
    for window in windows {
        guard (window[kCGWindowAlpha as String] as? Double ?? 1) > 0,
              let rawBounds = window[kCGWindowBounds as String] as? [String: Any],
              let bounds = CGRect(dictionaryRepresentation: rawBounds as CFDictionary),
              bounds.contains(point) else { continue }
        return window[kCGWindowOwnerPID as String] as? pid_t == pid &&
            abs(bounds.minX - frame.minX) <= 2 && abs(bounds.minY - frame.minY) <= 2 &&
            abs(bounds.width - frame.width) <= 2 && abs(bounds.height - frame.height) <= 2
    }
    return false
}

@MainActor
private func clickWindowButton(
    in application: Element, target: NSRunningApplication, label: String, toolbarOnly: Bool,
    compactPopup: String? = nil
) async throws {
    let role = toolbarOnly ? kAXButtonRole : kAXRadioButtonRole
    func matches(_ element: Element) -> Bool {
        element.role() == role &&
            (element.title() == label || element.attribute(Attribute<String>(kAXDescriptionAttribute)) == label)
    }
    guard target.isActive, let window = application.focusedWindow() ?? application.mainWindow() else {
        throw MenuError.accessibility("the application has no focused window")
    }
    let candidates: [Element]
    if toolbarOnly {
        let toolbars = descendants(window, depth: 8) { $0.role() == kAXToolbarRole }
        candidates = toolbars.flatMap { descendants($0, depth: 6, matching: matches) }
    } else {
        let focused = descendants(window, depth: 12, matching: matches)
        if focused.isEmpty, window.role() == kAXWindowRole, let main = application.mainWindow() {
            candidates = descendants(main, depth: 12, matching: matches)
        } else {
            candidates = focused
        }
    }
    let buttons = candidates.filter { $0.isEnabled() != false }
    if !candidates.isEmpty && buttons.isEmpty {
        throw MenuError.accessibility("the \(role) named \"\(label)\" is disabled")
    }
    func radioSelected() -> Bool {
        guard !toolbarOnly, buttons.count == 1,
              let activeWindow = application.focusedWindow() ?? application.mainWindow() else {
            return false
        }
        let current = descendants(activeWindow, depth: 12, matching: matches)
            .filter { $0.isEnabled() != false }
        guard current.count == 1, let button = current.first else { return false }
        return button.attribute(Attribute<Bool>(kAXSelectedAttribute)) == true ||
            button.attribute(Attribute<Bool>(kAXValueAttribute)) == true ||
            button.attribute(Attribute<Int>(kAXValueAttribute)) == 1 ||
            button.attribute(Attribute<NSNumber>(kAXValueAttribute))?.intValue == 1
    }
    func waitForRadioSelection() async throws -> Bool {
        let deadline = ContinuousClock.now + .milliseconds(600)
        repeat {
            if radioSelected() { return true }
            try await Task.sleep(for: .milliseconds(30))
        } while ContinuousClock.now < deadline
        return radioSelected()
    }
    if !toolbarOnly, buttons.count == 1, let button = buttons.first {
        if radioSelected() { return }
        if button.isActionSupported(kAXPressAction) {
            do {
                try axPress(button, label: "\(role) \"\(label)\"")
            } catch {
                // An accessibility press can complete asynchronously.
                log("Accessibility press for \(role) \(label) failed: \(error)")
            }
            if try await waitForRadioSelection() { return }
        }
    }
    func identifiesAncestor(_ ancestor: Element, of element: Element) -> Bool {
        var current: Element? = element
        for _ in 0...4 {
            guard let item = current else { return false }
            if item == ancestor { return true }
            current = item.parent()
        }
        return false
    }
    var points: [CGPoint] = []
    for button in buttons {
        guard let frame = button.frame(), !frame.isEmpty else { continue }
        let point = CGPoint(x: frame.midX, y: frame.midY)
        var element: AXUIElement?
        var pid: pid_t = 0
        let status = AXUIElementCopyElementAtPosition(
            AXUIElementCreateSystemWide(), Float(point.x), Float(point.y), &element
        )
        var hitsButton = false
        if status == .success, let element, AXUIElementGetPid(element, &pid) == .success {
            guard pid == target.processIdentifier else { continue }
            let hit = Element(element)
            let containerHit =
                [kAXToolbarRole, kAXGroupRole, kAXRadioGroupRole].contains(hit.role() ?? "") &&
                identifiesAncestor(hit, of: button)
            hitsButton = identifiesAncestor(button, of: hit) || containerHit
        }
        // Some controls return an opaque accessibility hit even though the exact focused
        // window owns the point and the unique requested control has a visible frame there.
        if !hitsButton, buttons.count == 1, let windowFrame = window.frame() {
            hitsButton = focusedWindowOwnsPoint(windowFrame, pid: target.processIdentifier, point: point)
        }
        guard hitsButton else { continue }
        if !points.contains(point) { points.append(point) }
    }
    guard points.count == 1, let point = points.first, target.isActive else {
        if !toolbarOnly, buttons.count == 1, try await waitForRadioSelection() { return }
        if let compactPopup, target.isActive {
            try await clickPopupItem(
                in: application, target: target, path: [compactPopup, label], preferAccessibilityPress: true
            )
            return
        }
        throw MenuError.accessibility("expected one visible \(role) named \"\(label)\" (\(buttons.count) accessibility matches, \(points.count) clickable)")
    }
    try await click(at: point, type: .left)
    if !toolbarOnly, try await !waitForRadioSelection() {
        throw MenuError.accessibility("the \(role) named \"\(label)\" did not become selected")
    }
}

@MainActor
private func clickPopupItem(
    in application: Element, target: NSRunningApplication, path: [String], preferAccessibilityPress: Bool = false
) async throws {
    guard path.count >= 2, path.count != 3 else {
        throw MenuError.invalidPath("expected a button selector and item title, with an optional menu path")
    }
    if path.count > 2, let menuBar = application.menuBar() {
        let preferred = Array(path.dropFirst(2))
        if let item = try? menuItem(axChildren(menuBar), path: preferred) {
            try axPress(item, label: preferred.joined(separator: " > "))
            return
        }
    }
    let label = path[0]
    let itemTitle = path[1]
    guard target.isActive, let window = application.focusedWindow() ?? application.mainWindow() else {
        throw MenuError.accessibility("the application has no focused window")
    }
    func matchesButton(_ element: Element) -> Bool {
        guard let role = element.role(), role == kAXMenuButtonRole || role == kAXPopUpButtonRole,
              element.isEnabled() != false, let frame = element.frame(), !frame.isEmpty else { return false }
        return role == label || element.title() == label ||
            element.attribute(Attribute<String>(kAXDescriptionAttribute)) == label
    }
    var buttons = descendants(window, depth: 12, matching: matchesButton)
    if buttons.count > 1, let focused = application.attribute(Attribute<AXUIElement>(kAXFocusedUIElementAttribute)) {
        var parent: Element? = Element(focused)
        for _ in 0..<8 {
            guard let current = parent, current != window else { break }
            let scoped = descendants(current, depth: 7, matching: matchesButton)
            if scoped.count == 1 && buttons.contains(scoped[0]) {
                buttons = scoped
                break
            }
            parent = current.parent()
        }
    }
    guard buttons.count == 1, let button = buttons.first else {
        throw MenuError.accessibility("expected one enabled menu button named \"\(label)\"")
    }
    func windowMenus() -> [Element] {
        let appWindows = application.windows() ?? []
        return ([window] + appWindows).flatMap { container in
            descendants(container, depth: 12) { $0.role() == kAXMenuRole }
        }
    }
    let previousMenus = windowMenus()
    try axPress(button, label: "menu button \"\(label)\"")
    let deadline = Date().addingTimeInterval(2.5)
    repeat {
        guard target.isActive else {
            throw MenuError.accessibility("the application lost focus while opening \"\(label)\"")
        }
        var menus = axChildren(button).filter { $0.role() == kAXMenuRole }
        if let shown = button.attribute(Attribute<AXUIElement>(kAXShownMenuUIElementAttribute)) {
            menus.append(Element(shown))
        }
        menus += windowMenus().filter { !previousMenus.contains($0) }
        var matches: [Element] = []
        for item in menus.flatMap(axChildren)
        where item.role() == kAXMenuItemRole && title(of: item) == itemTitle && !matches.contains(item) {
            matches.append(item)
        }
        if let item = matches.first {
            guard matches.count == 1 else {
                throw MenuError.accessibility("popup item \"\(itemTitle)\" is ambiguous in \"\(label)\"")
            }
            guard item.isEnabled() != false else {
                throw MenuError.pathItemDisabled(component: itemTitle, path: path)
            }
            if preferAccessibilityPress, item.isActionSupported(kAXPressAction) {
                try axPress(item, label: [label, itemTitle].joined(separator: " > "))
                return
            }
            if let frame = item.frame(), !frame.isEmpty {
                let point = CGPoint(x: frame.midX, y: frame.midY)
                var hitElement: AXUIElement?
                var pid: pid_t = 0
                let hit = AXUIElementCopyElementAtPosition(
                    AXUIElementCreateSystemWide(), Float(point.x), Float(point.y), &hitElement
                )
                if hit == .success, let hitElement,
                   AXUIElementGetPid(hitElement, &pid) == .success, pid == target.processIdentifier {
                    var ancestor: Element? = Element(hitElement)
                    for _ in 0...4 {
                        guard let current = ancestor else { break }
                        if current == item || (current.role() == kAXMenuRole && axChildren(current).contains(item)) {
                            try await click(at: point, type: .left)
                            return
                        }
                        ancestor = current.parent()
                    }
                }
            }
            try axPress(item, label: [label, itemTitle].joined(separator: " > "))
            return
        }
        try await Task.sleep(for: .milliseconds(25))
    } while Date() < deadline
    throw MenuError.accessibility("menu button \"\(label)\" did not expose \"\(itemTitle)\"")
}

@MainActor
private func selectListRow(in application: Element, listName: String, label: String) throws {
    guard let window = application.focusedWindow() ?? application.mainWindow() else {
        throw MenuError.accessibility("the application has no focused window")
    }
    let lists = descendants(window, depth: 7) { element in
        element.role() == kAXOutlineRole || element.role() == kAXTableRole
    }
    let byIdentifier = lists.filter {
        $0.attribute(Attribute<String>(kAXIdentifierAttribute)) == listName
    }
    let matchingLists = byIdentifier.isEmpty ? lists.filter {
        $0.attribute(Attribute<String>(kAXDescriptionAttribute)) == listName
    } : byIdentifier
    guard matchingLists.count == 1, let list = matchingLists.first else {
        throw MenuError.accessibility("expected one table or outline named \"\(listName)\"")
    }
    let rows = descendants(list, depth: 4) { $0.role() == kAXRowRole }
    let matches = rows.filter { row in
        !descendants(row, depth: 3) { element in
            title(of: element) == label ||
                element.attribute(Attribute<String>(kAXValueAttribute)) == label
        }.isEmpty
    }
    guard matches.count == 1, let row = matches.first else {
        throw MenuError.accessibility("expected one row named \"\(label)\" in \"\(listName)\"")
    }
    try row.setAttributeValue(true, forAttribute: kAXSelectedAttribute)
}

@MainActor
private func openFolderActions(path: String) async throws {
    let expanded = path.hasPrefix("~/") ? (path as NSString).expandingTildeInPath : path
    guard expanded.hasPrefix("/") else { throw MenuError.invalidFolderPath(path) }

    let folder = URL(fileURLWithPath: expanded, isDirectory: true).resolvingSymlinksInPath()
    var isDirectory: ObjCBool = false
    guard FileManager.default.fileExists(atPath: folder.path, isDirectory: &isDirectory),
          isDirectory.boolValue else { throw MenuError.folderNotFound(expanded) }

    NSWorkspace.shared.activateFileViewerSelecting([folder])
    let finder = try await activate(processName: "com.apple.finder")
    let application = AXApp(finder).element
    let menuPath = ["Finder", "Services", "Folder Actions Setup…"]
    let deadline = ContinuousClock.now + .seconds(8)
    repeat {
        if finder.isActive, let window = application.focusedWindow() ?? application.mainWindow() {
            let selected = descendants(window, depth: 9) {
                $0.attribute(Attribute<Bool>(kAXSelectedAttribute)) == true &&
                    $0.attribute(Attribute<URL>(kAXURLAttribute))?.isFileURL == true
            }
            let selectedPaths = Set(selected.compactMap {
                $0.attribute(Attribute<URL>(kAXURLAttribute))?.resolvingSymlinksInPath().path
            })
            if selectedPaths == [folder.path], let menuBar = application.menuBar() {
                try clickMenuItem(axChildren(menuBar), path: menuPath)
                return
            }
        }
        try await Task.sleep(for: .milliseconds(75))
    } while ContinuousClock.now < deadline

    throw MenuError.accessibility("Finder did not select the requested folder \"\(folder.path)\"")
}

/// Alternate items and first-responder commands can depend on the actual key event.
@MainActor
private func pressKeyEquivalent(_ item: Element, target: NSRunningApplication) throws {
    guard target.isActive else {
        throw MenuError.accessibility("the application did not receive focus")
    }
    guard let virtualKey: Int = item.attribute(Attribute<Int>(kAXMenuItemCmdVirtualKeyAttribute)),
          let code = CGKeyCode(exactly: virtualKey),
          let modifiers: Int = item.attribute(Attribute<Int>(kAXMenuItemCmdModifiersAttribute)),
          let down = CGEvent(keyboardEventSource: nil, virtualKey: code, keyDown: true),
          let up = CGEvent(keyboardEventSource: nil, virtualKey: code, keyDown: false) else {
        throw MenuError.accessibility("the menu item has no supported keyboard equivalent")
    }
    var flags: CGEventFlags = []
    if modifiers & 1 != 0 { flags.insert(.maskShift) }
    if modifiers & 2 != 0 { flags.insert(.maskAlternate) }
    if modifiers & 4 != 0 { flags.insert(.maskControl) }
    if modifiers & 8 == 0 { flags.insert(.maskCommand) }
    for event in [down, up] {
        event.flags = flags
        event.post(tap: .cghidEventTap)
    }
}

/// Search literal text in titles and full paths, including punctuation and Unicode.
@MainActor
private func searchMenu(_ menuBarItems: [Element], query rawQuery: String) throws {
    let query = normalize(rawQuery)
    guard !query.isEmpty else { throw MenuError.emptyQuery }
    var matches: [(path: [String], rank: Int)] = []
    func walk(_ item: Element, path: [String], depth: Int) {
        guard depth < 12 else { return }
        let label = title(of: item)
        guard !label.isEmpty else { return }
        let path = path + [label]
        let name = normalize(label)
        let fullPath = normalize(path.joined(separator: " > "))
        if name.contains(query) || fullPath.contains(query) {
            let rank = name == query || fullPath == query ? 0 : name.hasPrefix(query) ? 1 : 2
            matches.append((path, rank))
        }
        for menu in axChildren(item) {
            for child in axChildren(menu) { walk(child, path: path, depth: depth + 1) }
        }
    }
    for item in menuBarItems { walk(item, path: [], depth: 0) }
    guard let bestRank = matches.map(\.rank).min() else { throw MenuError.searchNotFound(rawQuery) }
    let ranked = matches.filter { $0.rank == bestRank }
    let shortest = ranked.map { $0.path.count }.min()!
    let best = ranked.filter { $0.path.count == shortest }
    let paths = Array(Set(best.map { $0.path.joined(separator: " > ") })).sorted()
    guard paths.count == 1 else { throw MenuError.ambiguousSearch(rawQuery, paths) }
    try clickMenuItem(menuBarItems, path: best[0].path)
}

/// Chord identifies a bare executable with an app ID ("App IDs" in Chord's scripting.md) that macOS
/// does not know: it reports no bundle identifier for the app. A chord runs while its app is
/// frontmost, so an ID that no running app has belongs to a frontmost app without one.
@MainActor
func frontmostBareExecutable(focusedAppId: String) -> NSRunningApplication? {
    guard NSRunningApplication.runningApplications(withBundleIdentifier: focusedAppId).isEmpty,
          let frontmost = NSWorkspace.shared.frontmostApplication,
          frontmost.bundleIdentifier == nil else { return nil }
    return frontmost
}

/// Activates `processName` (launching it when needed) and waits briefly for it to become
/// frontmost.
@MainActor
private func activate(processName: String) async throws -> NSRunningApplication {
    let workspace = NSWorkspace.shared
    func resolveRunningApplication() -> NSRunningApplication? {
        // Chord passes the bundle identifier captured when it resolved the chord. Prefer an active
        // matching instance, but retain display-name lookup for public callers such as
        // `buildMenuHandler("Safari")`.
        let bundleMatches = NSRunningApplication.runningApplications(withBundleIdentifier: processName)
        return bundleMatches.first(where: \.isActive)
            ?? bundleMatches.first
            ?? workspace.runningApplications.first { $0.localizedName == processName }
    }

    var app = resolveRunningApplication()
    if app == nil {
        log("Launching app: \(processName)")
        guard let url = workspace.urlForApplication(withBundleIdentifier: processName)
            ?? NSWorkspace.applicationURL(named: processName)
        else {
            throw MenuError.applicationNotFound(processName)
        }
        workspace.openApplication(at: url, configuration: NSWorkspace.OpenConfiguration(), completionHandler: nil)
        let deadline = Date(timeIntervalSinceNow: 5)
        while app == nil && Date() < deadline {
            try await Task.sleep(for: .milliseconds(50))
            app = resolveRunningApplication()
        }
    }
    guard let app else {
        throw MenuError.applicationNotFound(processName)
    }

    if !app.isActive {
        log("Activating app: \(processName)")
        app.activate()
        let deadline = Date(timeIntervalSinceNow: 1)
        while !app.isActive && Date() < deadline {
            try await Task.sleep(for: .milliseconds(20))
        }
    }
    return app
}

private extension NSWorkspace {
    /// Resolves an application by display name the way JXA's `Application("Safari")` does:
    /// `.app` bundles in the standard application folders.
    static func applicationURL(named name: String) -> URL? {
        let fileName = name.hasSuffix(".app") ? name : "\(name).app"
        let searchDirectories = FileManager.default.urls(for: .applicationDirectory, in: [.localDomainMask, .userDomainMask, .systemDomainMask])
            + [URL(fileURLWithPath: "/System/Applications"), URL(fileURLWithPath: "/System/Applications/Utilities")]
        for directory in searchDirectories {
            let candidate = directory.appendingPathComponent(fileName)
            if FileManager.default.fileExists(atPath: candidate.path) {
                return candidate
            }
        }
        return nil
    }
}

/// Drives the menu bar on MainActor; the JS entrypoint returns a Promise.
@MainActor
public func performMenuAction(
    processName: String?, focusedAppId: String?, action: String, value: String
) async throws {
    if action == "FOLDER_ACTIONS" {
        try await openFolderActions(path: value)
        return
    }
    let target: NSRunningApplication
    if let processName {
        target = try await activate(processName: processName)
    } else if let focusedAppId {
        if let bareExecutable = frontmostBareExecutable(focusedAppId: focusedAppId) {
            target = bareExecutable
        } else {
            target = try await activate(processName: focusedAppId)
        }
    } else {
        guard let frontmost = NSWorkspace.shared.frontmostApplication else {
            throw MenuError.noFrontmostApplication
        }
        target = frontmost
    }
    log("Frontmost process: \(target.localizedName ?? "<unknown>")")

    let application = AXApp(target).element
    if action == "FOCUS" {
        try await focusToolbarControl(in: application, target: target, subrole: value)
        return
    }
    if action == "CLICK_TOOLBAR_BUTTON" {
        try await clickWindowButton(in: application, target: target, label: value, toolbarOnly: true)
        return
    }
    if action == "CLICK_RADIO_BUTTON" {
        let arguments = try parseMenuPath(value)
        guard (1...2).contains(arguments.count) else {
            throw MenuError.invalidPath("expected a radio button label and an optional popup selector")
        }
        try await clickWindowButton(
            in: application, target: target, label: arguments[0], toolbarOnly: false,
            compactPopup: arguments.dropFirst().first
        )
        return
    }
    if action == "BY_POPUP" {
        try await clickPopupItem(in: application, target: target, path: parseMenuPath(value))
        return
    }
    if action == "SELECT_ROW" {
        let path = try parseMenuPath(value)
        guard path.count == 2 else {
            throw MenuError.invalidPath("expected a table or outline name and a row label")
        }
        try selectListRow(in: application, listName: path[0], label: path[1])
        return
    }
    if action == "REQUIRE_CONTROL_ABSENT" {
        let arguments = try parseMenuPath(value)
        guard arguments.count == 2 else {
            throw MenuError.invalidPath("expected a control identifier and an error message")
        }
        guard let window = application.focusedWindow() ?? application.mainWindow() else {
            throw MenuError.accessibility("the application has no focused window")
        }
        let matches = descendants(window, depth: 12) {
            $0.attribute(Attribute<String>(kAXIdentifierAttribute)) == arguments[0]
        }
        if matches.contains(where: { $0.frame()?.isEmpty == false }) {
            throw MenuError.visibleControl(arguments[1])
        }
        return
    }
    guard let menuBar = application.menuBar() else {
        throw MenuError.accessibility("menuBars[0]")
    }
    let items = axChildren(menuBar)

    switch action {
    case "SEARCH":
        try searchMenu(items, query: value)
    case "BY_INDEX":
        guard let index = Int(value) else {
            throw MenuError.invalidIndex(value)
        }
        try clickTopLevelMenu(items, index: index)
    case "BY_LETTERS":
        let query = normalize(value)
        if query.isEmpty {
            throw MenuError.emptyQuery
        }
        if query.allSatisfy({ $0.isASCII && $0.isNumber }) {
            try clickTopLevelMenu(items, index: Int(query) ?? 0)
        } else if isRepeatedLettersQuery(query) {
            try clickTopLevelMenu(items, repeatedLetters: query)
        } else {
            try clickExpandedMenuItem(items, query: query)
        }
    case "BY_PATH":
        try clickMenuItem(items, path: try parseMenuPath(value))
    case "BY_FIRST_PATH":
        try clickFirstMenuPath(items, value: value)
    case "BY_PATH_WITH_AUDIO_INPUT":
        let path = try parseMenuPath(value)
        let item = try menuItem(items, path: path)
        guard AVCaptureDevice.default(for: .audio) != nil else {
            throw MenuError.audioInputRequired(path: path)
        }
        try axPress(item, label: "menu path \"\(path.joined(separator: " > "))\"")
    case "BY_KEY":
        try pressKeyEquivalent(menuItem(items, path: parseMenuPath(value)), target: target)
    default:
        throw MenuError.invalidAction(action)
    }
    log("Done")
}
