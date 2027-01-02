"use strict"

const assert = require("node:assert/strict")
const { describe, it } = require("node:test")
const { setup, tick, plugin } = require("./fakehost.js")

const wait = async (turns = 25) => { for (let turn = 0; turn < turns; turn++) await tick() }

describe("requires", () => {
    const VPN = { check: "vpn status", title: "VPN", command: "shell.run", args: { cmd: ["vpn", "up"], title: "VPN" } }
    const SERVER = { check: "ask server", title: "Server", hint: "look at the server" }

    // A lamp has a colour: a value that a condition names and a command sets. `answers: false` never tells it.
    function world({ keys = { vpnOn: VPN, serverOn: SERVER }, requires = { "films.watch": ["vpnOn", "serverOn"] }, up = [], lines = {}, answers = true, faulty = false, extra = [] } = {}) {
        const [on, ran, sent, timers] = [new Set(up), [], [], []]
        const light = { colour: "white" }
        const picks = []
        const films = (cl) => ({
            name: "films", picked: ({ command }) => { picks.push(command) },
            commands: [
                ...extra,
                { id: "films.watch", title: "Watch", category: "Films", run: async (values, ctx) => { ran.push("watch"); return cl.contextValue(ctx, "lampColour") } },
                { id: "films.lit", title: "Lit", requires: ["lampColour == 'red'"], run: () => { ran.push("lit") } },
                { id: "films.list", title: "List", run: () => { ran.push("list") } },
                { id: "films.tint", title: "Tint", confirm: async (values, ctx) => { await cl.contextValue(ctx, "lampColour"); return null }, run: (values, ctx) => cl.contextValue(ctx, "lampColour") },
                { id: "films.look", title: "Look", run: async (values, ctx) => [await cl.contextValue(ctx, "vpnOn"), await cl.contextValue(ctx, "serverOn")] },
            ],
        })
        const lamp = () => ({
            name: "lamp", context: { lampColour: { title: "Lamp", command: "lamp.set", get: () => answers ? Promise.resolve(light.colour) : new Promise(() => {}) } },
            commands: [{ id: "lamp.set", title: "Set", args: { value: { options: () => ["red", "blue"].map((value) => ({ label: value, value })) } }, run: ({ value }) => { sent.push(`lamp ${value}`); light.colour = value } }],
        })
        /** @type {any} */
        let made
        // What a plugin plans while it loads is not about time here.
        made = setup([plugin("workbench"), plugin("shell"), films, lamp, plugin("states")], {
            settings: JSON.stringify({ contextKeys: keys, ...Object.fromEntries(Object.entries(requires).map(([id, clauses]) => [`${id}.requires`, clauses])) }),
            services: { after: (seconds, fn) => { if (made) timers.push([made.host.time + seconds * 1000, fn]) } },
        })
        if (!faulty) assert.deepEqual(made.problems, [])
        const does = { "vpn status": () => on.has("VPN") ? 0 : 1, "vpn up": () => { on.add("VPN"); return 0 }, "ask server": () => on.has("VPN") && on.has("Server") ? 0 : 7, ...lines }
        made.host.answers = (program, args) => {
            const line = program === "/bin/sh" ? args[1] : [program, ...args].join(" ")
            if (!(line in does)) return null
            if (program !== "/bin/sh") sent.push(line)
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
        return Object.assign(made, { on, ran, sent, elapse, light, timers, picks })
    }

    // Runs a command and gives the time that it needs.
    async function run(made, id, seconds = 3) {
        const running = made.kernel.executeCommand(id)
        await wait()
        await made.elapse(seconds)
        return running
    }

    it("makes the conditions true in their order, and then runs the command", async () => {
        const made = world({ up: ["Server"] })
        const watched = made.kernel.executeCommand("films.watch")
        await wait()
        assert.deepEqual([made.sent, made.ran, made.host.alerts], [["vpn up"], [], ["Starting VPN…"]])
        await made.elapse(2)
        assert.deepEqual([await watched, made.ran], ["white", ["watch"]])
    })

    it("changes nothing that holds, and nothing for another command", async () => {
        const made = world({ up: ["VPN", "Server"] })
        await run(made, "films.watch")
        assert.deepEqual([made.sent, made.ran, made.host.alerts], [[], ["watch"], []])
        const other = world()
        await run(other, "films.list")
        assert.deepEqual([other.ran, other.host.execs], [["list"], []])
    })

    it("does not run the command when a condition cannot be met, and says why", async () => {
        const off = world({ up: ["VPN"] })
        await run(off, "films.watch")
        assert.deepEqual([off.ran, off.host.alerts], [[], ["This needs Server: look at the server"]])
        const failing = world({ lines: { "vpn up": () => ({ code: 1, stderr: "first\nno network\n" }) } })
        await run(failing, "films.watch")
        assert.deepEqual([failing.ran, failing.host.alerts.at(-1)], [[], "VPN: no network"])
        const slow = world({ lines: { "vpn up": () => 0 } })
        await run(slow, "films.watch", 32)
        assert.deepEqual([slow.ran, slow.host.alerts.at(-1)], [[], "This needs VPN"])
    })

    it("sets a value with the key's command, and the command sees the new one", async () => {
        const made = world({ requires: { "films.watch": ["lampColour == 'red'"], "lamp.set": ["lampColour == 'red'"] } })
        assert.equal(await run(made, "films.watch"), "red")
        assert.deepEqual([made.sent, made.host.alerts], [["lamp red"], ["Lamp: red…"]])
    })

    it("takes a key that does not answer for not met, also where the opposite is asked", async () => {
        for (const clause of ["!lampColour", "lampColour != 'red'"]) {
            const made = world({ answers: false, requires: { "films.watch": [clause] } })
            await run(made, "films.watch", 7)
            assert.deepEqual([made.ran, made.host.alerts], [[], [`This needs ${clause}`]])
        }
        const hanging = world({ requires: { "films.watch": ["vpnOn"] }, lines: { "vpn status": () => new Promise(() => {}) } })
        await run(hanging, "films.watch", 45)
        assert.deepEqual([hanging.ran, hanging.host.alerts.at(-1)], [[], "This needs VPN"])
    })

    it("does not take a check that was ended for false", async () => {
        const ended = () => new Promise((resolve) => { made.timers.push([made.host.time + 5000, () => resolve({ code: 15 })]) })
        const made = world({ requires: {}, lines: { "vpn status": ended } })
        assert.deepEqual(await run(made, "films.look", 7), [undefined, false])
    })

    it("forgets what the command read before the change", async () => {
        const made = world({ requires: { "films.tint": ["lampColour == 'red'"] } })
        assert.equal(await run(made, "films.tint"), "red")
    })

    it("does not let a late answer replace a newer one", async () => {
        let calls = 0
        /** @type {(value: string) => void} */
        let answerLate = () => {}
        const made = setup([plugin("workbench"), (cl) => ({
            name: "box", context: { lit: { get: () => calls++ ? Promise.resolve("red") : new Promise((resolve) => { answerLate = resolve }) } },
            commands: [{ id: "box.look", title: "Look", requires: ["lit == 'red'"], confirm: (values, ctx) => { cl.contextValue(ctx, "lit"); return null }, run: async (values, ctx) => {
                const first = await cl.contextValue(ctx, "lit")
                answerLate("white")
                await wait()
                return [first, await cl.contextValue(ctx, "lit")]
            } }],
        })], { settings: "{}", services: { after: () => {} } })
        assert.deepEqual(await made.kernel.executeCommand("box.look"), ["red", "red"])
    })

    it("only checks a condition that does not say what to set", async () => {
        const made = world({ requires: { "films.watch": ["lampColour != 'white'"], "films.list": ["lampColour != 'red'"] } })
        await run(made, "films.watch")
        await run(made, "films.list")
        assert.deepEqual([made.sent, made.ran, made.host.alerts], [[], ["list"], ["This needs lampColour != 'white'"]])
    })

    it("changes a key for one command after the other", async () => {
        const same = world({ requires: { "films.watch": ["vpnOn"], "films.list": ["vpnOn"] } })
        await Promise.all([run(same, "films.watch"), run(same, "films.list")])
        assert.deepEqual([same.sent, same.ran.sort()], [["vpn up"], ["list", "watch"]])
        const other = world({ requires: { "films.watch": ["lampColour == 'red'"], "films.list": ["lampColour == 'blue'"] } })
        await Promise.all([run(other, "films.watch", 5), run(other, "films.list", 5)])
        assert.deepEqual([other.sent, other.ran], [["lamp red", "lamp blue"], ["watch", "list"]])
    })

    // A share needs the VPN: its key names a command that has a condition itself.
    const SHARE = { check: "share status", title: "Share", command: "films.mount" }
    const mounting = { "share status": () => made.on.has("Share") ? 0 : 1 }
    let made = world({ requires: {} })
    const withShare = (options) => {
        const mount = { id: "films.mount", title: "Mount", run: () => { made.ran.push("mount"); if (options.boom) throw new Error("no such share"); made.on.add("Share") } }
        made = world({ keys: { vpnOn: VPN, shareOn: SHARE }, lines: { ...mounting, ...options.lines }, extra: [mount], ...options.world })
        return made
    }

    it("meets the conditions of the command that changes a key first", async () => {
        withShare({ world: { requires: { "films.watch": ["shareOn"], "films.mount": ["vpnOn"] } } })
        await run(made, "films.watch", 6)
        assert.deepEqual([made.sent, made.ran], [["vpn up"], ["mount", "watch"]])
        withShare({ world: { requires: { "films.watch": ["shareOn"], "films.mount": ["vpnOn"] } }, lines: { "vpn up": () => ({ code: 1, stdout: "To sign in, open x\n" }) } })
        await run(made, "films.watch", 6)
        assert.deepEqual([made.ran, made.host.alerts], [[], ["Starting Share…", "Starting VPN…", "Failed: VPN\nTo sign in, open x", "Share: VPN: To sign in, open x"]])
        withShare({ boom: true, world: { requires: { "films.watch": ["shareOn"] } } })
        await run(made, "films.watch", 6)
        assert.deepEqual(made.host.alerts, ["Starting Share…", "Share: no such share"])
    })

    it("ends when a key's command runs something that waits for the same key", async () => {
        const made = world({ keys: { vpnOn: { ...VPN, command: "runCommands", args: { commands: ["films.list", "shell.run"] } } }, requires: { "films.watch": ["vpnOn"], "films.list": ["vpnOn"] } })
        const watched = run(made, "films.watch", 40)
        await made.elapse(80)
        await watched
        assert.equal(made.host.alerts.filter((text) => text === "Starting VPN…").length, 1)
        assert.deepEqual(made.ran, [])
    })

    it("runs once when it is pressed again while it waits, and counts as used only once it runs", async () => {
        const made = world({ requires: { "films.watch": ["vpnOn"] } })
        for (let i = 0; i < 3; i++) { made.kernel.enter({ query: ">watch" }); await wait(); await made.host.pick("Films: Watch"); await wait() }
        assert.deepEqual([made.host.alerts, made.picks], [["Starting VPN…", "Watch is waiting already", "Watch is waiting already"], []])
        await made.elapse(3)
        assert.deepEqual([made.sent, made.ran, made.picks], [["vpn up"], ["watch"], ["films.watch"]])
    })

    it("looks at an earlier condition again after it waited for a later one", async () => {
        const made = world({ requires: { "films.watch": ["lampColour == 'red'", "vpnOn"] }, lines: { "vpn up": () => { made.light.colour = "blue"; made.on.add("VPN"); return 0 } } })
        await run(made, "films.watch", 6)
        assert.deepEqual([made.ran, made.host.alerts.at(-1)], [[], "This needs Lamp: red"])
    })

    it("does not run the command of a plugin that was unloaded meanwhile", async () => {
        const made = world({ requires: { "films.watch": ["vpnOn"] } })
        const watched = made.kernel.executeCommand("films.watch")
        await wait()
        made.kernel.stop()
        await made.elapse(35)
        await watched
        assert.deepEqual([made.ran, made.host.alerts], [[], ["Starting VPN…"]])
    })

    it("makes each part of && true, and takes == true for the key alone", async () => {
        const made = world({ requires: { "films.watch": ["vpnOn == true && lampColour == 'red'"] } })
        assert.equal(await run(made, "films.watch", 6), "red")
        assert.deepEqual(made.sent, ["vpn up", "lamp red"])
    })

    it("gives the hint only where it helps", async () => {
        const made = world({ up: ["VPN", "Server"], requires: { "films.watch": ["!serverOn"] } })
        await run(made, "films.watch")
        assert.deepEqual(made.host.alerts, ["This needs !serverOn"])
    })

    it("looks at an instant key each time the command runs", async () => {
        const there = new Set(["saw"])
        const ran = []
        const made = setup([plugin("workbench"), () => ({ name: "box", requires: ["sawThere"], context: { sawThere: { title: "Saw", instant: true, get: () => there.has("saw") } }, commands: [{ id: "box.cut", title: "Cut", run: () => { ran.push("cut") } }] })], { settings: "{}" })
        await made.kernel.executeCommand("box.cut")
        there.clear()
        await made.kernel.executeCommand("box.cut")
        assert.deepEqual([ran, made.host.alerts], [["cut"], ["This needs Saw"]])
    })

    it("shows the mistakes of a plugin's context keys", () => {
        const get = () => true
        const first = () => ({ name: "first", context: { shared: get } })
        const second = () => ({ name: "second", context: { shared: get, late: { instant: true, get: async () => true }, wordy: { get, hint: 5 }, empty: { title: "Empty" }, plain: { get, command: "second.go" }, ofRow: { item: true, get } },
            commands: [{ id: "second.go", title: "Go", run: () => {} }, { id: "second.set", title: "Set", requires: ["plain == 'red'", "ofRow"], run: () => {} }] })
        const { problems } = setup([plugin("workbench"), first, second], { settings: '{ "quickOpen.requires": ["shared"], "contextKeys": { "mine": { "check": "true" } } }', keybindings: '[{ "key": "ctrl+t", "command": "second.go", "when": "mine", "global": true }]' })
        const said = problems.map(({ message }) => message)
        const parts = ['"shared" already, of the plugin first', '"late" is instant', '"wordy": hint must be a string', '"empty": it has no function get', 'has no argument "value"', '"ofRow" is about a row', '"quickOpen.requires"', "a global key cannot wait"]
        for (const part of parts) assert.ok(said.some((each) => each.includes(part)), `${part} in ${said.join(" | ")}`)
        assert.equal(said.length, parts.length, said.join(" | "))
    })

    it("stops the commands that follow in runCommands", async () => {
        const made = world({ requires: { "films.watch": ["serverOn"] } })
        made.kernel.executeCommand("runCommands", { commands: ["films.watch", "films.list"] })
        await wait()
        assert.deepEqual([made.ran, made.host.alerts], [[], ["This needs Server: look at the server"]])
    })

    it("uses a context key of the settings in a when clause too", async () => {
        const made = world({ up: ["VPN"], requires: {} })
        assert.deepEqual(await made.kernel.executeCommand("films.look"), [true, false])
    })

    it("takes what the plugin declares, and the setting in its place", async () => {
        const made = world({ requires: {} })
        await run(made, "films.lit")
        assert.deepEqual([made.sent, made.ran], [["lamp red"], ["lit"]])
        const own = world({ requires: { "films.lit": [] } })
        await run(own, "films.lit")
        assert.deepEqual([own.sent, own.ran], [[], ["lit"]])
    })

    it("judges an instant key at once: for one command, before its questions, and for a call too", async () => {
        const ran = []
        const there = new Set()
        const box = (cl) => ({
            name: "box", context: { sawThere: { title: "Saw", instant: true, get: () => there.has("saw"), hint: "buy one" } },
            commands: [
                { id: "box.cut", title: "Cut", requires: ["sawThere"], args: { wood: { text: true } }, run: () => { ran.push("cut") } },
                { id: "box.look", title: "Look", run: () => { ran.push("look") } }, { id: "box.all", title: "All", run: () => cl.executeCommand("box.cut", { wood: "oak" }) },
            ],
            sources: { "box.rows": { mode: "list", pickers: ["box"], rows: () => ["box.cut", "box.look"].map((command) => ({ label: command, command })) } }, pickers: [{ name: "box" }],
        })
        const made = setup([plugin("workbench"), box], { settings: "{}" })
        assert.deepEqual(made.problems, [])
        made.kernel.enter({ picker: "box" })
        await wait()
        assert.deepEqual(made.host.view.rows.map((row) => [row.label, row.description]), [["box.look", undefined], ["box.cut", "Needs Saw"]])
        await made.host.pick("box.cut")
        await made.kernel.executeCommand("box.all")
        assert.deepEqual([ran, made.host.alerts], [[], ["This needs Saw: buy one", "This needs Saw: buy one"]])
        there.add("saw")
        await made.kernel.executeCommand("box.all")
        assert.deepEqual(ran, ["cut"])
    })

    it("tells the author of a plugin with the earlier form", () => {
        const made = setup([plugin("workbench"), () => ({ name: "old", requires: { name: "Tool", program: "tool" }, commands: [{ id: "old.go", title: "Go", run: () => {} }] })], { settings: "{}" })
        assert.deepEqual(made.problems.map(({ message }) => message.slice(0, 41)), ["requires: must be a list of conditions, s"])
    })

    it("offers the setting to an editor", () => {
        const { patternProperties } = world().kernel.settingsSchema()
        const [pattern] = Object.keys(patternProperties)
        assert.deepEqual([new RegExp(pattern).test("films.watch.requires"), new RegExp(pattern).test("films.watch")], [true, false])
    })

    it("shows the mistakes in the settings", () => {
        const made = world({ faulty: true, keys: { lampColour: SERVER, vpnOn: { ...VPN, command: "no.such" } }, requires: { "films.watch": ["nothing"], "films.none": [], "films.list": ["== 2"] } })
        const said = made.problems.map(({ message }) => message)
        for (const part of ['a context key "lampColour" already', 'vpnOn: there is no command "no.such"', 'films.watch.requires: there is no context key "nothing"', 'there is no command "films.none"', "films.list.requires"]) assert.ok(said.some((each) => each.includes(part)), `${part} in ${said.join(" | ")}`)
    })

    it("shows a wrong condition of a plugin", () => {
        const made = setup([plugin("workbench"), () => ({ name: "bad", commands: [{ id: "bad.run", title: "Run", requires: ["== 2"], run: () => {} }] })], { settings: "{}" })
        assert.deepEqual(made.problems.map(({ source, message }) => [source, message.startsWith("bad.run.requires: ")]), [["plugin bad", true]])
    })

    it("lists the states, and a pick changes one", async () => {
        const made = world({ up: ["Server"], requires: {} })
        const rows = () => Object.fromEntries(made.host.view.rows.map((row) => [row.label, row.description]))
        made.kernel.enter({ picker: "states" })
        await wait()
        assert.deepEqual(rows(), { VPN: "Off", Lamp: "white", Server: "Not ready" })
        await made.host.pick("VPN")
        await wait()
        assert.deepEqual([made.sent, rows().VPN], [["vpn up"], "Changing…"])
        await made.elapse(5)
        assert.deepEqual([rows().VPN, rows().Server], ["On", "Ready"])
        await made.host.pick("Lamp")
        await wait()
        assert.deepEqual(made.host.labels(), ["red", "blue"])
    })
})
