"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick } = require("./fakehost.js")
const { prefixed: plugin } = require("./prefixed.js")

const { LIST_SCRIPT, htmlOf } = plugin("notes")
const wait = async (times = 10) => { for (let i = 0; i < times; i++) await tick() }
const NOTES = [["x-coredata://A/ICNote/p2", "Shopping"], ["x-coredata://A/ICNote/p1", 'Plan "B"'], ["x-coredata://A/ICNote/p3", ""]]

function launcher({ selected } = {}) {
    const state = { list: { stdout: `${JSON.stringify(NOTES)}\n` } }
    const alerts = []
    const others = () => ({ name: "others", context: { wholeSelectedText: () => selected && { kind: "text", id: "selectedText", label: "Selected text", text: selected } } })
    const made = setup([plugin("workbench"), plugin("applescript"), others, plugin("notes")])
    made.host.alert = (text) => alerts.push(text)
    made.host.answers = (command, args) => args.includes("JavaScript") ? state.list : null
    const open = async () => { made.kernel.hide(); made.kernel.enter({ query: "notes " }); await wait() }
    const reads = () => made.host.execs.filter((call) => call.args.includes("JavaScript")).length
    const scripts = () => made.host.execs.filter((call) => !call.args.includes("JavaScript")).map((call) => call.args.at(-1))
    return Object.assign(made, { state, alerts, open, reads, scripts })
}

// Runs the script as osascript does, with a stand-in for Notes that has nothing but these properties.
const list = (notes) => JSON.parse(new Function("Application", `return eval(${JSON.stringify(LIST_SCRIPT)})`)((name) => {
    assert.equal(name, "Notes")
    return { notes }
}))

describe("notes", () => {
    it("lists the titles, and opens the note picked", async () => {
        const made = launcher()
        assert.deepEqual(made.problems, [])
        await made.open()
        assert.deepEqual(made.host.labels(), ["Shopping", 'Plan "B"', "Untitled"])
        await made.host.pick('Plan "B"')
        await wait()
        assert.deepEqual(made.scripts(), ['tell application "Notes"\nshow note id "x-coredata://A/ICNote/p1"\nactivate\nend tell'])
    })

    it("starts no Notes before its list is opened", async () => {
        const made = launcher()
        made.kernel.enter()
        await wait()
        assert.equal(made.reads(), 0)
    })

    it("shows the last list at once and a changed one a moment later", async () => {
        const made = launcher()
        await made.open()
        let answer = (value) => value
        made.state.list = new Promise((resolve) => { answer = resolve })
        await made.open()
        assert.equal(made.host.labels()[0], "Shopping")
        answer({ stdout: JSON.stringify([["x-coredata://A/ICNote/p9", "New one"], ...NOTES]) })
        await wait()
        assert.equal(made.host.labels()[0], "New one")
        const reads = made.reads()
        await wait(30)
        assert.equal(made.reads(), reads)
    })

    it("says which permission is missing, and keeps the titles out of the console", async () => {
        const made = launcher()
        made.state.list = { code: 1, stderr: "execution error: Error: Error: Not authorized to send Apple events to Notes. (-1743)" }
        await made.open()
        assert.deepEqual([made.alerts, made.host.labels()], [[], ["macOS does not let Hammerspoon 2 control Notes"]])
    })

    it("asks for all titles at once, the note changed last first, and for no text", () => {
        assert.deepEqual(list({ id: () => ["a", "b", "c"], name: () => ["Old", "New", "Middle"], modificationDate: () => [new Date(1), new Date(3), new Date(2)] }),
            [["b", "New"], ["c", "Middle"], ["a", "Old"]])
        assert.throws(() => list({ id: () => ["a", "b"], name: () => ["Old"], modificationDate: () => [new Date(1), new Date(2)] }), /changed meanwhile/)
    })

    it("makes a note of a typed text", async () => {
        const made = launcher()
        made.kernel.enter({ query: "note milk & \"eggs\"" })
        await wait()
        await made.host.pick('Notes: New Note milk & "eggs"')
        await wait()
        assert.deepEqual(made.scripts(), ['tell application "Notes"\nshow (make new note with properties {body:"<div>milk &amp; \\"eggs\\"</div>"})\nactivate\nend tell'])
    })

    it("makes a note of the selected text, also when it looks like a hole of a script", async () => {
        const made = launcher({ selected: "Title\n${body} \\ end" })
        await made.kernel.executeCommand("notes.newNoteFromText")
        assert.match(made.scripts()[0], /\{body:"<div>Title<\/div><div>\$\{body\} \\\\ end<\/div>"\}/)
        const none = launcher()
        await none.kernel.executeCommand("notes.newNoteFromText")
        assert.deepEqual([none.alerts, none.scripts()], [["No text selected"], []])
    })

    it("keeps lines, empty lines and spaces, and takes no HTML from a text", () => {
        assert.equal(htmlOf("\na <b>\r\n\n  x   y\n\tz\n"), "<div>a &lt;b&gt;</div><div><br></div><div>&nbsp; x&nbsp;&nbsp; y</div><div>&nbsp;&nbsp;&nbsp; z</div>")
    })
})
