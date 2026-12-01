import AppKit
import WebKit

@MainActor
final class RaycastFixture: NSObject, NSApplicationDelegate, WKNavigationDelegate, WKScriptMessageHandler {
    let output = ProcessInfo.processInfo.environment["CHORD_FIXTURE_OUTPUT"]!
    var window: NSWindow!
    var web: WKWebView!
    var activations: [String] = []
    var observations: [[String: String]] = []

    func applicationDidFinishLaunching(_ notification: Notification) {
        let config = WKWebViewConfiguration()
        config.userContentController.add(self, name: "activated")
        config.userContentController.add(self, name: "observed")
        web = WKWebView(frame: .zero, configuration: config)
        web.navigationDelegate = self
        window = NSWindow(contentRect: NSRect(x: 100, y: 100, width: 600, height: 400),
                          styleMask: [.titled, .closable], backing: .buffered, defer: false)
        window.title = "Raycast search fixture"
        window.contentView = web
        window.isReleasedWhenClosed = false
        web.loadHTMLString(#"""
        <html><body>
        <div id="search">
          <input id="input" placeholder="Search for apps or commands…" autofocus>
        </div>
        <div role="group" aria-label="Root search results" id="results" data-query="">Suggestions</div>
        <script>
          const input = document.querySelector('#input');
          const results = document.querySelector('#results');
          let timer;
          // The query whose results are still on their way, as Raycast tracks it.
          let pending = null;
          let applied = [];
          function update(event) {
            window.webkit.messageHandlers.observed.postMessage({type: event.type, query: input.value});
            clearTimeout(timer);
            const query = input.value;
            pending = query;
            // Results arrive after the text, and the old ones stay on screen until then.
            timer = setTimeout(() => {
              results.textContent = 'First match for ' + query;
              results.dataset.query = query;
              pending = null;
              for (const resolve of applied.splice(0)) resolve();
            }, 150);
          }
          input.addEventListener('input', update);
          input.addEventListener('keydown', async (event) => {
            if (event.key !== 'Enter') return;
            event.preventDefault();
            // As Raycast does: a Return during a search waits for that search's results.
            if (pending !== null) await new Promise((resolve) => applied.push(resolve));
            // What was opened is the result on screen, not the text in the field.
            window.webkit.messageHandlers.activated.postMessage(results.dataset.query);
          });
        </script></body></html>
        """#, baseURL: nil)
        try! String(ProcessInfo.processInfo.processIdentifier).write(toFile: output + ".pid", atomically: true, encoding: .utf8)
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) { show() }
    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool {
        show()
        return false
    }
    func show() {
        window.makeKeyAndOrderFront(nil)
        NSApplication.shared.activate(ignoringOtherApps: true)
        web.evaluateJavaScript("document.querySelector('#input').focus()")
    }
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        if message.name == "observed", let observation = message.body as? [String: String] {
            observations.append(observation)
            persist()
            return
        }
        guard let query = message.body as? String else { return }
        activations.append(query)
        persist()
        window.orderOut(nil)
        NSApplication.shared.hide(nil)
    }
    func persist() {
        let data = try! JSONSerialization.data(withJSONObject: ["activations": activations, "observations": observations])
        try! data.write(to: URL(fileURLWithPath: output), options: .atomic)
    }
}

@main
struct Main {
    @MainActor static func main() {
        let app = NSApplication.shared
        let delegate = RaycastFixture()
        app.setActivationPolicy(.regular)
        app.delegate = delegate
        withExtendedLifetime(delegate) { app.run() }
    }
}
