// What is drawn of a level, without a launcher that is open.

"use strict"

const assert = require("node:assert/strict")
const { describe, it } = require("node:test")
const views = require("../CommandLayer.spoon2/core/view.js")

const RICH = { drawsKeys: true, drawsChecks: true, drawsHint: true, drawsFooter: true }

/** The functions of the file with a few commands, lists and keys. */
function world({ settings = {}, keys = {}, entries = {}, ...more } = {}) {
    const problems = []
    const made = views.create({
        setting: (key) => ({ "quickOpen.defaultPicker": "root", "quickOpen.footerCommands": [], "quickOpen.screen": "focused", ...settings })[key],
        commands: new Map([["t.open", { title: "Open It…" }], ["t.stay", { title: "Stay", after: "stay", prefix: "stay " }], ["t.file", { title: "For a File", args: { file: { kind: "file" } } }], ["t.quiet", {}],
            ["quickOpen.showActions", { title: "Show the commands" }]].map(([id, command]) => [id, { id, .../** @type {object} */ (command) }])),
        pickers: new Map([["files", { name: "files", prefix: "f " }]]),
        iconThemes: new Map([["bad", () => { throw new Error("no such icon") }], ["good", (icon) => icon.symbol === "star" ? { path: "star.png" } : null]]),
        isOff: () => false, isSelecting: (level) => Boolean(level.selecting),
        firstChord: (id) => keys[id], rowChords: () => ["cmd+1"], resolveKey: (chord) => entries[chord] ?? null,
        accepts: (spec, row) => spec.kind === row.kind, testOf: () => () => undefined,
        problem: (message) => problems.push(message), ...more,
    })
    return { ...made, problems }
}

const level = (rows, more = {}) => ({ spec: { name: "root", title: "Everything" }, query: "", text: "", shown: rows, picked: new Map(), positions: new Map(), headings: new Map(), switches: true, ...more })
const buttons = (view, index = 0) => view.footer(index).buttons.map(({ label, keys }) => [label, ...keys].join(" "))

describe("the completion of the typed text", () => {
    const { completionOf } = world()
    const of = (query, row, more = {}) => completionOf(level([], { query, text: query, ...more }), row)
    it("is the prefix of the list or the command of the row", () => {
        assert.equal(of("f", { label: "Files", picker: "files" }), "f ")
        assert.equal(of("sta", { label: "Stay", kind: "command", command: "t.stay" }), "stay ")
        assert.equal(of("x", { label: "Files", picker: "files" }), null)
        assert.equal(of("f", { label: "Files", picker: "files" }, { switches: false }), null)
    })
    it("is what the row says, after the prefix that is typed", () => {
        assert.equal(of("f ~/Do", { label: "Documents", completion: "~/Documents/" }, { text: "~/Do" }), "f ~/Documents/")
    })
})

describe("the line below the rows", () => {
    const keys = { "quickOpen.showActions": "cmd+k", "quickOpen.toggleSelectionMode": "cmd+m" }
    const row = { label: "A", kind: "file", command: "t.open" }
    const shown = (rows, more, given = {}) => { const { viewOf } = world({ keys, ...given }); const made = level(rows, more); return viewOf(made, made.spec, RICH, {}) }
    it("names what return, the second key and the key of the commands do", () => {
        assert.deepEqual(buttons(shown([row])), ["Open It ↩", "Commands ⌘ K"])
        assert.deepEqual(buttons(shown([row], {}, { entries: { "cmd+enter": { command: "t.file" } } })), ["Open It ↩", "For a File ⌘ ↩", "Commands ⌘ K"])
        assert.deepEqual(buttons(shown([{ ...row, kind: "app" }], {}, { entries: { "cmd+enter": { command: "t.file" } } })), ["Open It ↩", "Commands ⌘ K"])
    })
    it("says in a question and in the selection mode what the keys do there", () => {
        const picked = new Map([["file:A", row]])
        assert.deepEqual(buttons(shown([row], { answering: true })), ["Choose ↩"])
        assert.deepEqual(buttons(shown([row], { answering: true, canPickMany: true, picked })), ["Done ↩", "Deselect ⌘ M"])
        assert.deepEqual(buttons(shown([row], { selecting: true })), ["Select ↩", "Commands ⌘ K", "Cancel esc"])
        assert.equal(shown([row], { selecting: true, picked }).footer(0).text, "1 selected")
    })
    it("has no buttons for a row that cannot be picked", () => assert.deepEqual(shown([{ label: "Searching…", enabled: false }]).footer(0).buttons, []))
})

describe("the picture of a row", () => {
    const row = { label: "A", description: "old", keybinding: "cmd+a", icon: { symbol: "star" } }
    it("has the key and the mark in its text where the presenter draws neither", () => {
        const { viewOf } = world()
        const made = level([row], { selecting: true, picked: new Map([["row:A", row]]) })
        assert.equal(viewOf(made, made.spec, {}, {}).rows[0].description, "✓  old  ⌘A")
        const { description, keybinding, picked } = viewOf(made, made.spec, RICH, {}).rows[0]
        assert.deepEqual([description, keybinding, picked], ["old", ["⌘", "A"], true])
    })
    it("has the icon of the theme, and its own where the theme fails", () => {
        const iconWith = (name) => { const made = world({ settings: { "quickOpen.iconTheme": name } }); const shown = level([row]); return [made.viewOf(shown, shown.spec, {}, {}).rows[0].icon, made.problems] }
        assert.deepEqual(iconWith("good"), [{ path: "star.png", fallback: { symbol: "star" } }, []])
        assert.deepEqual(iconWith("bad"), [{ symbol: "star" }, ['the icon theme "bad" failed: no such icon']])
    })
})
