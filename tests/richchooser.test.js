// The searchable list drawn by RichChooser, with a stand-in for the Spoon: here it is what the
// kernel says and hears. `spoons2.test.js` gives the same options to the real one.

"use strict"

const { afterEach, beforeEach, describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { create, lookOf } = require("../CommandLayer.spoon2/host/richchooser.js")
const { setup, plugin, tick } = require("./fakehost.js")

const SCREEN = { x: 100, y: 0, w: 1400, h: 800 }

// The Spoon as far as it is used: it asks for the rows at each letter, drops an older question, and is
// closed before it reports a pick.
function richChooser(made) {
    return {
        looks: { standard: {}, compact: {} },
        themes: () => [{ name: "Dark Modern", type: "dark" }, { name: "Light Modern", type: "light" }],
        lookFromTheme(theme, look) { made.themesRead = (made.themesRead ?? 0) + 1; return { from: theme, extends: look } },
        create(options) {
            const state = { options, rows: [], selected: 0, isVisible: false, text: "", asked: 0, draws: 0 }
            const ask = (keep) => {
                const mine = ++state.asked
                const rows = options.rows(state.text)
                if (mine !== state.asked) return
                const before = state.rows[state.selected]
                state.rows = rows
                state.selected = keep ? Math.max(0, rows.findIndex(({ id }) => id === before?.id)) : 0
                state.draws++
                options.layers[0]({ geometry: { panel: { x: 48, y: 48, w: 680, h: 300 } }, look: { top: 0.2, colors: { background: options.look.colors?.background ?? ["#445566", "#000000"] } } })
                options.onHighlight(state.rows[state.selected] ?? null)
            }
            const list = {
                show(text) { state.isVisible = true; state.text = text; options.screen(); ask(); return list },
                hide() { state.isVisible = false; return list },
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
const view = (rows, more = {}) => ({ placeholder: "Search", query: "", selected: 0, rows, ...more })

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

    it("is there only with the Spoon", () => {
        assert.deepEqual([presenter.isAvailable(), presenter.looks()], [true, ["standard", "compact"]])
        delete spoons.RichChooser
        assert.deepEqual([presenter.isAvailable(), presenter.looks()], [false, []])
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

    it("takes rows that come late", () => {
        presenter.show(view([row("Tea")]))
        presenter.update(view([row("New"), row("Tea")], { selected: 1 }))
        assert.deepEqual([made[0].rows.length, presenter.highlighted()], [2, 1])
        // The kernel says which row is highlighted, also when the Spoon would keep another one.
        presenter.update(view([row("New"), row("Tea")], { selected: 0 }))
        assert.equal(presenter.highlighted(), 0)
    })

    it("gives a picture of the look for the settings, and opens nothing for it", () => {
        assert.equal(presenter.picture({ look: "compact" }, "dark"), null, "an older Spoon has none")
        const given = []
        spoons.RichChooser.picture = (look, options) => { given.push([look, options.appearance, options.title]); return { size: { w: 700, h: 500 }, toDataURL(type) { return `data:${type} ${this.size.w}x${this.size.h}` } } }
        /** @type {any} */ (globalThis).HSSize = class { constructor(w, h) { Object.assign(this, { w, h }) } }
        assert.equal(presenter.picture({ look: "compact", borderWidth: 3 }, "dark"), "data:png 420x300")
        assert.deepEqual([given, made.length], [[[{ extends: "compact", borderWidth: 3 }, "dark", ""]], 0])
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
        presenter.show(view([row("Tea")], { style: { backgroundColor: "#112233" } }))
        presenter.preview({ text: "x" })
        assert.deepEqual(previews.at(-1), [{ text: "x" }, { x: 460, y: 160, w: 680, h: 300 }, SCREEN, "#112233"])
        presenter.hide()
        assert.deepEqual(previews.at(-1).slice(0, 2), [null, null])
        presenter.show(view([row("Tea")]))
        presenter.preview({ text: "x" })
        assert.equal(previews.at(-1)[3], "#445566", "without a colour of the person's, that of the look")
    })

    it("takes the colours of a theme, reads it once, and puts the person's own over them", () => {
        const looks = () => made.map(({ options }) => options.look)
        presenter.show(view([], { style: { theme: "Dark Modern", look: "compact", borderColor: "#FF9300" } }))
        presenter.show(view([], { style: { theme: "Dark Modern", look: "compact" } }))
        assert.deepEqual([looks(), made.themesRead], [[{ extends: { from: "Dark Modern", extends: "compact" }, colors: { border: "#FF9300" } }, { extends: { from: "Dark Modern", extends: "compact" } }], 1])
        presenter.show(view([], { style: { theme: "Dark Modern", lightTheme: "Light Modern" } }))
        assert.deepEqual(looks().at(-1).extends, { from: { dark: "Dark Modern", light: "Light Modern" }, extends: "standard" })
        // Without a theme, one for light mode alone changes nothing.
        assert.deepEqual(lookOf({ theme: "", lightTheme: "Light Modern" }, () => assert.fail("no theme is chosen")), { extends: "standard" })
    })

    it("takes the person's style over the look", () => {
        assert.deepEqual(lookOf(), { extends: "standard" })
        assert.deepEqual(lookOf({ look: "compact", width: 700, textSize: 15, borderWidth: 3, cornerRadius: 5, selectionColor: "#FA0", borderColor: "#FF9300", textColor: "#111111", subTextColor: "#222222", backgroundColor: "#333333" }),
            { extends: "compact", width: 700, labelSize: 15, borderWidth: 3, radius: 5, colors: { background: "#333333", border: "#FF9300", selection: "#FFAA00", text: "#111111", dim: "#222222" } })
    })
})

describe("the setting for what draws the list", () => {
    const presenterFor = (isLoaded) => ({ displayName: "RichChooser", shows: 0, isAvailable: () => isLoaded, looks: () => isLoaded ? ["standard", "compact"] : [], themes: () => isLoaded ? [{ name: "Dark Modern", type: "dark" }, { name: "Quiet Light", type: "light" }] : [], show(given) { this.shows++; this.view = given }, update() {}, hide() {}, highlighted: () => 0 })
    async function open(isLoaded, settings = {}) {
        const richChooser = presenterFor(isLoaded)
        // @ts-ignore
        const made = setup([plugin("workbench"), plugin("richchooser")], { services: { presenters: { richChooser } }, settings: JSON.stringify({ "quickOpen.presenter": "richChooser", ...settings }) })
        made.kernel.enter({ query: "" })
        await tick()
        return { ...made, richChooser }
    }

    it("offers it, and gives it its own settings", async () => {
        const { kernel, problems, richChooser, host } = await open(true, { "richchooser.look": "compact", "richchooser.width": 700 })
        assert.deepEqual([problems, richChooser.shows > 0, host.visible], [[], true, false])
        assert.deepEqual(richChooser.view.style, { theme: "", lightTheme: "", look: "compact", width: 700 })
        assert.ok(JSON.stringify(kernel.settingsSchema().properties["quickOpen.presenter"]).includes("richChooser"))
    })

    it("offers the themes that are on this Mac, and the light ones for light mode", async () => {
        const { kernel, problems, richChooser } = await open(true, { "richchooser.theme": "Dark Modern" })
        const { properties } = kernel.settingsSchema()
        assert.deepEqual(problems, [])
        assert.deepEqual(properties["richchooser.theme"].enum, ["", "Dark Modern", "Quiet Light"])
        assert.deepEqual(properties["richchooser.lightTheme"].enum, ["", "Quiet Light"])
        assert.equal(properties["richchooser.theme"].enumItemLabels[0], "Default")
        // Each look says what it is like, and a look comes before the colours that go over it.
        assert.deepEqual(properties["richchooser.look"].enumDescriptions.map((text) => text.split(" ")[0]), ["One", "Small"])
        assert.ok(properties["richchooser.look"].order < properties["richchooser.theme"].order)
        assert.equal(richChooser.view.style.theme, "Dark Modern")
        assert.equal((await open(true, { "richchooser.theme": "Gone" })).problems.length, 1)
    })

    it("leaves the list to the launcher's own while the Spoon is not loaded", async () => {
        const { problems, richChooser, host } = await open(false)
        assert.deepEqual([problems, richChooser.shows, host.visible], [[], 0, true])
    })
})
