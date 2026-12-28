"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const match = require("../CommandLayer.spoon2/core/match.js")
const frecencyStore = require("../CommandLayer.spoon2/core/frecency.js")
const settings = require("../CommandLayer.spoon2/core/settings.js")

const HOUR = 3600_000
const labels = (rows) => rows.map((row) => row.label)

describe("frecency", () => {
    it("scores a pick by its age, as zoxide does", () => {
        const store = frecencyStore.create()
        const now = 100 * 24 * HOUR
        store.add("a", now)
        store.add("a", now)
        // Rank 2: x4 within the hour, x2 within the day, x0.5 within the week, x0.25 after.
        assert.equal(store.score("a", now + HOUR / 2), 8)
        assert.equal(store.score("a", now + 2 * HOUR), 4)
        assert.equal(store.score("a", now + 2 * 24 * HOUR), 1)
        assert.equal(store.score("a", now + 8 * 24 * HOUR), 0.5)
        assert.equal(store.score("never", now), 0)
        assert.equal(store.last("a"), now)
    })

    it("shrinks every rank to 90% of maxAge when the sum passes it, and forgets ranks below 1", () => {
        const store = frecencyStore.create({ maxAge: 10 })
        for (let i = 0; i < 10; i++) store.add("often", 0)
        store.add("once", 0)
        // Sum 11 > 10: factor 9/11. often 10 -> 8.18, once 1 -> 0.82, forgotten.
        const { entries } = store.toJSON()
        assert.ok(Math.abs(entries.often.rank - 90 / 11) < 1e-9)
        assert.equal(entries.once, undefined)
    })

    it("comes back from what it saved, and forgets a key", () => {
        const first = frecencyStore.create()
        first.add("a", 5)
        const second = frecencyStore.create(JSON.parse(JSON.stringify(first.toJSON())))
        assert.equal(second.score("a", 5), 4)
        second.remove("a")
        assert.equal(second.score("a", 5), 0)
    })
})

describe("match", () => {
    const rows = [
        { label: "Safari" }, { label: "System Settings" }, { label: "Visual Studio Code", keywords: ["vscode"] },
        { label: "Mail" }, { label: "Maps" },
    ]

    it("keeps every row in order for an empty query", () => {
        assert.deepEqual(labels(match.rank(rows, "")), labels(rows))
        assert.deepEqual(labels(match.rank(rows, "  ")), labels(rows))
    })

    it("matches letters in order and drops what does not match", () => {
        assert.deepEqual(labels(match.rank(rows, "sfr")), ["Safari"])
        assert.deepEqual(labels(match.rank(rows, "xyz")), [])
    })

    it("needs every word of the query", () => {
        assert.deepEqual(labels(match.rank(rows, "s set")), ["System Settings"])
        assert.deepEqual(labels(match.rank(rows, "ma il")), ["Mail"])
    })

    it("matches keywords beside the label", () => {
        assert.deepEqual(labels(match.rank(rows, "vscode")), ["Visual Studio Code"])
    })

    it("puts the better match first", () => {
        assert.equal(labels(match.rank(rows, "ma"))[0], "Mail")
        assert.equal(labels(match.rank(rows, "s"))[0], "Safari")
    })

    it("lets a row picked often climb over an equal match, and never over a much better one", () => {
        const often = (row) => row.label === "Maps" ? 100 : 0
        assert.deepEqual(labels(match.rank(rows, "ma", often)), ["Maps", "Mail"])
        const code = (row) => row.label === "Visual Studio Code" ? 100 : 0
        assert.equal(labels(match.rank(rows, "safari", code))[0], "Safari")
        assert.deepEqual(labels(match.rank(rows, "", often))[0], "Maps")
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
