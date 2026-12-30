"use strict"

const assert = require("node:assert/strict")
const { describe, it } = require("node:test")
const { setup, tick, plugin } = require("./fakehost.js")

const wait = async (turns = 25) => { for (let turn = 0; turn < turns; turn++) await tick() }

describe("requirements", () => {
    const VPN = { name: "VPN", check: "vpn status", start: "vpn up", stop: "vpn down" }
    const SERVER = { name: "Server", check: "ask server", requires: ["VPN"] }

    // `lines` has what each command line does: a code, or a function that gives one.
    function world({ list = [VPN, SERVER], requires = { "films.watch": ["Server"] }, up = [], lines = {}, drill = true, settings = {}, extra = [], faulty = false } = {}) {
        const [on, ran, sent, timers] = [new Set(up), [], [], []]
        const films = () => ({ name: "films", commands: [{ id: "films.watch", title: "Watch", run: () => { ran.push("watch"); return "seen" } }, { id: "films.list", title: "List", run: () => { ran.push("list") } }] })
        const tool = () => ({ name: "tool", displayName: "Tool", description: "", requires: { name: "drill", installed: () => drill, install: "buy one" }, commands: [] })
        const made = setup([plugin("workbench"), films, tool, plugin("requirements"), ...extra], {
            settings: JSON.stringify({ "quickOpen.requirements": list, "quickOpen.requires": requires, ...settings }),
            services: { after: (seconds, fn) => { timers.push([made.host.time + seconds * 1000, fn]) } },
        })
        if (!faulty) assert.deepEqual(made.problems, [])
        const does = { "vpn status": () => on.has("VPN") ? 0 : 1, "vpn up": () => { on.add("VPN"); return 0 }, "vpn down": () => { on.delete("VPN"); return 0 }, "ask server": () => on.has("VPN") && on.has("Server") ? 0 : 7, ...lines }
        made.host.answers = (program, args) => {
            if (program !== "/bin/sh") return null
            const line = args[1]
            if (!/status|ask/.test(line)) sent.push(line)
            const code = does[line]()
            return typeof code === "number" ? { code } : code
        }
        // Lets the time go on, a second at a time.
        const elapse = async (seconds) => {
            for (const end = made.host.time + seconds * 1000; made.host.time < end;) {
                made.host.time += 1000
                for (const timer of timers.filter(([due]) => due <= made.host.time)) { timers.splice(timers.indexOf(timer), 1); await timer[1](); await wait(8) }
            }
        }
        return Object.assign(made, { on, ran, sent, elapse })
    }

    it("starts what a command requires, in its order, and then runs it", async () => {
        const made = world({ up: ["Server"] })
        const watched = made.kernel.executeCommand("films.watch")
        await wait()
        assert.deepEqual([made.sent, made.ran, made.host.alerts], [["vpn up"], [], ["Starting VPN…"]])
        await made.elapse(2)
        assert.deepEqual([await watched, made.ran], ["seen", ["watch"]])
    })

    it("starts nothing that is ready, and nothing for another command", async () => {
        const made = world({ up: ["VPN", "Server"] })
        assert.equal(await made.kernel.executeCommand("films.watch"), "seen")
        assert.deepEqual([made.sent, made.host.alerts], [[], []])
        const other = world()
        await other.kernel.executeCommand("films.list")
        assert.deepEqual([other.ran, other.host.execs], [["list"], []])
    })

    it("holds the command back when one is not ready, and says why", async () => {
        const off = world({ up: ["VPN"] })
        assert.equal(await off.kernel.executeCommand("films.watch"), undefined)
        assert.deepEqual([off.ran, off.host.alerts], [[], ["This needs Server, which is not ready"]])
        const failing = world({ lines: { "vpn up": () => ({ code: 1, stderr: "first\nno network\n" }) } })
        failing.kernel.executeCommand("films.watch")
        await wait()
        await failing.elapse(2)
        assert.deepEqual([failing.ran, failing.host.alerts], [[], ["Starting VPN…", "VPN: no network"]])
        const slow = world({ lines: { "vpn up": () => 0 } })
        slow.kernel.executeCommand("films.watch")
        await wait()
        await slow.elapse(32)
        assert.deepEqual([slow.ran, slow.host.alerts], [[], ["Starting VPN…", "VPN was not ready within 30 seconds"]])
    })

    it("says so when a service is unknown or requires itself", async () => {
        for (const [list, said] of [[[], "There is no requirement “Server”"], [[{ ...SERVER, requires: ["Server"] }], "Server requires itself"]]) {
            const made = world({ list, faulty: true })
            await made.kernel.executeCommand("films.watch")
            assert.deepEqual([made.ran, made.host.alerts], [[], [said]])
        }
    })

    it("takes a program that a plugin requires for one that cannot be started", async () => {
        const requires = { "films.watch": ["drill"] }
        assert.equal(await world({ requires }).kernel.executeCommand("films.watch"), "seen")
        const made = world({ requires, drill: false })
        await made.kernel.executeCommand("films.watch")
        assert.deepEqual([made.ran, made.host.alerts], [[], ["This needs drill, which is not installed: buy one"]])
    })

    it("starts one once for two commands", async () => {
        const made = world({ up: ["Server"] })
        const both = Promise.all([made.kernel.executeCommand("films.watch"), made.kernel.executeCommand("films.watch")])
        await wait()
        await made.elapse(2)
        await both
        assert.deepEqual([made.sent, made.ran], [["vpn up"], ["watch", "watch"]])
    })

    it("stops the commands that follow in runCommands", async () => {
        const made = world({ requires: {} })
        made.kernel.executeCommand("runCommands", { commands: [{ command: "requirements.ensure", args: { name: "Server" } }, "films.list"] })
        await wait()
        await made.elapse(3)
        assert.deepEqual([made.ran, made.host.alerts.at(-1)], [[], "This needs Server, which is not ready"])
        const held = world({ list: [SERVER, { ...VPN, start: undefined }] })
        held.kernel.executeCommand("runCommands", { commands: ["films.watch", "films.list"] })
        await wait()
        assert.deepEqual([held.ran, held.host.alerts], [[], ["This needs VPN, which is not ready"]])
    })

    it("lists them with On and Off, and asks before it stops one", async () => {
        const made = world({ up: ["VPN"] })
        made.kernel.enter({ picker: "requirements" })
        await wait()
        assert.deepEqual(made.host.view.rows.map((row) => [row.label, row.description]), [["VPN", "Ready"], ["Server", "Not ready"], ["drill", "Installed"]])
        await made.host.pick("VPN")
        await wait()
        assert.deepEqual([made.sent, made.host.view.rows.map((row) => row.label)], [[], ["Yes", "No"]])
        await made.host.pick("Yes")
        await wait()
        assert.deepEqual(made.sent, ["vpn down"])
    })

    // A lamp with a colour: a value that a when clause reads and a command sets.
    const lamp = () => {
        const made = { colour: "white", set: [] }
        made.plugin = () => ({
            name: "lamp", context: { lampColour: async () => made.colour },
            commands: [{ id: "lamp.set", title: "Set", args: { colour: {} }, run: ({ colour }) => { made.set.push(colour); made.colour = colour } }],
        })
        return made
    }
    const CINEMA = { name: "Cinema", when: "lampColour == 'red'", command: "lamp.set", args: { colour: "red" } }

    it("sets a value with a command when its when clause does not hold", async () => {
        const light = lamp()
        const made = world({ list: [CINEMA], requires: { "films.watch": ["Cinema"], "lamp.set": ["Cinema"] }, extra: [light.plugin] })
        const watched = made.kernel.executeCommand("films.watch")
        await wait()
        await made.elapse(2)
        assert.deepEqual([await watched, light.set], ["seen", ["red"]])
        await made.kernel.executeCommand("films.watch")
        assert.deepEqual([light.set, made.ran], [["red"], ["watch", "watch"]])
    })

    it("asks first when it is told to", async () => {
        for (const [answer, set, ran] of [["Yes", ["red"], ["watch"]], ["No", [], []]]) {
            const light = lamp()
            const made = world({ list: [{ ...CINEMA, ask: true }], requires: { "films.watch": ["Cinema"] }, extra: [light.plugin] })
            made.kernel.executeCommand("films.watch")
            await wait()
            assert.deepEqual([made.host.view.placeholder ?? "", light.set], ["Cinema is not ready. Start it?", []])
            await made.host.pick(answer)
            await wait()
            await made.elapse(2)
            assert.deepEqual([light.set, made.ran], [set, ran])
        }
    })

    it("shows the mistakes in the settings", () => {
        const made = world({ faulty: true, list: [{ name: "A" }, { name: "B", when: "x", requires: ["C"] }, { name: "D", check: "ask", command: "no.such" }], requires: { "films.watch": ["E"] } })
        const said = made.problems.map(({ message }) => message)
        for (const part of ['A: needs a "check"', 'B: there is no requirement "C"', 'D: there is no command "no.such"', 'films.watch: there is no requirement "E"']) assert.ok(said.some((each) => each.includes(part)), `${part} in ${said.join(" | ")}`)
    })
})
