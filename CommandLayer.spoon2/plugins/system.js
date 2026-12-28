// macOS itself: opening and revealing things, the clipboard, the lock, Emoji & Symbols and
// the screenshots.

"use strict"

// By bundle id: the app has lived in more than one folder.
const SCREENSHOT_BUNDLE = "com.apple.screenshot.launcher"

module.exports = (cl) => {
    /**
     * Runs /usr/bin/open, which takes anything Launch Services knows.
     * @param {{ target?: string | string[], bundle?: string, application?: string, title?: string }} what
     * @param {string} verb
     * @param {boolean} reveal
     */
    async function open({ target, bundle, application, title }, verb, reveal) {
        const targets = [].concat(target ?? []).filter((each) => typeof each === "string" && each !== "")
        // Bare `open` opens a Finder window, so a missing target would look like it worked.
        if (targets.length === 0 && (reveal || !bundle)) return
        const result = await cl.host.open(targets, { bundle, application: bundle ? undefined : application, reveal })
        if (result.code !== 0) cl.alert(`Could not ${verb} ${title ?? targets[0] ?? bundle}`)
    }

    // A key reaches the app that had focus only after the launcher has closed.
    const press = (modifiers, key) => cl.host.after(0.1, () => cl.host.keyStroke(modifiers, key))

    // macOS's own shortcuts, so the system takes the picture.
    const capture = (id, title, modifiers, key) => ({
        id: `system.${id}`, title, category: "Screenshot", icon: { symbol: id.startsWith("copy") ? "doc.on.clipboard" : "camera" }, run: () => press(modifiers, key),
    })

    return {
        name: "system",
        commands: [
            { id: "system.open", run: (args) => open(args, "open", false) },
            { id: "system.reveal", run: (args) => open(args, "reveal", true) },
            { id: "system.copy", run: ({ text }) => cl.host.clipboard.write(String(text ?? "")) },
            {
                // Through the clipboard: typed keys drop characters on long text. The text stays there.
                id: "system.paste",
                run: ({ text }) => {
                    if (text === undefined || text === null || text === "") return
                    cl.host.clipboard.write(String(text))
                    press(["cmd"], "v")
                },
            },
            { id: "system.lockScreen", title: "Lock Screen", category: "System", icon: { symbol: "lock" }, run: () => cl.host.lockScreen() },
            { id: "system.emojiAndSymbols", title: "Emoji & Symbols", category: "System", icon: { symbol: "face.smiling" }, run: () => press(["ctrl", "cmd"], "space") },
            {
                id: "system.screenshotToolbar", title: "Show Toolbar", category: "Screenshot", icon: { symbol: "camera.viewfinder" },
                run: () => open({ bundle: SCREENSHOT_BUNDLE, title: "Screenshot" }, "open", false),
            },
            capture("captureScreen", "Capture Entire Screen", ["cmd", "shift"], "3"),
            capture("captureSelection", "Capture Selected Portion", ["cmd", "shift"], "4"),
            capture("copyScreen", "Copy Entire Screen", ["ctrl", "cmd", "shift"], "3"),
            capture("copySelection", "Copy Selected Portion", ["ctrl", "cmd", "shift"], "4"),
        ],
    }
}
