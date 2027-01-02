"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")

const WEZTERM = "/opt/homebrew/bin/wezterm"

function launcher({ settings, installed = [WEZTERM], running = [] } = {}) {
    const focused = []
    const made = setup([plugin("workbench"), plugin("terminal")], {
        settings,
        services: {
            home: "/Users/me",
            expand: (path) => path.replace(/^~/, "/Users/me"),
            env: (name) => name === "SHELL" ? "/bin/zsh" : undefined,
            fs: { exists: (path) => installed.includes(path) },
            applications: { running: () => running.map((id) => ({ id })), launchOrFocus: async (id) => { focused.push(id); return true } },
        },
    })
    const isCheck = (call) => call.args[0] === "-lc" && call.args[1].startsWith("command -v ")
    const calls = () => made.host.execs.filter((call) => !isCheck(call)).map((call) => [call.command, call.args])
    const checks = () => made.host.execs.filter(isCheck).map((call) => [call.command, call.args])
    return { ...made, focused, calls, checks }
}

describe("terminal", () => {
    it("quotes a word for the shell", () => {
        const { quote, commandLine } = plugin("terminal")
        assert.equal(quote("it's"), "'it'\\''s'")
        assert.equal(commandLine(["git", "commit", "-m", "a b"]), "'git' 'commit' '-m' 'a b'")
        assert.equal(commandLine("ls | wc -l"), "ls | wc -l")
    })

    it("escapes a backslash and a quote for AppleScript", () => {
        assert.equal(plugin("terminal").appleScriptString('a "b" \\ c'), '"a \\"b\\" \\\\ c"')
    })

    it("opens a folder in Terminal through open", async () => {
        const { kernel, calls } = launcher()
        await kernel.executeCommand("terminal.open", { target: "~/Git" })
        assert.deepEqual(calls(), [["/usr/bin/open", ["-a", "Terminal", "/Users/me/Git"]]])
    })

    it("opens the home folder when no folder is given", async () => {
        const { kernel, calls } = launcher()
        await kernel.executeCommand("terminal.open", {})
        assert.deepEqual(calls(), [["/usr/bin/open", ["-a", "Terminal", "/Users/me"]]])
    })

    it("types a command into Terminal with osascript", async () => {
        const { kernel, calls } = launcher()
        await kernel.executeCommand("terminal.run", { cmd: ["git", "pull"], target: "/r" })
        assert.deepEqual(calls(), [["/usr/bin/osascript", ["-e",
            'tell application "Terminal"\n  activate\n  do script "cd \'/r\' && \'git\' \'pull\'"\nend tell']]])
    })

    // In zsh ctrl+c and ctrl+u throw away the line so far with its quotes, and what follows runs.
    it("types nothing with a control character into Terminal, and gives it to another terminal as it is", async () => {
        for (const sign of ["\u0003", "\u0015", "\u001b", "\r", "\u007f", "\u0085"]) for (const args of [{ cmd: ["cat", `a${sign}date`], target: "/r" }, { cmd: "ls", target: `/r${sign}date` }]) {
            const { kernel, host, calls } = launcher()
            assert.deepEqual(await kernel.executeCommand("terminal.run", args), { code: 1 })
            assert.deepEqual(calls(), [])
            assert.match(host.alerts.at(-1), /control character/)
        }
        const other = launcher({ settings: '{ "terminal.application": "wezterm" }', running: ["com.github.wez.wezterm"] })
        await other.kernel.executeCommand("terminal.run", { cmd: ["cat", "a\u0003b"], target: "/r" })
        assert.equal(other.calls().length, 1)
        const several = launcher()
        await several.kernel.executeCommand("terminal.run", { cmd: "one\n\ttwo", target: "/r" })
        assert.equal(several.calls().length, 1)
    })

    it("says how to allow it when macOS refuses control of Terminal", async () => {
        const { kernel, host } = launcher()
        host.answers = () => ({ code: 1, stderr: "execution error: Not authorized to send Apple events to Terminal. (-1743)" })
        await kernel.executeCommand("terminal.run", { cmd: "ls", target: "/r" })
        await tick()
        assert.deepEqual([host.view.placeholder, host.labels()], ["macOS does not let Hammerspoon 2 control Terminal", ["Open Automation in System Settings"]])
        const opened = []
        host.permissions = { request: async (id) => { opened.push(id) } }
        await host.pick(0)
        assert.deepEqual(opened, ["automation"])
    })

    it("spawns in a running WezTerm and brings it to the front", async () => {
        const { kernel, calls, focused } = launcher({ settings: '{ "terminal.application": "wezterm" }', running: ["com.github.wez.wezterm"] })
        await kernel.executeCommand("terminal.open", { target: "/r", newWindow: true })
        assert.deepEqual(calls(), [[WEZTERM, ["cli", "spawn", "--new-window", "--cwd", "/r"]]])
        assert.deepEqual(focused, ["com.github.wez.wezterm"])
    })

    it("starts WezTerm through open when it is not running", async () => {
        const { kernel, calls, focused } = launcher({ settings: '{ "terminal.application": "wezterm" }' })
        await kernel.executeCommand("terminal.run", { cmd: ["git", "pull"], target: "/r" })
        assert.deepEqual(calls(), [["/usr/bin/open", ["-na", "WezTerm", "--args", "start", "--cwd", "/r",
            "--", "/bin/zsh", "-lc", "'git' 'pull'\nexec '/bin/zsh' -l"]]])
        assert.deepEqual(focused, [])
    })

    it("lets the window close when keepOpen is false", async () => {
        const { kernel, calls } = launcher({ settings: '{ "terminal.application": "wezterm" }', running: ["com.github.wez.wezterm"] })
        await kernel.executeCommand("terminal.run", { cmd: "lazygit", target: "/r", keepOpen: false })
        assert.deepEqual(calls(), [[WEZTERM, ["cli", "spawn", "--cwd", "/r", "--", "/bin/zsh", "-lc", "lazygit"]]])
    })

    it("asks the login shell for the program of a list, and runs it when it is there", async () => {
        const { kernel, host, calls, checks } = launcher()
        await kernel.executeCommand("terminal.run", { cmd: ["lazy git", "-p"], target: "/r" })
        assert.deepEqual(checks(), [["/bin/zsh", ["-lc", "command -v 'lazy git'"]]])
        assert.equal(calls().length, 1)
        assert.deepEqual(host.alerts, [])
    })

    it("says so when the program is not installed, and opens no terminal", async () => {
        const { kernel, host, calls } = launcher()
        host.answers = (command) => command === "/bin/zsh" ? { code: 1, stdout: "", stderr: "" } : { code: 0, stdout: "", stderr: "" }
        await kernel.executeCommand("terminal.run", { cmd: ["lazygit"], target: "/r", title: "Open in lazygit" })
        assert.deepEqual(calls(), [])
        assert.deepEqual(host.alerts, ["lazygit is not installed"])
    })

    it("uses the shell the setting names for the check, and checks no text command", async () => {
        const { kernel, calls, checks } = launcher({ settings: '{ "terminal.shell": "/bin/bash" }' })
        await kernel.executeCommand("terminal.run", { cmd: ["ls"], target: "/r" })
        assert.deepEqual(checks(), [["/bin/bash", ["-lc", "command -v 'ls'"]]])
        await kernel.executeCommand("terminal.run", { cmd: "nosuch | wc -l", target: "/r" })
        assert.equal(checks().length, 1)
        assert.equal(calls().length, 2)
    })

    it("says so when the chosen terminal is not installed, and uses no other", async () => {
        const { kernel, host, calls } = launcher({ settings: '{ "terminal.application": "kitty" }' })
        await kernel.executeCommand("terminal.open", { target: "/r" })
        assert.deepEqual(calls(), [])
        assert.deepEqual(host.alerts, ["kitty is not installed"])
    })
})
