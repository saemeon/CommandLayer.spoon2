// The Spoons of the collection Spoons2 in the real launcher: their own tests use a stand-in for it.
// They are looked for beside this repository, or in the folder that SPOONS2 names.

"use strict"

const { describe, it, before, after } = require("node:test")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const path = require("node:path")
const { setup, plugin, tick } = require("./fakehost.js")
const spoonsService = require("../CommandLayer.spoon2/host/services/spoons.js")

const FOLDER = path.resolve(process.env.SPOONS2 ?? path.join(__dirname, "..", "..", "Spoons2"))
const skip = fs.existsSync(FOLDER) ? false : `no Spoons2 at ${FOLDER}`

/** Hammerspoon as something that takes any call and does nothing, as it is not what is tested. */
const nothing = () => new Proxy(function () {}, {
    get: (target, key) => key === Symbol.toPrimitive ? () => 0 : key === Symbol.iterator ? [][Symbol.iterator] : key === "then" ? undefined : nothing(),
    apply: () => nothing(),
    construct: () => nothing(),
})

const { themeOf } = require("../CommandLayer.spoon2/core/theme.js")
const COLORS = { backgroundColor: "#123", borderColor: "#FF9500", selectionColor: "#0A84FF73", textColor: "#FFFFFF", subTextColor: "#888888" }

describe("the Spoons of Spoons2 in the launcher", { skip }, () => {
    const spoons = {}
    const { hs: hsBefore } = /** @type {any} */ (globalThis)
    before(() => {
        const any = nothing()
        // @ts-ignore
        globalThis.hs = new Proxy({ spoons }, { get: (known, key) => known[key] ?? any[key] })
        for (const folder of fs.readdirSync(FOLDER).filter((name) => name.endsWith(".spoon2"))) spoons[folder.replace(".spoon2", "")] = require(path.join(FOLDER, folder, "init.js"))
    })
    // @ts-ignore
    after(() => { globalThis.hs = hsBefore })

    function launcher(settings = {}) {
        const service = spoonsService().spoons
        const made = setup([plugin("workbench"), plugin("system"), plugin("browser"), plugin("form"), plugin("spoons"), ...service.withPlugin().map((each) => each.plugin)],
            { services: { spoons: service, after: () => () => {} }, settings: JSON.stringify(settings) })
        return { ...made, service }
    }
    const settle = async () => { for (let turn = 0; turn < 20; turn++) await tick() }

    it("loads what each of them brings, without a problem", () => {
        const { problems, service } = launcher()
        assert.deepEqual([...new Set(service.withPlugin().map(({ name }) => name))], ["MediaStack", "ScreenEffects", "Timers", "WiiM"])
        assert.deepEqual(problems, [])
    })

    it("opens each of their lists", async () => {
        const { kernel, host, problems } = launcher({ "wiim.speakers": [{ name: "Kitchen", address: "10.0.0.1" }] })
        const others = setup([plugin("workbench"), plugin("system"), plugin("browser"), plugin("form"), plugin("spoons")], { services: { spoons: spoonsService().spoons } }).kernel.getPickers().map(({ name }) => name)
        const own = kernel.getPickers().map(({ name }) => name).filter((name) => !others.includes(name))
        for (const name of ["plex", "qbittorrent", "radarr", "sonarr", "timers", "wiim"]) assert.ok(own.includes(name), name)
        for (const name of own) {
            kernel.enter({ picker: name })
            await settle()
            assert.equal(host.visible, true, name)
            await host.type("a")
            await settle()
            kernel.hide()
        }
        assert.deepEqual([problems, host.logs.filter((line) => line.startsWith("error"))], [[], []])
    })

    it("lists the actions of each, and runs one", async () => {
        const { kernel, host } = launcher()
        const labels = []
        kernel.enter({ picker: "spoons" })
        await settle()
        labels.push(...host.labels())
        for (const name of ["AutoQuit", "KeyboardLock", "ScreenEffects", "Timers"]) assert.ok(labels.some((label) => label.startsWith(`${name}: `)), name)
        const { bindings } = spoons.KeyboardLock
        const { lock } = bindings
        let locked = 0
        bindings.lock = typeof lock === "function" ? () => { locked++ } : { ...lock, pressed: () => { locked++ } }
        kernel.executeCommand("spoons.run", { spoon: "KeyboardLock", action: "lock" })
        await settle()
        bindings.lock = lock
        assert.deepEqual([locked, host.alerts], [1, []])
    })

    it("starts a timer from the text typed", async () => {
        const { kernel, host } = launcher()
        const given = []
        const { startTimer } = spoons.Timers
        spoons.Timers.startTimer = (text) => { given.push(text) }
        kernel.enter({ query: "timer 4 min tea" })
        await settle()
        await host.pick(0)
        await settle()
        spoons.Timers.startTimer = startTimer
        assert.deepEqual(given, ["4 min tea"])
    })

    it("asks for the text of a banner from the action of the Spoon, and takes a typed text or a preset", async () => {
        const { kernel, host, problems } = launcher({ "screeneffects.banners": ["Cheers", "Ship it"] })
        const given = []
        const { play } = spoons.ScreenEffects
        spoons.ScreenEffects.play = (...args) => { given.push(args) }
        const ask = async () => {
            kernel.enter({ picker: "spoons" })
            await settle()
            await host.type("banner")
            await settle()
            assert.equal(host.labels()[0], "ScreenEffects: Banner…")
            await host.pick(0)
            await settle()
            assert.deepEqual([host.visible, host.labels()], [true, ["Cheers", "Ship it"]])
        }
        try {
            await ask()
            await host.pick(1)
            await settle()
            assert.equal(host.visible, false)
            await ask()
            await host.type("Bye Anna")
            await settle()
            await host.pick(0)
            await settle()
        } finally { spoons.ScreenEffects.play = play }
        assert.deepEqual(given, [["banner", { text: "Ship it" }], ["banner", { text: "Bye Anna" }]])
        assert.deepEqual([problems, host.alerts], [[], []])
    })

    it("draws the launcher's list with RichChooser, in each of its layouts and with each of its own themes", () => {
        const { create, layoutOf } = require("../CommandLayer.spoon2/host/richchooser.js")
        const presenter = create({ imageOf: () => null, createPane: () => ({ show() {} }) })
        assert.ok(presenter.layouts().includes("standard"))
        // The Spoon throws for an option it does not know, a colour in the layout and a size in the theme.
        for (const layout of presenter.layouts()) for (const theme of ["Amber", "Violet", "Graphite"]) spoons.RichChooser.create({ layout: layoutOf({ layout, width: 700, textSize: 15, borderWidth: 3.5, cornerRadius: 5 }), theme: themeOf({ dark: theme, light: "Amber" }, COLORS) })
        const made = []
        const { create: real } = spoons.RichChooser
        assert.doesNotThrow(() => real({ layout: layoutOf(), over: real({}) }), "the actions of a row need it")
        spoons.RichChooser.create = (options) => { made.push(real(options)); return { show() {}, select() {}, hide() {} } }
        try { presenter.show({ placeholder: "Search", query: "", selected: 0, rows: [{ label: "Tea", enabled: true }], theme: themeOf(undefined, {}) }) } finally { spoons.RichChooser.create = real }
        assert.equal(made.length, 1)
    })

    it("gives VoiceInput a theme that it takes", () => {
        for (const theme of ["Amber", "Violet", "Graphite"]) spoons.VoiceInput.listen({ theme: themeOf({ dark: theme, light: "Amber" }, COLORS) }).stop()
        assert.throws(() => spoons.VoiceInput.listen({ theme: themeOf("Ambr", {}) }), /no theme "Ambr"/)
    })

    it("has the methods that the launcher calls by name", () => {
        const voice = fs.readFileSync(path.join(__dirname, "..", "CommandLayer.spoon2", "plugins", "voice.js"), "utf8")
        const called = { KeyPanel: ["create"], RichChooser: ["create", "themes", "svg"], VoiceInput: [...new Set([...voice.matchAll(/\bask\("(\w+)"/g)].map(([, method]) => method))] }
        assert.ok(called.VoiceInput.includes("listen"))
        for (const [name, methods] of Object.entries(called)) for (const method of methods) assert.equal(typeof spoons[name][method], "function", `${name}.${method}()`)
        // It throws for a colour in the layout and a size in the theme.
        for (const theme of ["Amber", "Violet", "Graphite"]) spoons.KeyPanel.create({ rows: [], layout: { extends: "tiles", borderWidth: 4, radius: 20 }, theme: themeOf({ dark: theme, light: "Amber" }, COLORS) })
    })
})

const FAKE = path.join(FOLDER, "tests/richchooser/fake-hs.js")

describe("the list of the real RichChooser", { skip: skip || (fs.existsSync(FAKE) ? false : `no ${FAKE}`) }, () => {
    it("draws a small picture of each of its own themes, in light and dark, and of each layout", () => {
        require(FAKE).install()
        try {
            const spoon = require(path.join(FOLDER, "RichChooser.spoon2/init.js"))
            const { version } = JSON.parse(fs.readFileSync(path.join(FOLDER, "RichChooser.spoon2/spoon.json"), "utf8"))
            Object.assign(/** @type {any} */ (globalThis).hs, { spoons: { RichChooser: Object.assign(spoon, { version }) } })
            const presenter = require("../CommandLayer.spoon2/host/richchooser.js").create({ imageOf: () => null, createPane: () => ({ show() {} }) })
            const pictures = ["Amber", "Violet", "Graphite"].flatMap((theme) => ["light", "dark"].map((appearance) => decodeURIComponent(presenter.pictureOfTheme(theme, appearance))))
            assert.equal(new Set(pictures).size, 6)
            assert.ok(pictures.every((svg) => svg.includes(">afari<") && svg.includes('viewBox="0 0 302 144"') && !svg.includes('class="caret"')), pictures[0])
            // The icons of the Mac are seen in Hammerspoon only.
            const { svg } = spoon
            spoon.svg = (options) => svg({ ...options, realIcons: false })
            const layouts = presenter.layouts().map((name) => decodeURIComponent(presenter.pictureOfLayout(name, "dark", "Amber")))
            assert.equal(new Set(layouts).size, Object.keys(spoon.layouts).length)
            assert.ok(layouts.length >= 5 && layouts.every((svg) => svg.includes("afari") && !svg.includes('class="caret"')))
            spoon.svg = svg
        } finally { delete /** @type {any} */ (globalThis).hs }
    })

    it("ticks rows with return and stays open, in a list, and in a question with a key, where return answers", async () => {
        const world = require(FAKE).install()
        world.modifiers = []
        try {
            const spoon = require(path.join(FOLDER, "RichChooser.spoon2/init.js"))
            // Hammerspoon reads it from the same file.
            const { version } = JSON.parse(fs.readFileSync(path.join(FOLDER, "RichChooser.spoon2/spoon.json"), "utf8"))
            Object.assign(/** @type {any} */ (globalThis).hs, { spoons: { RichChooser: Object.assign(spoon, { version }) } })
            Object.assign(/** @type {any} */ (globalThis).hs.application, { frontmost: () => ({ pid: 1 }) })
            const presenter = require("../CommandLayer.spoon2/host/richchooser.js").create({ imageOf: () => null, createPane: () => ({ show() {} }) })
            const ran = []
            const files = ["a", "b", "c"].map((id) => ({ kind: "file", id, label: `File ${id}` }))
            const { kernel, problems } = setup([plugin("workbench"), () => ({
                name: "s", commands: [{ id: "s.copy", title: "Copy", args: { target: { kind: "file", canPickMany: true } }, run: ({ target }) => { ran.push(target.map(({ id }) => id)) } }],
                sources: { "s.files": { mode: "list", kinds: ["file"], pickers: ["files"], rows: () => files } }, pickers: [{ name: "files" }],
            })], { services: { presenter } })
            const press = async (key) => { world.native.press(key); await tick() }
            const ticks = () => world.canvas.elements.filter(({ type }) => type === "segments").length
            kernel.enter({ picker: "files" })
            await tick()
            kernel.press("shift+cmd+s")
            await press("return")
            await press("down")
            await press("return")
            assert.deepEqual([ticks(), world.native.isVisible], [2, true])
            await press("escape")
            assert.deepEqual([ticks(), world.native.isVisible], [0, true])
            kernel.hide()
            kernel.executeCommand("s.copy")
            await tick()
            await press("down")
            kernel.press("shift+cmd+s")
            await tick()
            assert.deepEqual([ticks(), world.native.isVisible], [1, true])
            await press("return")
            assert.deepEqual([ran, kernel.isOpen(), problems, world.errors], [[["b"]], false, [], []])
            spoon.shutdown()
        } finally { world.remove() }
    })
})
