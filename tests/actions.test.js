"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { execFileSync } = require("node:child_process")
const fs = require("node:fs")
const os = require("node:os")
const path = require("node:path")
const { setup, tick, plugin } = require("./fakehost.js")

const TICKET = { title: "Open Ticket", for: "text", match: "[A-Z]+-(\\d+)", open: "https://t.example/${0}?n=${1}&all=${text}" }
const ITEMS = [
    { kind: "text", id: "t", label: "some text", text: "see ABC-12 & more" }, { kind: "text", id: "o", label: "other text", text: "nothing" },
    { kind: "file", id: "f", label: "data.csv", path: "/tmp/it's data.csv" }, { kind: "url", id: "u", label: "page", url: "https://example.org/a" },
    { kind: "app", id: "a", label: "app", path: "/Applications/A.app" },
]

function launcher(own, more = {}) {
    const calls = []
    const events = new Map()
    const timers = []
    const record = (id) => ({ id, run: (args) => { calls.push([id, args]) } })
    const things = () => ({
        name: "things", sources: { things: { mode: "list", pickers: ["root"], rows: () => ITEMS } }, context: { place: () => "here" },
        commands: [record("things.go"), { ...record("things.act"), title: "Act on Text", args: { item: { kind: "text" } } }],
    })
    const system = () => ({ name: "system", commands: [record("system.open")] })
    const made = setup([plugin("workbench"), things, system, plugin("actions"), ...(more.shell ? [plugin("shell")] : [])], {
        settings: JSON.stringify({ "actions.own": own }),
        services: { after: (seconds, fn) => { timers.push(fn) }, urlEvents: { bind: (name, fn) => events.set(name, fn), unbind: (name) => events.delete(name) } },
    })
    for (const fn of timers.splice(0)) fn()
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
    return Object.assign(made, { calls, events, alerts, actionsFor, pick })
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
        assert.deepEqual([host.view.placeholder, host.view.over], ["Actions for Read", undefined])
        await host.escape()
        assert.equal(host.view.over, over)
        await host.escape()
        assert.deepEqual([host.view.over, host.view.rows[host.view.selected].label], [undefined, "other text"])
    })
})

describe("your actions", () => {
    it("are first, and only for what they are for", async () => {
        const made = launcher([TICKET, { title: "Count", for: "file", match: "\\.csv$", cmd: "wc -l ${path}" }, { title: "Any", command: "things.go" }])
        assert.deepEqual(made.problems, [])
        assert.deepEqual(await made.actionsFor("some text"), ["Open Ticket", "Any", "Act on Text"])
        assert.deepEqual(await made.actionsFor("other text"), ["Any", "Act on Text"])
        assert.deepEqual(await made.actionsFor("data.csv"), ["Count", "Any"])
        assert.deepEqual(await made.actionsFor("page"), ["Any"])
        assert.ok(!(await made.actionsFor("app")).includes("Count"))
    })

    it("open an address with each part written for it", async () => {
        const made = launcher([TICKET])
        await made.actionsFor("some text")
        await made.pick("Open Ticket")
        assert.deepEqual(made.calls, [["system.open", { target: "https://t.example/ABC-12?n=12&all=see%20ABC-12%20%26%20more", title: "Open Ticket" }]])
    })

    it("run a command with its arguments filled in, from the item and from the context", async () => {
        const made = launcher([{ title: "Go", command: "things.go", args: { a: ["${text}", 3], b: { place: "${place}" }, cmd: "echo ${text}" } }])
        await made.actionsFor("some text")
        await made.pick("Go")
        assert.deepEqual(made.calls, [["things.go", { a: ["see ABC-12 & more", 3], b: { place: "here" }, cmd: "echo 'see ABC-12 & more'" }]])
    })

    it("give a command line each value as one word, whatever it holds", async () => {
        const made = launcher([{ title: "Say", cmd: "printf %s ${text}" }], { shell: true })
        const evil = "a'; touch /x; '${place} $(id)"
        ITEMS[0].text = evil
        try {
            await made.actionsFor("some text")
            await made.pick("Say")
        } finally {
            ITEMS[0].text = "see ABC-12 & more"
        }
        const [{ args }] = made.host.execs
        assert.equal(execFileSync("/bin/sh", ["-c", args[1]], { encoding: "utf8" }), evil)
    })

    it("are offered only while their condition holds, and a wrong one is a problem", async () => {
        const made = launcher([{ title: "Here", command: "things.go", when: "place == 'here'" }, { title: "There", command: "things.go", when: "place == 'there'" }, { title: "Two", command: "things.go", cmd: "ls" }])
        assert.deepEqual(await made.actionsFor("some text"), ["Here", "Act on Text"])
        assert.match(made.kernel.getProblems()[0].message, /"Two" needs one of open, cmd and command, not cmd and command/)
        assert.equal(launcher([{ title: "Bad", match: "(" }]).problems.length, 1)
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
