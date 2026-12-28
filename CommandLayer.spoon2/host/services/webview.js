// One window that shows a web page. A page gets no message handler, so it cannot call
// Hammerspoon, and it cannot follow a link out of the window to a URL such as `hammerspoon2:`.

"use strict"

const PAGE_SCHEMES = ["http", "https", "about", "data", "blob"]
const ESCAPE = 53
const MODIFIERS = ["cmd", "alt", "ctrl", "shift"]
// The launcher has only just closed, and the app in front is still getting the focus back.
const FOCUS_SECONDS = 0.1

/**
 * Whether the window may go to a URL. Local files are for a page that is a local file itself.
 * @param {string} url
 * @param {boolean} local
 * @returns {boolean}
 */
function mayLoad(url, local) {
    const scheme = url.slice(0, Math.max(0, url.indexOf(":"))).toLowerCase()
    return PAGE_SCHEMES.includes(scheme) || (local && scheme === "file")
}

/**
 * The frame of a window in the middle of a screen, never larger than the screen.
 * @param {{ x: number, y: number, w: number, h: number }} screen
 * @param {{ width?: number, height?: number, share: { w: number, h: number } }} size `width` and
 *   `height` in points; `share` of the screen for the one that is missing
 * @returns {{ x: number, y: number, w: number, h: number }}
 */
function centred(screen, { width, height, share }) {
    const w = Math.round(Math.min(screen.w, width ?? screen.w * share.w))
    const h = Math.round(Math.min(screen.h, height ?? screen.h * share.h))
    return { x: Math.round(screen.x + (screen.w - w) / 2), y: Math.round(screen.y + (screen.h - h) / 2), w, h }
}

const service = (host) => {
    const own = hs.appinfo.pid
    /** @type {{ window: HSUIWindow, title: string, tap: HSEventTap | null } | null} */
    let shown = null
    // The window that had the focus before the first page; a page that replaces one keeps it.
    /** @type {HSWindow | null} */
    let before = null

    function hasFocus() {
        const win = hs.window.focusedWindow()
        return shown !== null && win?.pid === own && win.title === shown.title
    }

    // A hotkey on escape would take the key from the launcher, which binds it while it is open,
    // so each press is looked at, and only one in this window is taken.
    function escapeTap() {
        return hs.eventtap.addWatcher([hs.eventtap.eventTypes.keyDown], (event) => {
            if (event.keyCode !== ESCAPE || event.flags.some((flag) => MODIFIERS.includes(flag)) || !hasFocus()) return hs.eventtap.emit
            // Later, since closing removes the tap that is running.
            const mine = shown
            host.after(0, () => { if (shown === mine) close() })
            return hs.eventtap.consume
        })
    }

    function remove() {
        const old = shown
        shown = null
        if (!old) return
        if (old.tap) hs.eventtap.removeWatcher(old.tap)
        old.window.destroy()
    }

    function close() {
        if (!shown) return
        // Someone who has gone on to another app stays there.
        const inFront = hs.application.frontmost()?.pid === own
        const back = before
        before = null
        remove()
        if (inFront) back?.focus()
    }

    function focus() {
        const app = hs.application.fromPID(own)
        const win = shown && app?.getWindow(shown.title)
        if (win) win.focus()
        else app?.activate()
    }

    return {
        webview: {
            /**
             * Shows a page in the window, in place of the one it shows now.
             * @param {{ url?: string, html?: string, title: string, width?: number, height?: number,
             *   share: { w: number, h: number } }} page `html` is shown when there is no `url`
             * @returns {boolean} False when this macOS has no web view for it
             */
            open({ url, html, title, ...size }) {
                const screen = hs.screen.main()?.frame
                if (typeof hs.ui.webview !== "function" || !screen) return false
                if (shown) {
                    remove()
                } else {
                    const front = hs.application.frontmost()
                    before = front && front.pid !== own ? front.focusedWindow : null
                }
                const local = /^file:/i.test(url ?? "")
                const view = hs.ui.webview().onNavigationDecision((to) => mayLoad(to, local))
                if (url) view.loadURL(url)
                else view.loadHTML(html ?? "")
                const window = hs.ui.window(centred(screen, size)).windowTitle(title).webview(view)
                const mine = { window, title, tap: escapeTap() }
                shown = mine
                // The close button only hides a window.
                window.onHide(() => { if (shown === mine) close() })
                window.show()
                mine.tap?.start()
                host.after(FOCUS_SECONDS, () => { if (shown === mine) focus() })
                return true
            },
            close,
        },
    }
}

module.exports = Object.assign(service, { mayLoad, centred })
