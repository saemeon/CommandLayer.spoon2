// The presenters for tiles, with a stand-in for the Spoon KeyPanel that draws them: here it is
// what the kernel says and hears.

"use strict"

const { afterEach, describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { create, optionsOf } = require("../CommandLayer.spoon2/host/keypanel.js")

const row = (label, more = {}) => ({ label, enabled: true, ...more })
const SCREEN = { x: 100, y: 0, w: 1400, h: 800 }

// The Spoon as far as it is used: a pick closes the panel, but not of a row that stays or leads.
function keyPanelSpoon(made) {
    return {
        layouts: { tiles: {}, guide: {} },
        create(options) {
            const state = { options, rows: options.rows, selected: 0, isVisible: false }
            const panel = {
                show() { state.isVisible = true; return panel },
                hide() { state.isVisible = false; return panel },
                update(content) { Object.assign(state, content); return panel },
                select(index) { if (state.rows[index]) state.selected = index; return panel },
                get selected() { return state.rows[state.selected] ?? null },
                get isVisible() { return state.isVisible },
            }
            made.push(Object.assign(state, {
                pick(index) {
                    const picked = state.rows[index]
                    state.selected = index
                    if (!picked.stay && !picked.leads) state.isVisible = false
                    options.onPick(picked)
                },
            }))
            return panel
        },
    }
}

const imageOf = (icon) => icon.symbol === "unknown" || !(icon.symbol ?? icon.app) ? null : `image of ${icon.symbol ?? icon.app}`
const ROWS = [row("Speaker", { enabled: false, description: "35" }), row("Pause", { icon: { symbol: "pause" } }), row("Louder", { mnemonic: "k", repeat: true, next: "stay", description: "35", icon: { app: "x" } })]

function opened(rows = ROWS, more = {}) {
    const made = []
    globalThis.hs = /** @type {any} */ ({ spoons: { KeyPanel: keyPanelSpoon(made) }, screen: { main: () => ({ frame: SCREEN }) } })
    const reports = []
    const presenter = create(/** @type {any} */ (imageOf))
    presenter.onPick = (index) => reports.push(index)
    presenter.onDismiss = (reason) => reports.push(reason)
    const view = (changed) => ({ placeholder: "Media", query: "", selected: 0, rows, ...changed })
    presenter.show(view(more))
    return { made, reports, presenter, view }
}

describe("the key panel", () => {
    afterEach(() => { delete globalThis.hs })

    it("can draw only while the Spoon is loaded", () => {
        const { presenter } = opened()
        assert.equal(presenter.isAvailable(), true)
        delete (/** @type {any} */ (globalThis).hs.spoons.KeyPanel.layouts)
        assert.equal(presenter.isAvailable(), false, "one before 0.5 has no layouts")
        delete (/** @type {any} */ (globalThis).hs.spoons.KeyPanel)
        assert.equal(presenter.isAvailable(), false)
    })

    it("gives the title, a line for a row that cannot be picked, and the others with their key and mark", () => {
        const { made: [{ options }] } = opened([...ROWS, row("More", { next: "level" })], { delay: 0.2 })
        assert.deepEqual([options.title, options.lines, options.delay, options.escape], ["Media", ["Speaker: 35"], 0.2, false])
        assert.deepEqual(options.rows.map(({ label, key, stay, leads, repeat, description }) => [label, key, stay, leads, repeat, description]), [
            ["Pause", undefined, false, false, undefined, undefined], ["Louder", "k", true, false, true, "35"], ["More", undefined, false, true, undefined, undefined],
        ])
        assert.deepEqual(options.screen(), { frame: SCREEN })
    })

    it("leaves a symbol to the Spoon, gives any other icon as an image, and takes the fallback", () => {
        const icons = [{ symbol: "pause" }, { app: "x" }, { symbol: "unknown", fallback: { app: "y" } }, { font: "f" }, undefined]
        const { made: [{ options }] } = opened(icons.map((icon, index) => row(String(index), { icon })))
        assert.deepEqual(options.rows.map(({ icon }) => icon), [{ symbol: "pause" }, "image of x", "image of y", undefined, undefined])
    })

    it("reports a pick by its place among all rows", () => {
        const { made: [panel], reports, presenter } = opened()
        panel.pick(1)
        assert.equal(presenter.highlighted(), 2)
        assert.deepEqual(reports, [2])
    })

    it("draws another level in the same panel, with its highlight", () => {
        const { made, presenter, view } = opened([row("Kept", { next: "level" })])
        made[0].pick(0)
        presenter.show(view({ rows: [row("A"), row("B")] }))
        presenter.update(view({ rows: [row("A"), row("B")], selected: 1 }))
        assert.equal(made.length, 1)
        assert.equal(presenter.highlighted(), 1)
    })

    it("opens again when a pick that closed it leads to more after all", () => {
        const { made, presenter, view } = opened()
        made[0].pick(0)
        presenter.show(view({ rows: [row("Kept")] }))
        assert.deepEqual([made.length, made[1].isVisible], [2, true])
    })

    it("goes up a level with backspace, and tells why it was closed", () => {
        const { made: [{ options }], reports } = opened()
        options.onBack()
        options.onDismiss("away")
        assert.deepEqual(reports, ["escape", "away"])
    })

    it("has the theme of the list and the style of the settings, sizes in the layout and colours in the theme", () => {
        const { made: [{ options }] } = opened(ROWS, { style: { theme: "Violet", lightTheme: "" } })
        assert.deepEqual([options.layout, options.theme], [{ extends: "tiles" }, { extends: "Violet" }])
        assert.deepEqual(optionsOf(), { layout: { extends: "tiles" }, theme: { extends: "Amber" } })
        assert.deepEqual(optionsOf({ borderColor: "#FF0033", borderWidth: 4, cornerRadius: 20, textColor: "#FF0" }), {
            layout: { extends: "tiles", borderWidth: 4, radius: 20 }, theme: { extends: "Amber", colors: { border: "#FF0033", text: "#FFFF00" } },
        })
    })

    it("knows a theme that the person added to the Spoon of the list", () => {
        opened()
        const mint = { extends: "Graphite" }
        Object.assign(/** @type {any} */ (globalThis).hs.spoons, { RichChooser: { ownThemes: { Mint: mint } } })
        assert.deepEqual([optionsOf({ theme: "Mint" }).theme.extends, optionsOf({ theme: "Monokai", lightTheme: "Mint" }).theme.extends], [mint, { dark: "Monokai", light: mint }])
    })

    it("closes, also twice, and opens empty", () => {
        const { made, presenter, view } = opened()
        presenter.hide()
        presenter.hide()
        assert.equal(made[0].isVisible, false)
        presenter.show(view({ rows: [] }))
        assert.equal(presenter.highlighted(), 0)
    })
})
