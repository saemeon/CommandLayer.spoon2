"use strict"

const { describe, it, afterEach } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")
const service = require("../CommandLayer.spoon2/host/services/selection.js")

const ALERT = "No text selected"

function launcher(text, extra = []) {
    const state = { reads: 0, opened: [], copied: [] }
    const services = {
        selection: { read: () => { state.reads++; return text } },
        clipboard: { read: () => { throw new Error("the clipboard was read") }, write: (value) => state.copied.push(value) },
        open: async (target) => { state.opened.push([].concat(target).join(" ")); return { code: 0, stdout: "", stderr: "" } },
    }
    const names = ["workbench", "system", "browser", "selection"]
    return Object.assign(setup([...names.map(plugin), ...extra], { services }), { state })
}

/** Runs a command by id and gives what it did. */
async function run(text, id, args) {
    const { kernel, host, state } = launcher(text)
    await kernel.executeCommand(id, args)
    return { opened: state.opened, copied: state.copied, alerts: host.alerts, visible: host.visible }
}

const did = (what) => ({ opened: [], copied: [], alerts: [], visible: false, ...what })

describe("selection", () => {
    it("loads without problems", () => {
        assert.deepEqual(launcher("word").problems, [])
    })

    it("looks the text up in Dictionary, trimmed and encoded", async () => {
        assert.deepEqual(await run(" café au lait?\n", "selection.lookUp"), did({ opened: ["dict://caf%C3%A9%20au%20lait%3F"] }))
    })

    it("searches the web through the browser plugin, encoded once", async () => {
        assert.deepEqual(await run(" a & b ", "selection.searchWeb"), did({ opened: ["https://duckduckgo.com/?q=a%20%26%20b"] }))
    })

    it("copies the text as it was selected", async () => {
        assert.deepEqual(await run("  two\nlines ", "selection.copy"), did({ copied: ["  two\nlines "], alerts: ["Copied"] }))
    })

    it("says so when nothing is selected, and does nothing else", async () => {
        for (const text of [null, "", " \n\t"]) {
            for (const id of ["lookUp", "searchWeb", "copy"]) {
                assert.deepEqual(await run(text, `selection.${id}`), did({ alerts: [ALERT] }), `${id} on ${JSON.stringify(text)}`)
            }
        }
    })

    it("copies a long text whole, and says when one is too long to search for or to copy", async () => {
        assert.deepEqual(await run("x".repeat(1001), "selection.copy"), did({ copied: ["x".repeat(1001)], alerts: ["Copied"] }))
        assert.deepEqual(await run("x".repeat(1001), "selection.searchWeb"), did({ alerts: ["The selected text is too long"] }))
        assert.deepEqual(await run("x".repeat(50001), "selection.copy"), did({ alerts: ["The selected text is too long"] }))
    })

    it("knows a text of up to 50,000 characters as a whole, and says when it is longer", async () => {
        for (const [length, whole, tooLong] of [[50000, 50000, false], [50001, undefined, true]]) {
            let got
            const reader = (cl) => ({ name: "reader", commands: [{ id: "reader.go", run: async (_, ctx) => { got = [(await cl.contextValue(ctx, "wholeSelectedText"))?.text.length, await cl.contextValue(ctx, "selectionTooLong")] } }] })
            await launcher("x".repeat(length), [reader]).kernel.executeCommand("reader.go")
            assert.deepEqual(got, [whole, tooLong])
        }
    })

    it("reads the selection only when a command or a clause asks, and once per open", async () => {
        const { kernel, host, state } = launcher("word")
        kernel.enter()
        await tick()
        await host.type("copy")
        assert.ok(host.labels().includes("Selection: Copy"))
        assert.equal(state.reads, 0)
        await host.pick("Selection: Copy")
        assert.equal(state.reads, 1)
        assert.deepEqual(state.copied, ["word"])

        const clauses = () => ({
            name: "clauses",
            commands: [
                { id: "clauses.some", title: "With Text", when: "selectedText", run: () => {} },
                { id: "clauses.none", title: "Without Text", when: "!selectedText", run: () => {} },
            ],
        })
        const asked = launcher("word", [clauses])
        asked.kernel.enter({ query: ">text" })
        await tick()
        assert.equal(asked.state.reads, 1)
        assert.ok(asked.host.labels().includes("With Text"))
        assert.ok(!asked.host.labels().includes("Without Text"))
    })

    it("leaves the key unset for a selection that is blank or too long", async () => {
        const values = []
        const reader = () => ({
            name: "reader",
            sources: { reader: { mode: "list", pickers: ["texts"], rows: (query, ctx) => { values.push(ctx.selectedText); return [] } } },
            pickers: [{ name: "texts" }],
        })
        for (const text of [null, "", " \n\t", "x".repeat(1001)]) {
            launcher(text, [reader]).kernel.enter({ picker: "texts" })
            await tick()
        }
        assert.deepEqual(values, [undefined, undefined, undefined, undefined])
    })

    it("gives an item of kind text, and offers its commands on it", async () => {
        const items = []
        const reader = () => ({
            name: "reader",
            sources: { reader: { mode: "list", pickers: ["texts"], rows: (query, ctx) => { items.push(ctx.selectedText); return [ctx.selectedText] } } },
            pickers: [{ name: "texts" }],
        })
        const { kernel, host, state } = launcher("from the app", [reader])
        kernel.enter({ picker: "texts" })
        await tick()
        assert.equal(items[0].kind, "text")
        assert.equal(items[0].text, "from the app")
        host.highlight("Selected text")
        kernel.press("cmd+k")
        await tick()
        assert.deepEqual(host.labels().sort(), ["Append to Clipboard", "Copy", "Look Up", "Search the Web"])
        await host.pick("Copy")
        assert.deepEqual(state.copied, ["from the app"])
    })

    it("works on a text item that is given, not on the selection", async () => {
        const item = { kind: "text", label: "Other", text: "given" }
        assert.deepEqual(await run("selected", "selection.copy", { item }), did({ copied: ["given"], alerts: ["Copied"] }))
    })

    it("writes the text to no log and to no history", async () => {
        const { kernel, host } = launcher("s3cret")
        for (const id of ["lookUp", "searchWeb", "copy"]) await kernel.executeCommand(`selection.${id}`)
        const reader = () => ({
            name: "reader",
            sources: { reader: { mode: "list", pickers: ["texts"], rows: (query, ctx) => [{ ...ctx.selectedText, command: "selection.copy" }] } },
            pickers: [{ name: "texts" }],
        })
        const picked = launcher("s3cret", [reader])
        picked.kernel.enter({ picker: "texts" })
        await tick()
        await picked.host.pick("Selected text")
        assert.deepEqual(picked.state.copied, ["s3cret"])
        assert.ok(picked.host.saved)
        for (const each of [host, picked.host]) {
            assert.ok(!JSON.stringify([each.logs, each.alerts, each.saved]).includes("s3cret"))
        }
    })
})

describe("Append to Clipboard", () => {
    /** Presses a key of its own, with the launcher closed unless `open`, and gives what it did. */
    async function append({ text = "second", clipboard = { kind: "text", text: "first" }, settings = {}, times = 1 } = {}) {
        const state = { clipboard, copied: [], asked: [] }
        const made = setup(["workbench", "system", "ambient", "selection"].map(plugin), {
            settings: JSON.stringify(settings),
            keybindings: '[{ "key": "ctrl+alt+c", "command": "selection.appendToClipboard", "global": true }]',
            services: {
                selection: { read: () => text },
                ambient: { clipboardContent: (types) => { state.asked.push(types); return state.clipboard }, stopWatching() {} },
                clipboard: { write: (value) => { state.copied.push(value); state.clipboard = { kind: "text", text: value } } },
            },
        })
        assert.deepEqual(made.problems, [])
        for (let i = 0; i < times; i++) {
            assert.equal(made.kernel.press("ctrl+alt+c"), true)
            for (let j = 0; j < 4; j++) await tick()
        }
        assert.equal(made.host.visible, false)
        return { copied: state.copied, alerts: made.host.alerts, asked: state.asked, kept: JSON.stringify([made.host.logs, made.host.alerts, made.host.saved]) }
    }

    it("adds one text after the other, with a blank line between, by a key and without the launcher", async () => {
        const { copied, alerts, kept } = await append({ times: 2 })
        assert.deepEqual(copied, ["first\n\nsecond", "first\n\nsecond\n\nsecond"])
        // The later message takes the place of the one of `system.copy`.
        assert.deepEqual(alerts, ["Copied", "Added to the clipboard", "Copied", "Added to the clipboard"])
        assert.ok(!/first|second/.test(kept))
    })

    it("puts what the person set between them, also nothing", async () => {
        assert.deepEqual((await append({ settings: { "selection.appendSeparator": "\n- " } })).copied, ["first\n- second"])
        assert.deepEqual((await append({ settings: { "selection.appendSeparator": "" } })).copied, ["firstsecond"])
    })

    it("copies the text when the clipboard is empty", async () => {
        const { copied, alerts } = await append({ clipboard: { kind: "empty" } })
        assert.deepEqual([copied, alerts], [["second"], ["Copied"]])
    })

    it("changes nothing and says why for a private copy, files, a picture and a clipboard that changes", async () => {
        for (const [kind, alert] of [["private", /private/], ["files", /files/], ["other", /not text/], ["changing", /Try again/]]) {
            const { copied, alerts } = await append({ clipboard: { kind } })
            assert.deepEqual([copied, alerts.length], [[], 1], kind)
            assert.match(alerts[0], alert)
        }
    })

    it("changes nothing without a selection, or with one that is too long", async () => {
        for (const text of [null, "", " \n"]) {
            const { copied, alerts, asked } = await append({ text })
            assert.deepEqual([copied, alerts, asked], [[], [ALERT], []])
        }
        assert.equal((await append({ text: "x".repeat(50000) })).copied[0].length, 50007)
        const long = await append({ text: "x".repeat(50001) })
        assert.deepEqual([long.copied, long.alerts], [[], ["The selected text is too long to add"]])
    })

    it("counts the person's own private types", async () => {
        assert.deepEqual((await append({ settings: { "ambient.privateTypes": ["com.example.secret"] } })).asked, [["com.example.secret"]])
    })
})

describe("the selection service", () => {
    afterEach(() => { delete globalThis.hs })

    // hs as Hammerspoon 2 has it: an attribute that cannot be read is null. No clipboard and no
    // key press is there, so touching one throws. `asked` holds each request and the timeout then.
    function read({ role = "AXTextArea", subrole = null, text = "word", focused = true, pid = 7, secureInput = false, timeout = 0, app = true, throws = false } = {}) {
        const asked = []
        const element = {
            get role() { asked.push(["role", world.accessibilityTimeout]); return role },
            get subrole() { asked.push(["subrole", world.accessibilityTimeout]); return subrole },
            attributeValue(name) {
                asked.push([name, world.accessibilityTimeout])
                if (throws) throw new Error("no answer")
                return name === "AXSelectedText" ? text : null
            },
        }
        const front = { pid }
        const root = {
            attributeValue(name) {
                asked.push([name, world.accessibilityTimeout])
                return name === "AXFocusedUIElement" && focused ? element : null
            },
        }
        const world = {
            accessibilityTimeout: timeout,
            appinfo: { pid: 1 },
            application: { frontmost: () => app ? front : null },
            ax: { applicationElement: (of) => of === front ? root : null },
            eventtap: { isSecureInputEnabled: () => secureInput },
        }
        globalThis.hs = /** @type {any} */ (world)
        let value
        let error = null
        try { value = service().selection.read() } catch (caught) { error = caught.message }
        return { value, error, names: asked.map(([name]) => name), timeouts: [...new Set(asked.map(([, seconds]) => seconds))], after: world.accessibilityTimeout }
    }

    it("gives the selected text of the focused element", () => {
        assert.equal(read().value, "word")
    })

    it("never asks a password field for its text", () => {
        for (const field of [{ role: "AXSecureTextField" }, { role: "AXTextField", subrole: "AXSecureTextField" }, { secureInput: true }]) {
            const { value, names } = read({ ...field, text: "password" })
            assert.equal(value, null, JSON.stringify(field))
            assert.ok(!names.includes("AXSelectedText"), JSON.stringify(field))
        }
    })

    it("does not ask an element that does not say its role", () => {
        const { value, names } = read({ role: null })
        assert.equal(value, null)
        assert.ok(!names.includes("AXSelectedText"))
    })

    it("asks Hammerspoon itself nothing", () => {
        assert.deepEqual(read({ pid: 1 }).names, [])
        assert.equal(read({ pid: 1 }).value, null)
    })

    it("gives null without an app, a focused element or a text", () => {
        assert.equal(read({ app: false }).value, null)
        assert.equal(read({ focused: false }).value, null)
        assert.equal(read({ text: null }).value, null)
        assert.equal(read({ text: 5 }).value, null)
    })

    it("waits at most 0.1 seconds for each answer, and puts the person's timeout back", () => {
        assert.deepEqual(read({ timeout: 0 }).timeouts, [0.1])
        assert.equal(read({ timeout: 0 }).after, 0)
        assert.deepEqual(read({ timeout: 2 }).timeouts, [0.1])
        assert.equal(read({ timeout: 2 }).after, 2)
        assert.deepEqual(read({ timeout: 0.05 }).timeouts, [0.05])
        const failed = read({ timeout: 2, throws: true })
        assert.equal(failed.error, "no answer")
        assert.equal(failed.after, 2)
    })
})
