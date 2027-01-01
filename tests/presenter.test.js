"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { create, placeOn, beside, caretToEnd, imageOf } = require("../CommandLayer.spoon2/host/presenter.js")

describe("the chooser's place", () => {
    it("is centred on the screen it is given, a quarter of the way down, at the set share of its width", () => {
        // A second screen to the right of a 1440 wide one, with its top 200 points higher.
        assert.deepEqual(placeOn({ x: 1440, y: -200, w: 2000, h: 1200 }, 0.5), { x: 1940, y: 100, w: 1000 })
        assert.deepEqual(placeOn({ x: 0, y: 25, w: 1440, h: 875 }, 0.4), { x: 432, y: 244, w: 576 })
    })
})

// A search field as Accessibility shows it: its text and what is selected in it.
function searchField(value, location, length) {
    const state = { AXValue: value, AXSelectedTextRange: { location, length } }
    return {
        state,
        attributeValue: (name) => state[name],
        setAttributeValue: (name, to) => { state[name] = to; return true },
    }
}

describe("the rows of the chooser", () => {
    it("name a section on its first row", () => {
        let choices = null
        const chooser = { isVisible: false, setChoices(fn) { choices = fn }, refreshChoices() {}, show() { this.isVisible = true }, hide() {} }
        globalThis.hs = /** @type {any} */ ({
            chooser: { create: () => chooser }, screen: { main: () => null }, application: { frontmost: () => null, fromPID: () => null },
            appinfo: { pid: 7 }, timer: { doAfter() {} },
        })
        const rows = [["Tea", "Today", "9:00"], ["Call", "Today"], ["Run", "Tomorrow"], ["Other"], ["More"]].map(([label, section, description]) => ({ label, section, description, enabled: true }))
        try {
            create().show(/** @type {any} */ ({ placeholder: "", query: "", selected: 0, rows }))
            assert.deepEqual(choices().map((choice) => choice.subText), ["Today · 9:00", undefined, "Tomorrow", undefined, undefined])
        } finally {
            delete /** @type {any} */ (globalThis).hs
        }
    })
})

describe("the glyphs of the chooser", () => {
    it("are left out while the list has more than a thousand, since each is drawn at once", () => {
        let choices = null
        const chooser = { isVisible: false, setChoices(fn) { choices = fn }, refreshChoices() {}, show() {}, hide() {} }
        globalThis.hs = /** @type {any} */ ({
            chooser: { create: () => chooser }, screen: { main: () => null }, application: { frontmost: () => null, fromPID: () => null },
            appinfo: { pid: 7 }, timer: { doAfter() {} }, hostinfo: { interfaceStyle: () => "light" },
            canvas: { create: () => ({ minimumTextSize: (/** @type {any} */ look) => ({ w: look.textFont ? 2 : 1, h: 1 }), appendElements() {}, imageFromCanvas: () => "drawn", destroy() {} }) },
        })
        const drawn = (count) => {
            const rows = Array.from({ length: count }, (_, index) => ({ label: "x", enabled: true, icon: { font: "many", glyph: `g${index}` } }))
            create().show(/** @type {any} */ ({ placeholder: "", query: "", selected: 0, rows }))
            return choices().filter((choice) => choice.image).length
        }
        try {
            assert.deepEqual([drawn(1000), drawn(1001)], [1000, 0])
        } finally {
            delete /** @type {any} */ (globalThis).hs
        }
    })
})

describe("the caret in the search field", () => {
    it("goes behind a text that is selected as a whole", () => {
        const field = searchField("files ", 0, 6)
        assert.equal(caretToEnd(/** @type {any} */ (field), "files "), true)
        assert.deepEqual(field.state.AXSelectedTextRange, { location: 6, length: 0 })
    })

    it("stays where the person has it, and in a text they have typed since", () => {
        const placed = searchField("files ", 2, 0)
        assert.equal(caretToEnd(/** @type {any} */ (placed), "files "), true)
        assert.deepEqual(placed.state.AXSelectedTextRange, { location: 2, length: 0 })
        const part = searchField("files ", 0, 3)
        assert.equal(caretToEnd(/** @type {any} */ (part), "files "), true)
        assert.deepEqual(part.state.AXSelectedTextRange, { location: 0, length: 3 })
        const typed = searchField("x", 0, 1)
        assert.equal(caretToEnd(/** @type {any} */ (typed), "files "), false)
        assert.deepEqual(typed.state.AXSelectedTextRange, { location: 0, length: 1 })
        assert.equal(caretToEnd(null, "files "), false)
    })

    it("is placed after each show, also when the field gets its text late, and never on an empty one", () => {
        const timers = []
        const field = searchField("", 0, 0)
        const chooser = {
            placeholder: "", isVisible: false, setChoices() {}, refreshChoices() {},
            show() { this.isVisible = true }, hide() { this.isVisible = false },
        }
        globalThis.hs = /** @type {any} */ ({
            chooser: { create: () => chooser }, screen: { main: () => null },
            application: { frontmost: () => ({ pid: 1 }), fromPID: (pid) => pid === 7 ? "own" : null }, appinfo: { pid: 7 },
            ax: { applicationElement: (app) => app === "own" ? { attributeValue: () => field } : null },
            timer: { doAfter: (seconds, fn) => timers.push(fn) },
        })
        const turn = () => { for (const fn of timers.splice(0)) fn() }
        const view = (query) => ({ placeholder: "", query, selected: 0, rows: [] })
        try {
            const presenter = create()
            presenter.show(view(""))
            turn()
            assert.deepEqual([timers.length, field.state.AXSelectedTextRange], [0, { location: 0, length: 0 }])
            for (const query of ["files ", "tabs "]) {
                presenter.show(view(query))
                turn()
                Object.assign(field.state, { AXValue: query, AXSelectedTextRange: { location: 0, length: query.length } })
                turn()
                assert.deepEqual(field.state.AXSelectedTextRange, { location: query.length, length: 0 })
                assert.equal(timers.length, 0)
            }
            // An empty field gets its placeholder once more, unless it has another by then.
            presenter.show({ ...view(""), placeholder: "Which repository" })
            assert.equal(chooser.placeholder, "Which repository")
            turn()
            assert.equal(chooser.placeholder, "Which repository\u200b")
            presenter.show({ ...view(""), placeholder: "Which branch" })
            presenter.update({ ...view(""), placeholder: "No branches" })
            turn()
            assert.equal(chooser.placeholder, "No branches")
            // Only the last show goes on trying.
            presenter.show(view("one "))
            presenter.show(view("two "))
            turn()
            assert.equal(timers.length, 1)
            // It gives up when the text never comes.
            presenter.show(view("never "))
            for (let i = 0; i < 20; i++) turn()
            assert.equal(timers.length, 0)
        } finally {
            delete globalThis.hs
        }
    })
})

describe("the style of the chooser", () => {
    it("sets colours and sizes, and goes back to the plain look when they are taken away", () => {
        const chooser = { isVisible: false, setChoices() {}, refreshChoices() {}, show() {}, hide() {} }
        globalThis.hs = /** @type {any} */ ({
            chooser: { create: () => chooser }, screen: { main: () => null }, application: { frontmost: () => null }, timer: { doAfter() {} },
        })
        globalThis.HSColor = /** @type {any} */ ({ rgb: (...parts) => parts })
        const view = (style) => ({ placeholder: "", query: "", selected: 0, rows: [], ...(style ? { style } : {}) })
        try {
            const presenter = create()
            presenter.show(view())
            assert.equal("borderColor" in chooser, false)
            presenter.show(view({ borderColor: "#FF0033", selectionColor: "#00ff0033", cornerRadius: 18 }))
            assert.deepEqual([chooser.borderColor, chooser.selectionColor, chooser.cornerRadius, chooser.textSize], [[1, 0, 0.2, 1], [0, 1, 0, 0.2], 18, 14])
            presenter.show(view({ cornerRadius: 4 }))
            assert.deepEqual([chooser.borderColor, chooser.cornerRadius], [null, 4])
            presenter.show(view())
            assert.deepEqual([chooser.borderColor, chooser.selectionColor, chooser.cornerRadius], [null, null, 14])
        } finally {
            delete globalThis.hs
            delete globalThis.HSColor
        }
    })
})

describe("the glyph of an icon font", () => {
    it("is dark on a light macOS and light on a dark one, also after a change", () => {
        let style = "light"
        let drawn = 0
        globalThis.hs = /** @type {any} */ ({
            hostinfo: { interfaceStyle: () => style },
            canvas: { create: () => ({
                minimumTextSize: (/** @type {any} */ look) => ({ w: look.textFont ? 2 : 1, h: 1 }),
                appendElements([element]) { drawn++; this.color = element.textColor }, imageFromCanvas() { return this.color }, destroy() {},
            }) },
        })
        const icon = { font: "letters", glyph: "X" }
        const light = /** @type {any} */ (imageOf(icon))
        assert.ok(light.red < 0.4)
        style = "dark"
        const dark = /** @type {any} */ (imageOf(icon))
        assert.ok(dark.red > 0.7)
        assert.equal(imageOf(icon), dark)
        style = "light"
        assert.equal(imageOf(icon), light)
        assert.equal(drawn, 2)
    })
})

describe("the place of a preview", () => {
    const screen = { x: 0, y: 25, w: 1440, h: 875 }
    it("is to the right of the list, within the screen", () => {
        assert.deepEqual(beside({ x: 432, y: 244, w: 576, h: 500 }, screen), { x: 1018, y: 244, w: 412, h: 500 })
        assert.deepEqual(beside({ x: 432, y: 244, w: 576, h: 90 }, screen), { x: 1018, y: 244, w: 412, h: 360 })
    })
    it("is nowhere when the list leaves no room", () => {
        assert.equal(beside({ x: 200, y: 244, w: 1040, h: 500 }, screen), null)
    })
})
