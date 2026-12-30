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
