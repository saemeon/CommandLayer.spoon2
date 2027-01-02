"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")

const { shortValue } = plugin("developer")

// `context` and `sources` are those of a plugin beside it; `cl` is that plugin's.
function launcher({ context = {}, sources = {} } = {}) {
    const calls = []
    let cl
    const beside = (own) => { cl = own; return { name: "beside", context, sources } }
    const made = setup([plugin("workbench"), plugin("hammerspoon"), beside, plugin("developer")], {
        services: { hammerspoon: { openConsole: () => { calls.push("openConsole") } } },
    })
    assert.deepEqual(made.problems, [])
    return Object.assign(made, { calls, cl })
}

async function ask({ kernel, host }, title) {
    kernel.enter({ query: `>${title}` })
    await tick()
    await host.pick(`Developer: ${title}`)
    for (let i = 0; i < 4; i++) await tick()
}

const shown = (host) => host.view.rows.map((row) => [row.label, row.description])

describe("developer", () => {
    it("has five commands in the palette, no keys and nothing of its own in the root", async () => {
        const made = launcher()
        const own = made.kernel.getCommands().filter((command) => command.id.startsWith("developer."))
        assert.deepEqual(own.map((command) => `${command.category}: ${command.title}`), [
            "Developer: Show Logs", "Developer: Set Log Level…", "Developer: Inspect Context Keys",
            "Developer: Show Performance", "Developer: Reset Performance",
        ])
        const { CODICONS } = plugin("codicons")
        for (const { id, icon } of own) assert.ok(CODICONS[icon?.symbol], id)
        const declaration = plugin("developer")(made.cl)
        assert.deepEqual(Object.keys(declaration), ["name", "displayName", "version", "description", "categories", "commands"])
    })

    it("shows the logs in Hammerspoon's console", async () => {
        const made = launcher()
        await ask(made, "Show Logs")
        assert.deepEqual(made.calls, ["openConsole"])
    })

    it("asks which log level, marks the current one and sets the one picked", async () => {
        const made = launcher()
        await ask(made, "Set Log Level…")
        assert.deepEqual(shown(made.host), [["off", undefined], ["error", undefined], ["info", "Current level"]])
        await made.host.pick("error")
        assert.equal(made.cl.getLogLevel(), "error")
        await ask(made, "Set Log Level…")
        assert.deepEqual(shown(made.host), [["off", undefined], ["error", "Current level"], ["info", undefined]])
    })

    it("refuses a log level, a context key and a timing that do not exist", async () => {
        const made = launcher()
        await made.kernel.executeCommand("developer.setLogLevel", { level: "loud" })
        await made.kernel.executeCommand("developer.inspectContextKeys", { key: "nothing" })
        await made.kernel.executeCommand("developer.showPerformance", { name: "nothing" })
        assert.equal(made.cl.getLogLevel(), "info")
        assert.deepEqual(made.host.alerts, ['There is no log level "loud"', 'There is no context key "nothing"', 'Nothing recorded for "nothing"'])
    })

    it("lists every context key with its value, late ones too, and shows a picked one", async () => {
        const made = launcher({ context: {
            late: async () => { await tick(); await tick(); return "here now" },
            front: () => ({ kind: "app", id: "com.example.app", label: "Example" }),
            none: () => undefined,
            ofRow: { item: true, get: () => 1 },
        } })
        made.cl.setContext("mode", false)
        await ask(made, "Inspect Context Keys")
        assert.deepEqual(shown(made.host), [["front", "Example"], ["late", "here now"], ["mode", "false"], ["none", "No value"]])
        for (const label of ["late", "none"]) {
            await ask(made, "Inspect Context Keys")
            await made.host.pick(label)
        }
        assert.deepEqual(made.host.alerts, ["late: here now", "none: No value"])
    })

    it("shows only the length of the clipboard and of the selected text, in the row and in the alert", async () => {
        const made = launcher({ context: {
            clipboard: () => "hunter2 👍",
            selectedText: () => ({ kind: "text", id: "selectedText", label: "Selected text", text: "secret" }),
        } })
        await ask(made, "Inspect Context Keys")
        assert.deepEqual(shown(made.host), [["clipboard", "9 characters"], ["selectedText", "6 characters"]])
        for (const label of ["clipboard", "selectedText"]) {
            await ask(made, "Inspect Context Keys")
            await made.host.pick(label)
        }
        assert.deepEqual(made.host.alerts, ["clipboard: 9 characters", "selectedText: 6 characters"])
    })

    it("never shows a private value of another shape", () => {
        assert.equal(shortValue("clipboard", "x"), "1 character")
        assert.equal(shortValue("clipboard", undefined), "No value")
        assert.equal(shortValue("clipboard", ["secret"]), "Not shown")
        assert.equal(shortValue("selectedText", "secret"), "6 characters")
        assert.equal(shortValue("other", [{ kind: "text", label: "secret", text: "secret" }]), "1 item: 6 characters")
    })

    it("cuts a long text at sixty characters, never inside one", () => {
        assert.equal(shortValue("url", "a".repeat(60)), "a".repeat(60))
        assert.equal(shortValue("url", "a".repeat(61)), `${"a".repeat(60)}…`)
        assert.equal(shortValue("url", "👍".repeat(61)), `${"👍".repeat(60)}…`)
        const family = "👩‍👩‍👧"
        assert.equal(shortValue("url", `${"a".repeat(59)}${family}b`), `${"a".repeat(59)}${family}…`)
        assert.equal(shortValue("url", " two\n  lines "), "two lines")
    })

    it("says how many items a list has and their names", () => {
        assert.equal(shortValue("tabs", [{ label: "One" }, { label: "Two" }]), "2 items: One, Two")
        assert.equal(shortValue("tabs", ["One"]), "1 item: One")
        assert.equal(shortValue("tabs", []), "0 items")
        const selection = { kind: "file", label: "a.txt", path: "/me/a.txt", paths: ["/me/a.txt", "/me/Folder/"] }
        assert.equal(shortValue("finderSelection", selection), "2 items: a.txt, Folder")
    })

    it("describes the other kinds of value", () => {
        const wanted = [[null, "No value"], ["", "Empty text"], [0, "0"], [{ a: 1, b: 2 }, "2 fields"], [() => 1, "A function"]]
        for (const [value, text] of wanted) assert.equal(shortValue("any", value), text)
    })

    it("lists the timings, the longest first, and shows all figures of a picked one", async () => {
        const times = { quick: [1, 1, 1], slow: [2, 40, 3.4] }
        const taking = (key) => () => { made.host.time += times[key].shift(); return key }
        const made = launcher({
            context: { quick: taking("quick"), slow: taking("slow") },
            sources: { "beside.rows": { mode: "list", pickers: ["root"], rows: (query, ctx) => [{ label: `${ctx.quick} ${ctx.slow}` }] } },
        })
        for (let i = 0; i < 3; i++) { made.kernel.enter(); await tick(); await made.host.escape() }
        await ask(made, "Show Performance")
        assert.deepEqual(shown(made.host).slice(0, 3), [
            ["source beside.rows", "3× · median 4 ms · max 41 ms · last 4 ms"],
            ["context key slow", "3× · median 3 ms · max 40 ms · last 3 ms"],
            ["context key quick", "3× · median 1 ms · max 1 ms · last 1 ms"],
        ])
        await made.host.pick("context key slow")
        assert.deepEqual(made.host.alerts, ["context key slow: 3× · total 45 ms · median 3 ms · p90 40 ms · max 40 ms · last 3 ms"])
    })

    it("has one row that cannot be picked when nothing is recorded", async () => {
        const made = launcher()
        made.kernel.executeCommand("developer.showPerformance")
        await tick()
        assert.deepEqual(made.host.view.rows.map((row) => [row.label, row.enabled]), [["Nothing recorded", false]])
        await made.host.pick("Nothing recorded")
        assert.deepEqual(made.host.alerts, [])
    })

    it("resets the timings and says so", async () => {
        const made = launcher()
        await ask(made, "Reset Performance")
        assert.deepEqual(made.cl.getPerformance(), [])
        assert.deepEqual(made.host.alerts, ["Performance figures cleared"])
    })
})
