"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const match = require("../CommandLayer.spoon2/core/match.js")
const settings = require("../CommandLayer.spoon2/core/settings.js")

const labels = (found) => found.map((entry) => entry.row.label)

describe("match", () => {
    const rows = [
        { label: "Safari" }, { label: "System Settings" }, { label: "Visual Studio Code", keywords: ["vscode"] },
        { label: "Mail" }, { label: "Maps" },
    ]

    it("keeps every row in order for an empty query", () => {
        assert.deepEqual(labels(match.find(rows, "")), rows.map((row) => row.label))
        assert.deepEqual(labels(match.find(rows, "  ")), rows.map((row) => row.label))
    })

    it("matches letters in order and drops what does not match", () => {
        assert.deepEqual(labels(match.find(rows, "sfr")), ["Safari"])
        assert.deepEqual(labels(match.find(rows, "xyz")), [])
    })

    it("needs every word of the query", () => {
        assert.deepEqual(labels(match.find(rows, "s set")), ["System Settings"])
        assert.deepEqual(labels(match.find(rows, "ma il")), ["Mail"])
    })

    it("matches keywords beside the label", () => {
        assert.deepEqual(labels(match.find(rows, "vscode")), ["Visual Studio Code"])
    })

    it("puts the better match first", () => {
        assert.equal(labels(match.find(rows, "ma"))[0], "Mail")
        assert.equal(labels(match.find(rows, "s"))[0], "Safari")
    })

    it("matches words as VS Code's command palette does", () => {
        const all = ["Git: Pull", "Go to Page", "Log Popup", "Visual Studio Code", "openGitProject"].map((label) => ({ label }))
        const words = (text) => { const at = new Map(); const found = match.find(all, text, at, "words"); return found.map(({ row }) => [row.label, at.get(row).map((each) => row.label[each]).join("")]) }
        assert.deepEqual(words("gp"), [["Git: Pull", "GP"], ["Go to Page", "GP"], ["openGitProject", "GP"]])
        assert.deepEqual(words("git pu"), [["Git: Pull", "GitPu"]])
        assert.deepEqual(words("vscode"), [["Visual Studio Code", "VSCode"]])
        assert.deepEqual(words("vis code"), [["Visual Studio Code", "VisCode"]])
        // Letters inside a word have to stand together, and words keep their order.
        assert.deepEqual(words("stdio"), [])
        assert.deepEqual(words("pull git"), [])
        assert.deepEqual(words("ull"), [["Git: Pull", "ull"]])
        // A whole word before the starts of several.
        assert.deepEqual(match.find([{ label: "Paste All Links" }, { label: "My Pal" }], "pal", undefined, "words").map(({ row }) => row.label), ["My Pal", "Paste All Links"])
        assert.deepEqual(words("p").map(([label]) => label), ["Git: Pull", "Go to Page", "Log Popup", "openGitProject"])
        assert.deepEqual(match.find([{ label: "Quit", keywords: ["vscode"] }], "vscode", undefined, "words").length, 1)
    })

    it("scores the best match with 1, and nothing without a text", () => {
        assert.deepEqual(match.find(rows, "ma").map((entry) => entry.score), [1, 1])
        assert.ok(match.find(rows, "s").at(-1).score < 1)
        assert.deepEqual([...new Set(match.find(rows, "").map((entry) => entry.score))], [0])
    })
})

describe("chords", () => {
    it("writes a chord in one spelling", () => {
        assert.equal(settings.normalizeChord("Cmd+Shift+P"), "shift+cmd+p")
        assert.equal(settings.normalizeChord("command+option+control+k"), "ctrl+alt+cmd+k")
        assert.equal(settings.normalizeChord("hyper+space"), "ctrl+alt+shift+cmd+space")
        assert.equal(settings.normalizeChord("cmd+return"), "cmd+enter")
        assert.equal(settings.normalizeChord("cmd++"), "cmd++")
    })

    it("does not read a chord with no key or two keys", () => {
        assert.equal(settings.normalizeChord("cmd+"), null)
        assert.equal(settings.normalizeChord("cmd+shift"), null)
        assert.equal(settings.normalizeChord("a+b"), null)
        assert.equal(settings.normalizeChord(""), null)
        assert.equal(settings.normalizeChord(undefined), null)
    })

    it("knows the keys the search field needs", () => {
        for (const chord of ["a", "shift+a", "space", "backspace", "left", "cmd+v", "cmd+a"]) assert.equal(settings.editsText(chord), true, chord)
        for (const chord of ["cmd+k", "alt+space", "tab", "ctrl+n", "cmd+enter", "shift+cmd+p"]) assert.equal(settings.editsText(chord), false, chord)
    })
})
