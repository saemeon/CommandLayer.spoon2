"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const path = require("node:path")
const { setup, tick } = require("./fakehost.js")
const { prefixed: plugin } = require("./prefixed.js")

describe("codicons", () => {
    it("gives the codicon of an SF Symbol, and nothing for another icon", () => {
        const { codicon } = plugin("codicons")
        // U+EA68 is git-branch in codicon.ttf, read from VS Code's own codicon.css.
        assert.deepEqual(codicon({ symbol: "arrow.triangle.branch" }), { font: "codicon", glyph: "\uea68" })
        assert.equal(codicon({ symbol: "no.such.symbol" }), undefined)
        assert.equal(codicon({ app: "com.apple.finder" }), undefined)
        assert.equal(codicon(undefined), undefined)
    })

    it("has a codicon in the font's private range for each SF Symbol name", () => {
        const { CODICONS } = plugin("codicons")
        assert.ok(Object.keys(CODICONS).length > 300)
        for (const [symbol, [name, place]] of Object.entries(CODICONS)) {
            assert.match(symbol, /^[a-z0-9.]+$/)
            assert.match(name, /^[a-z0-9-]+$/)
            assert.ok(place >= 0xea60 && place <= 0xf8ff, `${name} is at ${place.toString(16)}`)
        }
    })

    it("has a codicon for the SF Symbol of every shipped command, but for the ones known to have none", () => {
        const names = fs.readdirSync(path.join(__dirname, "../CommandLayer.spoon2/plugins")).map((file) => file.replace(/\.js$/, ""))
        const on = JSON.stringify(Object.fromEntries(names.map((name) => [`${name}.enabled`, true])))
        const { kernel, problems } = setup(names.map((name) => plugin(name)), { settings: on })
        // Those that cannot be off have no such setting.
        assert.deepEqual(problems.filter(({ message }) => !message.includes(".enabled")), [])
        const { CODICONS } = plugin("codicons")
        const symbols = new Set(kernel.getCommands().map((command) => command.icon?.symbol).filter(Boolean))
        assert.ok(symbols.size >= 70, `only ${symbols.size} symbols found`)
        // No codicon shows a quarter of the screen, or a QR code.
        const none = ["topleft", "topright", "bottomleft", "bottomright"].map((corner) => `rectangle.inset.${corner}.filled`).concat("qrcode")
        assert.deepEqual([...symbols].filter((symbol) => !CODICONS[symbol]).sort(), none.sort())
    })

    it("names each codicon at the place VS Code's own style sheet gives it", (t) => {
        const sheet = "/Applications/Visual Studio Code.app/Contents/Resources/app/extensions/simple-browser/media/codicon.css"
        if (!fs.existsSync(sheet)) { t.skip("VS Code's codicon.css is not on this machine"); return }
        const places = new Map([...fs.readFileSync(sheet, "utf8").matchAll(/\.codicon-([a-z0-9-]+):before\{content:"\\([0-9a-f]+)"\}/g)].map((found) => [found[1], parseInt(found[2], 16)]))
        assert.ok(places.size > 400)
        for (const [name, place] of Object.values(plugin("codicons").CODICONS)) assert.equal(place, places.get(name), name)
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

    it("lists every icon behind the prefix, found by either name, and copies the SF Symbol name on a pick", async () => {
        const copied = []
        const system = () => ({ name: "system", commands: [{ id: "system.copy", run: ({ text }) => { copied.push(text) } }] })
        const { kernel, host, problems } = setup([plugin("workbench"), system, plugin("codicons")])
        assert.deepEqual(problems, [])
        kernel.enter({ query: "icons " })
        await tick()
        assert.equal(host.view.rows.length, Object.keys(plugin("codicons").CODICONS).length)
        // The codicon is drawn whatever the theme, so the two can be compared; the SF Symbol is the fallback.
        const row = host.view.rows.find((each) => each.label === "arrow.triangle.branch")
        assert.equal(row.description, "codicon git-branch")
        assert.deepEqual(row.icon, { font: "codicon", glyph: "\uea68", fallback: { symbol: "arrow.triangle.branch" } })
        await host.type("icons git-stash-pop")
        assert.deepEqual(host.labels(), ["tray.and.arrow.up"])
        await host.pick("tray.and.arrow.up")
        assert.deepEqual(copied, ["tray.and.arrow.up"])
        assert.equal(host.alerts.at(-1), "Copied tray.and.arrow.up")
    })

    it("shows no icon rows in the root", async () => {
        const { kernel, host } = setup([plugin("workbench"), plugin("codicons")])
        kernel.enter()
        await tick()
        await host.type("arrow.triangle.branch")
        assert.ok(!host.labels().includes("arrow.triangle.branch"))
    })
})

describe("the pages that plugins write", () => {
    it("keeps a page's file name inside the folder", () => {
        const { fileName } = require("../CommandLayer.spoon2/host/services/pages.js")
        assert.equal(fileName("icons.html"), "icons.html")
        assert.equal(fileName("../../x/evil.html"), "evil.html")
        assert.equal(fileName(".."), "page.html")
        assert.equal(fileName(""), "page.html")
    })
})
