/**
 * **Open Windows** lists the open windows, and a pick goes to one.
 *
 * ```launcher
 * # An open window is found by its title or its app
 * type open win
 * press return
 * type mail
 * ```
 *
 * `Window: Left Half` and its like move the window in front: halves, thirds, fourths (columns), sixths, corners, full height or width, full screen and the next screen.
 *
 * `Window: Move to Layout…` also has layouts of your own, each with its place and size. In `unit` these are the left edge, the top edge, the width and the height, as shares of the screen from 0 to 1:
 *
 * ```json
 * "windows.layouts": [
 *     { "title": "Reading", "unit": [0.2, 0, 0.6, 1] },
 *     { "title": "Recording", "x": 100, "y": 50, "width": 1280, "height": 720 },
 *     { "title": "Side Column", "unit": [1, 0, 0, 1], "width": 420 }
 * ]
 * ```
 *
 * - `x`, `y`, `width` and `height` are in points. `x` and `y` are counted from the top left corner of the screen, without the menu bar and the Dock.
 * - A value in points replaces its part of `unit`. Side Column starts at the right edge and is 420 points wide. A window that does not fit there is moved back onto the screen.
 * - What is left out stays as the window has it: `{ "title": "Laptop Size", "width": 1280, "height": 800 }` changes the size only.
 *
 * `Window: Restore` puts a window back where it was before the launcher last moved it. A second `Window: Restore` undoes the first. The launcher remembers this until Hammerspoon 2 quits or reloads. It knows nothing of a move that you made with the mouse or another tool. When the display is no longer connected, the window stays and the launcher says so.
 *
 * ## All windows at once
 *
 * `Window: Save Arrangement…` asks for a name and saves where the windows on your screens are now. The arrangement is then in the first list under its name, and a pick puts the windows back. `cmd+k` on it has `Delete Arrangement…`. A key can name one:
 *
 * ```json
 * { "key": "ctrl+alt+1", "global": true, "command": "windows.restoreArrangement", "args": { "arrangement": "Desk" } }
 * ```
 *
 * - It saves the windows that you can see on the desktops in front. It does not save minimised windows, those on other desktops and those in full screen.
 * - An app that is not open stays closed, and no window is opened. The launcher names the app, and puts the other windows back.
 * - A window of a display that is not connected stays where it is, and the launcher names the display. On a display with another resolution, place and size are scaled.
 * - Of several windows of one app, each gets its own place while it stays open. After that, the title decides, and then the order, front to back. Windows that are left over stay where they are.
 * - A window that is minimised now comes out of the Dock. A window on another desktop gets its place there, as Hammerspoon 2 cannot move it to this one. Which window lies on top does not change.
 *
 * The arrangements are in `arrangements.json` in your folder, with the titles of the windows.
 *
 * ## Another tool moves the windows
 *
 * `windows.provider` lets Rectangle, yabai, AeroSpace or Raycast move the windows. If the tool does not have a move, the launcher says so. None of them has your own layouts or puts an arrangement back. Restore is then the one of Rectangle or Raycast; yabai and AeroSpace have none.
 *
 * ## For keys and plugins of your own
 *
 * - Kinds of rows: `window`, `windowArrangement`.
 * - Context keys: `focusedWindow`.
 * - `windows.move` with `{ layout }`; `windows.restore`; `windows.saveArrangement` with `{ name }`, `windows.restoreArrangement` and `windows.deleteArrangement` with `{ arrangement }` (an item or its name), kept in `arrangements.json` of the person's folder; `windows.showControls`: the view `windows.controls`; the setting `windows.provider` sends the moves to Rectangle, yabai, AeroSpace or Raycast.
 *
 * ## Changelog
 *
 * - 0.1.1 (2027-01-02): No change for you: shared code.
 */

// The windows on screen as rows, and moving the window you were in.

"use strict"

const { waiting } = require("../lib/wait.js")

// A layout is a title and a unit: x, y, width and height in fractions of the screen. Null keeps
// what the window has. A person's own can have `x`, `y`, `width` and `height` in points as well.
const LAYOUTS = [
    { id: "maximize", title: "Maximize", symbol: "rectangle.inset.filled", unit: [0, 0, 1, 1] },
    { id: "leftHalf", title: "Left Half", symbol: "rectangle.lefthalf.filled", unit: [0, 0, 0.5, 1] },
    { id: "rightHalf", title: "Right Half", symbol: "rectangle.righthalf.filled", unit: [0.5, 0, 0.5, 1] },
    { id: "topHalf", title: "Top Half", symbol: "rectangle.tophalf.filled", unit: [0, 0, 1, 0.5] },
    { id: "bottomHalf", title: "Bottom Half", symbol: "rectangle.bottomhalf.filled", unit: [0, 0.5, 1, 0.5] },
    { id: "maximizeHeight", title: "Maximize Height", symbol: "arrow.up.and.down", unit: [null, 0, null, 1] },
    { id: "maximizeWidth", title: "Maximize Width", symbol: "arrow.left.and.right", unit: [0, null, 1, null] },
    { id: "leftThird", title: "Left Third", symbol: "rectangle.leftthird.inset.filled", unit: [0, 0, 1 / 3, 1] },
    { id: "middleThird", title: "Middle Third", symbol: "rectangle.center.inset.filled", unit: [1 / 3, 0, 1 / 3, 1] },
    { id: "rightThird", title: "Right Third", symbol: "rectangle.rightthird.inset.filled", unit: [2 / 3, 0, 1 / 3, 1] },
    { id: "leftTwoThirds", title: "Left Two Thirds", symbol: "rectangle.leadinghalf.filled", unit: [0, 0, 2 / 3, 1] },
    { id: "firstFourth", title: "First Fourth", symbol: "rectangle.split.2x1", unit: [0, 0, 0.25, 1] },
    { id: "secondFourth", title: "Second Fourth", symbol: "rectangle.split.2x1", unit: [0.25, 0, 0.25, 1] },
    { id: "thirdFourth", title: "Third Fourth", symbol: "rectangle.split.2x1", unit: [0.5, 0, 0.25, 1] },
    { id: "lastFourth", title: "Last Fourth", symbol: "rectangle.split.2x1", unit: [0.75, 0, 0.25, 1] },
    { id: "topLeft", title: "Top Left", symbol: "rectangle.inset.topleft.filled", unit: [0, 0, 0.5, 0.5] },
    { id: "topRight", title: "Top Right", symbol: "rectangle.inset.topright.filled", unit: [0.5, 0, 0.5, 0.5] },
    { id: "bottomLeft", title: "Bottom Left", symbol: "rectangle.inset.bottomleft.filled", unit: [0, 0.5, 0.5, 0.5] },
    { id: "bottomRight", title: "Bottom Right", symbol: "rectangle.inset.bottomright.filled", unit: [0.5, 0.5, 0.5, 0.5] },
    { id: "topLeftSixth", title: "Top Left Sixth", symbol: "rectangle.grid.3x2", unit: [0, 0, 1 / 3, 0.5] },
    { id: "topMiddleSixth", title: "Top Middle Sixth", symbol: "rectangle.grid.3x2", unit: [1 / 3, 0, 1 / 3, 0.5] },
    { id: "topRightSixth", title: "Top Right Sixth", symbol: "rectangle.grid.3x2", unit: [2 / 3, 0, 1 / 3, 0.5] },
    { id: "bottomLeftSixth", title: "Bottom Left Sixth", symbol: "rectangle.grid.3x2", unit: [0, 0.5, 1 / 3, 0.5] },
    { id: "bottomMiddleSixth", title: "Bottom Middle Sixth", symbol: "rectangle.grid.3x2", unit: [1 / 3, 0.5, 1 / 3, 0.5] },
    { id: "bottomRightSixth", title: "Bottom Right Sixth", symbol: "rectangle.grid.3x2", unit: [2 / 3, 0.5, 1 / 3, 0.5] },
    { id: "center", title: "Center", symbol: "rectangle.center.inset.filled", unit: [0.15, 0.1, 0.7, 0.8] },
]

// Raycast and Rectangle name these alike. Neither has Center: theirs keeps the window's size.
const SHARED = {
    maximize: "maximize", leftHalf: "left-half", rightHalf: "right-half", topHalf: "top-half", bottomHalf: "bottom-half",
    leftThird: "first-third", middleThird: "center-third", rightThird: "last-third", leftTwoThirds: "first-two-thirds",
    firstFourth: "first-fourth", secondFourth: "second-fourth", thirdFourth: "third-fourth", lastFourth: "last-fourth",
    topLeftSixth: "top-left-sixth", topMiddleSixth: "top-center-sixth", topRightSixth: "top-right-sixth",
    bottomLeftSixth: "bottom-left-sixth", bottomMiddleSixth: "bottom-center-sixth", bottomRightSixth: "bottom-right-sixth",
    maximizeHeight: "maximize-height", restore: "restore", moveToNextScreen: "next-display",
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
        title: "Rectangle", lacks: "Has no Center, no Maximize Width, no full screen and not your own layouts.", focusedOnly: true,
        paths: ["/Applications/Rectangle.app", "~/Applications/Rectangle.app"],
        actions: { ...SHARED, topLeft: "top-left", topRight: "top-right", bottomLeft: "bottom-left", bottomRight: "bottom-right" },
        call: (path, action) => openUrl(`rectangle://execute-action?name=${action}`),
    },
    yabai: {
        title: "yabai", lacks: "Has no Maximize Height, no Maximize Width, no Restore and not your own layouts.", paths: ["/opt/homebrew/bin/yabai", "/usr/local/bin/yabai"],
        actions: {
            maximize: grid("1:1:0:0:1:1"), leftHalf: grid("1:2:0:0:1:1"), rightHalf: grid("1:2:1:0:1:1"),
            topHalf: grid("2:1:0:0:1:1"), bottomHalf: grid("2:1:0:1:1:1"),
            leftThird: grid("1:3:0:0:1:1"), middleThird: grid("1:3:1:0:1:1"), rightThird: grid("1:3:2:0:1:1"),
            leftTwoThirds: grid("1:3:0:0:2:1"),
            firstFourth: grid("1:4:0:0:1:1"), secondFourth: grid("1:4:1:0:1:1"), thirdFourth: grid("1:4:2:0:1:1"), lastFourth: grid("1:4:3:0:1:1"),
            topLeftSixth: grid("2:3:0:0:1:1"), topMiddleSixth: grid("2:3:1:0:1:1"), topRightSixth: grid("2:3:2:0:1:1"),
            bottomLeftSixth: grid("2:3:0:1:1:1"), bottomMiddleSixth: grid("2:3:1:1:1:1"), bottomRightSixth: grid("2:3:2:1:1:1"),
            topLeft: grid("2:2:0:0:1:1"), topRight: grid("2:2:1:0:1:1"), bottomLeft: grid("2:2:0:1:1:1"), bottomRight: grid("2:2:1:1:1:1"),
            center: grid("10:20:3:1:14:8"),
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
        title: "Raycast", lacks: "Has no Center and not your own layouts.", focusedOnly: true, paths: ["/Applications/Raycast.app"],
        actions: {
            ...SHARED, topLeft: "top-left-quarter", topRight: "top-right-quarter", bottomLeft: "bottom-left-quarter",
            bottomRight: "bottom-right-quarter", maximizeWidth: "maximize-width", toggleFullScreen: "toggle-fullscreen",
        },
        call: (path, action) => openUrl(`raycast://extensions/raycast/window-management/${action}`),
    },
}

// The keys of the panel. E, S, D and F lie as the halves do; J, K and L are the thirds.
const KEYS = {
    leftHalf: "s", rightHalf: "f", topHalf: "e", bottomHalf: "d", leftThird: "j", middleThird: "k", rightThird: "l", leftTwoThirds: "u",
    maximize: "m", center: "c", restore: "r", moveToNextScreen: "n", toggleFullScreen: "t",
}

// Other words for a layout that is no part of a grid, and for a fourth.
const KEYWORDS = {
    maximize: ["maximise", "zoom"], maximizeHeight: ["maximise", "vertical"], maximizeWidth: ["maximise", "horizontal"], center: ["centre"],
    ...Object.fromEntries(["firstFourth", "secondFourth", "thirdFourth", "lastFourth"].map((id) => [id, ["snap", "tile", "quarter", "column"]])),
}

// The saved arrangements, in the person's folder. `version` is for a later form of the file.
const FILE = "arrangements.json"
const VERSION = 1

const FOCUS_SECONDS = 0.05
const FOCUS_TRIES = 20

/**
 * The frame a layout gives a window, in whole points. What the layout does not say stays as it is.
 * @param {{ x: number, y: number, w: number, h: number }} screen The usable area of the screen
 * @param {{ unit?: (number | null)[], x?: number, y?: number, width?: number, height?: number }} layout
 *   `unit` in fractions of the screen; the others in points, x and y from its top left corner, each in place of its part of `unit`
 * @param {{ x: number, y: number, w: number, h: number }} now The frame the window has
 * @returns {{ x: number, y: number, w: number, h: number }}
 */
function layoutFrame(screen, { unit = [null, null, null, null], x, y, width, height }, now) {
    const along = (start, length, offset, size, [from, share], [at, extent]) => {
        const long = size ?? (share === null ? extent : share * length)
        if (offset !== undefined) return [start + offset, long]
        const place = from === null ? at : start + from * length
        // A size in points may not fit where the window begins, so it moves back onto the screen.
        return [size === undefined ? place : Math.max(start, Math.min(place, start + length - size)), long]
    }
    const [left, w] = along(screen.x, screen.w, x, width, [unit[0], unit[2]], [now.x, now.w])
    const [top, h] = along(screen.y, screen.h, y, height, [unit[1], unit[3]], [now.y, now.h])
    const frame = { x: Math.round(left), y: Math.round(top), w: Math.round(w), h: Math.round(h) }
    return frame
}

const sameFrame = (one, other) => ["x", "y", "w", "h"].every((part) => Math.abs(one[part] - other[part]) <= 1)

// Where a window is, in a form that outlives a change of the displays.
const placeOf = ({ display, screen, frame }) => ({ display, screen, frame })

/**
 * The frame of a place now: on the same display wherever that is, and scaled when its usable area has another size.
 * @param {{ display: { id: string }, screen: { x: number, y: number, w: number, h: number }, frame: { x: number, y: number, w: number, h: number } }} place
 * @param {{ id: string, screen: { x: number, y: number, w: number, h: number } }[]} displays
 * @returns {{ x: number, y: number, w: number, h: number } | null} Null when the display is not connected
 */
function placedFrame({ display, screen: was, frame }, displays) {
    const is = displays.find((each) => each.id === display.id)?.screen
    if (!is) return null
    const unit = [(frame.x - was.x) / was.w, (frame.y - was.y) / was.h, frame.w / was.w, frame.h / was.h]
    return layoutFrame(is, { unit }, frame)
}

/**
 * Finds the open window for each saved one: the same window while it lives, then one of the same app with the same title, then the app's others in order.
 * @param {{ id: number, app: string, appId: string | null, title: string }[]} saved
 * @param {{ id: number, app: string, appId: string | null, title: string }[]} open The ones to take first come first
 * @returns {any[]} For each saved window the open one, or undefined
 */
function matchWindows(saved, open) {
    const free = new Set(open)
    const found = new Map()
    const sameApp = (one, other) => (one.appId ?? one.app) === (other.appId ?? other.app)
    for (const fits of [(one, other) => one.id === other.id, (one, other) => one.title === other.title, () => true]) {
        for (const entry of saved.filter((each) => !found.has(each))) {
            const win = [...free].find((each) => sameApp(entry, each) && fits(entry, each))
            if (!win) continue
            found.set(entry, win)
            free.delete(win)
        }
    }
    return saved.map((entry) => found.get(entry))
}

const POINTS = ["x", "y", "width", "height"]
const isUnit = (unit) => Array.isArray(unit) && unit.length === 4 && unit.every((part) => part === null || typeof part === "number")
const saysWhere = (layout) => layout.unit !== undefined || POINTS.some((name) => layout[name] !== undefined)
const validLayout = (layout) => typeof layout?.title === "string" && saysWhere(layout)
    && (layout.unit === undefined || isUnit(layout.unit)) && POINTS.every((name) => ["undefined", "number"].includes(typeof layout[name]))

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
            await waiting(cl)(FOCUS_SECONDS)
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
        for (const layout of cl.setting("layouts")) {
            if (!saysWhere(layout)) cl.problem(`windows.layouts: "${layout.title}" needs a unit, or one of x, y, width and height`)
        }
        if (!provider || installedAt(provider)) return
        cl.problem(`windows.provider is "${cl.setting("provider")}", but ${provider.title} is not installed, so the layout commands do nothing`)
    })

    /**
     * Gives a window a frame, and remembers for Restore where it was.
     * @param {any} now The window as it is now
     * @param {{ x: number, y: number, w: number, h: number }} frame
     * @returns {boolean} Whether it moved
     */
    function put(now, frame) {
        const { windows } = cl.host
        const before = windows.remembered(now.id)
        // A terminal rounds its size, so the same layout again finds it a little off. It did not go anywhere.
        const again = before?.to && sameFrame(before.to, frame) && now.frame.x === frame.x && now.frame.y === frame.y
        if (!windows.setFrame(now.id, frame, cl.setting("animationDuration"))) return false
        if (!again && !sameFrame(now.frame, frame)) windows.remember(now.id, { ...placeOf(now), to: frame })
        return true
    }

    const restore = (win) => dispatch(win, { id: "restore", title: "Restore" }, () => {
        const place = cl.host.windows.remembered(win.window)
        if (!place) { cl.alert(`The launcher has not moved ${win.label}`); return }
        const now = cl.host.windows.get(win.window)
        if (!now) { cl.alert(`${win.label} is gone`); return }
        const frame = placedFrame(place, cl.host.windows.displays())
        if (!frame) { cl.alert(`${win.label} was on ${place.display.name}, which is not connected`); return }
        if (!now.frame || !put(now, frame)) cl.alert(`Could not move ${win.label}`)
    })

    const moveToNextScreen = (win) => dispatch(win, { id: "moveToNextScreen", title: "Move to Next Screen" }, () => {
        const { windows } = cl.host
        const now = windows.get(win.window)
        const done = windows.moveToNextScreen(win.window, cl.setting("animationDuration"))
        // With one display it stays where it is.
        if (done && now?.frame && now.display && windows.displays().length > 1) windows.remember(now.id, placeOf(now))
    })

    const move = (win, layout) => dispatch(win, layout, () => {
        // The row is as old as the list, and the window may have moved since.
        const now = cl.host.windows.get(win.window)
        if (!now) { cl.alert(`${win.label} is gone`); return }
        if (!now.screen) { cl.alert(`${win.label} is on no screen`); return }
        if (!now.frame || !put(now, layoutFrame(now.screen, layout, now.frame))) {
            cl.alert(`Could not move ${win.label}`)
        }
    })

    // ----- arrangements: where all windows are, under a name -----

    /** @type {{ text: string | null, arrangements: any[], isBroken: boolean }} */
    let last = { text: null, arrangements: [], isBroken: false }

    // Looked at again only when the text is another one, so a mistake is one problem.
    function readArrangements() {
        const text = cl.host.readUserFile?.(FILE) ?? null
        if (text === last.text) return last
        last = { text, arrangements: [], isBroken: false }
        if (text === null) return last
        const broken = (reason) => { last.isBroken = true; cl.problem(`${FILE} ${reason}`); return last }
        let value
        try { value = JSON.parse(text) } catch (error) { return broken(`does not parse: ${error.message}`) }
        if (value?.version > VERSION) return broken("was written by a newer version of the launcher")
        const fits = Array.isArray(value?.arrangements) && value.arrangements.every((each) => typeof each?.name === "string" && Array.isArray(each.windows))
        if (!fits) return broken("has no list of arrangements")
        last.arrangements = value.arrangements
        return last
    }

    function writeArrangements(arrangements) {
        if (cl.host.writeUserFile(FILE, JSON.stringify({ version: VERSION, arrangements }, null, 2)) === false) { cl.alert(`${FILE} could not be written`); return false }
        cl.invalidate("windows.arrangements")
        return true
    }

    const sameName = (name) => (each) => each.name.toLowerCase() === name.trim().toLowerCase()
    const nameOf = (arrangement) => typeof arrangement === "string" ? arrangement : String(arrangement?.id ?? "")
    const findArrangement = (name) => readArrangements().arrangements.find(sameName(name))

    function saveArrangement(name) {
        const { arrangements, isBroken } = readArrangements()
        if (isBroken) { cl.alert(`${FILE} has a mistake, so nothing was saved`); return }
        // A window in full screen has a desktop of its own and takes no frame.
        const windows = cl.host.windows.list("ordered").filter((win) => win.frame && win.display && !cl.host.windows.isFullScreen(win.id))
            .map((win) => ({ id: win.id, app: win.app, appId: win.appId, title: win.title, ...placeOf(win) }))
        if (!windows.length) { cl.alert("There are no windows to save"); return }
        const made = { name: name.trim(), windows }
        const isNew = !arrangements.some(sameName(name))
        if (writeArrangements(isNew ? [...arrangements, made] : arrangements.map((each) => sameName(name)(each) ? made : each))) {
            cl.alert(`Saved ${windows.length === 1 ? "1 window" : `${windows.length} windows`} as ${made.name}`)
        }
    }

    function restoreArrangement(name) {
        const provider = PROVIDERS[cl.setting("provider")]
        if (provider) { cl.alert(`${provider.title} has no "Restore Arrangement"`); return }
        const found = findArrangement(name)
        if (!found) { cl.alert(`There is no arrangement "${name}"`); return }
        const { windows } = cl.host
        // Those on this desktop first, for an app that has windows on several.
        const here = windows.list("ordered")
        const open = [...here, ...windows.list("all").filter((win) => !here.some((each) => each.id === win.id))]
        const displays = windows.displays()
        const left = { "No window of": new Set(), "Display not connected": new Set(), "Could not move": new Set() }
        for (const [index, win] of matchWindows(found.windows, open).entries()) {
            const saved = found.windows[index]
            const frame = placedFrame(saved, displays)
            if (!win) { left["No window of"].add(saved.app); continue }
            if (!frame) { left["Display not connected"].add(saved.display.name); continue }
            if (win.minimized) windows.unminimize(win.id)
            if (!win.frame || !win.display || windows.isFullScreen(win.id) || !put(win, frame)) left["Could not move"].add(win.title || win.app)
        }
        const lines = Object.entries(left).filter(([, names]) => names.size).map(([reason, names]) => `${reason}: ${[...names].join(", ")}`)
        if (lines.length) cl.alert([found.name, ...lines].join("\n"))
    }

    function deleteArrangement(name) {
        if (!findArrangement(name)) { cl.alert(`There is no arrangement "${name}"`); return }
        writeArrangements(readArrangements().arrangements.filter((each) => !sameName(name)(each)))
    }

    const arrangementRows = () => readArrangements().arrangements.map(({ name, windows }) => {
        const arrangement = { kind: "windowArrangement", id: name, label: name }
        return {
            ...arrangement, description: `Window arrangement · ${[...new Set(windows.map((win) => win.app))].join(", ")}`, keywords: ["arrangement", "windows"],
            icon: { symbol: "rectangle.3.group" }, command: "windows.restoreArrangement", args: { arrangement },
        }
    })

    const whichArrangement = { kind: "windowArrangement", pick: "windows.arrangements", placeholder: "Which arrangement", empty: "No arrangements. Save Arrangement makes one" }

    const asked = { kind: "window", pick: "windows", placeholder: "Which window" }
    const current = { ...asked, current: "focusedWindow", preferCurrent: true }
    const command = (id, title, run, more = {}) => ({
        id: `windows.${id}`, title, category: "Window", icon: { symbol: more.symbol ?? "macwindow" }, ...(more.toggled ? { toggled: more.toggled } : {}), ...(more.keywords ? { keywords: more.keywords } : {}), args: { window: current, ...(more.args ?? {}) },
        run: (values) => run(values.window, values),
    })

    return {
        name: "windows", displayName: "Windows", version: "0.1.1",
        description: "Goes to an open window. Moves and resizes the window in front: halves, thirds, fourths, sixths, full screen, next screen or your own layouts, and puts it back. Saves where all windows are, and restores it. Needs the permission to control other apps.",
        categories: ["Apps and Windows"],
        permissions: { "Control of Other Apps": "to move windows and go to one" },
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
                type: "array", items: { type: "object", additionalProperties: false, required: ["title"], properties: { title: { type: "string", description: "The name of the layout." }, unit: { type: "array", description: "x, y, width and height, as fractions of the screen: [0, 0, 0.5, 1] is the left half.", items: { type: "number" }, minItems: 4, maxItems: 4 },
                    x: { type: "number", description: "The left edge in points, from the left of the screen." }, y: { type: "number", description: "The top edge in points, from below the menu bar." },
                    width: { type: "number", exclusiveMinimum: 0, description: "The width in points." }, height: { type: "number", exclusiveMinimum: 0, description: "The height in points." },
                } }, default: [],
                description: "Your own layouts for Move to Layout…. Each has a unit, or values in points, or both: a value in points goes before its part of the unit. What is left out stays as the window has it.",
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
            command("minimize", "Minimize", (win) => cl.host.windows.minimize(win.window), { symbol: "minus" }),
            command("toggleFullScreen", "Toggle Full Screen", (win) => dispatch(win, { id: "toggleFullScreen", title: "Toggle Full Screen" },
                () => cl.host.windows.toggleFullScreen(win.window)), { symbol: "arrow.up.left.and.arrow.down.right", toggled: "isFullScreen" }),
            command("moveToNextScreen", "Move to Next Screen", moveToNextScreen, { symbol: "display.2" }),
            command("restore", "Restore", restore, { symbol: "arrow.uturn.backward", keywords: ["undo", "previous", "size"] }),
            {
                id: "windows.saveArrangement", title: "Save Arrangement ${query}", description: "Saves where all windows are, under a name.", category: "Window", keywords: ["layout", "all windows"], icon: { symbol: "square.and.arrow.down" },
                args: { name: { text: true, placeholder: "Name for the windows as they are now", validate: (text) => text.trim() ? undefined : "Type a name" } },
                confirm: ({ name }) => findArrangement(name) ? `Replace the arrangement ${findArrangement(name).name}?` : null,
                run: ({ name }) => saveArrangement(name),
            },
            {
                id: "windows.restoreArrangement", title: "Restore Arrangement…", description: "Puts all windows back.", category: "Window", keywords: ["layout", "all windows"], icon: { symbol: "rectangle.3.group" },
                args: { arrangement: whichArrangement }, run: ({ arrangement }) => restoreArrangement(nameOf(arrangement)),
            },
            {
                id: "windows.deleteArrangement", title: "Delete Arrangement…", category: "Window", icon: { symbol: "trash" },
                args: { arrangement: whichArrangement }, confirm: ({ arrangement }) => `Delete the arrangement ${nameOf(arrangement)}?`,
                run: ({ arrangement }) => deleteArrangement(nameOf(arrangement)),
            },
            ...LAYOUTS.map((layout) => command(layout.id, layout.title, (win) => move(win, layout), { symbol: layout.symbol, keywords: KEYWORDS[layout.id] ?? ["snap", "tile"] })),
            command("move", "Move to Layout…", (win, { layout }) => {
                const found = typeof layout === "string"
                    ? [...cl.setting("layouts"), ...LAYOUTS].find((each) => each.title.toLowerCase() === layout.toLowerCase()) : layout
                if (!validLayout(found)) { cl.alert(`There is no layout "${layout?.title ?? layout}"`); return }
                return move(win, found)
            }, { args: { layout: { placeholder: "Which layout", options: () => [...cl.setting("layouts"), ...LAYOUTS].map((layout) => ({ label: layout.title, value: layout })) } } }),
        ],
        sources: {
            windows: { mode: "list", kinds: ["window"], pickers: ["root", "windows", "recent"], rows },
            "windows.arrangements": { mode: "list", kinds: ["windowArrangement"], pickers: ["root"], rows: arrangementRows },
        },
        pickers: [
            { name: "windows", description: "The open windows of all apps. Return goes to the window.", title: "Open Windows", placeholder: "Focus a window", empty: "No windows" },
            // A pick moves the window you are in. The letters are for a presenter with keys.
            {
                name: "windows.controls", palette: false, description: "Moves and resizes the window in front.", title: "Window",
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

module.exports = Object.assign(plugin, { layoutFrame, placedFrame, matchWindows, LAYOUTS })
