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

// Raycast and Rectangle name these alike. Neither has Centre: theirs keeps the window's size.
const SHARED = {
    maximise: "maximize", leftHalf: "left-half", rightHalf: "right-half", topHalf: "top-half", bottomHalf: "bottom-half",
    leftThird: "first-third", middleThird: "center-third", rightThird: "last-third", leftTwoThirds: "first-two-thirds",
    moveToNextScreen: "next-display",
}

// -g: the app that is opened stays behind, so the window to move keeps the focus.
const openUrl = (url) => ["/usr/bin/open", ["-g", url]]

// rows:cols:x:y:width:height, counted in cells.
const grid = (cells) => ["--grid", cells]

// The tools that can move windows in place of Hammerspoon. `actions` has the tool's own action
// by command; one that is missing is a move the tool does not have. `call` gives the program
// and its arguments. `focusedOnly`: the tool moves the window that has focus and takes no id.
const PROVIDERS = {
    rectangle: {
        title: "Rectangle", lacks: "Has no Centre, no full screen and not your own layouts.", focusedOnly: true,
        paths: ["/Applications/Rectangle.app", "~/Applications/Rectangle.app"],
        actions: { ...SHARED, topLeft: "top-left", topRight: "top-right", bottomLeft: "bottom-left", bottomRight: "bottom-right" },
        call: (path, action) => openUrl(`rectangle://execute-action?name=${action}`),
    },
    yabai: {
        title: "yabai", lacks: "Has not your own layouts.", paths: ["/opt/homebrew/bin/yabai", "/usr/local/bin/yabai"],
        actions: {
            maximise: grid("1:1:0:0:1:1"), leftHalf: grid("1:2:0:0:1:1"), rightHalf: grid("1:2:1:0:1:1"),
            topHalf: grid("2:1:0:0:1:1"), bottomHalf: grid("2:1:0:1:1:1"),
            leftThird: grid("1:3:0:0:1:1"), middleThird: grid("1:3:1:0:1:1"), rightThird: grid("1:3:2:0:1:1"),
            leftTwoThirds: grid("1:3:0:0:2:1"),
            topLeft: grid("2:2:0:0:1:1"), topRight: grid("2:2:1:0:1:1"), bottomLeft: grid("2:2:0:1:1:1"), bottomRight: grid("2:2:1:1:1:1"),
            centre: grid("10:20:3:1:14:8"),
            moveToNextScreen: ["--display", "next"], toggleFullScreen: ["--toggle", "native-fullscreen"],
        },
        call: (path, action, id) => [path, ["-m", "window", String(id), ...action]],
    },
    // A tiling manager: it has no halves or thirds.
    aerospace: {
        title: "AeroSpace", lacks: "Has only the next screen and full screen.", paths: ["/opt/homebrew/bin/aerospace", "/usr/local/bin/aerospace"],
        actions: { moveToNextScreen: ["move-node-to-monitor", "--wrap-around", "next"], toggleFullScreen: ["macos-native-fullscreen"] },
        call: (path, [subcommand, ...rest], id) => [path, [subcommand, "--window-id", String(id), ...rest]],
    },
    raycast: {
        title: "Raycast", lacks: "Has no Centre and not your own layouts.", focusedOnly: true, paths: ["/Applications/Raycast.app"],
        actions: {
            ...SHARED, topLeft: "top-left-quarter", topRight: "top-right-quarter", bottomLeft: "bottom-left-quarter",
            bottomRight: "bottom-right-quarter", toggleFullScreen: "toggle-fullscreen",
        },
        call: (path, action) => openUrl(`raycast://extensions/raycast/window-management/${action}`),
    },
}

// The keys of the panel. E, S, D and F lie as the halves do; J, K and L are the thirds.
const KEYS = {
    leftHalf: "s", rightHalf: "f", topHalf: "e", bottomHalf: "d", leftThird: "j", middleThird: "k", rightThird: "l", leftTwoThirds: "u",
    maximise: "m", centre: "c", moveToNextScreen: "n", toggleFullScreen: "t",
}

const FOCUS_SECONDS = 0.05
const FOCUS_TRIES = 20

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
    let disposed = false

    const item = (win) => ({
        kind: "window", id: String(win.id), window: win.id, label: win.title || win.app, description: `Window · ${win.app}${win.minimized ? " · minimised" : ""}`,
        keywords: [win.app], icon: win.appId ? { app: win.appId } : undefined, screen: win.screen, command: "windows.focus",
    })

    // In the order of the source, with the window you were in last: focusing it would do nothing.
    function rows(query, ctx) {
        const current = ctx.focusedWindow?.id
        const all = cl.host.windows.list(cl.setting("source")).slice(0, cl.setting("limit")).map(item)
        return [...all.filter((row) => row.id !== current), ...all.filter((row) => row.id === current)]
    }

    const installedAt = (provider) => provider.paths.find((path) => cl.host.fs.exists(path))

    // Focus arrives a moment after it is asked for, and a tool that is called before moves
    // the window that still has it.
    async function focusFirst(win) {
        const focused = () => cl.host.windows.focused()?.id === win.window
        if (focused()) return true
        if (!cl.host.windows.focus(win.window)) { cl.alert(`${win.label} is gone`); return false }
        for (let tries = 0; tries < FOCUS_TRIES; tries++) {
            await new Promise((resolve) => { cl.host.after(FOCUS_SECONDS, () => resolve(undefined)) })
            if (focused()) return true
        }
        cl.alert(`Could not focus ${win.label}`)
        return false
    }

    /**
     * Moves a window with the tool `windows.provider` names, never with another in its place.
     * @param {any} win
     * @param {{ id?: string, title: string }} action `id` is the command's; a layout of your own has none
     * @param {() => any} own Hammerspoon's own move
     */
    async function dispatch(win, { id, title }, own) {
        const provider = PROVIDERS[cl.setting("provider")]
        if (!provider) return own()
        const path = installedAt(provider)
        if (!path) { cl.alert(`${provider.title} is not installed`); return }
        const action = provider.actions[id]
        if (!action) { cl.alert(`${provider.title} has no "${title}"`); return }
        if (provider.focusedOnly && !await focusFirst(win)) return
        const [program, args] = provider.call(path, action, win.window)
        const result = await cl.exec(program, args)
        if (result.code === 0) return
        cl.alert(`${provider.title} failed: ${title}`)
        cl.log("error", `${provider.title}, ${title}: ${result.stderr}`)
    }

    // The setting is known only after every plugin has loaded. A host without a timer checks nothing.
    cl.host.after?.(0, () => {
        const provider = PROVIDERS[cl.setting("provider")]
        if (disposed || cl.setting("enabled") !== true) return
        if (cl.setting("source") === "recent") cl.host.windows.observe()
        if (!provider || installedAt(provider)) return
        cl.problem(`windows.provider is "${cl.setting("provider")}", but ${provider.title} is not installed, so the layout commands do nothing`)
    })

    const move = (win, layout) => dispatch(win, layout, () => {
        if (!win.screen) { cl.alert(`${win.label} is on no screen`); return }
        if (!cl.host.windows.setFrame(win.window, unitFrame(win.screen, layout.unit), cl.setting("animationDuration"))) {
            cl.alert(`Could not move ${win.label}`)
        }
    })

    const asked = { kind: "window", pick: "windows", placeholder: "Which window" }
    const current = { ...asked, current: "focusedWindow", preferCurrent: true }
    const command = (id, title, run, more = {}) => ({
        id: `windows.${id}`, title, category: "Window", icon: { symbol: more.symbol ?? "macwindow" }, ...(more.toggled ? { toggled: more.toggled } : {}), ...(more.keywords ? { keywords: more.keywords } : {}), args: { window: current, ...(more.args ?? {}) },
        run: (values) => run(values.window, values),
    })

    return {
        name: "windows", displayName: "Windows",
        description: "Lists the open windows and goes to one. Moves and resizes the window in front: halves, thirds, corners, full screen, next screen or your own layouts. Hammerspoon moves the window, or the window manager you choose in the settings.",
        configuration: {
            source: {
                type: "string", default: "recent", enum: ["recent", "ordered", "visible", "all"],
                enumDescriptions: ["All windows, also minimised ones and those on other Spaces, last used first.", "The windows on this Space, front to back.", "The visible windows, as macOS gives them.", "All windows, as macOS gives them."],
                description: "Which windows are listed.",
            },
            limit: { type: "integer", minimum: 1, default: 50, description: "At most this many windows are listed." },
            provider: {
                type: "string", default: "hammerspoon", enum: ["hammerspoon", ...Object.keys(PROVIDERS)],
                description: "What moves windows: the layouts, the next screen and full screen. A move the tool does not have says so.",
                enumItemLabels: ["Hammerspoon", ...Object.values(PROVIDERS).map((provider) => provider.title)],
                enumDescriptions: ["Has every move, and your own layouts.", ...Object.values(PROVIDERS).map((provider) => provider.lacks)],
            },
            animationDuration: { type: "number", minimum: 0, default: 0, description: "Seconds a window takes to move with Hammerspoon; 0 moves it at once." },
            layouts: {
                type: "array", items: { type: "object", additionalProperties: false, required: ["title", "unit"], properties: { title: { type: "string", description: "The name of the layout." }, unit: { type: "array", description: "x, y, width and height, as fractions of the screen: [0, 0, 0.5, 1] is the left half.", items: { type: "number" }, minItems: 4, maxItems: 4 } } }, default: [],
                description: "Your own layouts for Move to Layout….",
            },
        },
        commands: [
            // Focus always asks: focusing the window you were in does nothing.
            { id: "windows.focus", title: "Focus", category: "Window", icon: { symbol: "macwindow" }, args: { window: asked }, run: ({ window: win }) => {
                if (!cl.host.windows.focus(win.window)) cl.alert(`${win.label} is gone`)
            } },
            {
                id: "windows.showControls", title: "Show Controls", category: "Window", keywords: ["layout", "resize"], icon: { symbol: "macwindow" },
                run: () => cl.executeCommand("quickOpen", { picker: "windows.controls" }),
            },
            command("close", "Close", (win) => cl.host.windows.close(win.window), { symbol: "xmark" }),
            command("minimize", "Minimise", (win) => cl.host.windows.minimize(win.window), { symbol: "minus" }),
            command("toggleFullScreen", "Toggle Full Screen", (win) => dispatch(win, { id: "toggleFullScreen", title: "Toggle Full Screen" },
                () => cl.host.windows.toggleFullScreen(win.window)), { symbol: "arrow.up.left.and.arrow.down.right", toggled: "isFullScreen" }),
            command("moveToNextScreen", "Move to Next Screen", (win) => dispatch(win, { id: "moveToNextScreen", title: "Move to Next Screen" },
                () => cl.host.windows.moveToNextScreen(win.window, cl.setting("animationDuration"))), { symbol: "display.2" }),
            ...LAYOUTS.map((layout) => command(layout.id, layout.title, (win) => move(win, layout), { symbol: layout.symbol, keywords: layout.id === "maximise" ? ["maximize", "zoom"] : ["snap", "tile"] })),
            command("move", "Move to Layout…", (win, { layout }) => {
                const found = typeof layout === "string"
                    ? [...cl.setting("layouts"), ...LAYOUTS].find((each) => each.title.toLowerCase() === layout.toLowerCase()) : layout
                if (!validLayout(found)) { cl.alert(`There is no layout "${layout?.title ?? layout}"`); return }
                return move(win, found)
            }, { args: { layout: { placeholder: "Which layout", options: () => [...cl.setting("layouts"), ...LAYOUTS].map((layout) => ({ label: layout.title, value: layout })) } } }),
        ],
        sources: {
            windows: { mode: "list", kinds: ["window"], pickers: ["root", "windows", "recent"], rows },
        },
        pickers: [
            { name: "windows", description: "The open windows of all apps. Return goes to the window.", title: "Open Windows", prefix: "windows ", placeholder: "Focus a window", empty: "No windows" },
            // One key moves the window you are in, and the panel is gone again.
            {
                name: "windows.controls", description: "Moves and resizes the window in front, each way on one key.", title: "Window", presenter: "keyPanel",
                commands: Object.entries(KEYS).map(([id, mnemonic]) => ({ command: `windows.${id}`, mnemonic })),
            },
        ],
        dispose() {
            disposed = true
            cl.host.windows.unobserve?.()
        },
        context: {
            // The window you were in when the launcher opened.
            focusedWindow: () => {
                const win = cl.host.windows.focused()
                return win ? item(win) : undefined
            },
            isFullScreen: (ctx) => Boolean(ctx.focusedWindow) && cl.host.windows.isFullScreen(ctx.focusedWindow.window),
        },
    }
}

module.exports = Object.assign(plugin, { unitFrame, LAYOUTS })
