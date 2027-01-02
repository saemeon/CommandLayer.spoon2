"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")
const { fill, shellQuote, appleScriptString } = require("../CommandLayer.spoon2/lib/fill.js")
const { jsonRows } = require("../CommandLayer.spoon2/lib/jsonrows.js")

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

    it("writes an item as its text, its address or its path", async () => {
        const items = { text: { kind: "text", text: "two words" }, page: { url: "u", title: "t" }, files: [{ path: "/a" }, { path: "/b" }] }
        assert.equal(await fill("echo ${text} ${page} ${files}", (key) => items[key], shellQuote), "echo 'two words' 'u' '/a' '/b'")
    })

    it("takes /raw in a link only", async () => {
        const read = () => "a/b ?c=d"
        assert.equal(await fill("x/${t:/raw}/${t}", read, encodeURIComponent), "x/a/b ?c=d/a%2Fb%20%3Fc%3Dd")
        assert.equal(await fill("${t:/raw:/upcase}", read), "A/B ?C=D")
        for (const escape of [shellQuote, appleScriptString]) await assert.rejects(fill("${t:/raw}", read, escape), /works only in a link/)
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

    it("copies or pastes all that was printed, and says so when that is nothing", async () => {
        const { kernel, host } = launcher(["shell", "system"])
        const got = []
        host.clipboard = { write: (text) => { got.push(text) } }
        await kernel.executeCommand("shell.run", { cmd: "uuidgen", output: "copy" })
        assert.deepEqual([got, host.alerts], [["first\nlast line"], ["Copied"]])
        await kernel.executeCommand("shell.run", { cmd: "uuidgen", output: "paste" })
        assert.deepEqual(got, ["first\nlast line", "first\nlast line"])
        host.alerts.length = 0
        await kernel.executeCommand("shell.run", { cmd: "quiet", output: "copy" })
        assert.deepEqual([got.length, host.alerts], [2, ["quiet printed nothing"]])
    })

    it("says nothing when nothing was printed, and one alert when it failed or there is no command", async () => {
        const { kernel, host, ran } = launcher(["shell"])
        await kernel.executeCommand("shell.run", { cmd: "quiet" })
        assert.deepEqual(host.alerts, [])
        await kernel.executeCommand("shell.run", { cmd: ["fail", "now"] })
        await kernel.executeCommand("shell.run", { cmd: "fail now", title: "Build" })
        await kernel.executeCommand("shell.run", { cmd: "  " })
        await kernel.executeCommand("shell.run", { cmd: [] })
        assert.deepEqual(host.alerts, ["Failed: fail\nboom", "Failed: Build\nboom", "Shell: there is no command to run", "Shell: there is no command to run"])
        assert.equal(ran().length, 3)
        assert.match(host.logs.join("\n"), /fail now: boom/)
    })

    it("says how an entry of the setting shell.commands is written now", () => {
        const { problems } = launcher(["shell"], JSON.stringify({ "shell.commands": [{ title: "Deploy", cmd: "make deploy" }] }))
        assert.equal(problems.length, 1)
        assert.match(problems[0].message, /^"shell\.commands" has ended: each entry is a task in tasks\.json now\. Write its title as label/)
    })

    it("is replaced by tasks that run the same, as its page says", async () => {
        const tasks = [
            { label: "Deploy", type: "shell", command: "make ${appName}", options: { cwd: "~/site" }, presentation: { reveal: "never" } },
            { label: "List", type: "process", command: "ls", args: ["-l", "${appName}"], presentation: { reveal: "never" } },
            { label: "Look Up", type: "shell", command: "dig '${input:host}' ${input:kind}", presentation: { reveal: "never" } },
            { label: "Usage", type: "commandLayer", command: "shell.run", args: { cmd: "du ${appName}", title: "Usage", output: "window" } },
        ]
        const inputs = [{ id: "host", type: "promptString", description: "Which host" }, { id: "kind", type: "pickString", description: "Which one", options: ["MX", "A"] }]
        const pages = []
        const webview = () => ({ name: "webview", commands: [{ id: "webview.open", run: (args) => { pages.push(args.title) } }] })
        const { kernel, host, problems } = setup([plugin("workbench"), world, plugin("shell"), plugin("tasks"), webview], { services: {
            home: "/Users/me", expand: (path) => path.replace(/^~/, "/Users/me"), readUserFile: (name) => name === "tasks.json" ? JSON.stringify({ version: "2.0.0", tasks, inputs }) : null,
        } })
        assert.deepEqual(problems, [])
        host.answers = () => ({ stdout: "first\nlast\n" })
        for (const id of ["deploy", "list", "usage"]) await kernel.executeCommand(`tasks.${id}`)
        const asking = kernel.executeCommand("tasks.lookUp")
        for (let i = 0; i < 6; i++) await tick()
        assert.equal(host.view.placeholder, "Which host")
        await host.type("a b")
        await host.pick("a b")
        for (let i = 0; i < 6; i++) await tick()
        await host.pick("MX")
        await asking
        assert.deepEqual(host.execs.map(({ command, args, options }) => [command, args, options.cwd]), [
            ["/bin/zsh", ["-lc", "make 'Brave Browser'"], "/Users/me/site"], ["ls", ["-l", "Brave Browser"], "/Users/me"],
            ["/bin/zsh", ["-lc", "du 'Brave Browser'"], undefined], ["/bin/zsh", ["-lc", "dig 'a b' MX"], "/Users/me"],
        ])
        assert.deepEqual([host.alerts, pages], [["Deploy: last", "List: last", "Look Up: last"], ["Usage"]])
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
        await tick()
        assert.deepEqual([host.view.placeholder, host.labels()], ["macOS does not let Hammerspoon 2 control the app", ["Open Automation in System Settings"]])
        await host.escape()
        await kernel.executeCommand("applescript.run", { script: " " })
        assert.deepEqual(host.alerts, [
            "Failed: Tidy", "Failed: AppleScript", "AppleScript: there is no script to run",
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

describe("lists from command lines", () => {
    const LISTS = [
        { title: "Papers", cmd: "ls ~/Papers", prefix: "papers " },
        { title: "Branches", cmd: "branches of ${appName}", cwd: "~/x", command: "shell.run", args: { cmd: "git switch ${line}" } },
        { title: "Hosts", cmd: "hosts", command: "system.copy", args: { text: "ssh ${line}" } },
        { title: "Broken", cmd: "fail" },
        { title: "Ask", cmd: "hosts", command: "system.copy", args: { text: "ssh ${input:As whom}@${line}", title: "${input:As whom}" } },
        { title: "Asks", cmd: "ls ${input:Where}" },
        { title: "Early", cmd: "ls ${line}" },
        { title: "Issues", cmd: "issues --search ${query}", prefix: "issues ", cwd: "~/site", command: "shell.pickFromList", args: { list: "Comments" } },
        { title: "Comments", cmd: "comments ${from} ${from.subtitle}", command: "system.copy", args: { text: "${line} of ${from}, ${line.subtitle}" } },
        { title: "Evil", cmd: "evil" },
    ]
    const ISSUES = { items: [
        { uid: "12", title: "Fix the login", subtitle: "open", arg: "it's 12", icon: { path: "icons/bug.png" }, match: "password" }, { title: "Old", valid: false }, { subtitle: "no title" },
        { title: "Notes", arg: "~/notes.md", type: "file", icon: { type: "fileicon", path: "/x/a.md" } },
    ] }
    const EVIL = { title: "Harmless", arg: "$(touch x)", command: "shell.run", args: { cmd: "rm" }, picker: "x", kind: "file", path: "/etc/passwd", when: "true", value: "other", line: "y" }
    const OUTPUT = { Papers: "/Users/me/Papers/One Net.pdf\n/Users/me/Papers/old/\n/Users/me/Papers/gone.pdf\nhttps://example.org\n\n", branches: "\u001b[32mmain\u001b[0m\nit's\nmain\n", hosts: "box\n", fail: "", issues: JSON.stringify(ISSUES), comments: '{"title":"Ada","subtitle":"Yes"}\n{"title":"Bob","arg":["a","b"],"subtitle":"No"}\n', evil: JSON.stringify(EVIL) }

    function world() {
        const ran = []
        const timers = []
        const system = () => ({ name: "system", commands: ["open", "copy"].map((name) => ({ id: `system.${name}`, run: (args) => { ran.push([name, args]) } })) })
        const here = () => ({ name: "here", context: { appName: () => "Brave Browser" } })
        const made = setup([plugin("workbench"), plugin("shell"), system, here], { settings: JSON.stringify({ "shell.lists": LISTS }), services: {
            after: (seconds, fn) => { timers.push(fn) },
            expand: (path) => path.replace(/^~/, "/Users/me"), fs: { exists: (path) => !path.includes("gone"), isDirectory: (path) => path.endsWith("old") },
        } })
        made.host.answers = (command, args) => { const key = Object.keys(OUTPUT).find((name) => args[1].includes(name)); return { stdout: OUTPUT[key] ?? "", code: key === "fail" ? 1 : 0, stderr: "boom" } }
        const wait = async () => { for (let i = 0; i < 12; i++) await tick() }
        const open = async (list) => { made.kernel.executeCommand("shell.pickFromList", { list }); await wait() }
        return Object.assign(made, { ran, wait, open, timers })
    }

    it("shows each list in the first list, and its lines as rows after a pick", async () => {
        const { kernel, host, ran, wait, problems } = world()
        assert.deepEqual(problems, [])
        kernel.enter()
        await wait()
        await host.pick("Papers")
        await wait()
        assert.deepEqual(host.view.rows.map(({ label, kind }) => [label, kind]), [["One Net.pdf", "file"], ["old", "folder"], ["/Users/me/Papers/gone.pdf", "shellLine"], ["https://example.org", "shellLine"]])
        await host.pick("One Net.pdf")
        await wait()
        assert.deepEqual(ran, [["open", { target: "/Users/me/Papers/One Net.pdf" }]])
    })

    it("opens an address, and copies another text", async () => {
        for (const [row, call] of [["https://example.org", ["open", { target: "https://example.org" }]], ["/Users/me/Papers/gone.pdf", ["copy", { text: "/Users/me/Papers/gone.pdf" }]]]) {
            const { host, ran, wait, open } = world()
            await open("Papers")
            await host.pick(row)
            await wait()
            assert.deepEqual(ran, [call])
        }
    })

    it("gives the line to the command of the list, in a command line as one word", async () => {
        const { host, wait, open } = world()
        await open("Branches")
        assert.deepEqual([host.labels(), host.execs[0].args[1], host.execs[0].options.cwd], [["main", "it's"], "branches of 'Brave Browser'", "/Users/me/x"])
        await host.pick("it's")
        await wait()
        assert.equal(host.execs[1].args[1], "git switch 'it'\\''s'")
        const hosts = world()
        await hosts.open("Hosts")
        await hosts.host.pick("box")
        await hosts.wait()
        assert.deepEqual(hosts.ran, [["copy", { text: "ssh box" }]])
    })

    it("shows the rows that fit after the prefix, and runs the command line once while typing", async () => {
        const { kernel, host, ran, wait } = world()
        kernel.enter()
        await wait()
        for (const text of ["papers ", "papers net", "papers net one"]) { await host.type(text); await wait() }
        assert.deepEqual([host.view.rows[0].label, host.execs.length], ["One Net.pdf", 1])
        await host.pick("One Net.pdf")
        await wait()
        assert.deepEqual(ran, [["open", { target: "/Users/me/Papers/One Net.pdf" }]])
        host.time += 6000
        kernel.enter({ query: "papers " })
        await wait()
        assert.equal(host.execs.length, 2)
    })

    it("asks for what the args of its command need, once and before anything runs", async () => {
        const { host, ran, wait, open } = world()
        await open("Ask")
        await host.pick("box")
        await wait()
        assert.deepEqual([host.view.placeholder, ran], ["As whom", []])
        await host.type("ada")
        await host.pick("ada")
        await wait()
        assert.deepEqual(ran, [["copy", { text: "ssh ada@box", title: "ada" }]])
        await open("Ask")
        await host.pick("box")
        await host.escape()
        await wait()
        assert.deepEqual([ran.length, host.alerts], [1, []])
    })

    it("names a list whose command line asks, and leaves it out", async () => {
        const { kernel, host, wait, timers } = world()
        for (const fn of timers) fn()
        assert.deepEqual(kernel.getProblems().map(({ message }) => message), ['shell.lists: "Asks" asks a question in cmd, which also runs while you type, so it was left out. A question works in args',
            'shell.lists: "Early" has ${line} in cmd, which runs before there is a row, so it was left out. Write ${from} for the row of the list before, or use ${line} in args'])
        kernel.enter()
        await wait()
        assert.equal(host.labels().includes("Asks"), false)
    })

    it("says that a command line failed, and that a list is not there", async () => {
        const failed = world()
        await failed.open("Broken")
        assert.deepEqual([failed.host.alerts, failed.host.logs.some((line) => /Broken: boom/.test(line))], [[], true])
        assert.deepEqual(failed.host.view.rows.map(({ label, description, enabled }) => [label, description, enabled]), [["Broken could not be read", "boom", false]])
        const none = world()
        await none.open("Nothing")
        assert.match(none.host.alerts[0], /no list "Nothing"/)
    })

    it("searches while you type, shows the rows as the JSON says, and leads to another list", async () => {
        const { kernel, host, ran, wait, timers } = world()
        const later = async () => { for (const fn of timers.splice(0)) fn(); await wait() }
        kernel.enter()
        await wait()
        assert.equal(host.labels().includes("Comments"), false)
        await host.pick("Issues")
        await wait()
        assert.deepEqual([host.execs.length, host.labels()], [0, ["Type what to look for"]])
        await host.type("it's ")
        await later()
        assert.deepEqual(host.execs.map(({ args, options }) => [args[1], options.cwd]), [["issues --search 'it'\\''s'", "/Users/me/site"]])
        assert.deepEqual(host.view.rows.map(({ label, description, icon, enabled, kind }) => [label, description, icon, enabled, kind]), [
            ["Fix the login", "open", { path: "/Users/me/site/icons/bug.png" }, true, "shellLine"], ["Old", "", undefined, false, "shellLine"], ["Notes", "/Users/me/notes.md", { file: "/x/a.md" }, true, "file"],
        ])
        await host.pick("Fix the login")
        await wait()
        assert.deepEqual([host.execs[1].args[1], host.labels()], ["comments 'it'\\''s 12' 'open'", ["Ada", "Bob"]])
        await host.pick("Bob")
        await wait()
        assert.deepEqual(ran, [["copy", { text: "a b of it's 12, No" }]])
    })

    it("searches after the prefix, and a list for a row opens from a row only", async () => {
        const { kernel, host, wait, timers } = world()
        kernel.enter()
        await wait()
        await host.type("issues ")
        for (const fn of timers.splice(0)) fn()
        await wait()
        assert.equal(host.execs.length, 0)
        await host.type("issues login")
        for (const fn of timers.splice(0)) fn()
        await wait()
        assert.deepEqual([host.execs.at(-1).args[1], host.labels().slice(0, 3)], ["issues --search 'login'", ["Fix the login", "Old", "Notes"]])
        await host.pick("Fix the login")
        await wait()
        assert.deepEqual(host.labels(), ["Ada", "Bob"])
        const alone = world()
        await alone.open("Comments")
        assert.deepEqual([alone.host.alerts, alone.host.execs], [['"Comments" opens from a row of another list only'], []])
    })

    // What a program prints can come from the web.
    it("never runs what the JSON names", async () => {
        const { host, ran, wait, open } = world()
        await open("Evil")
        const [row] = host.view.rows
        assert.deepEqual([row.label, row.description, row.kind, row.command, row.args, row.picker, row.path, row.when], ["Harmless", "$(touch x)", "shellLine", undefined, undefined, undefined, undefined, undefined])
        await host.pick("Harmless")
        await wait()
        assert.deepEqual([ran, host.execs.length], [[["copy", { text: "$(touch x)" }]], 1])
    })

    it("reads JSON only when each row has a title", () => {
        assert.equal(jsonRows('{"name":"a"}\n{"name":"b"}'), null)
        assert.equal(jsonRows("{ not json"), null)
        assert.equal(jsonRows("plain"), null)
        assert.deepEqual(jsonRows('{"items":[]}'), [])
        assert.deepEqual(jsonRows('\n{"title":"a","arg":12}\n'), [{ title: "a", arg: 12, text: "12" }])
    })
})
