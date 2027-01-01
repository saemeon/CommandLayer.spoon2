"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick } = require("./fakehost.js")
const { prefixed: plugin } = require("./prefixed.js")

const OFFICE = "11111111-AAAA-4AAA-8AAA-111111111111"
const APP = "22222222-BBBB-4BBB-8BBB-222222222222"
const LAB = "33333333-CCCC-4CCC-8CCC-333333333333"
const NET = "44444444-DDDD-4DDD-8DDD-444444444444"
// The columns as scutil of macOS 27 prints them, with made names.
const line = (id, state, kind, name, type, star = "*") => `${star} (${state})${" ".repeat(15 - state.length)}${id} ${kind} "${name}"${" ".repeat(25)}[${type}]`
const print = (states) => [
    "Available network connection services in the current set (*=enabled):",
    line(OFFICE, states[OFFICE] ?? "Disconnected", "PPP --> L2TP      ", 'Office "East"', "PPP:L2TP"),
    line(APP, states[APP] ?? "Disconnected", "VPN (com.example.tunnel)", "Tunnel", "VPN:com.example.tunnel"),
    line(LAB, states[LAB] ?? "Disconnected", "IPSec", "Lab", "IPSec", " "),
    line(NET, states[NET] ?? "Connected", "VPN (io.tailscale.ipn.macsys)", "My Net", "VPN:io.tailscale.ipn.macsys"), "",
].join("\n")

const wait = async (times = 12) => { for (let i = 0; i < times; i++) await tick() }

// `after` gives the states that a connection has at each look once it was started or stopped.
function launcher({ states = {}, after = [], answer = {}, plugins = [], hasTailscale = true, list } = {}) {
    const now = { ...states }
    const sent = []
    const opened = []
    const left = [...after]
    let waited = 0
    const apps = () => ({ name: "apps", commands: [{ id: "apps.open", run: ({ app }) => { opened.push(app.id) } }] })
    const made = setup([plugin("workbench"), apps, ...plugins.map(plugin), plugin("vpn")], { services: {
        hasProgram: (name) => name !== "tailscale" || hasTailscale,
        after: (seconds, fn) => { waited += seconds; setImmediate(fn) },
    } })
    made.host.answers = (command, args) => {
        if (command !== "/usr/sbin/scutil") return { code: 1 }
        if (args[1] === "list") {
            if (sent.length && left.length) now[sent[0][1]] = left.shift()
            return list ?? { stdout: print(now) }
        }
        sent.push(args.slice(1))
        return answer
    }
    const open = async () => { made.kernel.hide(); made.kernel.enter({ query: "vpn " }); await wait() }
    return Object.assign(made, { sent, opened, open, waited: () => waited })
}

describe("vpn", () => {
    it("reads the connections, also with quotes in a name", () => {
        assert.deepEqual(plugin("vpn").parseConnections(print({ [OFFICE]: "Connecting" })), [
            { id: OFFICE, name: 'Office "East"', state: "Connecting", type: "L2TP", application: undefined, enabled: true },
            { id: APP, name: "Tunnel", state: "Disconnected", type: "VPN of an app", application: "com.example.tunnel", enabled: true },
            { id: LAB, name: "Lab", state: "Disconnected", type: "IPSec", application: undefined, enabled: false },
            { id: NET, name: "My Net", state: "Connected", type: "VPN of an app", application: "io.tailscale.ipn.macsys", enabled: true },
        ])
    })

    it("lists the connected ones first, and changes nothing by that", async () => {
        const made = launcher({ states: { [APP]: "Connected" } })
        assert.deepEqual(made.problems, [])
        await made.open()
        assert.deepEqual(made.host.view.rows.map(({ label, description, icon }) => [label, description, icon]), [
            ["My Net", "Connected · VPN of an app", { app: "io.tailscale.ipn.macsys" }],
            ["Tunnel", "Connected · VPN of an app", { app: "com.example.tunnel" }],
            ["Lab", "Not connected · IPSec · off in System Settings > VPN", { symbol: "network" }],
            ['Office "East"', "Not connected · L2TP", { symbol: "network" }],
        ])
        assert.deepEqual(made.sent, [])
    })

    it("leaves Tailscale to its own plugin, when that one can work", async () => {
        for (const [options, isShown] of [[{ plugins: ["tailscale"] }, false], [{ plugins: ["tailscale"], hasTailscale: false }, true], [{}, true]]) {
            const made = launcher(options)
            await made.open()
            assert.equal(made.host.labels().includes("My Net"), isShown)
        }
    })

    it("connects the one that is picked, and says so once it is connected", async () => {
        const made = launcher({ after: ["Disconnected", "Connecting", "Connecting", "Connected"] })
        await made.open()
        await made.host.pick("Tunnel")
        await wait(40)
        assert.deepEqual(made.sent, [["start", APP]])
        assert.deepEqual(made.host.alerts, ["Connecting Tunnel…", "Tunnel is connected"])
        assert.equal(made.waited(), 2)
    })

    it("disconnects one that is connected", async () => {
        const made = launcher({ states: { [OFFICE]: "Connected" }, after: ["Disconnecting", "Disconnected"] })
        await made.kernel.executeCommand("vpn.toggle", { connection: OFFICE })
        assert.deepEqual(made.sent, [["stop", OFFICE]])
        assert.deepEqual(made.host.alerts, ['Disconnecting Office "East"…', 'Office "East" is disconnected'])
    })

    it("asks for nothing when it is so already, or when the connection is gone", async () => {
        const made = launcher({ states: { [APP]: "Connected" } })
        await made.kernel.executeCommand("vpn.connect", { connection: APP })
        await made.kernel.executeCommand("vpn.connect", { connection: "55555555-EEEE-4EEE-8EEE-555555555555" })
        assert.deepEqual([made.sent, made.host.alerts], [[], ["Tunnel is connected", "VPN: macOS has no such connection any more"]])
    })

    it("says what to do when it falls back while it connects", async () => {
        const made = launcher({ after: ["Connecting", "Disconnected"] })
        await made.kernel.executeCommand("vpn.connect", { connection: APP })
        assert.deepEqual(made.host.alerts.at(-1), "Tunnel did not connect. Do it in its app, which may have to allow it, or in System Settings > VPN.")
        assert.equal(made.waited(), 1)
    })

    it("gives up after five seconds when nothing happens, as with an app that refuses", async () => {
        const made = launcher()
        await made.kernel.executeCommand("vpn.connect", { connection: OFFICE })
        assert.deepEqual(made.host.alerts.at(-1), 'Office "East" did not connect. See System Settings > VPN.')
        assert.equal(made.waited(), 5)
    })

    it("says so when a connection comes back by itself", async () => {
        const made = launcher({ states: { [APP]: "Connected" }, after: ["Disconnecting", "Connecting"] })
        await made.kernel.executeCommand("vpn.disconnect", { connection: APP })
        assert.match(made.host.alerts.at(-1), /^Tunnel did not disconnect\. Do it in its app/)
    })

    it("tells the reason that scutil gives", async () => {
        const made = launcher({ answer: { code: 1, stdout: "No service\n" } })
        await made.kernel.executeCommand("vpn.connect", { connection: OFFICE })
        assert.deepEqual(made.host.alerts.at(-1), 'Office "East" did not connect (No service). See System Settings > VPN.')
        assert.ok(made.waited() <= 1, String(made.waited()))
    })

    it("does not wait for a scutil that never ends, and stops to look after half a minute", async () => {
        const made = launcher({ after: ["Connecting"] })
        const answer = made.host.exec
        made.host.exec = (command, args, options) => { const result = answer(command, args, options); return args[1] === "start" ? new Promise(() => {}) : result }
        await made.kernel.executeCommand("vpn.connect", { connection: OFFICE })
        assert.deepEqual(made.host.alerts.at(-1), 'Office "East" is still connecting. See System Settings > VPN.')
        assert.equal(made.waited(), 30)
    })

    it("offers what fits the connection, and its app", async () => {
        const made = launcher({ states: { [APP]: "Connected" } })
        const actions = async (label) => { await made.open(); made.host.highlight(label); made.kernel.press("cmd+k"); await wait(); return made.host.labels() }
        assert.deepEqual((await actions("Lab")).slice(0, 2), ["Connect or Disconnect…", "Connect…"])
        assert.ok(!made.host.labels().includes("Open Its App"))
        assert.deepEqual((await actions("Tunnel")).slice(0, 3), ["Connect or Disconnect…", "Disconnect…", "Open Its App"])
        await made.host.pick("Open Its App")
        await wait()
        assert.deepEqual(made.opened, ["com.example.tunnel"])
    })
})
