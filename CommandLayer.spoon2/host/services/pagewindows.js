// The windows drawn from a page of the Spoon: the settings, the start page and a form. A page cannot
// leave for another address, since what it sends is trusted: it changes the person's files.

"use strict"

// A reload of the files unloads the plugin and loads it again; the window stays for that long.
const GONE_SECONDS = 1
const FOCUS_SECONDS = 0.1

/**
 * One window with one page.
 * @param {any} host
 * @param {{ title: string, file: string, w: number, h: number }} page
 */
function pageWindow(host, page) {
    /** @type {{ window: HSUIWindow, view: UIWebView, closed?: () => void } | null} */
    let shown = null
    /** @type {((message: any) => any) | null} */
    let answer = null
    /** @type {HSWindow | null} The window that had the focus before */
    let before = null

    function focus() {
        const app = hs.application.fromPID(hs.appinfo.pid)
        const win = app?.getWindow(page.title)
        if (win) win.focus()
        else app?.activate()
    }

    function close() {
        const old = shown
        if (!old) return
        shown = null
        // Someone who has gone on to another app stays there.
        const inFront = hs.application.frontmost()?.pid === hs.appinfo.pid
        old.window.destroy()
        if (inFront) before?.focus()
        before = null
        old.closed?.()
    }

    return {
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
        /**
         * @param {() => void} [closed] Called once the window has closed
         * @returns {boolean} False when this macOS has no web view for it
         */
        open(closed) {
            const screen = hs.screen.main()?.frame
            if (typeof hs.ui.webview !== "function" || !screen) return false
            if (!shown) {
                const html = hs.fs.read(`${__dirname}/../../pages/${page.file}`)
                if (!html) return false
                const front = hs.application.frontmost()
                before = front && front.pid !== hs.appinfo.pid ? front.focusedWindow : null
                const view = hs.ui.webview()
                    .onNavigationDecision((url) => url === "about:blank")
                    .onMessage("commandlayer", (message) => answer ? answer(message) : { error: "The launcher is loading" })
                    .loadHTML(html)
                const w = Math.min(page.w, screen.w)
                // Some of the desktop stays in view on a small screen.
                const h = Math.min(page.h, screen.h * 0.9)
                const window = hs.ui.window({ x: screen.x + (screen.w - w) / 2, y: screen.y + (screen.h - h) / 2, w, h })
                    .windowTitle(page.title).allowResize(true).webview(view)
                /** @type {{ window: HSUIWindow, view: UIWebView, closed?: () => void }} */
                const mine = { window, view }
                shown = mine
                // The close button only hides a window.
                window.onHide(() => { if (shown === mine) close() })
                window.show()
            } else {
                // It may have been opened for something else.
                shown.view.execJS("window.refresh && window.refresh()")
            }
            shown.closed = closed
            host.after(FOCUS_SECONDS, focus)
            return true
        },
        close,
    }
}

module.exports = (host) => ({
    settingsWindow: pageWindow(host, { title: "Command Layer Settings", file: "settings.html", w: 1240, h: 960 }),
    welcomeWindow: pageWindow(host, { title: "Welcome to Command Layer", file: "welcome.html", w: 720, h: 640 }),
    formWindow: pageWindow(host, { title: "Command Layer Form", file: "form.html", w: 460, h: 380 }),
})
