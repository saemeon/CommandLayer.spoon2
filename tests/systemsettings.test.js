"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick } = require("./fakehost.js")
const { prefixed: plugin } = require("./prefixed.js")

const SCHEME = "x-apple.systempreferences:"
const pane = (id, names) => ({ id, localisedName: null, displayName: null, bundleName: null, ...names })

// What the scan prints, by hand: the names Apple's bundles have, in the ways they have them.
const SOUND = pane("com.apple.Sound-Settings.extension", { localisedName: "Sound", displayName: "SoundSettings", bundleName: "SoundExtension" })
const BLUETOOTH = pane("com.apple.BluetoothSettings", { displayName: "Bluetooth", bundleName: "BluetoothSettings" })
const WIFI = pane("com.apple.wifi-settings-extension", { localisedName: "Wi\u2011Fi" })
const NEW = pane("com.apple.Brand-New.extension", { localisedName: "", displayName: "", bundleName: "Brand New" })
const SCAN = [SOUND, BLUETOOTH, { ...SOUND, localisedName: "Sound again" }, WIFI, NEW, pane("com.apple.Nameless"), pane(null, { displayName: "No Id" })]

function launcher() {
    const calls = []
    // Stands for plugins/system.js: no pane is opened, and a test sees which command ran.
    const system = () => ({
        name: "system",
        commands: ["system.open", "system.copy"].map((id) => ({ id, run: (args) => { calls.push([id, args]) } })),
    })
    const made = setup([plugin("workbench"), system, plugin("systemsettings")])
    made.scan = { stdout: JSON.stringify(SCAN) }
    made.host.answers = () => made.scan
    return Object.assign(made, { calls })
}

async function open({ kernel }, query = "systemsettings ") {
    kernel.enter({ query })
    await tick()
    await tick()
}

async function close({ kernel, host }) {
    while (kernel.isOpen()) await host.escape()
}

describe("systemsettings", () => {
    it("loads without problems, and every command with a title names an SF Symbol", () => {
        const { kernel, problems } = launcher()
        assert.deepEqual(problems, [])
        const commands = kernel.getCommands().filter((command) => command.id.startsWith("systemsettings."))
        assert.equal(commands.length, 2)
        for (const command of commands) assert.equal(typeof command.icon?.symbol, "string", command.id)
    })

    it("reads the scan: the localised name first, no pane twice, none without a name or an id, sorted", () => {
        assert.deepEqual(plugin("systemsettings").parsePanes(JSON.stringify(SCAN)), [
            { id: "com.apple.BluetoothSettings", name: "Bluetooth" },
            { id: "com.apple.Brand-New.extension", name: "Brand New" },
            { id: "com.apple.Sound-Settings.extension", name: "Sound" },
            { id: "com.apple.wifi-settings-extension", name: "Wi\u2011Fi" },
        ])
    })

    it("names a pane that has a build name only after its id", () => {
        const named = (id, displayName) => plugin("systemsettings").parsePanes(JSON.stringify([pane(id, { displayName })]))[0].name
        assert.equal(named("com.apple.Battery-Settings.extension", "PowerPreferences"), "Battery")
        assert.equal(named("com.apple.HeadphoneSettings", "HeadphoneSettingsExtension"), "Headphone")
        for (const name of ["AirDrop & Handoff", "VPN", "CarPlay", "Touch ID & Password"]) assert.equal(named("com.apple.Any-Settings.extension", name), name)
    })

    it("lists each pane with a label, its own URL and an icon, the gear for one it does not know", async () => {
        const made = launcher()
        await open(made)
        const { rows } = made.host.view
        assert.deepEqual(rows.map((row) => [row.label, row.icon]).sort(), [
            ["Bluetooth", { symbol: "wave.3.right" }],
            ["Brand New", { symbol: "gear" }],
            ["Sound", { symbol: "speaker.wave.2" }],
            ["Wi\u2011Fi", { symbol: "wifi" }],
        ])
        for (const { label } of rows) {
            await open(made)
            await made.host.pick(label)
        }
        const urls = made.calls.map(([, args]) => args.target)
        assert.equal(new Set(urls).size, 4)
        for (const url of urls) assert.ok(url.startsWith(`${SCHEME}com.apple.`), url)
    })

    it("finds a pane by a part of its name, and Wi-Fi by the hyphen on the keyboard", async () => {
        const made = launcher()
        await open(made)
        await made.host.type("systemsettings tooth")
        assert.deepEqual(made.host.labels(), ["Bluetooth"])
        await made.host.type("systemsettings wi-fi")
        assert.deepEqual(made.host.labels(), ["Wi\u2011Fi"])
    })

    it("opens the URL of a picked row in the root, through system.open", async () => {
        const made = launcher()
        await open(made, "")
        await made.host.type("sound")
        await made.host.pick("Sound")
        assert.deepEqual(made.calls, [["system.open", { target: `${SCHEME}com.apple.Sound-Settings.extension`, title: "Sound" }]])
        assert.equal(made.kernel.isOpen(), false)
    })

    it("copies the URL of a row through system.copy", async () => {
        const made = launcher()
        await open(made)
        made.host.highlight("Bluetooth")
        made.kernel.press("cmd+k")
        await tick()
        assert.deepEqual(made.host.labels(), ["Open Pane", "Copy URL", "Run without History"])
        await made.host.pick("Copy URL")
        assert.deepEqual(made.calls, [["system.copy", { text: `${SCHEME}com.apple.BluetoothSettings` }]])
    })

    it("scans once, and shows the rows at once on the next open", async () => {
        const made = launcher()
        await open(made)
        await close(made)
        made.kernel.enter({ query: "systemsettings " })
        // Two microtask turns: the launcher is drawn, and a scan, which needs a tick, has not answered.
        await Promise.resolve()
        await Promise.resolve()
        assert.equal(made.host.labels().length, 4)
        await tick()
        assert.equal(made.host.execs.length, 1)
    })

    it("logs a scan that fails or cannot be read, and scans again on the next open", async () => {
        const made = launcher()
        for (const scan of [{ code: 1, stderr: "no access" }, { stdout: "not JSON" }]) {
            made.scan = scan
            await open(made)
            assert.ok(made.host.view.rows.every((row) => !row.enabled), made.host.labels().join())
            await close(made)
        }
        assert.equal(made.host.logs.length, 2)
        assert.equal(made.host.logs[0], "error: systemsettings: scan: no access")
        made.scan = { stdout: JSON.stringify(SCAN) }
        await open(made)
        assert.equal(made.host.labels().length, 4)
    })

    it("says so when a key names no pane", async () => {
        const made = launcher()
        for (const id of ["systemsettings.openPane", "systemsettings.copyUrl"]) await made.kernel.executeCommand(id, { pane: "Sound" })
        assert.deepEqual(made.host.alerts, Array(2).fill("System Settings: there is no pane to use"))
        assert.deepEqual(made.calls, [])
    })
})
