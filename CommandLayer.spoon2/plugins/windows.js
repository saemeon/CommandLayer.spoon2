// The windows on screen as rows, and moving the window you were in.

"use strict"

// A layout is a title and a unit: x, y, width and height in fractions of the screen.
const LAYOUTS = [
    { id: "maximise", title: "Maximise", symbol: "rectangle.inset.filled", unit: [0, 0, 1, 1] },
    { id: "leftHalf", title: "Left Half", symbol: "rectangle.lefthalf.filled", unit: [0, 0, 0.5, 1] },
    { id: "rightHalf", title: "Right Half", symbol: "rectangle.righthalf.filled", unit: [0.5, 0, 0.5, 1] },
    { id: "topHalf", title: "Top Half", symbol: "rectangle.tophalf.filled", unit: [0, 0, 1, 0.5] },
    { id: "bottomHalf", title: "Bottom Half", symbol: "rectangle.bottomhalf.filled", unit: [0, 0.5, 1, 0.5] },
    { id: "leftThird", title: "Left Third", symbol: "rectangle.leftthird.inset.filled", unit: [0, 0, 1 / 3, 1] },
    { id: "middleThird", title: "Middle Third", symbol: "rectangle.center.inset.filled", unit: [1 / 3, 0, 1 / 3, 1] },
    { id: "rightThird", title: "Right Third", symbol: "rectangle.rightthird.inset.filled", unit: [2 / 3, 0, 1 / 3, 1] },
    { id: "leftTwoThirds", title: "Left Two Thirds", symbol: "rectangle.leadinghalf.filled", unit: [0, 0, 2 / 3, 1] },
    { id: "topLeft", title: "Top Left", symbol: "rectangle.inset.topleft.filled", unit: [0, 0, 0.5, 0.5] },
    { id: "topRight", title: "Top Right", symbol: "rectangle.inset.topright.filled", unit: [0.5, 0, 0.5, 0.5] },
    { id: "bottomLeft", title: "Bottom Left", symbol: "rectangle.inset.bottomleft.filled", unit: [0, 0.5, 0.5, 0.5] },
    { id: "bottomRight", title: "Bottom Right", symbol: "rectangle.inset.bottomright.filled", unit: [0.5, 0.5, 0.5, 0.5] },
    { id: "centre", title: "Centre", symbol: "rectangle.center.inset.filled", unit: [0.15, 0.1, 0.7, 0.8] },
]

/**
 * The frame a unit is on a screen, in whole points.
 * @param {{ x: number, y: number, w: number, h: number }} screen The usable area of the screen
 * @param {number[]} unit x, y, width and height in fractions of the screen
 * @returns {{ x: number, y: number, w: number, h: number }}
 */
function unitFrame(screen, unit) {
    const frame = {
        x: Math.round(screen.x + unit[0] * screen.w), y: Math.round(screen.y + unit[1] * screen.h),
        w: Math.round(unit[2] * screen.w), h: Math.round(unit[3] * screen.h),
    }
    return frame
}

const validLayout = (layout) => typeof layout?.title === "string" && Array.isArray(layout.unit)
    && layout.unit.length === 4 && layout.unit.every((part) => typeof part === "number")

function plugin(cl) {
    const item = (win) => ({
        kind: "window", id: String(win.id), window: win.id, label: win.title || win.app, description: `Window · ${win.app}`,
        keywords: [win.app], icon: win.appId ? { app: win.appId } : undefined, screen: win.screen, command: "windows.focus",
    })

    // Front to back, with the window you were in last: focusing it would do nothing.
    function rows(query, ctx) {
        const current = ctx.focusedWindow?.id
        const all = cl.host.windows.list(cl.setting("source")).slice(0, cl.setting("limit")).map(item)
        return [...all.filter((row) => row.id !== current), ...all.filter((row) => row.id === current)]
    }

    function move(win, layout) {
        if (!win.screen) { cl.alert(`${win.label} is on no screen`); return }
        if (!cl.host.windows.setFrame(win.window, unitFrame(win.screen, layout.unit), cl.setting("animationDuration"))) {
            cl.alert(`Could not move ${win.label}`)
        }
    }

    // The layouts of the setting, with a problem for each that cannot be read.
    function ownLayouts() {
        const layouts = cl.setting("layouts")
        layouts.forEach((layout, index) => {
            if (!validLayout(layout)) cl.problem(`windows.layouts: layout ${index + 1} needs a title and a unit of four numbers`)
        })
        return layouts.filter(validLayout)
    }

    const asked = { kind: "window", pick: "windows", placeholder: "Which window" }
    const current = { ...asked, current: "focusedWindow", preferCurrent: true }
    const command = (id, title, run, more = {}) => ({
        id: `windows.${id}`, title, category: "Window", icon: { symbol: more.symbol ?? "macwindow" }, args: { window: current, ...(more.args ?? {}) },
        run: (values) => run(values.window, values),
    })

    return {
        name: "windows",
        configuration: {
            source: {
                type: "string", default: "ordered", enum: ["ordered", "visible", "all"],
                description: "Which windows are listed: ordered is those on this Space, front to back; all asks every app and is slower.",
            },
            limit: { type: "number", default: 50, description: "At most this many windows are listed." },
            animationDuration: { type: "number", default: 0, description: "Seconds a window takes to move; 0 moves it at once." },
            layouts: {
                type: "array", default: [],
                description: "Your own layouts for Move to Layout…: { title, unit }, the unit being x, y, width and height in fractions of the screen.",
            },
        },
        commands: [
            // Focus always asks: focusing the window you were in does nothing.
            { id: "windows.focus", title: "Focus", category: "Window", icon: { symbol: "macwindow" }, args: { window: asked }, run: ({ window: win }) => {
                if (!cl.host.windows.focus(win.window)) cl.alert(`${win.label} is gone`)
            } },
            command("close", "Close", (win) => cl.host.windows.close(win.window), { symbol: "xmark" }),
            command("minimize", "Minimise", (win) => cl.host.windows.minimize(win.window), { symbol: "minus" }),
            command("toggleFullScreen", "Toggle Full Screen", (win) => cl.host.windows.toggleFullScreen(win.window), { symbol: "arrow.up.left.and.arrow.down.right" }),
            command("moveToNextScreen", "Move to Next Screen", (win) => cl.host.windows.moveToNextScreen(win.window, cl.setting("animationDuration")), { symbol: "display.2" }),
            ...LAYOUTS.map((layout) => command(layout.id, layout.title, (win) => move(win, layout), { symbol: layout.symbol })),
            command("move", "Move to Layout…", (win, { layout }) => {
                const found = typeof layout === "string"
                    ? [...ownLayouts(), ...LAYOUTS].find((each) => each.title.toLowerCase() === layout.toLowerCase()) : layout
                if (!validLayout(found)) { cl.alert(`There is no layout "${layout?.title ?? layout}"`); return }
                move(win, found)
            }, { args: { layout: { placeholder: "Which layout", options: () => [...ownLayouts(), ...LAYOUTS].map((layout) => ({ label: layout.title, value: layout })) } } }),
        ],
        sources: {
            windows: { mode: "list", kinds: ["window"], pickers: ["root", "windows", "recent"], rows },
        },
        pickers: [{ name: "windows", prefix: "windows ", placeholder: "Focus a window", empty: "No windows" }],
        context: {
            // The window you were in when the launcher opened.
            focusedWindow: () => {
                const win = cl.host.windows.focused()
                return win ? item(win) : undefined
            },
        },
    }
}

module.exports = Object.assign(plugin, { unitFrame, LAYOUTS })
