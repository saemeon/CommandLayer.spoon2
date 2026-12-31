// The presenters for tiles. Where a tile goes and which key it gets is tested with the Spoon
// KeyPanel; here it is what the kernel says and hears.

"use strict"

const { afterEach, describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { create, lookOf } = require("../CommandLayer.spoon2/host/keypanel.js")

const row = (label, more = {}) => ({ label, enabled: true, ...more })
const SCREEN = { x: 100, y: 0, w: 1400, h: 800 }

class Image {
    constructor(name) { this.name = name; this.size = { w: 10, h: 10 } }
    duplicate() { return this }
}

// Hammerspoon as far as the panel uses it.
function hammerspoon(taken = []) {
    const app = { keys: new Map(), canvas: null, click: null, elements: [], timer: null }
    const canvas = (frame) => ({
        at: frame, shown: false, level() { return this }, behaviorList() { return this }, clickActivating() { return this }, canvasMouseEvents() { return this },
        mouseCallback(fn) { this.mouse = fn; return this }, setFrame(to) { this.at = to }, replaceElements(list) { app.elements = list }, appendElements() {},
        show() { this.shown = true }, destroy() { if (app.canvas === this) app.canvas = null }, imageFromCanvas: () => "tinted",
    })
    Object.assign(globalThis, {
        HSImage: Object.assign(Image, { fromSymbol: (name) => new Image(name) }), HSSize: class {},
        hs: {
            // The Spoon colours a symbol on a canvas of 128 points.
            canvas: { create: (frame) => { const made = canvas(frame); if (frame.w !== 128) app.canvas = made; return made } },
            screen: { main: () => ({ frame: SCREEN }) }, hostinfo: { interfaceStyle: () => "dark" },
            hotkey: { create: (mods, name, pressed, released, repeated) => ({
                enable: () => { if (taken.includes(name)) return false; app.keys.set(name, { pressed, released, repeated }); return true },
                destroy: () => { app.keys.delete(name) },
            }) },
            timer: { doAfter: (seconds, fn) => { app.timer = { seconds, fn }; return { stop() { app.timer = null } } } },
            eventtap: { eventTypes: { leftMouseDown: 1 }, addWatcher: (types, fn) => ({ start() { app.click = fn } }), removeWatcher: () => { app.click = null } },
        },
    })
    return app
}

const ICONS = { app: (name) => new Image(name), symbol: (name) => name === "unknown" ? null : new Image(name) }
const imageOf = (icon) => Object.entries(ICONS).map(([kind, make]) => icon[kind] ? make(icon[kind]) : null).find(Boolean) ?? null

const ROWS = [row("Speaker", { enabled: false, description: "35" }), row("Pause", { icon: { symbol: "pause" } }), row("Louder", { mnemonic: "k", repeat: true, next: "stay", description: "35", icon: { app: "x" } })]

function opened(rows = ROWS, { taken, look, ...more } = /** @type {any} */ ({})) {
    const app = hammerspoon(taken)
    const reports = []
    const presenter = create(/** @type {any} */ (imageOf), look)
    presenter.onPick = (index) => reports.push(index)
    presenter.onDismiss = (reason) => reports.push(reason)
    const view = (changed) => ({ placeholder: "Media", query: "", selected: 0, rows, ...changed })
    presenter.show(view(more))
    return {
        app, reports, presenter, view,
        press: (name) => { app.keys.get(name).pressed(); app.keys.get(name)?.released() },
        texts: () => app.elements.filter((each) => each.type === "text").map((each) => each.text).sort(),
        images: () => app.elements.filter((each) => each.type === "image").map((each) => each.image.name ?? each.image),
    }
}

describe("the key panel", () => {
    afterEach(() => { for (const name of ["hs", "HSImage", "HSSize"]) delete globalThis[name] })

    it("draws the title, the lines, and each tile with its name, its state and its key", () => {
        const { app, texts } = opened()
        assert.equal(app.canvas.shown, true)
        assert.deepEqual(texts(), ["35", "K", "Louder", "Media", "P", "Pause", "Speaker: 35"])
        assert.deepEqual(opened(ROWS, { look: "guide" }).texts(), ["K", "Louder", "Media", "P", "Pause", "Speaker: 35"])
    })

    it("colours a symbol like the text, keeps an app's picture, and takes the fallback of an icon", () => {
        assert.deepEqual(opened([row("A", { icon: { symbol: "pause" } }), row("B", { icon: { app: "x" } })]).images(), ["tinted", "x"])
        assert.deepEqual(opened([row("A", { icon: { symbol: "unknown", fallback: { app: "y" } } }), row("B", { icon: { font: "f" } })]).images(), ["y"])
    })

    it("reports the row of a key by its place among all rows, and repeats only what may repeat", () => {
        const { app, reports, presenter, press } = opened()
        app.keys.get("k").pressed()
        app.keys.get("k").repeated()
        app.keys.get("k").released()
        assert.equal(presenter.highlighted(), 2)
        press("z")
        app.keys.get("p").repeated()
        press("p")
        assert.deepEqual(reports, [2, 2, 1])
    })

    it("lets a pick that closes it wait until the key is let go", () => {
        const { app, reports } = opened()
        const { pressed, released } = app.keys.get("p")
        pressed()
        assert.deepEqual([reports, app.canvas !== null], [[], true])
        released()
        assert.deepEqual([reports, app.canvas, app.keys.size], [[1], null, 0])
    })

    it("opens again when a pick leads to more after all", () => {
        const { app, reports, presenter, view, press } = opened()
        press("p")
        presenter.show(view({ rows: [row("Kept"), row("Zoom")] }))
        assert.equal(app.canvas.shown, true)
        press("z")
        assert.deepEqual(reports, [1, 1])
    })

    it("draws another level in the same window, with its keys and its highlight", () => {
        const { app, reports, presenter, view, press } = opened([row("Kept", { next: "level" }), row("Zoom")])
        const window = app.canvas
        press("k")
        presenter.show(view({ rows: [row("Kept"), row("Zoom"), row("All")] }))
        presenter.update(view({ rows: [row("Kept"), row("Zoom"), row("All")], selected: 2 }))
        assert.equal(app.canvas, window)
        assert.equal(presenter.highlighted(), 2)
        press("a")
        assert.deepEqual(reports, [0, 2])
    })

    it("goes up a level with backspace, and stays open for it", () => {
        const { app, reports, press } = opened()
        press("delete")
        assert.deepEqual([reports, app.canvas !== null], [["escape"], true])
    })

    it("closes at a click beside it, and takes its keys before it is drawn", () => {
        const { app, reports } = opened(ROWS, { delay: 0.2 })
        assert.deepEqual([app.canvas.shown, app.timer.seconds, app.keys.has("k")], [false, 0.2, true])
        app.timer.fn()
        assert.equal(app.canvas.shown, true)
        app.click({ location: { x: app.canvas.at.x + 60, y: app.canvas.at.y + 60 } })
        assert.deepEqual(reports, [])
        app.click({ location: { x: 101, y: 1 } })
        assert.deepEqual(reports, ["away"])
    })

    it("follows the style of the settings, as the list does", () => {
        const panelOf = (style) => opened(ROWS, { style }).app.elements[0]
        const plain = panelOf()
        assert.deepEqual([plain.strokeWidth, plain.roundedRectRadii, plain.frame.x], [1, 14, 40.5])
        const styled = panelOf({ borderColor: "#FF0033", borderWidth: 4, cornerRadius: 20, backgroundColor: "#00000080" })
        assert.deepEqual([styled.strokeColor, styled.strokeWidth, styled.roundedRectRadii, styled.fillColor], ["#FF0033", 4, 20, "#00000080"])
        assert.deepEqual([styled.frame.x, styled.frame.w], [42, plain.frame.w - 3])
        const { colors } = lookOf("tiles", { textColor: "#FF0", subTextColor: "#00FF00", selectionColor: "#0000FF" })
        assert.deepEqual([colors.text, colors.dim, colors.selection, colors.selectionBorder], ["#FF0", "#00FF00", "#0000FF", "#ffff008c"])
        assert.equal(lookOf("tiles", { textColor: "#FFFFFF80" }).colors.dim, "#ffffff4d")
    })

    it("gives every key back when it hides, and leaves a key that is taken", () => {
        const { app, presenter } = opened(ROWS, { taken: ["q"] })
        // 36 letters and digits but q, four arrows, return and backspace. Escape is the launcher's.
        assert.deepEqual([app.keys.size, app.keys.has("escape")], [41, false])
        presenter.hide()
        assert.deepEqual([app.keys.size, app.canvas, app.click], [0, null, null])
        presenter.hide()
        presenter.show({ placeholder: "", query: "", selected: 0, rows: [] })
        assert.equal(presenter.highlighted(), 0)
    })
})
