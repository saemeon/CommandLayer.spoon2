"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")

describe("codicons", () => {
    it("gives the codicon of an SF Symbol, and nothing for another icon", () => {
        const { codicon } = plugin("codicons")
        // U+EA68 is git-branch in codicon.ttf, read from VS Code's own codicon.css.
        assert.deepEqual(codicon({ symbol: "arrow.triangle.branch" }), { font: "codicon", glyph: "\uea68" })
        assert.equal(codicon({ symbol: "no.such.symbol" }), undefined)
        assert.equal(codicon({ app: "com.apple.finder" }), undefined)
        assert.equal(codicon(undefined), undefined)
    })

    it("has a codicon in the font's private range for each name, with no place used for two codicons", () => {
        const { CODICONS } = plugin("codicons")
        const places = new Map()
        for (const [symbol, [name, place]] of Object.entries(CODICONS)) {
            assert.match(symbol, /^[a-z0-9.]+$/)
            assert.ok(place >= 0xea60 && place <= 0xf8ff, `${name} is at ${place.toString(16)}`)
            assert.ok(!places.has(place) || places.get(place) === name, `${name} and ${places.get(place)} share a place`)
            places.set(place, name)
        }
    })

    it("draws the shipped commands with codicons when it is the icon theme, and with SF Symbols when not", async () => {
        const open = async (settings) => {
            const { kernel, host, problems } = setup([plugin("workbench"), plugin("codicons")], { settings })
            assert.deepEqual(problems, [])
            kernel.enter({ query: ">reload" })
            await tick()
            return host.view.rows.find((row) => row.label === "Command Layer: Reload").icon
        }
        assert.deepEqual(await open('{ "quickOpen.iconTheme": "codicons" }'), { font: "codicon", glyph: "\ueb37", fallback: { symbol: "arrow.clockwise" } })
        assert.deepEqual(await open(null), { symbol: "arrow.clockwise" })
    })
})
