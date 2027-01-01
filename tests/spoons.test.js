"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick } = require("./fakehost.js")
const { prefixed: plugin } = require("./prefixed.js")

function launcher(settings) {
    const calls = []
    const opened = []
    const set = {}
    const loaded = {
        CommandLayer: { actions: [{ name: "enter", message: "Open the launcher" }] },
        Caffeine: { actions: [{ name: "toggle", message: "Toggle caffeine", icon: { symbol: "cup.and.saucer" }, keywords: ["espresso"] }, { name: "break", message: "" }, { name: "later", message: "" }], methods: ["start", "boom", "slow", "ports", "report", "names"] },
        Plain: { actions: [], methods: ["show"] },
    }
    const spoons = {
        properties: () => [{ spoon: "Caffeine", name: "banner", value: "Awake" }, { spoon: "Caffeine", name: "minutes", value: 5 }],
        setProperty: (spoon, name, value) => { set[`${spoon}.${name}`] = value },
        list: () => Object.keys(loaded).map((name) => ({ name, actions: loaded[name].actions })),
        run(name, action) {
            if (!loaded[name]?.actions.some((each) => each.name === action)) return { found: false }
            if (action === "break") return { found: true, error: "no display" }
            if (action === "later") return { found: true, value: Promise.reject(new Error("too late")) }
            calls.push(`${name}.${action}`)
            return { found: true }
        },
        call(name, method, args) {
            if (!loaded[name]?.methods?.includes(method)) return { found: false }
            if (method === "boom") return { found: true, error: "it broke" }
            if (method === "slow") return { found: true, value: Promise.reject(new Error("timed out")) }
            if (method === "ports") return { found: true, value: Promise.resolve([{ text: "Left port", subText: "USB 3", value: { id: 7 } }, { name: "right", doc: "Empty" }]) }
            if (method === "names") return { found: true, value: ["a", 2] }
            if (method === "report") { calls.push(["report", ...args]); return { found: true } }
            calls.push(`${name}.${method}(${args.map((each) => JSON.stringify(each)).join(",")})`)
            return { found: true, value: 42 }
        },
    }
    const system = () => ({ name: "system", commands: [{ id: "system.open", run: (args) => { opened.push(args.target) } }] })
    const made = setup([plugin("workbench"), plugin("spoons"), system], { settings, services: { spoons } })
    return Object.assign(made, { calls, opened, set })
}

describe("spoons", () => {
    it("loads without problems", () => {
        assert.deepEqual(launcher().problems, [])
    })

    it("offers each action of each other Spoon, by its message, and runs the one picked", async () => {
        const { kernel, host, calls } = launcher()
        kernel.enter({ query: "spoons " })
        await tick()
        assert.deepEqual(host.view.rows.map((row) => [row.label, row.description]).sort(), [["Caffeine: Break", "Spoon"], ["Caffeine: Later", "Spoon"], ["Caffeine: Toggle caffeine", "Spoon"]])
        await host.type("spoons toggle")
        await host.pick("Caffeine: Toggle caffeine")
        await tick()
        assert.deepEqual(calls, ["Caffeine.toggle"])
        assert.equal(kernel.isOpen(), false)
    })

    it("offers the actions in the root picker too, and of this Spoon when the setting says so", async () => {
        const { kernel, host } = launcher('{ "spoons.skip": [] }')
        kernel.enter()
        await tick()
        assert.equal(host.labels().includes("CommandLayer: Open the launcher"), true)
        assert.equal(host.labels().includes("Caffeine: Toggle caffeine"), true)
        // An action is found by its name too, when the message does not hold it.
        await host.type("spoons 'enter")
        assert.deepEqual(host.labels(), ["CommandLayer: Open the launcher"])
    })

    it("shows the icon of an action, and finds it by its other words", async () => {
        const { kernel, host } = launcher()
        kernel.enter()
        await host.type("spoons espresso")
        assert.deepEqual(host.view.rows.map(({ label, icon }) => [label, icon]), [["Caffeine: Toggle caffeine", { symbol: "cup.and.saucer" }]])
    })

    it("puts the typed text inside the options of a method", async () => {
        const { kernel, host, calls } = launcher(JSON.stringify({ "spoons.methods": [{ title: "Start With…", spoon: "Caffeine", method: "start", args: ["now", { text: "${query}", more: ["for ${query}", 5] }] }] }))
        kernel.enter({ query: "spoons start" })
        await tick()
        await host.pick("Start With…")
        await host.type("tea")
        await host.pick(0)
        await tick()
        assert.deepEqual(calls, ['Caffeine.start("now",{"text":"tea","more":["for tea",5]})'])
    })

    it("says so when the Spoons export nothing", async () => {
        const { kernel, host } = launcher('{ "spoons.skip": ["CommandLayer", "Caffeine"] }')
        kernel.enter({ query: "spoons " })
        await tick()
        assert.deepEqual(host.labels(), ["No other Spoon exports actions"])
    })

    it("says so when an action fails or is not there", async () => {
        const { kernel, host, calls } = launcher()
        await kernel.executeCommand("spoons.run", { spoon: "Caffeine", action: "break" })
        await kernel.executeCommand("spoons.run", { spoon: "Caffeine", action: "none" })
        assert.deepEqual(host.alerts, ["Caffeine: break failed", "There is no action none in the Spoon Caffeine"])
        assert.match(host.logs.join("\n"), /Caffeine: break: no display/)
        assert.deepEqual(calls, [])
    })

    it("calls a method of a Spoon with arguments and returns what it returned", async () => {
        const { kernel, host, calls } = launcher()
        assert.equal(await kernel.executeCommand("spoons.call", { spoon: "Caffeine", method: "start", args: [1, "a"] }), 42)
        await kernel.executeCommand("spoons.call", { spoon: "Plain", method: "show" })
        assert.deepEqual(calls, ['Caffeine.start(1,"a")', "Plain.show()"])
        assert.deepEqual(host.alerts, [])
    })

    it("opens the fallback when the Spoon or the method is not there, or says which is missing", async () => {
        const { kernel, host, opened, calls } = launcher()
        await kernel.executeCommand("spoons.call", { spoon: "Missing", method: "show", fallback: "raycast://x" })
        await kernel.executeCommand("spoons.call", { spoon: "Missing", method: "show" })
        await kernel.executeCommand("spoons.call", { spoon: "Plain", method: "hide" })
        await kernel.executeCommand("spoons.call", { spoon: "Caffeine", method: "boom", fallback: "raycast://y" })
        assert.deepEqual(opened, ["raycast://x"])
        assert.deepEqual(host.alerts, ["The Spoon Missing is not loaded", "The Spoon Plain has no hide()", "Caffeine.boom() failed"])
        assert.deepEqual(calls, [])
    })
})

describe("spoons, the forms Hammerspoon takes", () => {
    const service = require("../CommandLayer.spoon2/host/services/spoons.js")

    it("lists a binding that is a plain function, and one with only released", () => {
        const noop = () => {}
        // The three forms of hs.spoons.js in the app: a function, or { pressed, released, repeat, message }.
        const bindings = { plain: noop, both: { pressed: noop, released: noop, message: "Both" }, up: { released: noop }, text: "no", empty: {}, repeat: { repeat: noop } }
        assert.deepEqual(service.actionsOf(bindings), [{ name: "plain", message: "" }, { name: "both", message: "Both" }, { name: "up", message: "" }])
        assert.deepEqual(service.actionsOf(undefined), [])
        assert.deepEqual(service.actionsOf(noop), [])
    })

    it("takes an icon and other words for an action, and leaves out what is neither", () => {
        const pressed = () => {}
        const icon = { symbol: "sparkles" }
        assert.deepEqual(service.actionsOf({ a: { pressed, icon, keywords: ["party", 1, "hooray"] }, b: { pressed, icon: "sparkles", keywords: "party" } }),
            [{ name: "a", message: "", icon, keywords: ["party", "hooray"] }, { name: "b", message: "" }])
    })

    it("writes an action that has no message as words", () => {
        const { words } = plugin("spoons")
        assert.equal(words("cancelLock"), "Cancel Lock")
        assert.equal(words("toggle"), "Toggle")
        assert.equal(words("openURL"), "Open URL")
        assert.equal(words("show_list"), "Show List")
    })

    it("runs the function itself, pressed before released", () => {
        const ran = []
        const plain = () => ran.push("plain")
        assert.equal(service.handlerOf(plain), plain)
        service.handlerOf({ pressed: () => ran.push("down"), released: () => ran.push("up") })()
        service.handlerOf({ released: () => ran.push("only up") })()
        assert.deepEqual(ran, ["down", "only up"])
        assert.equal(service.handlerOf({}), undefined)
        assert.equal(service.handlerOf(null), undefined)
    })

    it("says so when an action or a method fails later, in a promise", async () => {
        const { kernel, host } = launcher()
        await kernel.executeCommand("spoons.run", { spoon: "Caffeine", action: "later" })
        assert.deepEqual(host.alerts, ["Caffeine: later failed"])
        const value = await kernel.executeCommand("spoons.call", { spoon: "Caffeine", method: "slow" })
        assert.equal(value, undefined)
        assert.deepEqual(host.alerts, ["Caffeine: later failed", "Caffeine.slow() failed"])
        assert.equal(await kernel.executeCommand("spoons.call", { spoon: "Caffeine", method: "start", args: [1] }), 42)
    })
})

describe("spoons.methods", () => {
    const methods = (entries) => launcher(JSON.stringify({ "spoons.methods": entries }))
    const open = async (made, query = "spoons ") => { made.kernel.enter({ query }); await tick() }

    it("offers a method with its arguments as a row, in the root too, and calls it", async () => {
        const made = methods([{ title: "Caffeine for 25 min", spoon: "Caffeine", method: "start", args: [25, "quiet"] }])
        assert.deepEqual(made.problems, [])
        await open(made)
        const row = made.host.view.rows.find((each) => each.label === "Caffeine for 25 min")
        assert.equal(row.description, "Spoon method")
        await made.host.pick("Caffeine for 25 min")
        await tick()
        assert.deepEqual(made.calls, ['Caffeine.start(25,"quiet")'])
        await open(made, "")
        assert.ok(made.host.labels().includes("Caffeine for 25 min"))
    })

    it("asks for the text of an entry with ${query} and fills it, as a number where the entry says so", async () => {
        const made = methods([
            { title: "Caffeine for…", spoon: "Caffeine", method: "start", args: ["${query}", "m-${query}"], type: "number" },
            { title: "Say", spoon: "Caffeine", method: "start", args: ["${query}"] },
        ])
        await open(made)
        await made.host.pick("Caffeine for…")
        assert.equal(made.host.view.placeholder, "Text for the method")
        await made.host.type("soon")
        await made.host.pick(0)
        assert.deepEqual(made.host.alerts, ["Type a number"])
        await made.host.type("25")
        await made.host.pick("25")
        await tick()
        assert.deepEqual(made.calls, ['Caffeine.start(25,"m-25")'])
        await open(made)
        await made.host.pick("Say")
        await made.host.type("25")
        await made.host.pick("25")
        await tick()
        assert.deepEqual(made.calls.at(-1), 'Caffeine.start("25")')
    })

    it("shows what a list method returns and calls pick with the value of the row picked", async () => {
        const made = methods([
            { title: "Cable Report", spoon: "Caffeine", list: "ports", pick: "report", args: ["full"] },
            { title: "Names", spoon: "Caffeine", list: "names", pick: "report" },
        ])
        await open(made)
        await made.host.pick("Cable Report")
        await tick()
        assert.deepEqual(made.host.view.rows.map((row) => [row.label, row.description]), [["Left port", "USB 3"], ["right", "Empty"]])
        await made.host.pick("Left port")
        await tick()
        assert.deepEqual(made.calls, [["report", { id: 7 }, "full"]])
        await open(made)
        await made.host.pick("Cable Report")
        await tick()
        await made.host.pick("right")
        await tick()
        assert.deepEqual(made.calls.at(-1), ["report", { name: "right", doc: "Empty" }, "full"])
        await open(made)
        await made.host.pick("Names")
        await tick()
        assert.deepEqual(made.host.labels(), ["a", "2"])
        await made.host.pick("2")
        await tick()
        assert.deepEqual(made.calls.at(-1), ["report", 2])
    })

    it("says so when the list method fails, is not there, or gives no list", async () => {
        const made = methods([
            { title: "Broken", spoon: "Caffeine", list: "boom", pick: "report" },
            { title: "Gone", spoon: "Nowhere", list: "ports", pick: "report" },
            { title: "No list", spoon: "Caffeine", list: "start", pick: "report" },
        ])
        await open(made)
        await made.host.pick("Broken")
        await tick()
        assert.equal(made.kernel.isOpen(), false)
        await open(made)
        await made.host.pick("Gone")
        await tick()
        await open(made)
        await made.host.pick("No list")
        await tick()
        assert.deepEqual(made.host.alerts, ["Caffeine.boom() failed", "The Spoon Nowhere is not loaded", "Caffeine.start() gave no list"])
        assert.deepEqual(made.calls.filter((each) => Array.isArray(each)), [])
    })

    it("shows each wrong entry as one problem and keeps the others", async () => {
        const made = methods([
            { title: "Fine", spoon: "Plain", method: "show" },
            { spoon: "Plain", method: "show" },
            { title: "Half a list", spoon: "Plain", list: "items" },
            { title: "Both", spoon: "Plain", method: "show", list: "items", pick: "show" },
            { title: "Bad args", spoon: "Plain", method: "show", args: "x" },
            "text",
        ])
        await open(made)
        await open(made)
        assert.deepEqual(made.host.view.rows.filter((row) => row.description === "Spoon method").map((row) => row.label), ["Fine"])
        assert.deepEqual(made.kernel.getProblems().map((each) => each.message), [
            "spoons.methods, entry 2: needs a title", "spoons.methods, entry 5, args: must be array, not string", "spoons.methods, entry 6: must be object, not string",
            ...["Half a list", "Both"].map((title) => `spoons.methods, "${title}": needs either a method, or a list with a pick`),
        ])
    })
})

describe("the properties of a Spoon as settings", () => {
    const service = require("../CommandLayer.spoon2/host/services/spoons.js")

    it("gives a simple property a setting, and the Spoon the value a person wrote", async () => {
        const { kernel, set, problems } = launcher('{ "spoons.Caffeine.banner": "Hello" }')
        await tick()
        assert.deepEqual(problems, [])
        assert.deepEqual(set, { "Caffeine.banner": "Hello", "Caffeine.minutes": 5 })
        const { properties } = kernel.settingsSchema()
        assert.deepEqual([properties["spoons.Caffeine.banner"].type, properties["spoons.Caffeine.minutes"].type, properties["spoons.Caffeine.minutes"].default], ["string", "number", 5])
    })

    it("gives the Spoon its own value back when the plugin is off", async () => {
        const { set } = launcher('{ "spoons.enabled": false, "spoons.Caffeine.banner": "Hello" }')
        await tick()
        assert.equal(set["Caffeine.banner"], "Awake")
    })

    it("shows a value of another type as a mistake, and keeps the Spoon's own", async () => {
        const { set, problems } = launcher('{ "spoons.Caffeine.minutes": "many" }')
        await tick()
        assert.equal(problems.length, 1)
        assert.equal(set["Caffeine.minutes"], 5)
    })

    it("reads texts, numbers and switches that can be written, and nothing that may be a secret", () => {
        const Lamp = { name: "Lamp", version: "1", author: "a", description: "d", text: "a", size: 2, isOn: false, list: [], none: null, run() {}, apiToken: "x", password: "y", accessKey: "z", _own: 1, get live() { return 3 } }
        Object.defineProperty(Lamp, "fixed", { value: 4, enumerable: true })
        globalThis.hs = /** @type {any} */ ({ spoons: { CommandLayer: { userDir: "~" }, Lamp } })
        try {
            const { spoons } = service()
            const read = () => spoons.properties().map(({ spoon, name, value }) => [spoon, name, value])
            assert.deepEqual(read(), [["Lamp", "text", "a"], ["Lamp", "size", 2], ["Lamp", "isOn", false]])
            // What the Spoon had is remembered when the setting has changed it.
            spoons.setProperty("Lamp", "text", "b")
            assert.equal(Lamp.text, "b")
            assert.deepEqual(read()[0], ["Lamp", "text", "a"])
        } finally {
            delete globalThis.hs
        }
    })
})
