// Rage Prompt for Mac: a small native window around the app that runs on this computer.
// It starts the local server if it isn't running, shows the app in its own window, and stops only the server it started.
import AppKit
import WebKit

let env = ProcessInfo.processInfo.environment
let PORT = Int(env["PORT"] ?? "") ?? 4180
let HOME = env["HOME"] ?? NSHomeDirectory()
let DIR = env["RAGE_HOME"] ?? (HOME + "/Library/Application Support/Rage Prompt") // where the installer puts the app
let APP_URL = URL(string: "http://localhost:\(PORT)/")!
let BG = NSColor(srgbRed: 0x16 / 255.0, green: 0x17 / 255.0, blue: 0x18 / 255.0, alpha: 1) // --bg
let LOCAL: Set<String> = ["localhost", "127.0.0.1", "::1"]

func isLocal(_ u: URL?) -> Bool { guard let h = u?.host else { return false }; return LOCAL.contains(h) }

// The page tells us where a window drag may start: empty space in the header strip. Native code does the drag.
let DRAG_JS = """
(() => {
  const top = 52, skip = 'button, a, input, textarea, select, label, summary, iframe, video, canvas, [role=button], [contenteditable], [data-nodrag]';
  const ok = e => e.button === 0 && e.clientY < top && !e.target.closest(skip);
  addEventListener('mousedown', e => { if (ok(e)) window.webkit.messageHandlers.shell.postMessage(e.detail === 2 ? 'zoom' : 'drag'); }, true);
  document.documentElement.dataset.shell = 'mac';
})();
"""

final class Web: WKWebView {
  var lastDown: NSEvent?
  override func mouseDown(with event: NSEvent) { lastDown = event; super.mouseDown(with: event) }
}

final class Shell: NSObject, NSApplicationDelegate, NSWindowDelegate, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler, WKDownloadDelegate {
  var window: NSWindow!
  var web: Web!
  var splash: NSView!
  var note: NSTextField!
  var server: Process?
  var shown = false
  var rolledBack = false

  // Updates (see updater.mjs): the server gets a new version ready in app.next; this swaps it in with the server stopped.
  func updater(_ what: String, _ script: String) -> [String: Any]? {
    let fm = FileManager.default, prev = DIR + "/node/node.previous"
    let node = what == "rollback" && fm.isExecutableFile(atPath: prev) ? prev : DIR + "/node/node"
    guard fm.fileExists(atPath: script) else { return nil }
    let p = Process(), out = Pipe(); p.executableURL = URL(fileURLWithPath: node); p.arguments = [script, what, DIR]; p.environment = env; p.standardOutput = out
    if let h = FileHandle(forWritingAtPath: DIR + "/log.txt") { h.seekToEndOfFile(); p.standardError = h }
    do { try p.run() } catch { return nil }
    let data = out.fileHandleForReading.readDataToEndOfFile(); p.waitUntilExit()
    let line = String(decoding: data, as: UTF8.self).split(separator: "\n").last.map(String.init) ?? ""
    return (try? JSONSerialization.jsonObject(with: Data(line.utf8))) as? [String: Any]
  }
  func readJSON(_ f: String) -> [String: Any]? { (try? JSONSerialization.jsonObject(with: Data(contentsOf: URL(fileURLWithPath: f)))) as? [String: Any] }
  // Restart into the new window program. Tests run with a stand-in HOME: start the binary directly so it keeps that setup.
  func relaunch() {
    let app = HOME + "/Applications/Rage Prompt.app", p = Process()
    if HOME != NSHomeDirectoryForUser(NSUserName()) { p.executableURL = URL(fileURLWithPath: "/bin/sh"); p.arguments = ["-c", "sleep 1; exec \"$0/Contents/MacOS/Rage Prompt\"", app]; p.environment = env }
    else { p.executableURL = URL(fileURLWithPath: "/bin/sh"); p.arguments = ["-c", "sleep 1; /usr/bin/open -n \"$0\"", app] }
    try? p.run(); NSApp.terminate(nil)
  }
  @MainActor func updateNow() async {
    if server?.isRunning ?? false { stopServer() } else { // a copy of the installed server this window didn't start: stop it the way the installer does
      let k = Process(); k.executableURL = URL(fileURLWithPath: "/usr/bin/pkill"); k.arguments = ["-f", DIR + "/app/server.mjs"]; try? k.run(); k.waitUntilExit()
      try? await Task.sleep(nanoseconds: 800_000_000)
    }
    server = nil
    let r = updater("apply", DIR + "/app/updater.mjs")
    if r?["ok"] as? Bool == true, r?["relaunch"] as? Bool == true { return relaunch() }
    await start() // starts the new version (or rolls back), then reloads the page
  }
  // About box: "Version 0.4.1 beta". The number comes from VERSION (build.sh writes it into Info.plist).
  @objc func about(_ s: Any?) {
    let v = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? ""
    NSApp.activate(ignoringOtherApps: true)
    NSApp.orderFrontStandardAboutPanel(options: [.applicationVersion: "\(v) beta", .version: ""])
  }
  @objc func checkUpdates(_ s: Any?) { guard shown else { return }; window.makeKeyAndOrderFront(nil); web.evaluateJavaScript("window.rageUpdate && rageUpdate()") }

  func applicationDidFinishLaunching(_ n: Notification) {
    menus()
    let cfg = WKWebViewConfiguration()
    cfg.applicationNameForUserAgent = "Version/18.0 Safari/605.1.15 RagePromptMac/1"
    cfg.websiteDataStore = .default() // keeps the app's own settings between launches
    cfg.mediaTypesRequiringUserActionForPlayback = []
    if #available(macOS 12.3, *) { cfg.preferences.isElementFullscreenEnabled = true }
    cfg.userContentController.add(self, name: "shell")
    cfg.userContentController.addUserScript(WKUserScript(source: DRAG_JS, injectionTime: .atDocumentStart, forMainFrameOnly: true))

    window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 1280, height: 820), styleMask: [.titled, .closable, .miniaturizable, .resizable, .fullSizeContentView], backing: .buffered, defer: false)
    window.title = "Rage Prompt"; window.titleVisibility = .hidden; window.titlebarAppearsTransparent = true
    window.backgroundColor = BG; window.minSize = NSSize(width: 820, height: 560); window.isReleasedWhenClosed = false
    window.toolbar = NSToolbar(); window.toolbarStyle = .unified; window.toolbar?.showsBaselineSeparator = false // sets the traffic lights down into the header
    window.delegate = self; window.tabbingMode = .disallowed
    window.center(); window.setFrameAutosaveName("Rage Prompt window")

    web = Web(frame: .zero, configuration: cfg)
    web.navigationDelegate = self; web.uiDelegate = self
    web.setValue(false, forKey: "drawsBackground"); web.alphaValue = 0 // no white flash: the window's Graphite shows until the page is ready
    web.allowsMagnification = false

    let root = NSView(); root.wantsLayer = true; root.layer?.backgroundColor = BG.cgColor
    splash = NSView(); splash.translatesAutoresizingMaskIntoConstraints = false
    let face = NSImageView(image: NSApp.applicationIconImage); face.imageScaling = .scaleProportionallyUpOrDown; face.alphaValue = 0.92; face.translatesAutoresizingMaskIntoConstraints = false
    note = NSTextField(labelWithString: ""); note.textColor = NSColor(srgbRed: 0.61, green: 0.62, blue: 0.62, alpha: 1); note.font = .systemFont(ofSize: 12); note.alignment = .center; note.translatesAutoresizingMaskIntoConstraints = false
    splash.addSubview(face); splash.addSubview(note)
    web.translatesAutoresizingMaskIntoConstraints = false
    root.addSubview(splash); root.addSubview(web)
    NSLayoutConstraint.activate([
      web.leadingAnchor.constraint(equalTo: root.leadingAnchor), web.trailingAnchor.constraint(equalTo: root.trailingAnchor),
      web.topAnchor.constraint(equalTo: root.topAnchor), web.bottomAnchor.constraint(equalTo: root.bottomAnchor),
      splash.centerXAnchor.constraint(equalTo: root.centerXAnchor), splash.centerYAnchor.constraint(equalTo: root.centerYAnchor),
      splash.widthAnchor.constraint(equalToConstant: 320), splash.heightAnchor.constraint(equalToConstant: 160),
      face.centerXAnchor.constraint(equalTo: splash.centerXAnchor), face.topAnchor.constraint(equalTo: splash.topAnchor),
      face.widthAnchor.constraint(equalToConstant: 88), face.heightAnchor.constraint(equalToConstant: 88),
      note.topAnchor.constraint(equalTo: face.bottomAnchor, constant: 18), note.centerXAnchor.constraint(equalTo: splash.centerXAnchor),
      note.widthAnchor.constraint(equalTo: splash.widthAnchor),
    ])
    window.contentView = root
    window.makeKeyAndOrderFront(nil)
    NSApp.activate(ignoringOtherApps: true)
    Task { await start() }
  }

  // Start the server unless something already answers, then wait for it.
  func up() async -> Bool {
    var r = URLRequest(url: APP_URL); r.timeoutInterval = 1
    guard let (_, res) = try? await URLSession.shared.data(for: r) else { return false }
    return (res as? HTTPURLResponse)?.statusCode == 200
  }
  @MainActor func start() async {
    if await !up() {
      // An update stopped halfway left no program but kept the one before it: put that one back first.
      if !FileManager.default.fileExists(atPath: DIR + "/app/server.mjs") && FileManager.default.fileExists(atPath: DIR + "/app.previous/server.mjs") {
        try? FileManager.default.removeItem(atPath: DIR + "/app"); try? FileManager.default.moveItem(atPath: DIR + "/app.previous", toPath: DIR + "/app")
      }
      let fm = FileManager.default, code = fm.fileExists(atPath: DIR + "/app/server.mjs") ? DIR + "/app" : DIR // the program lives in app/ since 0.4
      let node = DIR + "/node/node", main = code + "/server.mjs", updated = fm.fileExists(atPath: DIR + "/.updated")
      guard FileManager.default.isExecutableFile(atPath: node), FileManager.default.fileExists(atPath: main) else { return fail("Rage Prompt isn’t fully installed. Run the installer again from rageprompt.si.") }
      let p = Process(); p.executableURL = URL(fileURLWithPath: node); p.arguments = [main]; p.currentDirectoryURL = URL(fileURLWithPath: DIR)
      var e = env; e["PORT"] = String(PORT); e["RAGE_DATA"] = DIR; p.environment = e
      let log = DIR + "/log.txt"; if !FileManager.default.fileExists(atPath: log) { FileManager.default.createFile(atPath: log, contents: nil) }
      if let h = FileHandle(forWritingAtPath: log) { h.seekToEndOfFile(); p.standardOutput = h; p.standardError = h }
      do { try p.run(); server = p } catch { return fail("Rage Prompt couldn’t start. Details are in log.txt in its folder.") }
      var ok = false
      for i in 0..<(updated ? 80 : 120) { // up to 30 seconds, or 20 just after an update
        try? await Task.sleep(nanoseconds: 250_000_000)
        if i == 12 { note.stringValue = "Starting…" }
        if !(server?.isRunning ?? false) { break }
        if await up() { ok = true; break }
      }
      if !ok, updated, !rolledBack { // the new version didn't answer: put the one before it back and start that
        stopServer(); rolledBack = true; note.stringValue = "Going back to the version before…"
        let r = updater("rollback", DIR + "/app.previous/updater.mjs")
        if r?["relaunch"] as? Bool == true { return relaunch() }
        return await start()
      }
      if !ok { return fail("Rage Prompt couldn’t start. Details are in log.txt in its folder.") }
      if updated { try? fm.removeItem(atPath: DIR + "/.updated") } // it started: the update stands
    }
    note.stringValue = ""
    web.load(URLRequest(url: APP_URL))
  }
  func fail(_ text: String) { note.stringValue = text }

  // The page is ready: fade it in over the splash.
  func webView(_ w: WKWebView, didFinish nav: WKNavigation!) {
    guard !shown else { return }; shown = true
    if let p = env["RAGE_SHOT"] { if let js = env["RAGE_SHOT_JS"] { w.evaluateJavaScript(js) }; DispatchQueue.main.asyncAfter(deadline: .now() + 2.5) { self.shot(p) } } // tests only
    NSAnimationContext.runAnimationGroup { c in c.duration = 0.25; w.animator().alphaValue = 1; splash.animator().alphaValue = 0 }
  }
  // Tests only (RAGE_SHOT=file.png): a picture of the window with the traffic lights drawn where macOS puts them.
  func shot(_ path: String) {
    web.takeSnapshot(with: nil) { img, _ in
      guard let img else { return }
      let out = NSImage(size: img.size); out.lockFocus(); img.draw(at: .zero, from: .zero, operation: .copy, fraction: 1)
      let h = self.window.contentView!.bounds.height
      for (b, c) in [(NSWindow.ButtonType.closeButton, NSColor.systemRed), (.miniaturizeButton, .systemYellow), (.zoomButton, .systemGreen)] {
        if let v = self.window.standardWindowButton(b), let sv = v.superview { let f = sv.convert(v.frame, to: nil); c.setFill(); NSBezierPath(ovalIn: NSRect(x: f.minX, y: f.minY - (self.window.frame.height - h), width: f.width, height: f.height)).fill(); FileHandle.standardError.write("\(b.rawValue) \(f)\n".data(using: .utf8)!) }
      }
      out.unlockFocus(); try? NSBitmapImageRep(data: out.tiffRepresentation!)?.representation(using: .png, properties: [:])?.write(to: URL(fileURLWithPath: path))
      if env["RAGE_SHOT_QUIT"] != nil { NSApp.terminate(nil) } // the same path as Quit (⌘Q)
    }
  }
  func webView(_ w: WKWebView, didFail nav: WKNavigation!, withError error: Error) { if !shown { note.stringValue = "Couldn’t open Rage Prompt. Press ⌘R to try again." } }
  func webView(_ w: WKWebView, didFailProvisionalNavigation nav: WKNavigation!, withError error: Error) { self.webView(w, didFail: nav, withError: error) }
  func webViewWebContentProcessDidTerminate(_ w: WKWebView) { w.reload() }

  // Our own pages stay here; every other site opens in the default browser.
  func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
    let u = a.request.url, scheme = u?.scheme ?? ""
    if a.shouldPerformDownload { return decisionHandler(.download) }
    if isLocal(u) || ["about", "blob", "data"].contains(scheme) { return decisionHandler(.allow) }
    if a.targetFrame?.isMainFrame ?? true, let u, ["http", "https", "mailto"].contains(scheme) { NSWorkspace.shared.open(u) }
    decisionHandler(.cancel)
  }
  func webView(_ w: WKWebView, decidePolicyFor r: WKNavigationResponse, decisionHandler: @escaping (WKNavigationResponsePolicy) -> Void) {
    let attach = ((r.response as? HTTPURLResponse)?.value(forHTTPHeaderField: "Content-Disposition") ?? "").lowercased().hasPrefix("attachment")
    decisionHandler(attach || !r.canShowMIMEType ? .download : .allow)
  }
  // target=_blank and window.open: other sites go to the browser; our own pages load here.
  func webView(_ w: WKWebView, createWebViewWith c: WKWebViewConfiguration, for a: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
    if let u = a.request.url { if isLocal(u) { w.load(URLRequest(url: u)) } else if ["http", "https", "mailto"].contains(u.scheme ?? "") { NSWorkspace.shared.open(u) } }
    return nil
  }

  // Downloads go to Downloads, never over an existing file.
  func webView(_ w: WKWebView, navigationAction: WKNavigationAction, didBecome d: WKDownload) { d.delegate = self }
  func webView(_ w: WKWebView, navigationResponse: WKNavigationResponse, didBecome d: WKDownload) { d.delegate = self }
  func download(_ d: WKDownload, decideDestinationUsing response: URLResponse, suggestedFilename name: String, completionHandler: @escaping (URL?) -> Void) {
    let dir = FileManager.default.urls(for: .downloadsDirectory, in: .userDomainMask)[0], safe = (name as NSString).lastPathComponent
    var url = dir.appendingPathComponent(safe.isEmpty ? "Rage Prompt download" : safe), n = 2
    let base = url.deletingPathExtension().lastPathComponent, ext = url.pathExtension
    while FileManager.default.fileExists(atPath: url.path) { url = dir.appendingPathComponent("\(base) \(n)" + (ext.isEmpty ? "" : ".\(ext)")); n += 1 }
    completionHandler(url)
  }
  func downloadDidFinish(_ d: WKDownload) {}

  // The microphone, only for our own page. macOS still asks the player the first time.
  @available(macOS 12.0, *)
  func webView(_ w: WKWebView, requestMediaCapturePermissionFor origin: WKSecurityOrigin, initiatedByFrame frame: WKFrameInfo, type: WKMediaCaptureType, decisionHandler: @escaping (WKPermissionDecision) -> Void) {
    decisionHandler(LOCAL.contains(origin.host) && frame.isMainFrame && type == .microphone ? .grant : .deny)
  }
  // Picking a file in the page.
  func webView(_ w: WKWebView, runOpenPanelWith p: WKOpenPanelParameters, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping ([URL]?) -> Void) {
    let o = NSOpenPanel(); o.allowsMultipleSelection = p.allowsMultipleSelection; o.canChooseDirectories = p.allowsDirectories
    o.beginSheetModal(for: window) { completionHandler($0 == .OK ? o.urls : nil) }
  }
  func webView(_ w: WKWebView, runJavaScriptAlertPanelWithMessage m: String, initiatedByFrame f: WKFrameInfo, completionHandler: @escaping () -> Void) {
    let a = NSAlert(); a.messageText = m; a.beginSheetModal(for: window) { _ in completionHandler() }
  }
  func webView(_ w: WKWebView, runJavaScriptConfirmPanelWithMessage m: String, initiatedByFrame f: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
    let a = NSAlert(); a.messageText = m; a.addButton(withTitle: "OK"); a.addButton(withTitle: "Cancel"); a.beginSheetModal(for: window) { completionHandler($0 == .alertFirstButtonReturn) }
  }

  // Window drag and double-click-to-zoom from the page's header strip.
  func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) {
    guard m.frameInfo.isMainFrame, let s = m.body as? String else { return }
    if s == "zoom" { window.performZoom(nil) }
    else if s == "update" { Task { await updateNow() } }
    else if s == "drag", let e = web.lastDown, NSEvent.pressedMouseButtons & 1 == 1 { window.performDrag(with: e) }
  }

  // Closing the window keeps the app (and any build) running; the Dock icon brings it back.
  func applicationShouldHandleReopen(_ s: NSApplication, hasVisibleWindows: Bool) -> Bool { if !hasVisibleWindows { window.makeKeyAndOrderFront(nil) }; return true }
  func applicationShouldTerminateAfterLastWindowClosed(_ s: NSApplication) -> Bool { false }
  func applicationWillTerminate(_ n: Notification) {
    let ours = server?.isRunning ?? false
    stopServer()
    // "Update automatically": a ready update goes in now, so the next start is the new version. Only with our own server stopped.
    guard ours, let r = readJSON(DIR + "/app.next/.ready.json") else { return }
    if (readJSON(DIR + "/data/update.json")?["auto"] as? Bool ?? true) || (r["required"] as? Bool ?? false) { _ = updater("apply", DIR + "/app/updater.mjs") }
  }
  func stopServer() { // only the one this app started
    guard let p = server, p.isRunning else { return }
    p.terminate()
    for _ in 0..<20 where p.isRunning { usleep(100_000) }
    if p.isRunning { kill(p.processIdentifier, SIGKILL) }
  }

  // Help menu: the page builds the links (a bug report carries a scrubbed note in its #fragment); the site opens in the default browser.
  static let helpPages = ["center": "https://rageprompt.si/help/", "bug": "https://rageprompt.si/help/contact/?from=app&type=bug", "question": "https://rageprompt.si/help/contact/?from=app&type=question"]
  @objc func help(_ s: NSMenuItem) {
    let kind = s.representedObject as? String ?? "center"
    func open(_ t: String?) { if let t, let u = URL(string: t), u.scheme == "https", u.host == "rageprompt.si" { NSWorkspace.shared.open(u) } else if let f = Shell.helpPages[kind], let u = URL(string: f) { NSWorkspace.shared.open(u) } }
    guard shown, web != nil else { if kind != "keys" { open(nil) }; return }
    if kind == "keys" { window?.makeKeyAndOrderFront(nil); web.evaluateJavaScript("window.rageHelp && rageHelp('keys')"); return }
    web.callAsyncJavaScript("return window.rageHelpUrl ? await window.rageHelpUrl(k) : null", arguments: ["k": kind], in: nil, in: .page) { r in
      if case .success(let v) = r { open(v as? String) } else { open(nil) }
    }
  }

  @objc func reload(_ s: Any?) { if shown { web.reload() } else { Task { await start() } } }

  func menus() {
    let bar = NSMenu()
    func menu(_ title: String, _ items: [NSMenuItem]) { let i = NSMenuItem(); let m = NSMenu(title: title); items.forEach(m.addItem); i.submenu = m; bar.addItem(i) }
    func item(_ t: String, _ a: Selector?, _ k: String = "", _ mods: NSEvent.ModifierFlags = .command) -> NSMenuItem { let i = NSMenuItem(title: t, action: a, keyEquivalent: k); i.keyEquivalentModifierMask = mods; return i }
    let cu = item("Check for Updates…", #selector(checkUpdates(_:))); cu.target = self
    let ab = item("About Rage Prompt", #selector(about(_:))); ab.target = self
    menu("Rage Prompt", [ab, cu, .separator(),
      item("Hide Rage Prompt", #selector(NSApplication.hide(_:)), "h"), item("Hide Others", #selector(NSApplication.hideOtherApplications(_:)), "h", [.command, .option]),
      item("Show All", #selector(NSApplication.unhideAllApplications(_:))), .separator(), item("Quit Rage Prompt", #selector(NSApplication.terminate(_:)), "q")])
    menu("Edit", [item("Undo", Selector(("undo:")), "z"), item("Redo", Selector(("redo:")), "z", [.command, .shift]), .separator(),
      item("Cut", #selector(NSText.cut(_:)), "x"), item("Copy", #selector(NSText.copy(_:)), "c"), item("Paste", #selector(NSText.paste(_:)), "v"),
      item("Select All", #selector(NSText.selectAll(_:)), "a")])
    let r = item("Reload", #selector(reload(_:)), "r"); r.target = self
    menu("View", [r, .separator(), item("Enter Full Screen", #selector(NSWindow.toggleFullScreen(_:)), "f", [.command, .control])])
    let w = NSMenuItem(); let wm = NSMenu(title: "Window")
    [item("Minimize", #selector(NSWindow.performMiniaturize(_:)), "m"), item("Zoom", #selector(NSWindow.performZoom(_:))), .separator(),
     item("Bring All to Front", #selector(NSApplication.arrangeInFront(_:)))].forEach(wm.addItem)
    w.submenu = wm; bar.addItem(w); NSApp.windowsMenu = wm
    let hi = NSMenuItem(); let hm = NSMenu(title: "Help")
    for (t, k) in [("Rage Prompt Help", "center"), ("Report a Bug…", "bug"), ("Ask a Question or Send Feedback…", "question"), ("-", ""), ("Keyboard Shortcuts", "keys")] {
      if t == "-" { hm.addItem(.separator()); continue }
      let i = item(t, #selector(help(_:))); i.target = self; i.representedObject = k; hm.addItem(i)
    }
    hi.submenu = hm; bar.addItem(hi); NSApp.helpMenu = hm
    NSApp.mainMenu = bar
  }
}

let app = NSApplication.shared
let shell = Shell()
app.delegate = shell
app.setActivationPolicy(.regular)
app.run()
