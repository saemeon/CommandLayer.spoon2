// The searchable list drawn by RichChooser, with a stand-in for the Spoon: here it is what the
// kernel says and hears. `spoons2.test.js` gives the same options to the real one.

"use strict"

const { afterEach, beforeEach, describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { create, layoutOf } = require("../CommandLayer.spoon2/host/richchooser.js")
const { setup, plugin, tick } = require("./fakehost.js")

const SCREEN = { x: 100, y: 0, w: 1400, h: 800 }

// The Spoon as far as it is used: it asks for the rows at each letter, drops an older question, and is
// closed before it reports a pick.
function richChooser(made) {
    return {
        /** Whether it is older than the option `over`. */
        isOld: false,
        layouts: { standard: {}, compact: {} },
        themes: () => [{ name: "Dark Modern", type: "dark" }, { name: "Light Modern", type: "light" }],
        create(options) {
            if (options.over && this.isOld) throw new Error('RichChooser: there is no option "over"')
            const state = { options, rows: [], selected: 0, isVisible: false, text: "", asked: 0, draws: 0 }
            const ask = (keep) => {
                const mine = ++state.asked
                const rows = options.rows(state.text)
                if (mine !== state.asked) return
                const before = state.rows[state.selected]
                state.rows = rows
                state.selected = keep ? Math.max(0, rows.findIndex(({ id }) => id === before?.id)) : 0
                state.draws++
                options.layers?.[0]({ geometry: { panel: { x: 48, y: 48, w: 680, h: 300 } }, look: { top: 0.2, colors: { background: options.theme.colors?.background ?? ["#445566", "#000000"] } } })
                options.onHighlight(state.rows[state.selected] ?? null)
            }
            const list = {
                show(text) { if (options.over) options.over.rest(); state.isVisible = true; state.text = text; options.screen(); ask(); return list },
                rest() { state.isVisible = false; state.rests = true },
                hide() { state.isVisible = false; state.rests = false; options.over?.hide(); return list },
                refresh() { ask(true); return list },
                select(index) { if (state.isVisible && state.rows[index] && index !== state.selected) { state.selected = index; options.onHighlight(state.rows[index]) } return list },
                get selected() { return state.isVisible ? state.rows[state.selected] ?? null : null },
                get isVisible() { return state.isVisible },
            }
            made.push(Object.assign(state, {
                type(text) { state.text = text; ask() },
                pick(index, modifiers = []) { state.isVisible = false; options.onPick(state.rows[index], modifiers) },
                leave() { state.isVisible = false; options.onDismiss() },
            }))
            return list
        },
    }
}

const row = (label, more = {}) => ({ label, enabled: true, ...more })
const view = (rows, more = {}) => ({ placeholder: "Search", query: "", selected: 0, rows, theme: { extends: "Amber" }, ...more })

describe("the list drawn by RichChooser", () => {
    /** @type {any[]} */
    let made
    /** @type {any[]} */
    let previews
    let presenter, front, spoons
    beforeEach(() => {
        made = []
        previews = []
        front = 7
        spoons = { RichChooser: richChooser(made) }
        // @ts-ignore
        globalThis.hs = { spoons, screen: { main: () => ({ frame: SCREEN, mode: { scale: 2 } }) }, application: { frontmost: () => ({ pid: front }) }, timer: { doAfter() {} } }
        presenter = create({ imageOf: () => null, createPane: () => ({ show: (...given) => previews.push(given) }) })
    })
    afterEach(() => { delete /** @type {any} */ (globalThis).hs })

    it("has checkboxes with a Spoon from 0.27 on, which reports a tick and stays open", () => {
        const heard = []
        const ticked = view([row("Alpha", { picked: true }), row("Beta", { picked: false })])
        presenter.onPick = (...given) => heard.push(given)
        for (const [version, has] of [["0.26.0", false], ["0.27.0", true], ["1.0.0", true]]) {
            spoons.RichChooser.version = version
            assert.equal(presenter.drawsChecks, has, version)
            presenter.show(ticked)
            const { options, rows } = made.at(-1)
            assert.deepEqual([rows.map(({ checked }) => checked), rows.map(({ picked }) => picked), "onCheck" in options], has ? [[true, false], [undefined, undefined], true] : [[undefined, undefined], [true, false], false], version)
        }
        made.at(-1).options.onCheck(made.at(-1).rows[1], true)
        assert.deepEqual(heard, [[1, []]])
        assert.equal(made.at(-1).isVisible, true)
    })

    it("draws a grid with the layout of that name, and a list over it", () => {
        const grid = create({ imageOf: () => null, createPane: () => ({ show() {} }) }, "grid")
        assert.equal(grid.isAvailable(), false, "a Spoon without the layout")
        spoons.RichChooser.layouts.grid = {}
        assert.equal(grid.isAvailable(), true)
        const tiles = view([row("Alpha", { picked: true }), row("Beta")], { style: { layout: "compact", footer: true, width: 700 } })
        grid.show(tiles)
        assert.deepEqual(made[0].options.layout, { extends: "grid", width: 700 })
        assert.deepEqual(made[0].rows.map(({ picked }) => picked), [true, undefined])
        grid.show(view([row("Copy")], { over: tiles, style: { layout: "compact", footer: true, width: 700 } }))
        assert.deepEqual([made.length, made[1].options.over === undefined, made[1].options.layout], [2, false, { extends: "compact", width: 700 }])
        grid.show(tiles)
        assert.equal(made.at(-1).options.layout.extends, "grid")
    })

    it("is there only with the Spoon", () => {
        assert.deepEqual([presenter.isAvailable(), presenter.layouts()], [true, ["standard", "compact"]])
        delete spoons.RichChooser.layouts
        assert.equal(presenter.isAvailable(), false, "one before 0.22 has no layouts")
        delete spoons.RichChooser
        assert.deepEqual([presenter.isAvailable(), presenter.layouts()], [false, []])
    })

    it("shows the rows with their section and the letters that match, and highlights the one it is told", () => {
        presenter.show(view([row("Tea", { section: "Today", positions: [0] }), row("Call", { description: "9:00" })], { selected: 1 }))
        assert.deepEqual(made[0].rows.map(({ label, section, positions, description }) => [label, section, positions, description]), [["Tea", "Today", [0], undefined], ["Call", undefined, undefined, "9:00"]])
        assert.equal(presenter.highlighted(), 1)
        assert.equal(made[0].options.placeholder, "Search")
    })

    it("draws the key of a row itself", () => {
        presenter.show(view([row("Tea", { keybinding: ["⌘", "T"] })]))
        assert.deepEqual([presenter.drawsKeys, made[0].rows[0].keys], [true, ["⌘", "T"]])
    })

    it("says below the rows what the kernel says, and tells of a click there", () => {
        const heard = []
        presenter.show(view([row("Tea"), row("Call")], { footer: (index) => ({ text: "Drinks", buttons: [{ id: "more", label: `More ${index}`, keys: ["⌘", "K"] }] }) }))
        presenter.onButton = (...args) => heard.push(args)
        const { footer, onButton } = made[0].options
        // One sign, as RichChooser would take the two as a key of its own.
        assert.deepEqual([footer(made[0].rows[1]), footer(null)], [{ text: "Drinks", buttons: [{ id: "more", label: "More 1", keys: ["⌘K"] }] }, null])
        onButton("more", made[0].rows[1])
        onButton("more", null)
        assert.deepEqual([heard, presenter.drawsFooter], [[["more", 1]], true])
    })

    it("draws the line below the rows in every layout, and in none when a person wants it so", () => {
        spoons.RichChooser.layouts = { standard: {}, large: { footerHeight: 0, layers: ["rows"] }, mine: { extends: "large", width: 5 }, own: { extends: "large", footerHeight: 50, layers: ["rows", "footer"] }, loop: { extends: "loop" } }
        const line = (layout) => { const { footerHeight, layers } = /** @type {any} */ (layoutOf({ layout, footer: true })); return [footerHeight, layers] }
        assert.deepEqual(["standard", "large", "mine", "own", "loop", "gone"].map(line), [[undefined, undefined], [36, ["rows", "footer"]], [36, ["rows", "footer"]], [undefined, undefined], [undefined, undefined], [undefined, undefined]])
        assert.equal("layers" in layoutOf({ layout: "large", footer: false }), false)
        const footer = () => ({ text: "Drinks", buttons: [] })
        presenter.show(view([row("Tea")], { style: { footer: false }, footer }))
        assert.equal(made[0].options.footer(made[0].rows[0]), null)
    })

    it("shows the rest of a word, and leaves Tab to the launcher; a Spoon that cannot do that shows none", () => {
        const more = { hint: (index) => index ? null : "teapot" }
        presenter.show(view([row("Tea"), row("Call")], more))
        const { takesTab, hint } = made[0].options
        assert.deepEqual([takesTab, hint("tea", made[0].rows[0]), hint("tea", made[0].rows[1]), hint("tea", null)], [false, "teapot", "", ""])
        const { create: real } = spoons.RichChooser
        spoons.RichChooser.create = function (options) { if ("takesTab" in options) throw new Error("RichChooser: there is no option"); return real.call(this, options) }
        presenter.show(view([row("Tea")], more))
        assert.deepEqual([made.at(-1).isVisible, "hint" in made.at(-1).options], [true, false])
    })

    it("asks the kernel once for each letter, and draws its answer once", () => {
        const asked = []
        presenter.show(view([row("Tea"), row("Call")], { selected: 1 }))
        presenter.onQuery = (query) => { asked.push(query); presenter.update(view([row("Tidy"), row("Tea")], { query })) }
        const { draws } = made[0]
        made[0].type("t")
        assert.deepEqual([asked, made[0].rows.map(({ label }) => label), presenter.highlighted(), made[0].draws - draws], [["t"], ["Tidy", "Tea"], 0, 1])
    })

    it("closes the list of the step before", () => {
        presenter.show(view([row("Tea")]))
        presenter.show(view([row("Open")], { placeholder: "Actions" }))
        assert.deepEqual(made.map((each) => [each.isVisible, each.options.placeholder]), [[false, "Search"], [true, "Actions"]])
    })

    it("draws the actions of a row over the list, which stays", () => {
        const heard = []
        const under = view([row("Tea"), row("Call")], { selected: 1 })
        presenter.show(under)
        presenter.onHighlight = (index) => heard.push(index)
        presenter.onQuery = (text) => heard.push(text)
        presenter.show(view([row("Open"), row("Copy")], { placeholder: "Actions", over: under }))
        assert.deepEqual([made.length, made[0].rests, made[1].isVisible, made[1].options.placeholder], [2, true, true, "Actions"])
        made[1].type("c")
        assert.deepEqual(heard, [0, "c", 0])
        presenter.show(under)
        assert.deepEqual(made.map(({ isVisible, rests }) => [isVisible, Boolean(rests)]), [[false, false], [false, false], [true, false]])
    })

    it("draws the list again first, when something else was there in between", () => {
        const under = view([row("Tea"), row("Call")], { selected: 1 })
        presenter.show(view([row("Else")]))
        presenter.show(view([row("Open")], { placeholder: "Actions", over: under }))
        assert.deepEqual(made.map(({ rows, isVisible, rests }) => [rows[0].label, isVisible, Boolean(rests)]), [["Else", false, false], ["Tea", false, true], ["Open", true, false]])
        assert.equal(made[1].selected, 1)
    })

    it("draws the actions as a list of their own with a Spoon that is too old", () => {
        spoons.RichChooser.isOld = true
        const under = view([row("Tea")])
        presenter.show(under)
        presenter.show(view([row("Open")], { placeholder: "Actions", over: under }))
        assert.deepEqual(made.map(({ isVisible, options }) => [isVisible, options.placeholder]), [[false, "Search"], [true, "Actions"]])
    })

    it("leaves a symbol to the Spoon, which knows the colour of the text", () => {
        const icons = [{ symbol: "folder" }, { app: "x" }, { file: "/a.txt", fallback: { symbol: "doc" } }, { path: "/a.png" }, { app: "gone", fallback: { symbol: "globe" } }, undefined]
        const image = { image: "x" }
        const own = create({ imageOf: (icon) => icon.app === "gone" ? null : image, createPane: () => ({ show() {} }) })
        own.show(view(icons.map((icon) => row("Tea", { icon }))))
        assert.deepEqual(made.at(-1).rows.map(({ icon }) => icon), [{ symbol: "folder" }, { app: "x" }, { file: "/a.txt" }, image, { symbol: "globe" }, undefined])
    })

    it("makes an icon only when the Spoon draws its row", () => {
        const asked = []
        const own = create({ imageOf: (icon) => { asked.push(icon.glyph); return icon }, createPane: () => ({ show() {} }) })
        own.show(view(["a", "b"].map((glyph) => row(glyph, { icon: { font: "letters", glyph } }))))
        assert.deepEqual(asked, [])
        assert.equal(made.at(-1).rows[1].icon.glyph, "b")
        assert.deepEqual([...new Set(asked)], ["b"])
    })

    it("takes rows that come late", () => {
        presenter.show(view([row("Tea")]))
        presenter.update(view([row("New"), row("Tea")], { selected: 1 }))
        assert.deepEqual([made[0].rows.length, presenter.highlighted()], [2, 1])
        // The kernel says which row is highlighted, also when the Spoon would keep another one.
        presenter.update(view([row("New"), row("Tea")], { selected: 0 }))
        assert.equal(presenter.highlighted(), 0)
    })

    it("gives a picture of the list for the settings, and opens nothing for it", () => {
        const given = []
        spoons.RichChooser.svg = ({ layout, theme, appearance, title, realIcons, shadow }) => { given.push([layout, theme, appearance, title, realIcons, shadow]); return "<svg id=\"#1\"/>" }
        spoons.RichChooser.version = "0.28.0"
        assert.equal(presenter.picture({ layout: "compact" }, "dark", { extends: "Amber" }), null, "an older one has no icons in it")
        spoons.RichChooser.version = "0.29.0"
        const address = presenter.picture({ layout: "compact", borderWidth: 3 }, "dark", { extends: "Amber" })
        assert.deepEqual([address.startsWith("data:image/svg+xml,"), address.includes("#"), decodeURIComponent(address.split(",")[1])], [true, false, "<svg id=\"#1\"/>"])
        assert.deepEqual([given, made.length], [[[{ extends: "compact", borderWidth: 3 }, { extends: "Amber" }, "dark", "", true, true]], 0])
    })

    it("gives a small picture of a theme, without a caret", () => {
        const given = []
        spoons.RichChooser.svg = ({ theme, appearance, caret }) => { given.push([theme, appearance, caret]); return "<svg/>" }
        spoons.RichChooser.version = "0.29.0"
        assert.equal(presenter.pictureOfTheme("Violet", "light"), null, "an older one does not know the option caret")
        spoons.RichChooser.version = "0.30.0"
        assert.equal(presenter.pictureOfTheme("Violet", "light"), "data:image/svg+xml,%3Csvg%2F%3E")
        assert.deepEqual([given, made.length], [[["Violet", "light", false]], 0])
    })

    it("gives a small picture of a layout in the chosen theme, each of the same height", () => {
        const given = []
        spoons.RichChooser.layouts = { standard: {}, compact: { fieldHeight: 38 }, mine: { extends: "compact" } }
        spoons.RichChooser.svg = ({ layout, theme, appearance, caret }) => { given.push([layout.extends, layout.listHeight, theme, appearance, caret]); return "<svg/>" }
        spoons.RichChooser.version = "0.29.0"
        assert.equal(presenter.pictureOfLayout("compact", "dark", "Violet"), null)
        spoons.RichChooser.version = "0.30.0"
        for (const name of ["standard", "compact", "mine"]) presenter.pictureOfLayout(name, "dark", "Violet")
        assert.deepEqual([given, made.length], [[["standard", 196, "Violet", "dark", false], ["compact", 212, "Violet", "dark", false], ["mine", 212, "Violet", "dark", false]], 0])
    })

    it("tells a pick with the keys held, and which row is highlighted", () => {
        const heard = []
        presenter.onPick = (index, modifiers) => heard.push(["pick", index, modifiers])
        presenter.onHighlight = (index) => heard.push(["highlight", index])
        presenter.show(view([row("Tea"), row("Call")]))
        made[0].pick(1, ["shift"])
        assert.deepEqual(heard, [["highlight", 0], ["pick", 1, ["shift"]]])
    })

    it("tells escape from a click on another app, and says nothing when the launcher closes it", () => {
        const reasons = []
        presenter.onDismiss = (reason) => reasons.push(reason)
        presenter.show(view([]))
        made[0].leave()
        presenter.show(view([]))
        front = 8
        made[1].leave()
        front = 7
        presenter.show(view([]))
        presenter.escape()
        presenter.show(view([]))
        presenter.hide()
        made[3].options.onDismiss()
        assert.deepEqual(reasons, ["escape", "away", "escape"])
    })

    it("puts the preview beside its panel", () => {
        presenter.show(view([row("Tea")], { theme: { extends: "Amber", colors: { background: "#112233" } } }))
        presenter.preview({ text: "x" })
        assert.deepEqual(previews.at(-1), [{ text: "x" }, { x: 460, y: 160, w: 680, h: 300 }, SCREEN, "#112233"])
        presenter.hide()
        assert.deepEqual(previews.at(-1).slice(0, 2), [null, null])
        presenter.show(view([row("Tea")]))
        presenter.preview({ text: "x" })
        assert.equal(previews.at(-1)[3], "#445566", "without a colour of the person's, that of the theme")
    })

    it("gives the Spoon the layout with the person's sizes, and the theme of the launcher", () => {
        const theme = { extends: "Dark Modern", colors: { border: "#FF9300" } }
        presenter.show(view([], { style: { layout: "compact", borderColor: "#FF9300" }, theme }))
        assert.deepEqual([made[0].options.layout, made[0].options.theme], [{ extends: "compact" }, theme])
        assert.deepEqual(layoutOf(), { extends: "large" })
        // The Spoon throws for a colour in the layout.
        assert.deepEqual(layoutOf({ layout: "compact", width: 700, textSize: 15, borderWidth: 3, cornerRadius: 5, selectionColor: "#FA0" }), { extends: "compact", width: 700, labelSize: 15, borderWidth: 3, radius: 5 })
    })
})

describe("the setting for what draws the list", () => {
    const presenterFor = (isLoaded) => ({ displayName: "RichChooser", shows: 0, isAvailable: () => isLoaded, layouts: () => isLoaded ? ["large", "compact", "grid"] : [], themes: () => isLoaded ? [{ name: "Amber", type: "both" }, { name: "Dark Modern", type: "dark" }, { name: "Quiet Light", type: "light" }] : [], show(given) { this.shows++; this.view = given }, update() {}, hide() {}, highlighted: () => 0 })
    async function open(isLoaded, settings = {}) {
        const richChooser = presenterFor(isLoaded)
        let getConfiguration
        // @ts-ignore
        const made = setup([plugin("workbench"), plugin("richchooser"), (cl) => { getConfiguration = cl.getConfiguration; return { name: "reader" } }], { services: { presenters: { richChooser } }, settings: JSON.stringify({ "quickOpen.presenter": "richChooser", ...settings }) })
        made.kernel.enter({ query: "" })
        await tick()
        return { ...made, richChooser, getConfiguration }
    }

    it("offers it, and gives it its own settings", async () => {
        const { kernel, problems, richChooser, host } = await open(true, { "richchooser.layout": "compact", "richchooser.width": 700 })
        assert.deepEqual([problems, richChooser.shows > 0, host.visible], [[], true, false])
        assert.deepEqual(richChooser.view.style, { layout: "compact", footer: true, width: 700 })
        assert.ok(JSON.stringify(kernel.settingsSchema().properties["quickOpen.presenter"]).includes("richChooser"))
    })

    it("is what draws the launcher once the Spoon is loaded, unless the person chose another", async () => {
        const drawnBy = async (isLoaded, settings) => {
            const richChooser = presenterFor(isLoaded)
            // @ts-ignore
            const { kernel, problems, host } = setup([plugin("workbench"), plugin("chooser"), plugin("richchooser")], { services: { presenters: { richChooser } }, settings })
            kernel.enter({ query: "" })
            await tick()
            return [problems, richChooser.shows > 0, host.visible]
        }
        assert.deepEqual(await drawnBy(true, "{}"), [[], true, false])
        assert.deepEqual(await drawnBy(false, "{}"), [[], false, true])
        assert.deepEqual(await drawnBy(true, '{ "quickOpen.presenter": "chooser" }'), [[], false, true])
    })

    it("offers the themes that are on this Mac, and the light ones for light mode", async () => {
        const { kernel, problems, richChooser, getConfiguration } = await open(true, { "richchooser.theme": "Dark Modern" })
        const { properties } = kernel.settingsSchema()
        assert.deepEqual(problems, [])
        assert.deepEqual(properties["richchooser.theme"].enum, ["Amber", "Dark Modern", "Quiet Light"])
        assert.deepEqual(properties["richchooser.lightTheme"].enum, ["", "Amber", "Quiet Light"])
        assert.deepEqual(properties["richchooser.theme"].enumDescriptions, ["Orange and gold. Light and dark.", "Dark.", "Light."])
        // Each theme has a picture, which an older Spoon does not draw.
        const { enumPicture } = getConfiguration().find(({ key }) => key === "richchooser.theme")
        assert.equal(enumPicture("Amber", "dark"), null)
        Object.assign(richChooser, { pictureOfTheme: (theme, appearance) => `data:${theme} ${appearance}` })
        assert.equal(enumPicture("Amber", "dark"), "data:Amber dark")
        // That of a layout is in the theme that is chosen.
        Object.assign(richChooser, { pictureOfLayout: (layout, appearance, theme) => `data:${layout} ${appearance} ${theme}` })
        assert.equal(getConfiguration().find(({ key }) => key === "richchooser.layout").enumPicture("compact", "light"), "data:compact light Dark Modern")
        // Each layout says what it is like, and comes before the colours.
        assert.deepEqual(properties["richchooser.layout"].enumDescriptions.map((text) => text.split(" ")[0]), ["Rows", "Small"])
        assert.ok(properties["richchooser.layout"].order < properties["richchooser.theme"].order)
        assert.equal(richChooser.view.theme.extends, "Dark Modern")
        assert.equal((await open(true, { "richchooser.theme": "Gone" })).problems.length, 1)
    })

    it("leaves the list to the launcher's own while the Spoon is not loaded", async () => {
        const { problems, richChooser, host } = await open(false)
        assert.deepEqual([problems, richChooser.shows, host.visible], [[], 0, true])
    })
})
