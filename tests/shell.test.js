"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")
const { fill, shellQuote, appleScriptString } = require("../CommandLayer.spoon2/lib/fill.js")

// Context keys to fill from: one known at once, one that takes time, one item.
const world = () => ({
    name: "world",
    context: {
        appName: () => "Brave Browser",
        pageTitle: async () => { await tick(); return "It's \"here\"" },
        page: () => ({ url: "https://example.org/a b", title: "Example" }),
    },
})

function launcher(names, settings) {
    const made = setup([plugin("workbench"), world, ...names.map(plugin)], { settings, services: { expand: (path) => path.replace(/^~/, "/Users/me") } })
    made.host.answers = (command, args) => {
        const line = [command, ...args].join(" ")
        if (line.includes("fail")) return { code: 1, stderr: "boom" }
        if (line.includes("-1743")) return { code: 1, stderr: "execution error: Not authorised (-1743)" }
        if (command === "/usr/bin/osascript") return { stdout: "the answer\n" }
        return { stdout: line.includes("quiet") ? "" : "first\nlast line\n\n" }
    }
    return Object.assign(made, { ran: () => made.host.execs.map((call) => [call.command, ...call.args]) })
}

describe("fill", () => {
    it("fills keys and fields, waits for a value, and leaves nothing for a key with no value", async () => {
        const read = (key) => key === "slow" ? Promise.resolve("late") : { name: "n", page: { url: "u" } }[key]
        assert.equal(await fill("${name} ${page.url} ${slow} [${none}] [${page.none.deeper}]", read), "n u late [] []")
        assert.equal(await fill("no keys", () => { throw new Error("not read") }), "no keys")
        assert.equal(await fill("echo ${name} ${none}", read, shellQuote), "echo 'n' ''")
    })

    it("writes a value as one shell word and as an AppleScript string", () => {
        assert.equal(shellQuote("it's; rm -rf ~"), "'it'\\''s; rm -rf ~'")
        assert.equal(appleScriptString('say "hi" \\ there'), '"say \\"hi\\" \\\\ there"')
    })
})

describe("shell", () => {
    it("loads without problems", () => {
        assert.deepEqual(launcher(["shell"]).problems, [])
    })

    it("runs a list as it is, with no shell, and says the last line printed", async () => {
        const { kernel, host, ran } = launcher(["shell"])
        await kernel.executeCommand("shell.run", { cmd: ["say", "${appName}", "a b; c"], title: "Say" })
        assert.deepEqual(ran(), [["say", "Brave Browser", "a b; c"]])
        assert.deepEqual(host.alerts, ["Say: last line"])
    })

    it("runs a text through zsh, each key one quoted word, in the folder given", async () => {
        const { kernel, host, ran } = launcher(["shell"])
        await kernel.executeCommand("shell.run", { cmd: "open -a ${appName} ${page.url} && echo ${pageTitle}", cwd: "~/x" })
        assert.deepEqual(ran(), [["/bin/zsh", "-lc", "open -a 'Brave Browser' 'https://example.org/a b' && echo 'It'\\''s \"here\"'"]])
        assert.deepEqual(host.execs[0].options, { cwd: "/Users/me/x" })
        assert.deepEqual(host.alerts, ["last line"])
    })

    it("says nothing when nothing was printed, and one alert when it failed or there is no command", async () => {
        const { kernel, host, ran } = launcher(["shell"])
        await kernel.executeCommand("shell.run", { cmd: "quiet" })
        assert.deepEqual(host.alerts, [])
        await kernel.executeCommand("shell.run", { cmd: ["fail", "now"] })
        await kernel.executeCommand("shell.run", { cmd: "fail now", title: "Build" })
        await kernel.executeCommand("shell.run", { cmd: "  " })
        await kernel.executeCommand("shell.run", { cmd: [] })
        assert.deepEqual(host.alerts, ["Failed: fail", "Failed: Build", "Shell: there is no command to run", "Shell: there is no command to run"])
        assert.equal(ran().length, 3)
        assert.match(host.logs.join("\n"), /fail now: boom/)
    })

    it("offers the commands of the setting as rows, and shows a wrong entry as a problem once", async () => {
        const settings = JSON.stringify({ "shell.commands": [{ title: "Deploy", cmd: "make deploy", cwd: "~/site" }, { title: "Bad" }, { cmd: "x" }, { title: "List", cmd: ["ls", "-la"] }] })
        const { kernel, host, ran } = launcher(["shell"], settings)
        kernel.enter()
        await tick()
        assert.deepEqual(host.view.rows.filter((row) => row.description === "Shell command").map((row) => row.label).sort(), ["Deploy", "List"])
        await host.pick("Deploy")
        await tick()
        assert.deepEqual(ran(), [["/bin/zsh", "-lc", "make deploy"]])
        assert.deepEqual(host.execs[0].options, { cwd: "/Users/me/site" })
        assert.equal(host.alerts[0], "Deploy: last line")
        kernel.enter()
        await tick()
        assert.deepEqual(kernel.getProblems().map((entry) => entry.message), [
            "shell.commands, entry 2: needs a cmd", "shell.commands, entry 3: needs a title",
        ])
    })
})

describe("applescript", () => {
    it("loads without problems", () => {
        assert.deepEqual(launcher(["applescript"]).problems, [])
    })

    it("runs a script with osascript, each key an AppleScript string, and returns what it returned", async () => {
        const { kernel, host, ran } = launcher(["applescript"])
        const answer = await kernel.executeCommand("applescript.run", { script: "tell application ${appName} to set x to ${pageTitle}" })
        assert.deepEqual(ran(), [["/usr/bin/osascript", "-e", 'tell application "Brave Browser" to set x to "It\'s \\"here\\""']])
        assert.equal(answer, "the answer")
        assert.deepEqual(host.alerts, [])
    })

    it("says once when it failed, when macOS refused control, and when there is no script", async () => {
        const { kernel, host, ran } = launcher(["applescript"])
        assert.equal(await kernel.executeCommand("applescript.run", { script: "fail", title: "Tidy" }), undefined)
        await kernel.executeCommand("applescript.run", { script: "fail" })
        await kernel.executeCommand("applescript.run", { script: "error -1743" })
        await kernel.executeCommand("applescript.run", { script: " " })
        assert.deepEqual(host.alerts, [
            "Failed: Tidy", "Failed: AppleScript",
            "Allow Hammerspoon 2 to control the app: System Settings > Privacy & Security > Automation", "AppleScript: there is no script to run",
        ])
        assert.equal(ran().length, 3)
        assert.match(host.logs.join("\n"), /Tidy: boom/)
    })

    it("offers the scripts of the setting as rows, and shows a wrong entry as a problem once", async () => {
        const settings = JSON.stringify({ "applescript.scripts": [{ title: "Tidy", script: "tell application \"Finder\" to clean up" }, { title: "Empty", script: " " }] })
        const { kernel, host, ran } = launcher(["applescript"], settings)
        kernel.enter()
        await tick()
        assert.deepEqual(host.view.rows.filter((row) => row.description === "AppleScript").map((row) => row.label), ["Tidy"])
        await host.pick("Tidy")
        await tick()
        assert.deepEqual(ran(), [["/usr/bin/osascript", "-e", 'tell application "Finder" to clean up']])
        kernel.enter()
        await tick()
        assert.deepEqual(kernel.getProblems().map((entry) => entry.message), ["applescript.scripts, entry 2: needs a script"])
    })
})

describe("questions and output of a command", () => {
    const asked = async (made, cmd, output) => {
        const running = made.kernel.executeCommand("shell.run", { cmd, title: "Mine", output })
        for (let i = 0; i < 4; i++) await tick()
        return running
    }

    it("asks for a text and a choice, once each, and writes each answer as one word", async () => {
        const made = launcher(["shell"])
        const running = asked(made, "go ${input:Base branch} ${pick:one, two} ${input:Base branch} ${appName}")
        for (let i = 0; i < 4; i++) await tick()
        assert.equal(made.host.view.placeholder, "Base branch")
        await made.host.type("ma'in")
        await made.host.pick("ma'in")
        for (let i = 0; i < 4; i++) await tick()
        assert.deepEqual(made.host.labels(), ["one", "two"])
        await made.host.pick("two")
        await running
        assert.deepEqual(made.ran(), [["/bin/zsh", "-lc", "go 'ma'\\''in' 'two' 'ma'\\''in' 'Brave Browser'"]])
    })

    it("runs nothing when a question is left", async () => {
        const made = launcher(["shell"])
        const running = asked(made, "go ${input:Name}")
        for (let i = 0; i < 4; i++) await tick()
        await made.host.escape()
        assert.notEqual((await running).code, 0)
        assert.deepEqual(made.ran(), [])
    })

    it("shows all of the output in a window, as text", async () => {
        const made = launcher(["shell"])
        const pages = []
        made.kernel.use(() => ({ name: "webview", commands: [{ id: "webview.open", run: (args) => { pages.push(args) } }] }))
        made.kernel.start({})
        made.host.answers = () => ({ stdout: "\u001b[31m<b>one</b>\u001b[0m\ntwo & three\n" })
        await asked(made, "report", "window")
        assert.equal(pages[0].title, "Mine")
        assert.match(pages[0].html, /<pre>&lt;b&gt;one&lt;\/b&gt;\ntwo &amp; three<\/pre>$/)
    })
})
