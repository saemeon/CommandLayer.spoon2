"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick } = require("./fakehost.js")
const { prefixed: plugin } = require("./prefixed.js")

const space = (id, number, screenId, more = {}) => ({
    id, number, fullscreen: number === null, screen: "Display", screenId, current: false, focused: false, windows: [], ...more,
})
// Two screens of the same name, so only the id tells them apart.
const SPACES = [
    space(11, 1, 1, { windows: [71, 72, 73, 99] }), space(12, 2, 1, { current: true, focused: true }), space(13, null, 1, { windows: [74] }),
    space(21, 3, 2, { current: true }),
]
const WINDOWS = [[71, "Mail"], [72, "Mail"], [73, "Notes"], [74, "Safari"]].map(([id, app]) => ({ id, app }))

function launcher({ list = SPACES, keybindings, refuse } = {}) {
    const calls = []
    const does = (name) => async (id) => { calls.push(id === undefined ? name : [name, id]); if (refuse) throw new Error(refuse) }
    const made = setup([plugin("workbench"), plugin("spaces")], {
        keybindings: keybindings && JSON.stringify(keybindings),
        services: {
            windows: { list: () => WINDOWS },
            spaces: { list: () => list, goTo: does("goTo"), remove: does("remove"), add: does("add"), missionControl: does("missionControl"), appExpose: does("appExpose"), showDesktop: does("showDesktop") },
        },
    })
    const alerts = []
    made.host.alert = (text) => alerts.push(text)
    const run = async (id, args) => { await made.kernel.executeCommand(id, args); await tick() }
    return Object.assign(made, { calls, alerts, run, open: async () => { made.kernel.enter({ query: "spaces " }); await tick(); await tick() } })
}

describe("spaces", () => {
    it("lists every desktop and fullscreen app with its apps and screen", async () => {
        const made = launcher()
        assert.deepEqual(made.problems, [])
        await made.open()
        assert.deepEqual(made.host.view.rows.map((row) => [row.label, row.description]), [
            ["Desktop 1", "Mail, Notes · Display"],
            ["Desktop 2", "Display · you are here"],
            ["Safari", "fullscreen · Display"],
            ["Desktop 3", "Display · shown"],
        ])
    })

    it("goes to the one picked", async () => {
        const made = launcher()
        await made.open()
        await made.host.pick("Safari")
        await tick()
        assert.deepEqual(made.calls, [["goTo", 13]])
    })

    it("goes to a desktop by its number, as from a key", async () => {
        const made = launcher()
        await made.run("spaces.goTo", { space: 3 })
        await made.run("spaces.goTo", { space: 9 })
        assert.deepEqual(made.calls, [["goTo", 21]])
        assert.deepEqual(made.alerts, ["There is no Desktop 9"])
    })

    it("steps along the same screen only, and round its end", async () => {
        const made = launcher()
        await made.run("spaces.next")
        await made.run("spaces.previous")
        assert.deepEqual(made.calls, [["goTo", 13], ["goTo", 11]])
        const last = launcher({ list: [space(1, 1, 1), space(2, 2, 1, { focused: true })] })
        await last.run("spaces.next")
        assert.deepEqual(last.calls, [["goTo", 1]])
        const first = launcher({ list: [space(1, 1, 1, { focused: true }), space(2, 2, 1)] })
        await first.run("spaces.previous")
        assert.deepEqual(first.calls, [["goTo", 2]])
        const alone = launcher({ list: [space(1, 1, 1, { focused: true }), space(2, 2, 2)] })
        await alone.run("spaces.next")
        assert.deepEqual([alone.calls, alone.alerts], [[], ["This screen has only one desktop"]])
    })

    it("offers only desktops to remove, and says why one stays", async () => {
        const made = launcher({ refuse: "it is the only desktop" })
        // It asks which one, so it ends only with the pick.
        made.run("spaces.remove")
        await tick()
        await tick()
        assert.deepEqual(made.host.labels(), ["Desktop 1", "Desktop 2", "Desktop 3"])
        await made.host.pick("Desktop 1")
        await tick()
        assert.deepEqual(made.calls, [["remove", 11]])
        assert.deepEqual(made.alerts, ["Could not remove Desktop 1: it is the only desktop"])
    })

    it("adds a desktop and runs Mission Control's other actions", async () => {
        const made = launcher()
        for (const id of ["add", "missionControl", "appExpose", "showDesktop"]) await made.run(`spaces.${id}`)
        assert.deepEqual(made.calls, ["add", "missionControl", "appExpose", "showDesktop"])
    })

    it("says so when macOS lists nothing", async () => {
        const made = launcher({ list: [] })
        await made.open()
        assert.match(made.host.view.rows.map((row) => row.label).join() || made.host.view.empty || "", /No desktops/)
    })
})
