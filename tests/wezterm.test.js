"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")

const WEZTERM = "com.github.wez.wezterm"
const BREW = "/opt/homebrew/bin/wezterm"
const IN_APP = "/Applications/WezTerm.app/Contents/MacOS/wezterm"
const LIST = ["cli", "--no-auto-start", "list", "--format", "json"]

// The fields of a pane as wezterm 20240203-110809-5046fc22 prints them.
const pane = (id, title, cwd) => ({
    window_id: 0, tab_id: 0, pane_id: id, workspace: "default",
    size: { rows: 24, cols: 80, pixel_width: 640, pixel_height: 384, dpi: 0 },
    title, cwd, cursor_x: 42, cursor_y: 0, cursor_shape: "Default", cursor_visibility: "Visible",
    left_col: 0, top_row: 0, tab_title: "", window_title: "", is_active: true, is_zoomed: false, tty_name: "/dev/ttys003",
})
const PANES = [pane(0, "zsh", "file:///Users/me/Git/my%20repo"), pane(4, "vim notes", "file://mac.local/etc")]

function launcher({ running = [WEZTERM], installed = [BREW] } = {}) {
    const state = { running, installed, focused: [], list: { stdout: JSON.stringify(PANES) }, activate: {} }
    const made = setup([plugin("workbench"), plugin("wezterm")], {
        services: {
            home: "/Users/me",
            applications: { running: () => state.running.map((id) => ({ id })), launchOrFocus: (id) => { state.focused.push(id) } },
            fs: { exists: (path) => state.installed.includes(path) },
        },
    })
    made.host.answers = (command, args) => args.includes("list") ? state.list : state.activate
    const paneLabels = () => made.host.view.rows.filter((row) => row.kind === "weztermPane").map((row) => row.label)
    return Object.assign(made, { state, paneLabels })
}

// Opens the launcher and lets the panes that are read behind it land.
async function open(made, query) {
    made.kernel.enter({ query })
    for (let i = 0; i < 4; i++) await tick()
}

describe("wezterm", () => {
    it("reads the panes: number, title and folder", () => {
        const { parsePanes } = plugin("wezterm")
        assert.deepEqual(parsePanes(JSON.stringify([...PANES, pane(5, "", "file:///odd%zz"), { title: "no number" }, null])), [
            { pane: 0, title: "zsh", folder: "/Users/me/Git/my repo", terminal: "/dev/ttys003" },
            { pane: 4, title: "vim notes", folder: "/etc", terminal: "/dev/ttys003" },
            { pane: 5, title: "WezTerm", folder: "/odd%zz", terminal: "/dev/ttys003" },
        ])
        assert.equal(parsePanes("not json"), null)
        assert.equal(parsePanes("{}"), null)
    })

    it("gives its rows at once while the first answer is pending", () => {
        const host = { home: "/Users/me", now: () => 0, fs: { exists: () => true }, applications: { running: () => [{ id: WEZTERM }] } }
        const declaration = plugin("wezterm")({ host, exec: () => new Promise(() => {}), invalidate: () => {} })
        assert.deepEqual(declaration.sources["wezterm.panes"].rows(), [])
    })

    it("opens without waiting, then shows each pane with its folder", async () => {
        const made = launcher()
        assert.deepEqual(made.problems, [])
        const answer = made.host.exec
        let release = () => {}
        made.host.exec = async (...call) => { await new Promise((resolve) => { release = () => resolve(undefined) }); return answer(...call) }
        await open(made)
        assert.equal(made.host.visible, true)
        assert.deepEqual(made.paneLabels(), [])
        release()
        for (let i = 0; i < 4; i++) await tick()
        assert.deepEqual(made.paneLabels(), ["zsh", "vim notes"])
        assert.deepEqual(made.host.view.rows.filter((row) => row.kind === "weztermPane").map((row) => row.description),
            ["WezTerm pane · ~/Git/my repo", "WezTerm pane · /etc"])
        assert.deepEqual(made.host.execs.map(({ command, args }) => [command, args]), [[BREW, LIST]])
    })

    it("focuses the picked pane and brings WezTerm to the front", async () => {
        const made = launcher({ installed: [IN_APP] })
        await open(made)
        await made.host.pick("vim notes")
        await tick()
        const { command, args } = made.host.execs.at(-1)
        assert.deepEqual([command, args], [IN_APP, ["cli", "--no-auto-start", "activate-pane", "--pane-id", "4"]])
        assert.deepEqual(made.state.focused, [WEZTERM])
        assert.deepEqual(made.host.alerts, [])
    })

    it("focuses pane 0 by its number", async () => {
        const made = launcher()
        await made.kernel.executeCommand("wezterm.focusPane", { pane: 0 })
        assert.deepEqual(made.host.execs[0].args.slice(-2), ["--pane-id", "0"])
    })

    it("says so when the pane is gone, and leaves WezTerm where it is", async () => {
        const made = launcher()
        await open(made)
        made.state.activate = { code: 1, stderr: "pane 4 not found" }
        await made.host.pick("vim notes")
        await tick()
        assert.deepEqual(made.host.alerts, ["WezTerm: that pane is gone"])
        assert.deepEqual(made.state.focused, [])
    })

    it("starts no process, shows no row and no alert when WezTerm is not running or not installed", async () => {
        for (const options of [{ running: ["com.apple.Terminal"] }, { installed: [] }]) {
            const made = launcher(options)
            await open(made)
            assert.deepEqual([made.paneLabels(), made.host.execs, made.host.alerts], [[], [], []])
        }
    })

    it("drops the panes when WezTerm has quit", async () => {
        const made = launcher()
        await open(made)
        await made.host.escape()
        made.state.running = []
        await open(made)
        assert.deepEqual(made.paneLabels(), [])
        assert.equal(made.host.execs.length, 1)
        // A new WezTerm numbers its panes afresh, so the old ones are not shown until it answers.
        await made.host.escape()
        made.state.running = [WEZTERM]
        made.host.exec = () => new Promise(() => {})
        await open(made)
        assert.deepEqual(made.paneLabels(), [])
    })

    it("reads once for a title that changes on every read, and again three seconds later", async () => {
        const made = launcher()
        let reads = 0
        // It stops changing after five reads, so that a loop fails here and does not run for ever.
        made.host.answers = () => ({ stdout: JSON.stringify([pane(1, `spinner ${Math.min(++reads, 5)}`, "")]) })
        await open(made)
        for (let i = 0; i < 10; i++) await tick()
        assert.equal(reads, 1)
        await made.host.escape()
        made.host.time += 3000
        await open(made)
        assert.equal(reads, 2)
        assert.deepEqual(made.paneLabels(), ["spinner 2"])
    })

    it("keeps the panes of the last read when a read fails, without an alert", async () => {
        const made = launcher()
        await open(made)
        await made.host.escape()
        made.host.time += 3000
        made.state.list = { code: 1, stderr: "failed to connect" }
        await open(made)
        assert.equal(made.host.execs.length, 2)
        assert.deepEqual(made.paneLabels(), ["zsh", "vim notes"])
        assert.deepEqual(made.host.alerts, [])
    })

    it("focuses the pane of a terminal for another plugin, and answers whether there is one", async () => {
        const made = launcher()
        made.state.list = { stdout: JSON.stringify([pane(0, "zsh", ""), { ...pane(4, "zellij", ""), tty_name: "/dev/ttys008" }]) }
        assert.equal(await made.kernel.executeCommand("wezterm.focusTerminal", { terminals: ["/dev/ttys001", "/dev/ttys008"] }), true)
        assert.deepEqual(made.host.execs.at(-1).args.slice(-2), ["--pane-id", "4"])
        assert.deepEqual(made.state.focused, [WEZTERM])
        assert.equal(await made.kernel.executeCommand("wezterm.focusTerminal", { terminals: ["/dev/ttys001"] }), false)
        made.state.running = []
        assert.equal(await made.kernel.executeCommand("wezterm.focusTerminal", { terminals: ["/dev/ttys008"] }), false)
        assert.deepEqual([made.state.focused.length, made.host.alerts], [1, []])
    })
})
