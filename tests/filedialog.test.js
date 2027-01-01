"use strict"

const { describe, it, afterEach } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")
const service = require("../CommandLayer.spoon2/host/services/filedialog.js")

const wait = async (times = 400) => { for (let i = 0; i < times; i++) await tick() }

// A dialog that shows its field on cmd+shift+g. `completes` is what macOS adds to a typed path.
function launcher({ open = true, shows = true, completes = "", held = 0 } = {}) {
    const keys = []
    let field = null
    const folders = () => ({ name: "folders", sources: { folders: { mode: "list", pickers: ["root"], kinds: ["folder"], rows: () => [{ kind: "folder", id: "/me/Git", path: "/me/Git", label: "Git", picker: "x" }] } } })
    const made = setup([plugin("workbench"), folders, plugin("filedialog")], { settings: '{ "filedialog.enabled": true }', services: {
        expand: (path) => path.replace(/^~/, "/me"), after: (seconds, fn) => { setImmediate(fn) }, heldModifiers: () => held-- > 0 ? ["cmd"] : [],
        keyStroke: (modifiers, key) => { keys.push([...modifiers, key].join("+")); if (key === "g" && shows) field = "/old" },
        fileDialog: { isOpen: () => open, pathField: () => field, type: async (text) => { keys.push(text); field = text + completes } },
    } })
    return Object.assign(made, { keys, run: async (folder) => { made.kernel.executeCommand("filedialog.goTo", { folder }); await wait() } })
}

describe("filedialog", () => {
    it("is off as shipped", () => {
        const offers = (settings) => setup([plugin("workbench"), plugin("filedialog")], { settings }).kernel.getCommands().some(({ id }) => id === "filedialog.goTo")
        assert.deepEqual([offers(null), offers('{ "filedialog.enabled": true }')], [false, true])
    })

    it("opens the field, types the folder and presses return, once the modifiers are up", async () => {
        const made = launcher({ held: 3 })
        assert.deepEqual(made.problems, [])
        await made.run({ kind: "folder", path: "~/Git/" })
        assert.deepEqual(made.keys, ["cmd+shift+g", "/me/Git", "return"])
        assert.deepEqual(made.host.alerts, [])
    })

    it("presses no key without a dialog, and no return without the field or with another folder in it", async () => {
        for (const [options, keys, alert] of [
            [{ open: false }, [], /No Open or Save dialog/],
            [{ shows: false }, ["cmd+shift+g"], /did not show/],
            [{ completes: "-old" }, ["cmd+shift+g", "/me/Git"], /Check it/],
        ]) {
            const made = launcher(options)
            await made.run("/me/Git")
            assert.deepEqual(made.keys, keys)
            assert.match(made.host.alerts.join(), alert)
        }
    })

    it("is offered on a folder only while a dialog is in front", async () => {
        for (const open of [true, false]) {
            const made = launcher({ open })
            made.kernel.enter()
            await tick()
            made.host.highlight("Git")
            made.kernel.press("cmd+k")
            await wait(5)
            assert.equal(made.host.labels().includes("Go to Folder in Dialog…"), open)
        }
    })
})

describe("the file dialog service", () => {
    afterEach(() => { delete globalThis.hs })

    const element = (identifier, { role = null, children = [], ...more } = {}) => ({ role, children: () => children, attributeValue: (name) => name === "AXIdentifier" ? identifier : more[name] ?? null })
    function dialog({ window = null, field = null, pid = 7 }) {
        globalThis.hs = { accessibilityTimeout: 0, appinfo: { pid: 1 }, application: { frontmost: () => ({ pid }) }, ax: { applicationElement: () => element(null, { AXFocusedWindow: window, AXFocusedUIElement: field }) } }
        return service().fileDialog
    }

    it("knows a dialog that is a window and one that is a sheet, and no other window", () => {
        const sheet = (identifier) => element("main", { children: [element(identifier, { role: "AXSheet" })] })
        assert.equal(dialog({ window: element("open-panel") }).isOpen(), true)
        assert.equal(dialog({ window: sheet("save-panel") }).isOpen(), true)
        assert.equal(dialog({ window: sheet("other") }).isOpen(), false)
        assert.equal(dialog({}).isOpen(), false)
        assert.equal(dialog({ window: element("open-panel"), pid: 1 }).isOpen(), false)
        assert.equal(globalThis.hs.accessibilityTimeout, 0)
    })

    it("reads the path field only, not the name of the file to save", () => {
        assert.equal(dialog({ field: element("PathTextField", { AXValue: "/a" }) }).pathField(), "/a")
        assert.equal(dialog({ field: element("saveAsNameTextField", { AXValue: "a.txt" }) }).pathField(), null)
    })
})
