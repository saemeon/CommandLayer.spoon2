"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { execFileSync } = require("node:child_process")
const fs = require("node:fs")
const os = require("node:os")
const path = require("node:path")
const { setup, tick, plugin } = require("./fakehost.js")

const TICKET = { label: "Open Ticket", type: "open", match: "[A-Z]+-(\\d+)", command: "https://t.example/${0}?n=${1}&all=${selectedText}" }
const ITEMS = [
    { kind: "text", id: "t", label: "some text", text: "see ABC-12 & more" }, { kind: "text", id: "o", label: "other text", text: "nothing" },
    { kind: "file", id: "f", label: "data.csv", path: "/tmp/it's data.csv" }, { kind: "url", id: "u", label: "page", url: "https://example.org/a" },
    { kind: "app", id: "a", label: "app", path: "/Applications/A.app" },
]

function launcher(own) {
    const calls = []
    const events = new Map()
    const timers = []
    const record = (id) => ({ id, run: (args) => { calls.push([id, args]) } })
    const things = () => ({
        name: "things", sources: { things: { mode: "list", pickers: ["root"], rows: () => ITEMS } }, context: { place: () => "here" },
        commands: [record("things.go"), { ...record("things.act"), title: "Act on Text", args: { item: { kind: "text" } } }],
    })
    const system = () => ({ name: "system", commands: [record("system.open")] })
    const made = setup([plugin("workbench"), things, system, plugin("tasks")], {
        services: { readUserFile: (name) => name === "tasks.json" ? JSON.stringify({ tasks: own }) : null, home: "/me", env: () => undefined, expand: (path) => path, fs: { exists: () => false, read: () => null }, after: (seconds, fn) => { timers.push(fn) }, urlEvents: { bind: (name, fn) => events.set(name, fn), unbind: (name) => events.delete(name) } },
    })
    for (const fn of timers.splice(0)) fn()
    const problems = () => made.kernel.getProblems().map(({ message }) => message)
    const alerts = []
    made.host.alert = (text) => alerts.push(text)
    const actionsFor = async (label) => {
        made.kernel.hide()
        made.kernel.enter()
        await tick()
        made.host.highlight(label)
        made.kernel.press("cmd+k")
        await tick()
        return made.host.labels()
    }
    const pick = async (label) => { await made.host.pick(label); for (let i = 0; i < 6; i++) await tick() }
    return Object.assign(made, { calls, events, alerts, actionsFor, pick, problems })
}

describe("the actions of a row", () => {
    const anyRow = () => ({ name: "anyrow", commands: [{ id: "anyrow.mark", title: "Mark", args: { row: { when: "viewItem" } }, run() {} }] })
    const things = () => ({
        name: "things", sources: { things: { mode: "list", pickers: ["root"], rows: () => ITEMS } },
        commands: [{ id: "things.act", title: "Act on Text", args: { item: { kind: "text" } }, run() {} }, { id: "things.read", title: "Read", args: { item: { when: "viewItem == 'text'" } }, run() {} }],
    })

    it("are first those for its kind, then those for any row", async () => {
        const { kernel, host } = setup([plugin("workbench"), anyRow, things])
        kernel.enter()
        await tick()
        host.highlight("other text")
        kernel.press("cmd+k")
        await tick()
        assert.deepEqual(host.labels().slice(0, 3), ["Act on Text", "Read", "Mark"])
    })

    it("tell the presenter which list they belong to, but not the actions of an action", async () => {
        const { kernel, host } = setup([plugin("workbench"), anyRow, things])
        kernel.enter()
        await tick()
        host.highlight("other text")
        kernel.press("cmd+k")
        await tick()
        const { over } = host.view
        assert.deepEqual([over.rows[over.selected].label, over.over], ["other text", undefined])
        host.highlight("Read")
        kernel.press("cmd+k")
        await tick()
        assert.deepEqual([host.view.placeholder, host.view.over], ["Commands for Read", undefined])
        await host.escape()
        assert.equal(host.view.over, over)
        await host.escape()
        assert.deepEqual([host.view.over, host.view.rows[host.view.selected].label], [undefined, "other text"])
    })
})

describe("the person's own tasks for an item", () => {
    const BACKGROUND = { presentation: { reveal: "never" } }

    it("are first among its actions, and only for what their variables name", async () => {
        const made = launcher([TICKET, { label: "Count", type: "shell", match: "\\.csv$", command: "wc -l ${file}" }, { label: "Save", type: "open", command: "https://web.archive.org/save/${url}" }, { label: "Plain", type: "shell", command: "ls" }])
        assert.deepEqual(made.problems(), [])
        assert.deepEqual(await made.actionsFor("some text"), ["Open Ticket", "Act on Text"])
        assert.deepEqual(await made.actionsFor("other text"), ["Act on Text"])
        assert.deepEqual(await made.actionsFor("data.csv"), ["Count"])
        assert.deepEqual(await made.actionsFor("page"), ["Save"])
        assert.ok(!(await made.actionsFor("app")).includes("Count"))
    })

    it("open an address with each part written for it", async () => {
        const made = launcher([TICKET])
        await made.actionsFor("some text")
        await made.pick("Open Ticket")
        assert.deepEqual(made.calls, [["system.open", { target: "https://t.example/ABC-12?n=12&all=see%20ABC-12%20%26%20more", title: "Open Ticket" }]])
    })

    it("run a command with its arguments filled in, from the item and from the context", async () => {
        const made = launcher([{ label: "Go", type: "commandLayer", command: "things.go", args: { a: ["${selectedText}", 3], b: { place: "${place}" }, cmd: "echo ${selectedText}" } }])
        await made.actionsFor("some text")
        await made.pick("Go")
        assert.deepEqual(made.calls, [["things.go", { a: ["see ABC-12 & more", 3], b: { place: "here" }, cmd: "echo 'see ABC-12 & more'" }]])
    })

    it("give a command line each value as a text, whatever it holds and in whichever quotes", { skip: !fs.existsSync("/bin/zsh") && "there is no /bin/zsh here" }, async () => {
        const made = launcher([
            { label: "Bare", type: "shell", command: "printf %s ${selectedText}", ...BACKGROUND }, { label: "Double", type: "shell", command: "printf %s \"<${selectedText}>\"", ...BACKGROUND },
            { label: "Single", type: "shell", command: "printf %s '<${selectedText}>'", ...BACKGROUND }, { label: "Word", type: "shell", command: "printf", args: ["%s", { value: "<${selectedText}>", quoting: "weak" }], ...BACKGROUND },
            { label: "Program", type: "process", command: "/usr/bin/printf", args: ["%s", "<${selectedText}>"], ...BACKGROUND },
        ])
        const evil = "a'; touch /x; \"'${place} $(id) `id` $HOME !! \\"
        ITEMS[0].text = evil
        try {
            for (const label of ["Bare", "Double", "Single", "Word", "Program"]) { await made.actionsFor("some text"); await made.pick(label) }
        } finally {
            ITEMS[0].text = "see ABC-12 & more"
        }
        const said = made.host.execs.map(({ command, args }) => execFileSync(command, args, { encoding: "utf8" }))
        assert.deepEqual(said, [evil, ...Array(4).fill(`<${evil}>`)])
    })

    it("does not run where a value could run as a command", async () => {
        const made = launcher([{ label: "Ticks", type: "shell", command: "echo `cat ${selectedText}`", ...BACKGROUND }])
        await made.actionsFor("some text")
        await made.pick("Ticks")
        assert.deepEqual([made.host.execs, made.calls], [[], []])
        assert.match(made.alerts[0], /"Ticks" did not run: \$\{selectedText\} cannot stand in backticks/)
    })

    it("are offered only while their condition holds, and a mistake is a problem", async () => {
        const go = { type: "commandLayer", command: "things.go", args: { text: "${selectedText}" } }
        const made = launcher([{ ...go, label: "Here", when: "place == 'here'" }, { ...go, label: "There", when: "place == 'there'" }, { ...go, label: "Bad", match: "(" }, { ...go, label: "Gone", command: "things.gone" }])
        assert.deepEqual((await made.actionsFor("some text")).slice(0, 2), ["Here", "Gone"])
        assert.deepEqual(made.problems(), ['tasks.json: task 3 "Bad" has a match that is no regular expression, so it was left out', 'tasks.json: "Gone": there is no command "things.gone"'])
    })

    it("open the Context list for a right-click, and nothing else", async () => {
        const made = launcher([])
        const [[name, open]] = made.events
        assert.equal(name, "commandlayer-context")
        open({ command: "things.go" })
        await tick()
        assert.equal(made.host.view.query, "context ")
        assert.deepEqual(made.calls, [])
        made.kernel.start({})
        assert.equal(made.events.size, 0)
    })
})

describe("the Quick Actions", { skip: process.platform !== "darwin" && "needs plutil" }, () => {
    const { filesOf } = require("../CommandLayer.spoon2/host/services/quickactions.js")
    for (const kind of ["text", "files"]) {
        it(`reads as property lists for ${kind}, and only opens the address`, () => {
            const folder = fs.mkdtempSync(path.join(os.tmpdir(), "quickaction-"))
            try {
                const files = filesOf(kind, "an-event")
                const read = Object.fromEntries(Object.entries(files).map(([name, text]) => {
                    fs.writeFileSync(path.join(folder, name), text)
                    return [name, JSON.parse(execFileSync("/usr/bin/plutil", ["-convert", "json", "-o", "-", path.join(folder, name)], { encoding: "utf8" }))]
                }))
                assert.equal(read["document.wflow"].actions[0].action.ActionParameters.COMMAND_STRING, "/usr/bin/open -g 'hammerspoon2://an-event'")
                assert.match(read["Info.plist"].NSServices[0].NSMenuItem.default, /^Command Layer/)
            } finally {
                fs.rmSync(folder, { recursive: true })
            }
        })
    }
})
