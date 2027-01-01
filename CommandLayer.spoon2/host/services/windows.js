// Windows and their screens, as plain data, and what can be done to a window by its id.

"use strict"

const plainRect = (rect) => rect ? { x: rect.x, y: rect.y, w: rect.w, h: rect.h } : null

/**
 * Describes a window as plain data. `screen` is the usable area of the screen it is on.
 * @param {HSWindow | null} win
 * @returns {{ id: number, title: string, app: string, appId: string | null, minimized: boolean,
 *   frame: { x: number, y: number, w: number, h: number } | null,
 *   screen: { x: number, y: number, w: number, h: number } | null } | null}
 */
function describeWindow(win) {
    if (!win) return null
    const app = win.application
    return {
        id: win.id, title: win.title ?? "", app: app?.name ?? "", appId: app?.bundleID ?? null,
        minimized: win.isMinimized, frame: plainRect(win.frame), screen: plainRect(win.screen?.frame ?? null),
    }
}

module.exports = (host) => {
    const SOURCES = {
        recent: () => recent().windows("focusedLast"),
        ordered: () => hs.window.orderedWindows(),
        visible: () => hs.window.visibleWindows(),
        all: () => hs.window.allWindows(),
    }
    const own = hs.appinfo.pid

    // Minimised windows and other Spaces too, last used first. A minimised window can say it is a dialog.
    /** @type {HSWindowFilter | null} */
    let filter = null
    const recent = () => filter ??= hs.windowfilter.create({ default: { visible: null, allowRoles: ["AXStandardWindow", "AXDialog"] } })
    const observer = () => {}

    return {
        windows: {
            // Standard windows of other apps. `ordered` is front to back.
            list: (source = "recent") => (SOURCES[source] ?? SOURCES.recent)()
                .filter((win) => win.isStandard && win.pid !== own).map(describeWindow),
            // A filter sees who had focus only while it has a listener.
            observe: () => recent().on("windowFocused", observer),
            unobserve() { filter?.off("windowFocused", observer); filter = null },
            // Finder's desktop can have focus, and is no window to act on.
            focused() {
                const win = hs.window.focusedWindow()
                return win?.isStandard ? describeWindow(win) : null
            },
            /** A window as it is now, or null when it is gone. */
            get: (id) => describeWindow(hs.window.forID(id)),
            focus(id) {
                const win = hs.window.forID(id)
                if (!win) return false
                if (win.isMinimized) win.unminimize()
                const done = win.focus()
                win.raise()
                return done
            },
            close: (id) => hs.window.forID(id)?.close() ?? false,
            minimize: (id) => hs.window.forID(id)?.minimize() ?? false,
            isFullScreen: (id) => hs.window.forID(id)?.isFullscreen ?? false,
            toggleFullScreen: (id) => hs.window.forID(id)?.toggleFullscreen() ?? false,
            setFrame: (id, frame, duration = 0) =>
                hs.window.forID(id)?.moveAndResize(new HSRect(frame.x, frame.y, frame.w, frame.h), duration) ?? false,
            moveToNextScreen(id, duration = 0) {
                const win = hs.window.forID(id)
                const screen = win?.screen
                return win && screen ? win.moveToScreen(screen.next(), { duration }) : false
            },
            screenCount: () => hs.screen.all().length,
        },
    }
}
