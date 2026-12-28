"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")

const SOCKET = "/tmp/yabai_me.socket"
const QUERY = ["-m", "query", "--spaces"]
const space = (index, label, display, focus) => ({
    id: index + 100, uuid: "", index, label, type: "bsp", display, windows: [],
    "first-window": 0, "last-window": 0, "has-focus": focus, "is-visible": focus, "is-native-fullscreen": false,
})
const SPACES = [space(2, "mail", 1, true), space(1, "", 1, false), space(3, "", 2, false)]
const NO_ANSWER = { code: 1, stderr: "yabai-msg: failed to connect to socket..\n" }

function launcher({ socket = 50, query = { stdout: JSON.stringify(SPACES) } } = {}) {
    const state = { socket, query, focus: {} }
    const made = setup([plugin("workbench"), plugin("yabai")], {
        services: {
            env: (name) => name === "USER" ? "me" : undefined,
            fs: { modified: (path) => path === SOCKET ? state.socket : 0 },
        },
    })
    made.host.answers = (command, args) => args.includes("query") ? state.query : state.focus
    const spaceRows = () => made.host.view.rows.filter((row) => row.kind === "yabaiSpace")
    return Object.assign(made, { state, spaceRows, spaceLabels: () => spaceRows().map((row) => row.label) })
}

// Opens the launcher and lets the spaces that are read behind it land.
async function open(made) {
    made.kernel.enter()
    for (let i = 0; i < 4; i++) await tick()
}

async function reopen(made) {
    await made.host.escape()
    made.host.time += 3000
    await open(made)
}

describe("yabai", () => {
    it("reads the spaces in their order", () => {
        const { parseSpaces } = plugin("yabai")
        assert.deepEqual(parseSpaces(JSON.stringify([...SPACES, { label: "no index" }, null])), [
            { index: 1, label: "", display: 1, focused: false },
            { index: 2, label: "mail", display: 1, focused: true },
            { index: 3, label: "", display: 2, focused: false },
        ])
        assert.equal(parseSpaces("not json"), null)
        assert.equal(parseSpaces("{}"), null)
    })

    it("gives its rows at once while the first answer is pending", () => {
        const host = { now: () => 0, env: () => "me", fs: { modified: () => 50 } }
        const declaration = plugin("yabai")({ host, exec: () => new Promise(() => {}), invalidate: () => {} })
        assert.deepEqual(declaration.sources["yabai.spaces"].rows(), [])
    })

    it("opens without waiting, then shows each space with its display", async () => {
        const made = launcher()
        assert.deepEqual(made.problems, [])
        const answer = made.host.exec
        let release = () => {}
        made.host.exec = async (...call) => { await new Promise((resolve) => { release = () => resolve(undefined) }); return answer(...call) }
        await open(made)
        assert.equal(made.host.visible, true)
        assert.deepEqual(made.spaceLabels(), [])
        release()
        for (let i = 0; i < 4; i++) await tick()
        assert.deepEqual(made.spaceRows().map((row) => [row.label, row.description]), [
            ["Space 1", "yabai space · display 1"],
            ["Space 2: mail", "yabai space · display 1 · in front"],
            ["Space 3", "yabai space · display 2"],
        ])
        assert.deepEqual(made.host.execs.map(({ command, args }) => [command, args]), [["yabai", QUERY]])
    })

    it("focuses the picked space, and asks again which one is in front", async () => {
        const made = launcher()
        await open(made)
        await made.host.pick("Space 3")
        await tick()
        assert.deepEqual(made.host.execs.at(-1).args, ["-m", "space", "--focus", "3"])
        assert.deepEqual(made.host.alerts, [])
        await open(made)
        assert.deepEqual(made.host.execs.at(-1).args, QUERY)
        assert.equal(made.host.execs.length, 3)
    })

    it("focuses a space by the number or label a keybinding gives", async () => {
        const made = launcher()
        await made.kernel.executeCommand("yabai.focusSpace", { space: 2 })
        await made.kernel.executeCommand("yabai.focusSpace", { space: "mail" })
        assert.deepEqual(made.host.execs.map((call) => call.args.at(-1)), ["2", "mail"])
    })

    it("shows yabai's own words when it refuses, and says when it is not installed", async () => {
        const made = launcher()
        await open(made)
        made.state.focus = { code: 1, stderr: "cannot focus an already focused space.\nmore\n" }
        await made.host.pick("Space 2: mail")
        await tick()
        made.state.focus = { code: 127, stderr: "env: yabai: No such file or directory" }
        await made.kernel.executeCommand("yabai.focusSpace", { space: 2 })
        assert.deepEqual(made.host.alerts, ["yabai: cannot focus an already focused space.", "yabai is not installed"])
    })

    it("starts no process, shows no row and no alert without yabai's socket", async () => {
        const made = launcher({ socket: 0 })
        await open(made)
        assert.deepEqual([made.spaceLabels(), made.host.execs, made.host.alerts], [[], [], []])
    })

    it("asks once on a socket left behind by a yabai that ended or was removed, until yabai starts again", async () => {
        for (const query of [NO_ANSWER, { code: 127 }]) {
            const made = launcher({ query })
            await open(made)
            await reopen(made)
            await reopen(made)
            assert.equal(made.host.execs.length, 1)
            assert.deepEqual([made.spaceLabels(), made.host.alerts], [[], []])
            made.state.socket = 90
            made.state.query = { stdout: JSON.stringify(SPACES) }
            await reopen(made)
            assert.equal(made.spaceLabels().length, 3)
        }
    })

    it("drops the spaces when yabai has ended", async () => {
        const made = launcher()
        await open(made)
        made.state.query = NO_ANSWER
        await reopen(made)
        assert.deepEqual(made.spaceLabels(), [])
    })

    it("keeps the spaces when one query fails, and asks again at the next open", async () => {
        const made = launcher()
        await open(made)
        made.state.query = { code: 1, stderr: "could not retrieve spaces\n" }
        await reopen(made)
        assert.equal(made.spaceLabels().length, 3)
        await reopen(made)
        assert.equal(made.host.execs.length, 3)
    })

    it("reads once per open when every answer differs", async () => {
        const made = launcher()
        let reads = 0
        // It stops changing after five reads, so that a loop fails here and does not run for ever.
        made.host.answers = () => ({ stdout: JSON.stringify([space(1, `label ${Math.min(++reads, 5)}`, 1, true)]) })
        await open(made)
        for (let i = 0; i < 10; i++) await tick()
        assert.equal(reads, 1)
    })
})
