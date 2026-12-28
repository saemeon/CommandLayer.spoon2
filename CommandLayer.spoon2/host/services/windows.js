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
        ordered: () => hs.window.orderedWindows(),
        visible: () => hs.window.visibleWindows(),
        all: () => hs.window.allWindows(),
    }
    const own = hs.appinfo.pid

    return {
        windows: {
            // Standard windows of other apps. `ordered` is front to back.
            list: (source = "ordered") => (SOURCES[source] ?? SOURCES.ordered)()
                .filter((win) => win.isStandard && win.pid !== own).map(describeWindow),
            focused: () => describeWindow(hs.window.focusedWindow()),
            focus: (id) => hs.window.forID(id)?.focus() ?? false,
            close: (id) => hs.window.forID(id)?.close() ?? false,
            minimize: (id) => hs.window.forID(id)?.minimize() ?? false,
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
