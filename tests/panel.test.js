"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")
const panel = require("../CommandLayer.spoon2/lib/panel.js")

// A plugin with every kind of item over plain variables.
function launcher(root = true) {
    const state = { on: false, speed: "slow", level: 3, sets: [] }
    const made = setup([plugin("workbench"), (cl) => {
        const parts = panel(cl, {
            name: "lamp", title: "Lamp", prefix: "lamp ", root,
            items: [
                panel.toggle({ id: "power", label: "Power", get: () => state.on, set: async (on) => { await tick(); state.on = on } }),
                panel.status({ label: "Bulb", get: () => state.on ? "warm" : "cold" }),
                panel.group("Fan", [
                    panel.choice({ id: "speed", label: "Speed", get: () => state.speed, set: (speed) => { state.speed = speed }, options: () => ["slow", "fast"] }),
                    panel.stepper({ id: "level", label: "Level", step: 2, min: 0, max: 6, get: () => state.level, set: (level) => { state.sets.push(level); state.level = level }, format: (level) => `${level} of 6` }),
                ]),
            ],
        })
        state.changed = parts.changed
        return { name: "lamp", commands: parts.commands, sources: parts.sources, pickers: parts.pickers }
    }])
    return Object.assign(made, { state })
}

const view = (host) => host.view.rows.map((row) => [row.label, row.description, row.enabled])
// A row by its label: the kernel orders rows by use, so a row's place changes after a pick.
const rowOf = (host, label) => view(host).find((row) => row[0] === label)

describe("panel", () => {
    it("shows each item with its value, a group's name before it", async () => {
        const { kernel, host, problems } = launcher()
        assert.deepEqual(problems, [])
        kernel.enter({ query: "lamp " })
        await tick()
        assert.deepEqual(view(host), [
            ["Power", "Off", true], ["Bulb", "cold", false], ["Speed", "Fan · slow", true],
            ["Level: Increase", "Fan · 3 of 6", true], ["Level: Decrease", "Fan · 3 of 6", true],
        ])
    })

    it("toggles, stays open and shows the new values", async () => {
        const { kernel, host, state } = launcher()
        kernel.enter({ query: "lamp " })
        await tick()
        await host.pick("Power")
        await tick()
        assert.equal(state.on, true)
        assert.equal(host.visible, true)
        assert.deepEqual([rowOf(host, "Power"), rowOf(host, "Bulb")], [["Power", "On", true], ["Bulb", "warm", false]])
        assert.equal(host.labels().length, 5)
        await host.pick("Power")
        await tick()
        assert.deepEqual(rowOf(host, "Power"), ["Power", "Off", true])
    })

    it("does nothing when a status row is picked", async () => {
        const { kernel, host, state } = launcher()
        kernel.enter({ query: "lamp " })
        await tick()
        await host.pick("Bulb")
        assert.equal(state.on, false)
        assert.equal(host.visible, true)
    })

    it("asks which value of a choice and comes back to the panel", async () => {
        const { kernel, host, state } = launcher()
        kernel.enter({ query: "lamp " })
        await tick()
        await host.pick("Speed")
        assert.deepEqual(host.labels(), ["slow", "fast"])
        await host.pick("fast")
        await tick()
        assert.equal(state.speed, "fast")
        assert.deepEqual(rowOf(host, "Speed"), ["Speed", "Fan · fast", true])
    })

    it("steps a number within its limits", async () => {
        const { kernel, host, state } = launcher()
        kernel.enter({ query: "lamp " })
        await tick()
        for (const label of ["Level: Increase", "Level: Increase", "Level: Increase", "Level: Decrease"]) {
            await host.pick(label)
            await tick()
        }
        assert.deepEqual(state.sets, [5, 6, 6, 4])
        assert.deepEqual(rowOf(host, "Level: Increase"), ["Level: Increase", "Fan · 4 of 6", true])
        for (let n = 0; n < 3; n++) await kernel.executeCommand("lamp.level.decrease")
        assert.deepEqual(state.sets.slice(4), [2, 0, 0])
    })

    it("changes state by command id, for a key", async () => {
        const { kernel, state } = launcher()
        await kernel.executeCommand("lamp.speed", { value: "fast" })
        await kernel.executeCommand("lamp.level.decrease")
        assert.equal(state.speed, "fast")
        assert.equal(state.level, 1)
    })

    it("redraws an open panel when the state changed from outside", async () => {
        const { kernel, host, state } = launcher()
        kernel.enter({ query: "lamp " })
        await tick()
        state.level = 0
        state.changed()
        await tick()
        assert.deepEqual(rowOf(host, "Level: Decrease"), ["Level: Decrease", "Fan · 0 of 6", true])
    })

    it("opens from a row in the root picker only when asked for", async () => {
        const first = launcher()
        first.kernel.enter()
        await tick()
        await first.host.type("lamp")
        await first.host.pick("Lamp")
        assert.equal(first.host.labels().includes("Power"), true)
        const second = launcher(false)
        second.kernel.enter()
        await tick()
        await second.host.type("lamp")
        assert.equal(second.host.labels().includes("Lamp"), false)
    })

    it("gives its rows their icon, their key and the presenter, in sub-panels too", async () => {
        const seen = []
        const tiles = { show(view) { seen.push(view) }, update(view) { seen.push(view) }, hide() {}, highlighted: () => 0 }
        const lamps = [{ id: "desk", key: "d" }, { id: "wall", key: "w" }]
        const { kernel } = setup([plugin("workbench"), (cl) => {
            const { commands, sources, pickers } = panel(cl, {
                name: "lamp", title: "Lamp", root: true, icon: { symbol: "lamp" }, presenter: "tiles",
                items: [
                    panel.stepper({ id: "level", label: "Level", get: () => 1, set: () => {}, icon: [{ symbol: "plus" }, { symbol: "minus" }], mnemonic: ["k", "j"] }),
                    panel.each({ id: "lamps", entries: () => lamps, label: (lamp) => lamp.id, mnemonic: (lamp) => lamp.key, items: [panel.status({ label: "Now", get: () => "on" })] }),
                    panel.action({ id: "off", label: "Off", run: () => {} }),
                ],
            })
            return { name: "lamp", commands, sources, pickers }
        }], { services: { presenters: { tiles } } })
        kernel.enter({ picker: "lamp" })
        await tick()
        assert.deepEqual(seen.at(-1).rows.map((row) => [row.label, row.icon?.symbol, row.mnemonic, row.repeat]), [
            ["Level: Increase", "plus", "k", true], ["Level: Decrease", "minus", "j", true],
            ["desk", undefined, "d", undefined], ["wall", undefined, "w", undefined], ["Off", undefined, undefined, undefined],
        ])
        tiles.onPick(2, [])
        await tick()
        assert.deepEqual(seen.at(-1).rows.map((row) => row.label), ["Now"])
        kernel.hide()
        await tick()
        kernel.enter()
        await tick()
        assert.deepEqual(kernel.isOpen(), true)
    })

    it("keeps its commands out of the palette", async () => {
        const { kernel, host } = launcher()
        kernel.enter({ query: ">" })
        await tick()
        assert.equal(host.labels().some((label) => label.startsWith("Lamp")), false)
    })

    it("refuses an item type it does not know", () => {
        assert.throws(() => panel({ invalidate() {} }, { name: "x", title: "X", items: [{ type: "dial", label: "D" }] }), /no item type "dial"/)
    })
})

// A made-up television: `send` changes the state after a moment, as a network call does.
function television() {
    const state = {
        on: false, volume: 10, input: "HDMI 1", muted: false, mode: "Cinema", brightness: 5, channels: ["One"],
        apps: [{ id: "films", name: "Films", running: false, pinned: false }, { id: "music", name: "Music", running: true, pinned: false }],
    }
    const device = {
        state, reads: 0, pending: [],
        read: async () => { device.reads++; await tick() },
        inputs: async () => { await tick(); return ["HDMI 1", "HDMI 2"] },
        send: (key, value) => new Promise((resolve) => { device.pending.push(() => { state[key] = value; resolve() }) }),
        land: async () => { for (const each of device.pending.splice(0)) each(); await tick() },
    }
    const timers = []
    const made = setup([plugin("workbench"), require("./fixtures/tv.js")(device)], { services: { after: (seconds, fn) => timers.push([seconds, fn]) } })
    return Object.assign(made, { device, state, timers })
}

describe("a live panel", () => {
    const labels = (host) => host.view.rows.map((row) => row.description ? `${row.label}: ${row.description}` : row.label)

    it("shows only the rows the state allows, in the order written, and stays open on a slow change", async () => {
        const { kernel, host, device, problems } = television()
        assert.deepEqual(problems, [])
        kernel.enter({ query: "tv " })
        await tick()
        assert.deepEqual(labels(host), ["Power: Off"])
        await host.pick("Power")
        // The television has not answered; the panel is open and takes keys.
        assert.equal(host.visible, true)
        assert.deepEqual(labels(host), ["Power: Off"])
        await device.land()
        assert.deepEqual(labels(host), [
            "Power: On", "Volume: Increase: 10", "Volume: Decrease: 10", "Input: HDMI 1", "Mute", "Picture: Cinema",
            "Films", "Music: Running", "Channel One",
        ])
    })

    it("keeps the highlight on a row pressed again and again", async () => {
        const { kernel, host, device, state } = television()
        state.on = true
        kernel.enter({ query: "tv " })
        await tick()
        for (let press = 0; press < 3; press++) {
            await host.pick("Volume: Increase")
            await device.land()
            assert.equal(host.view.rows[host.view.selected].label, "Volume: Increase")
        }
        assert.equal(state.volume, 13)
    })

    it("asks a choice whose options take time, and comes back to the new value", async () => {
        const { kernel, host, device, state } = television()
        state.on = true
        kernel.enter({ query: "tv " })
        await tick()
        await host.pick("Input")
        assert.deepEqual(host.labels(), ["Searching…"])
        await tick()
        assert.deepEqual(host.labels(), ["HDMI 1", "HDMI 2"])
        await host.pick("HDMI 2")
        await device.land()
        assert.equal(host.view.rows.find((row) => row.label === "Input").description, "HDMI 2")
    })

    it("steps into a panel of its own and shows its state on the row it came from", async () => {
        const { kernel, host, device, state } = television()
        state.on = true
        kernel.enter({ query: "tv " })
        await tick()
        await host.pick("Picture")
        assert.deepEqual(labels(host), ["Mode: Cinema", "Brightness: Increase: 5", "Brightness: Decrease: 5"])
        await host.pick("Mode")
        await host.pick("Game")
        await device.land()
        assert.equal(host.view.rows[0].description, "Game")
        await host.escape()
        assert.equal(host.view.rows.find((row) => row.label === "Picture").description, "Game")
        assert.equal(host.view.rows[host.view.selected].label, "Picture")
    })

    it("gives each entry of a list a panel of its own, and a list of actions one command", async () => {
        const { kernel, host, device, state } = television()
        state.on = true
        kernel.enter({ query: "tv " })
        await tick()
        await host.pick("Music")
        assert.deepEqual(labels(host), ["Open", "Pinned: Off"])
        await host.pick("Pinned")
        assert.equal(state.apps[1].pinned, true)
        assert.equal(state.apps[0].pinned, false)
        assert.deepEqual(labels(host), ["Open", "Pinned: On"])
        await host.pick("Open")
        await device.land()
        assert.equal(state.app, "music")
        await host.escape()
        state.channels.push("Two")
        await host.pick("Channel One")
        await device.land()
        assert.equal(state.channel, "One")
        assert.ok(host.labels().includes("Channel Two"))
        kernel.executeCommand("tv.channel", { entry: "Two" })
        await tick()
        await device.land()
        assert.equal(state.channel, "Two")
        // An entry that is gone runs nothing.
        const sent = device.pending.length
        await kernel.executeCommand("tv.channel", { entry: "Nine" })
        assert.equal(device.pending.length, sent)
    })

    it("reads the state when it opens and again while it is shown, never more than once a second", async () => {
        const { kernel, host, device, state, timers } = television()
        kernel.enter()
        await tick()
        assert.equal(device.reads, 0)
        assert.equal(host.view.rows.find((row) => row.label === "TV").description, "Off")
        await host.pick("TV")
        await tick()
        assert.equal(device.reads, 1)
        assert.deepEqual(timers.map((timer) => timer[0]), [5])
        // The state changes outside; the timer's draw shows it and reads again.
        state.on = true
        host.time += 5000
        timers.shift()[1]()
        await tick()
        assert.equal(host.view.rows[0].description, "On")
        assert.equal(device.reads, 2)
        await tick()
        assert.equal(timers.length, 1)
        // A pick straight after does not read a third time.
        await host.pick("Mute")
        await device.land()
        assert.equal(device.reads, 2)
        assert.equal(timers.length, 1)
        // A later pick reads again, and there is still one timer.
        host.time += 2000
        await host.pick("Mute")
        await device.land()
        await tick()
        assert.equal(device.reads, 3)
        assert.equal(timers.length, 1)
        kernel.hide()
        timers.shift()[1]()
        await tick()
        assert.equal(device.reads, 3)
        assert.equal(timers.length, 0)
    })

    it("does not read the state a second time while the first read is under way", async () => {
        const { kernel, device } = television()
        kernel.enter({ query: "tv " })
        kernel.invalidate("tv.panel")
        await tick()
        await tick()
        assert.equal(device.reads, 1)
    })
})

describe("a panel as a field of a plugin", () => {
    // Two lamps, described only with data and functions.
    function lamps(more = {}, item = {}) {
        const state = { Desk: { on: false, level: 50 }, Door: { on: true, level: 10 } }
        const asked = []
        const made = setup([plugin("workbench"), (cl) => ({
            name: "lamp",
            commands: [{ id: "lamp.dim", title: "Dim", run: () => { state.Desk.level = 1; cl.invalidate() } }],
            panel: {
                title: "Lamps", prefix: "lamp ", root: true, icon: { symbol: "lightbulb" },
                items: [{
                    type: "each", id: "one", entries: () => Object.keys(state), label: (name) => name, value: (name) => state[name].on ? "On" : "Off",
                    palette: { title: "Lamp", placeholder: "Which lamp", before: (name, id) => { asked.push([name, id]); return name !== "Door" } },
                    items: [
                        { type: "toggle", id: "power", label: "Power", icon: { symbol: "power" }, get: (name) => state[name].on, set: (on, name) => { state[name].on = on } },
                        { type: "stepper", id: "level", label: "Level", icon: [{ symbol: "plus" }, { symbol: "minus" }], step: 5, get: (name) => state[name].level, set: (level, name) => { state[name].level = level } },
                        { type: "action", id: "reset", label: "Reset", confirm: (name) => `Reset ${name}?`, run: (name) => { state[name].level = 0 } },
                    ],
                    ...item,
                }],
                ...more,
            },
        })])
        return Object.assign(made, { state, asked })
    }

    it("gives the lists and the commands, beside the plugin's own", async () => {
        const { kernel, host, problems, state } = lamps()
        assert.deepEqual(problems, [])
        kernel.enter({ query: "lamp " })
        await tick()
        assert.deepEqual(host.view.rows.map((row) => [row.label, row.description]), [["Desk", "Off"], ["Door", "On"]])
        await host.pick("Desk")
        await tick()
        await host.pick("Power")
        await tick()
        assert.equal(state.Desk.on, true)
        // `cl.invalidate()` draws every list of the plugin again, the one of an entry too.
        await kernel.executeCommand("lamp.dim")
        await tick()
        assert.equal(host.view.rows.find((row) => row.label === "Level: Increase").description, "1")
    })

    it("makes each row a command that asks which entry, with its icon", async () => {
        const { kernel, host, state, asked } = lamps()
        const command = (id) => kernel.getCommands().find((each) => each.id === id)
        assert.deepEqual(["lamp.power", "lamp.level.increase", "lamp.level.decrease"].map((id) => [command(id).palette, command(id).icon.symbol]), [[true, "power"], [true, "plus"], [true, "minus"]])
        kernel.executeCommand("lamp.level.increase")
        await tick()
        assert.deepEqual(host.view.rows.map((row) => [row.label, row.description]), [["Desk", "Off"], ["Door", "On"]])
        await host.pick("Desk")
        await tick()
        assert.equal(state.Desk.level, 55)
        // `before` said no.
        await kernel.executeCommand("lamp.level.increase", { entry: "Door" })
        assert.equal(state.Door.level, 10)
        assert.deepEqual(asked, [["Desk", "level.increase"], ["Door", "level.increase"]])
        await kernel.executeCommand("lamp.power", { entry: "Attic" })
        assert.deepEqual(host.alerts, ["That lamp is not there"])
    })

    it("asks before an item with confirm", async () => {
        const { kernel, host, state } = lamps()
        kernel.executeCommand("lamp.reset", { entry: "Desk" })
        await tick()
        assert.deepEqual(host.labels(), ["Yes", "No"])
        await host.pick("Yes")
        await tick()
        assert.equal(state.Desk.level, 0)
    })

    it("shows a mistake in it, and keeps the rest of the plugin", () => {
        const mistake = (more, item) => { const { problems, kernel } = lamps(more, item); return [problems.map(({ source, message }) => `${source}: ${message}`), kernel.getCommands().some(({ id }) => id === "lamp.dim")] }
        const items = (...given) => ({ items: given })
        assert.deepEqual(mistake({ colour: "red" }), [['plugin lamp: panel: there is no field "colour"'], true])
        assert.deepEqual(mistake(items({ type: "slider", id: "a" })), [['plugin lamp: panel: there is no item type "slider"'], true])
        assert.deepEqual(mistake(items({ type: "toggle", id: "a", label: "A", get: () => true })), [['plugin lamp: panel: the toggle "a" needs set'], true])
        assert.deepEqual(mistake(items({ type: "action", label: "A", run() {} })), [['plugin lamp: panel: the action "A" needs id'], true])
        assert.deepEqual(mistake({ items: undefined }), [["plugin lamp: panel: it has no items"], true])
        const { problems } = setup([() => ({ name: "lamp", panel: "lamps" })])
        assert.deepEqual(problems.map(({ message }) => message), ['"panel" must be an object'])
    })
})

describe("the rows of another plugin in a panel", () => {
    it("stand in their place, live, and steer the other plugin", async () => {
        const levels = { Kitchen: 30, Office: 10 }
        const other = () => ({ name: "speakers", panel: { title: "Speakers", items: [{
            type: "each", id: "louder", entries: () => Object.keys(levels), label: (name) => name, value: (name) => levels[name], run: (name) => { levels[name] += 5 },
        }] } })
        const home = () => ({ name: "house", panel: { title: "House", prefix: "house ", items: [
            { type: "status", label: "Lamp", get: () => "On" }, { type: "from", source: "speakers.panel" }, { type: "from", source: "missing.panel" }, { type: "status", label: "Door", get: () => "Shut" },
        ] } })
        const { kernel, host, problems } = setup([plugin("workbench"), home, other])
        const rows = () => host.view.rows.map((row) => [row.label, row.description])
        kernel.enter({ query: "house " })
        await tick()
        assert.deepEqual(rows(), [["Lamp", "On"], ["Kitchen", "30"], ["Office", "10"], ["Door", "Shut"]])
        await host.pick("Kitchen")
        await tick()
        assert.deepEqual([levels, rows()[1]], [{ Kitchen: 35, Office: 10 }, ["Kitchen", "35"]])
        // A source that is not there is told, and gives no rows.
        assert.deepEqual(problems.map(({ message }) => message), ['there is no source "missing.panel"'])
    })
})
