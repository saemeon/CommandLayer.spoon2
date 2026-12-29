// The window of the settings page. The page is a file of the Spoon and cannot leave for another
// address, since what it sends is trusted to change the person's files.

"use strict"

const TITLE = "Command Layer Settings"
const SIZE = { w: 900, h: 640 }
// A reload of the files unloads the plugin and loads it again; the window stays for that long.
const GONE_SECONDS = 1
const FOCUS_SECONDS = 0.1

module.exports = (host) => {
    /** @type {{ window: HSUIWindow, view: UIWebView } | null} */
    let shown = null
    /** @type {((message: any) => any) | null} */
    let answer = null

    function focus() {
        const app = hs.application.fromPID(hs.appinfo.pid)
        const win = app?.getWindow(TITLE)
        if (win) win.focus()
        else app?.activate()
    }

    function close() {
        const old = shown
        shown = null
        old?.window.destroy()
    }

    return {
        settingsWindow: {
            /** Says who answers the page, and has an open page read everything again. */
            connect(handler) {
                answer = handler
                shown?.view.execJS("window.refresh && window.refresh()")
            },
            /** The handler goes; the window too, unless another comes soon. */
            disconnect(handler) {
                if (answer !== handler) return
                answer = null
                host.after(GONE_SECONDS, () => { if (!answer) close() })
            },
            /** @returns {boolean} False when this macOS has no web view for it */
            open() {
                const screen = hs.screen.main()?.frame
                if (typeof hs.ui.webview !== "function" || !screen) return false
                if (!shown) {
                    const html = hs.fs.read(`${__dirname}/../../pages/settings.html`)
                    if (!html) return false
                    const view = hs.ui.webview()
                        .onNavigationDecision((url) => url === "about:blank")
                        .onMessage("commandlayer", (message) => answer ? answer(message) : { error: "The launcher is loading" })
                        .loadHTML(html)
                    const w = Math.min(SIZE.w, screen.w)
                    const h = Math.min(SIZE.h, screen.h)
                    const window = hs.ui.window({ x: screen.x + (screen.w - w) / 2, y: screen.y + (screen.h - h) / 2, w, h })
                        .windowTitle(TITLE).allowResize(true).webview(view)
                    const mine = { window, view }
                    shown = mine
                    // The close button only hides a window.
                    window.onHide(() => { if (shown === mine) close() })
                    window.show()
                } else {
                    // It may have been opened for something else.
                    shown.view.execJS("window.refresh && window.refresh()")
                }
                host.after(FOCUS_SECONDS, focus)
                return true
            },
            close,
        },
    }
}
