// One theme for the launcher: whoever draws gets the same one, with made-up followers.

"use strict"

const { afterEach, beforeEach, describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { themeOf } = require("../CommandLayer.spoon2/core/theme.js")
const richchooser = require("../CommandLayer.spoon2/host/richchooser.js")
const { setup, plugin, tick } = require("./fakehost.js")

describe("the theme of the launcher", () => {
    /** @type {any} What a person added to RichChooser, when it is loaded */
    let ownThemes
    beforeEach(() => {
        ownThemes = {}
        // @ts-ignore
        globalThis.hs = { spoons: { RichChooser: { ownThemes, layouts: {} } } }
    })
    afterEach(() => { delete /** @type {any} */ (globalThis).hs })

    // A new presenter, and a plugin that hands the theme to a Spoon: neither names RichChooser.
    async function followers(settings = {}, { others = [], withList = true } = {}) {
        const seen = {}
        const mine = (cl) => ({
            name: "mine",
            presenters: { mine: { show(view) { seen.presenter = view.theme }, update() {}, hide() {}, highlighted: () => 0 } },
            commands: [{ id: "mine.show", title: "Show", run: () => { seen.plugin = cl.theme(); cl.getPresenters().find(({ name }) => name === "richChooser")?.picture("dark") } }],
        })
        const real = richchooser.create({ imageOf: () => null, createPane: () => ({ show() {} }) })
        const presenter = { resolved: real.resolved, show(view) { seen.list = view.theme }, update() {}, hide() {}, highlighted: () => 0, picture: (style, appearance, theme) => { seen.picture = theme; return "" } }
        const plugins = [plugin("workbench"), ...(withList ? [plugin("richchooser")] : []), mine, ...others]
        const made = setup(plugins, { services: { presenters: withList ? { richChooser: presenter } : {} }, settings: JSON.stringify({ "quickOpen.presenter": "mine", ...settings }) })
        made.kernel.enter()
        await tick()
        made.kernel.hide()
        await made.kernel.executeCommand("mine.show")
        return { ...made, seen }
    }

    it("puts the colours of the style over a theme, in the words of a theme and with all their letters", () => {
        assert.deepEqual(themeOf(undefined, {}), { extends: "Amber" })
        assert.deepEqual(themeOf({ dark: "A", light: "B" }, { selectionColor: "#FA0", borderColor: "#FF9300", textColor: "#111111", subTextColor: "#2228", backgroundColor: "#333333", borderWidth: 3 }), {
            extends: { dark: "A", light: "B" }, colors: { background: "#333333", border: "#FF9300", selection: "#FFAA00", text: "#111111", dim: "#22222288" },
        })
    })

    it("is the same for the list, its picture, a new presenter and a plugin", async () => {
        ownThemes.Mint = { extends: "Graphite", colors: { accent: "#00FFAA" } }
        const settings = { "richchooser.theme": "Dark Modern", "richchooser.lightTheme": "Mint", "quickOpen.style": { borderColor: "#FF0033" } }
        const theme = { extends: { dark: "Dark Modern", light: ownThemes.Mint }, colors: { border: "#FF0033" } }
        const { seen, problems } = await followers(settings)
        const list = await followers({ ...settings, "quickOpen.presenter": "richChooser" })
        assert.deepEqual([problems, seen.presenter, seen.plugin, seen.picture, list.seen.list], [[], theme, theme, theme, theme])
    })

    it("is there without RichChooser and without its plugin", async () => {
        delete /** @type {any} */ (globalThis).hs.spoons.RichChooser
        const unloaded = await followers({ "richchooser.theme": "Dark Modern" })
        assert.deepEqual([unloaded.seen.presenter, unloaded.seen.plugin], [{ extends: "Dark Modern" }, { extends: "Dark Modern" }])
        const style = { "quickOpen.style": { textColor: "#FFFFFF" } }
        const off = await followers({ "richchooser.enabled": false, ...style })
        const gone = await followers(style, { withList: false })
        const plain = { extends: "Amber", colors: { text: "#FFFFFF" } }
        assert.deepEqual([off.seen.presenter, off.seen.plugin, gone.seen.presenter, gone.seen.plugin], [plain, plain, plain, plain])
    })

    it("resolves a theme that names another one of the person's, whatever its capitals, and stops at a circle", () => {
        const { resolved } = richchooser
        Object.assign(ownThemes, { Mint: { extends: "Leaf" }, Leaf: { colors: { text: "#00FF00" } }, A: { extends: "B" }, B: { extends: "A" } })
        assert.deepEqual(resolved("mint"), { extends: { colors: { text: "#00FF00" } } })
        assert.equal(resolved("Dark Modern"), "Dark Modern")
        assert.deepEqual(resolved("A"), { extends: { extends: "A" } })
    })

    it("takes the one of the first plugin that brings one, and says what is wrong with another", async () => {
        const brings = (name, theme) => () => ({ name, theme })
        const { seen, problems } = await followers({}, { withList: false, others: [brings("one", () => "Violet"), brings("two", () => "Graphite"), brings("three", "Mint")] })
        assert.equal(seen.plugin.extends, "Violet")
        assert.deepEqual(problems.map(({ message }) => message), ["the plugin one brings the theme already", "theme: must be a function"])
    })

    it("goes on in the default when a plugin fails to say which", async () => {
        const { seen, kernel } = await followers({}, { withList: false, others: [() => ({ name: "one", theme: () => { throw new Error("no file") } })] })
        assert.deepEqual([seen.presenter, seen.plugin], [{ extends: "Amber" }, { extends: "Amber" }])
        assert.deepEqual(kernel.getProblems().map(({ message }) => message), ["theme: no file"])
    })
})
