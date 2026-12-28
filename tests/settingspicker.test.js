"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")

const birds = () => ({
    name: "birds",
    configuration: {
        apiKey: { type: "string", default: "", description: "What the feeder asks for." },
        feeder: { type: "string", default: "oak", enum: ["oak", "elm"], description: "Which tree holds the seeds." },
        nests: { type: "array", default: [], description: "Where they sleep." },
        size: { type: "number", default: 3 },
        wings: { type: "object", default: { left: 1 }, description: "Both of them." },
    },
})

// `settings` is what the person's settings.json holds.
async function open(settings = {}, { query = "settings ", plugins = [birds] } = {}) {
    const opened = []
    const copied = []
    const system = () => ({ name: "system", commands: [{ id: "system.copy", run: ({ text }) => { copied.push(text) } }] })
    const services = {
        userDir: () => "/cl",
        readUserFile: () => "{}",
        open: (target, options) => { opened.push([target, options]) },
    }
    // Loaded before the plugin whose settings it lists.
    const made = setup([plugin("workbench"), system, plugin("settings"), ...plugins], { settings: JSON.stringify(settings), services })
    made.kernel.enter({ query })
    await tick()
    const described = (key) => made.host.view.rows.find((row) => row.label === key)?.description
    return { ...made, opened, copied, described }
}

describe("settings", () => {
    it("lists every setting with its value and description, in the order given", async () => {
        const { host, problems, described } = await open()
        assert.deepEqual(problems, [])
        assert.deepEqual(host.labels().filter((label) => label.startsWith("birds.")),
            ["birds.apiKey", "birds.enabled", "birds.feeder", "birds.nests", "birds.size", "birds.wings"])
        assert.equal(described("birds.enabled"), "true · Switches the birds plugin on.")
        assert.equal(described("birds.size"), "3")
        assert.ok(host.labels().includes("quickOpen.defaultPicker"))
    })

    it("puts the settings that settings.json sets first, and says so", async () => {
        const { host, described } = await open({ "birds.wings": { left: 1, right: 2 }, "birds.size": 5 })
        assert.deepEqual(host.labels().slice(0, 3), ["birds.size", "birds.wings", "birds.apiKey"])
        assert.equal(described("birds.size"), "5 · modified")
        assert.equal(described("birds.wings"), "2 keys · modified · Both of them.")
    })

    it("lists the settings of a plugin that is off", async () => {
        const { host } = await open({ "birds.enabled": false })
        assert.equal(host.view.rows[0].description, "false · modified · Switches the birds plugin on.")
        assert.ok(host.labels().includes("birds.feeder"))
    })

    it("shows the choices of an enum, unless they are too long for the row", async () => {
        const many = Array.from({ length: 12 }, (_, index) => `branch number ${index}`)
        const trees = () => ({ name: "trees", configuration: { branch: { type: "string", default: many[0], enum: many, description: "Where to sit." } } })
        const { described } = await open({}, { plugins: [birds, trees] })
        assert.equal(described("birds.feeder"), '"oak" · one of "oak", "elm" · Which tree holds the seeds.')
        assert.equal(described("trees.branch"), '"branch number 0" · Where to sit.')
    })

    it("shows a list and an object by their size, and cuts a long text", () => {
        const { short } = plugin("settings")
        assert.deepEqual([[], ["a"], ["a", "b"], {}, { a: 1 }].map(short), ["0 items", "1 item", "2 items", "0 keys", "1 key"])
        assert.deepEqual([false, 0, "", undefined].map(short), ["false", "0", '""', "not set"])
        assert.equal(short("a".repeat(40)), `"${"a".repeat(40)}"`)
        assert.equal(short("a".repeat(41)), `"${"a".repeat(40)}…"`)
        assert.equal(short("🐦".repeat(41)), `"${"🐦".repeat(40)}…"`)
    })

    it("does not show a value whose key looks like a secret", async () => {
        const names = ["apiKey", "api_key", "accessToken", "password", "clientSecret"]
        const vault = () => ({ name: "vault", configuration: Object.fromEntries(names.map((name) => [name, { type: "string", default: "" }])) })
        const { host, described } = await open(Object.fromEntries(names.map((name) => [`vault.${name}`, "hunter2"])), { plugins: [vault] })
        for (const name of names) assert.equal(described(`vault.${name}`), "hidden · modified", name)
        assert.ok(!JSON.stringify(host.view).includes("hunter2"))
    })

    it("finds a setting by its plugin's name and by words of its description", async () => {
        const { host } = await open()
        await host.type("settings birds")
        assert.equal(host.labels().filter((label) => label.startsWith("birds.")).length, 6)
        for (const text of ["seeds", "tree holds", "birds seeds"]) {
            await host.type(`settings ${text}`)
            // Matching is fuzzy, so weaker matches may follow.
            assert.equal(host.labels()[0], "birds.feeder", text)
        }
    })

    it("opens settings.json on a pick", async () => {
        const { host, opened } = await open()
        await host.pick("birds.size")
        assert.deepEqual(opened, [["/cl/settings.json", { text: true }]])
        assert.equal(host.visible, false)
    })

    it("has one action, which copies the setting as JSON for settings.json", async () => {
        const { host, kernel, copied, opened } = await open({ "birds.nests": ["a \"b\"", 2] })
        host.highlight("birds.nests")
        kernel.press("cmd+k")
        await tick()
        assert.deepEqual(host.labels(), ["Copy Setting"])
        await host.pick("Copy Setting")
        assert.deepEqual(copied, ['"birds.nests": ["a \\"b\\"",2]'])
        assert.deepEqual(host.alerts, ["Copied birds.nests"])
        assert.deepEqual(opened, [])
    })

    it("copies a setting named by its key, and says when there is none", async () => {
        const { host, kernel, copied } = await open()
        await kernel.executeCommand("settings.copy", { setting: "birds.feeder" })
        await kernel.executeCommand("settings.copy", { setting: "birds.none" })
        assert.deepEqual(copied, ['"birds.feeder": "oak"'])
        assert.deepEqual(host.alerts, ["Copied birds.feeder", 'There is no setting "birds.none"'])
    })

    it("opens the picker with Open Settings, from the palette", async () => {
        const { host } = await open({}, { query: ">open settings" })
        await host.pick("Preferences: Open Settings")
        await tick()
        assert.equal(host.visible, true)
        assert.equal(host.view.query, "settings ")
        assert.ok(host.labels().includes("birds.size"))
    })

    it("adds no rows to the root", async () => {
        const { host } = await open({}, { query: "birds.size" })
        assert.ok(!host.labels().includes("birds.size"))
    })

    it("draws its rows and commands with symbols that have a codicon, and ships no keys", async () => {
        const { host, kernel } = await open()
        const { CODICONS } = plugin("codicons")
        const commands = kernel.getCommands().filter((command) => command.id.startsWith("settings."))
        assert.equal(commands.length, 2)
        for (const { icon } of [...host.view.rows, ...commands]) assert.ok(CODICONS[icon.symbol], icon.symbol)
        assert.equal(plugin("settings")({}).keybindings, undefined)
    })
})
