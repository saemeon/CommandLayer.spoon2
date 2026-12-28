"use strict"

const { afterEach, describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { create, assignKeys, layout, SHAPES } = require("../CommandLayer.spoon2/host/keypanel.js")

const row = (label, more = {}) => ({ label, enabled: true, ...more })
const SCREEN = { x: 100, y: 0, w: 1400, h: 800 }

describe("the keys of a key panel", () => {
    it("gives a row the key it asks for, else a letter of its label, else a free one", () => {
        assert.deepEqual(assignKeys([row("Play"), row("Pause", { mnemonic: "P" }), row("Lap"), row("All"), row("Ü")]), ["l", "p", "a", "s", "d"])
    })

    it("gives a key once, and none to a line or for a key that is no letter", () => {
        assert.deepEqual(assignKeys([row("One", { mnemonic: "x" }), row("Two", { mnemonic: "x" }), row("Now", { enabled: false, mnemonic: "n" }), row("New", { mnemonic: "f5" })]),
            ["x", "t", undefined, "n"])
        const many = assignKeys(Array.from({ length: 40 }, () => row("a")))
        assert.equal(new Set(many.filter(Boolean)).size, 36)
        assert.equal(many.filter((key) => !key).length, 4)
    })
})

describe("the place of a key panel", () => {
    it("is centred, with up to four tiles in a row, and six when there are many", () => {
        // 4 tiles of 116, 3 gaps of 8, 14 on both sides.
        assert.deepEqual(layout(8, 1, 0, SCREEN), { frame: { x: 542, y: 175, w: 516, h: 274 }, columns: 4, first: 0, last: 8, top: 44 })
        assert.equal(layout(1, 1, 0, SCREEN).columns, 3)
        assert.equal(layout(13, 1, 0, SCREEN).columns, 6)
    })

    it("shows the rows of tiles that fit, with the chosen one among them", () => {
        // 640 high at most: 5 rows of 112 after the 44 above and the 14 below.
        assert.deepEqual([layout(60, 1, 0, SCREEN).first, layout(60, 1, 0, SCREEN).last], [0, 30])
        assert.deepEqual([layout(60, 1, 59, SCREEN).first, layout(60, 1, 59, SCREEN).last], [30, 60])
    })

    it("is along the lower edge for the keys that can follow", () => {
        // 4 tiles of 230, 3 gaps of 8, 28; 2 rows of 32 with a gap, 44 above, 14 below; 32 off the edge.
        assert.deepEqual(layout(5, 1, 0, SCREEN, SHAPES.bottom).frame, { x: 314, y: 638, w: 972, h: 130 })
        assert.equal(layout(1, 1, 0, SCREEN, SHAPES.bottom).columns, 1)
    })
})

// Hammerspoon as far as the panel uses it.
function hammerspoon(taken = []) {
    const app = { keys: new Map(), canvas: null, click: null, elements: [], takes: 0 }
    const canvas = (frame) => ({
        at: frame, shown: false, level() { return this }, clickActivating() { return this }, mouseCallback(fn) { this.mouse = fn; return this },
        setFrame(to) { this.at = to }, frame() { return this.at }, replaceElements(list) { app.elements = list }, appendElements() {},
        show() { this.shown = true }, destroy() { if (app.canvas === this) app.canvas = null }, imageFromCanvas: () => "tinted",
    })
    globalThis.hs = /** @type {any} */ ({
        canvas: { create: (frame) => { const made = canvas(frame); if (frame.w !== 64) app.canvas = made; return made } },
        screen: { main: () => ({ frame: SCREEN }) }, hostinfo: { interfaceStyle: () => "dark" },
        hotkey: { create: (mods, name, pressed, released, repeated) => name === "0" && taken.length ? null : ({
            enable: () => { if (taken.includes(name)) return false; app.keys.set(name, { pressed, repeated }); app.takes++; return true },
            disable: () => app.keys.delete(name), destroy() {},
        }) },
        timer: { doAfter: (seconds, fn) => { app.timer = { seconds, fn }; return { stop() { app.timer = null } } } },
        eventtap: {
            eventTypes: { leftMouseDown: 1 }, addWatcher: (types, fn) => ({ start() { app.click = fn }, stop() { app.click = null; return this } }),
            removeWatcher() {},
        },
    })
    return app
}

function opened(rows, { taken, selected = 0, shape } = {}) {
    const app = hammerspoon(taken)
    const reports = []
    const presenter = create((icon) => /** @type {any} */ (icon.symbol ?? icon.app), shape)
    presenter.onPick = (index) => reports.push(index)
    presenter.onDismiss = (reason) => reports.push(reason)
    const view = (more) => ({ placeholder: "Media", query: "", selected, rows, ...more })
    presenter.show(view())
    return { app, reports, presenter, view, texts: () => app.elements.filter((each) => each.type === "text").map((each) => each.text) }
}

describe("the key panel", () => {
    afterEach(() => { delete globalThis.hs })
    const ROWS = [row("Speaker", { enabled: false, description: "35" }), row("Pause", { icon: { symbol: "pause" } }), row("Louder", { mnemonic: "k", repeat: true, description: "35", icon: { app: "x" } })]

    it("draws the title, the lines, and each tile with its name, its state and its key", () => {
        const { app, texts } = opened(ROWS)
        assert.equal(app.canvas.shown, true)
        assert.deepEqual(texts(), ["Media", "Speaker: 35", "P", "Pause", "K", "Louder", "35"])
        // A symbol gets the colour of the text; an app's picture stays.
        assert.deepEqual(app.elements.filter((each) => each.type === "image").map((each) => each.image), ["tinted", "x"])
    })

    it("picks the row of a key, by its place among all rows, and repeats only what may repeat", () => {
        const { app, reports, presenter } = opened(ROWS)
        app.keys.get("k").pressed()
        assert.equal(presenter.highlighted(), 2)
        app.keys.get("k").repeated()
        app.keys.get("p").pressed()
        app.keys.get("p").repeated()
        app.keys.get("z").pressed()
        app.keys.get("z").repeated()
        assert.deepEqual(reports, [2, 2, 1])
    })

    it("moves with the arrows and picks with return, not past the ends", () => {
        const rows = "abcdef".split("").map((name) => row(name))
        const { app, reports, presenter } = opened(rows)
        const press = (...names) => { for (const name of names) app.keys.get(name).pressed(); return presenter.highlighted() }
        assert.deepEqual([press("left"), press("right"), press("down"), press("down"), press("up")], [0, 1, 5, 5, 1])
        press("return")
        assert.deepEqual(reports, [1])
    })

    it("picks a tile that is clicked, and closes at a click beside the panel", () => {
        const { app, reports } = opened(ROWS)
        app.canvas.mouse(app.canvas, "mouseUp", 0)
        app.canvas.mouse(app.canvas, "mouseUp", "_canvas")
        app.canvas.mouse(app.canvas, "mouseDown", 1)
        app.click({ location: { x: app.canvas.at.x + 5, y: app.canvas.at.y + 5 } })
        assert.deepEqual(reports, [1])
        const { x, y, w, h } = app.canvas.at
        for (const location of [{ x: x - 5, y: y + 5 }, { x: x + w + 5, y: y + 5 }, { x: x + 5, y: y - 5 }, { x: x + 5, y: y + h + 5 }]) app.click({ location })
        assert.deepEqual(reports, [1, "away", "away", "away", "away"])
    })

    it("draws again in the same window, and follows the keys of the new rows", () => {
        const { app, reports, presenter, view } = opened(ROWS)
        const window = app.canvas
        presenter.show(view({ rows: [row("Kept"), row("Zoom")] }))
        presenter.update(view({ rows: [row("Kept"), row("Zoom")], selected: 1 }))
        assert.equal(app.canvas, window)
        assert.equal(app.takes, 42)
        assert.equal(presenter.highlighted(), 1)
        app.keys.get("k").pressed()
        assert.deepEqual(reports, [0])
    })

    it("marks a tile that leads on and one that stays", () => {
        const symbols = []
        const app = hammerspoon()
        create((icon) => { symbols.push(icon.symbol); return /** @type {any} */ ("image") }).show({ placeholder: "", selected: 0, rows: [row("A", { next: "level" }), row("B", { next: "stay" }), row("C")] })
        assert.deepEqual(symbols, ["chevron.right", "pin"])
        assert.equal(app.elements.filter((each) => each.type === "image").length, 2)
    })

    it("takes its keys at once and is drawn after its delay, or never when it is left before", () => {
        const { app, reports, presenter, view } = opened(ROWS)
        presenter.hide()
        presenter.show(view({ delay: 0.2 }))
        assert.deepEqual([app.canvas.shown, app.timer.seconds], [false, 0.2])
        app.keys.get("k").pressed()
        // A click where the panel is not yet drawn is a click elsewhere.
        app.click({ location: { x: app.canvas.at.x + 5, y: app.canvas.at.y + 5 } })
        assert.deepEqual(reports, [2, "away"])
        app.timer.fn()
        assert.equal(app.canvas.shown, true)
        app.click({ location: { x: app.canvas.at.x + 5, y: app.canvas.at.y + 5 } })
        assert.equal(reports.length, 2)
        presenter.hide()
        presenter.show(view({ delay: 0.2 }))
        presenter.hide()
        assert.equal(app.timer, null)
    })

    it("follows the style of the settings, as the list does", () => {
        const { app, presenter, view } = opened(ROWS)
        const drawn = () => {
            const boxes = app.elements.filter((each) => each.type === "rectangle" && each.strokeColor)
            const color = (text) => app.elements.find((each) => each.text === text).textColor
            return { panel: boxes[0], chosen: boxes[1], other: boxes[2], label: color("Louder"), state: color("35") }
        }
        const plain = drawn()
        assert.deepEqual([plain.panel.strokeColor, plain.panel.strokeWidth, plain.panel.roundedRectRadii, plain.panel.frame.x], [{ white: 1, alpha: 0.2 }, 1, 14, 0.5])
        presenter.show(view({ style: { borderColor: "#FF0033", borderWidth: 4, cornerRadius: 20, backgroundColor: "#00000080", selectionColor: "#0000FF", textColor: "#FFFF00", subTextColor: "#00FF00" } }))
        const { panel, chosen, other, label, state } = drawn()
        const red = { red: 1, green: 0, blue: 0.2, alpha: 1 }
        assert.deepEqual([panel.strokeColor, panel.strokeWidth, panel.roundedRectRadii], [red, 4, 20])
        assert.deepEqual(panel.frame, { x: 2, y: 2, w: app.canvas.at.w - 4, h: app.canvas.at.h - 4 })
        assert.deepEqual(panel.fillColor, { red: 0, green: 0, blue: 0, alpha: 128 / 255 })
        assert.deepEqual([chosen.fillColor.blue, other.fillColor.alpha], [1, 0.06])
        assert.deepEqual([label, state], [{ red: 1, green: 1, blue: 0, alpha: 0.95 }, { red: 0, green: 1, blue: 0, alpha: 1 }])
        presenter.show(view())
        assert.deepEqual(drawn(), plain)
    })

    it("goes up a level with backspace", () => {
        const { app, reports } = opened(ROWS)
        app.keys.get("delete").pressed()
        assert.deepEqual(reports, ["escape"])
    })

    it("shows no state in small tiles", () => {
        assert.deepEqual(opened(ROWS, { shape: SHAPES.bottom }).texts(), ["Media", "Speaker: 35", "P", "Pause", "K", "Louder"])
    })

    it("gives every key back when it hides, and leaves a key that is taken", () => {
        const { app, presenter } = opened(ROWS, { taken: ["q"] })
        assert.equal(app.keys.size, 40)
        presenter.hide()
        assert.deepEqual([app.keys.size, app.canvas, app.click], [0, null, null])
        presenter.hide()
        presenter.show({ placeholder: "", query: "", selected: 0, rows: [] })
        assert.equal(presenter.highlighted(), 0)
        assert.equal(app.keys.size, 40)
    })
})
