"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")

const KEYS = '[{ "key": "cmd+k", "command": "quickOpen.showActions" }]'
const things = (labels) => () => ({
    name: "things", commands: [{ id: "things.go", run() {} }],
    sources: { things: { mode: "list", pickers: ["list"], rows: () => labels.map((label) => ({ kind: "thing", id: label, label, command: "things.go" })) } },
    pickers: [{ name: "list" }], configurationDefaults: { "quickOpen.defaultPicker": "list", "quickOpen.preserveInput": 0 },
})
const start = (labels, settings = {}, options = {}) => setup([things(labels), plugin("ranking")], { settings: JSON.stringify(settings), keybindings: KEYS, ...options })

/** Opens the launcher, types, and returns what is shown. */
async function shown({ kernel, host }, text = "") {
    kernel.hide()
    await tick()
    kernel.enter()
    await tick()
    if (text) await host.type(text)
    return host.labels()
}
async function pick(made, label, text = "") {
    await shown(made, text)
    await made.host.pick(label)
}

const ZOOM = ["Zoom In", "Zoom Out", "Zoom Reset"]

describe("the order by use", () => {
    it("puts what was used last first, however often another was used", async () => {
        const made = start(ZOOM)
        for (const label of ["Zoom Out", "Zoom Out", "Zoom Out", "Zoom Reset"]) await pick(made, label, "zoom")
        assert.deepEqual(await shown(made), ["Zoom Reset", "Zoom Out", "Zoom In"])
        assert.deepEqual(await shown(made, "zoom"), ["Zoom Reset", "Zoom Out", "Zoom In"])
    })

    it("counts how often with frequency, and lets older picks fade with frecency", async () => {
        const often = [..."AAA", ..."BB"]
        const order = async (usage, picks) => {
            const made = start(["C", "B", "A"], { "ranking.usage": usage })
            for (const label of picks) await pick(made, label)
            return (await shown(made)).join("")
        }
        assert.equal(await order("recency", often), "BAC")
        assert.equal(await order("frequency", often), "ABC")
        assert.equal(await order("frecency", often), "ABC")
        // 31 picks later, three picks count 3 * 0.97^31 = 1.17, and two new ones 1.97.
        const later = [..."AAA", ..."C".repeat(29), ..."BB"]
        assert.equal(await order("frequency", later), "CAB")
        assert.equal(await order("frecency", later), "CBA")
    })

    it("starts again with what was saved, and takes over what version 0.70 kept", async () => {
        const made = start(ZOOM)
        await pick(made, "Zoom Out", "zoom")
        const again = start(ZOOM, {}, { state: JSON.parse(JSON.stringify(made.host.saved)) })
        assert.equal((await shown(again))[0], "Zoom Out")
        const old = {
            frecency: { entries: { "thing:Zoom In": { rank: 9, last: 100 }, "thing:Zoom Reset": { rank: 1, last: 200 } } },
            learned: { entries: { "zoom\nthing:Zoom In": { rank: 1, last: 100 } } },
        }
        const from = async (settings, text) => (await shown(start(ZOOM, settings, { state: old }), text))[0]
        assert.equal(await from({}), "Zoom Reset")
        assert.equal(await from({ "ranking.usage": "frequency" }), "Zoom In")
        assert.equal(await from({}, "zoom"), "Zoom In")
    })

    it("counts a row once its command ran, and not when its question is left", async () => {
        const asks = () => ({ ...things(ZOOM)(), commands: [{ id: "things.go", args: { how: { options: ["Fast", "Slow"] } }, run() {} }] })
        const first = async (settings, leave) => {
            const made = setup([asks, plugin("ranking")], { settings: JSON.stringify(settings), keybindings: KEYS })
            await pick(made, "Zoom Out")
            await tick()
            assert.deepEqual(made.host.labels(), ["Fast", "Slow"])
            await (leave ? made.host.escape() : made.host.pick("Fast"))
            await tick()
            return (await shown(made))[0]
        }
        assert.deepEqual([await first({}, false), await first({}, true), await first({ "quickOpen.countUnfinished": true }, true)], ["Zoom Out", "Zoom In", "Zoom Out"])
    })

    it("counts a command run by its key, also over a reload", async () => {
        const two = () => ({ name: "two", commands: ["a", "b"].map((id) => ({ id: `two.${id}`, title: id, run() {} })), pickers: [{ name: "list", sources: ["commands"] }], configurationDefaults: { "quickOpen.defaultPicker": "list" } })
        const made = setup([two, plugin("ranking")], { keybindings: '[{ "key": "ctrl+b", "command": "two.b", "global": true }]' })
        made.kernel.press("ctrl+b")
        await tick()
        made.kernel.start({})
        assert.equal((await shown(made))[0], "b")
    })

    it("keeps its numbers when the files are read again", async () => {
        const made = start(ZOOM)
        await pick(made, "Zoom Out")
        made.kernel.start({ settings: "{}" })
        assert.equal((await shown(made))[0], "Zoom Out")
    })
})

describe("what use does once something is typed", () => {
    // "ma" fits Mail and Maps as well, and Gmail Archive less.
    const LABELS = ["Mail", "Maps", "Gmail Archive"]
    const order = async (whenTyped, picks, settings = {}) => {
        const made = start(LABELS, { "ranking.whenTyped": whenTyped, "ranking.learn": false, ...settings })
        for (const label of picks) await pick(made, label)
        return shown(made, "ma")
    }

    it("is nothing with ignore", async () => {
        assert.deepEqual(await order("ignore", ["Gmail Archive", "Maps"]), LABELS)
    })
    it("decides between equal matches with tiebreak", async () => {
        assert.deepEqual(await order("tiebreak", ["Maps", "Gmail Archive"]), ["Maps", "Mail", "Gmail Archive"])
    })
    it("puts every used row first with first", async () => {
        assert.deepEqual(await order("first", ["Maps", "Gmail Archive"]), ["Gmail Archive", "Maps", "Mail"])
    })
    it("lifts a row over a match about as good with bonus, and not over a much better one", async () => {
        assert.deepEqual((await order("bonus", ["Maps"])).slice(0, 2), ["Maps", "Mail"])
        const made = start(["Safari", "Some Fancy Archive Radio Item"])
        await pick(made, "Some Fancy Archive Radio Item")
        assert.equal((await shown(made, "safari"))[0], "Safari")
    })
})

describe("what was picked for a text", () => {
    it("comes first for that text only, and stays so without more picks", async () => {
        const made = start(["TextEdit", "Terminal", "Things"])
        await pick(made, "Things", "t")
        for (let i = 0; i < 40; i++) await pick(made, "Terminal")
        assert.equal((await shown(made, " T "))[0], "Things")
        assert.equal((await shown(made, "te"))[0], "Terminal")
    })

    it("puts the row picked last for it before the others picked for it", async () => {
        const made = start(ZOOM, { "ranking.whenTyped": "ignore" })
        for (const label of ["Zoom Out", "Zoom Reset"]) await pick(made, label, "zoom")
        assert.deepEqual(await shown(made, "zoom"), ["Zoom Reset", "Zoom Out", "Zoom In"])
    })

    it("is not looked at when learning is off", async () => {
        const made = start(["TextEdit", "Terminal", "Things"], { "ranking.learn": false, "ranking.whenTyped": "ignore" })
        await pick(made, "Terminal", "t")
        assert.notEqual((await shown(made, "t"))[0], "Terminal")
    })

    it("is kept for a short text only", async () => {
        const made = start(["Terminal"])
        await pick(made, "Terminal")
        assert.deepEqual(Object.keys(made.host.saved.rankings.ranking.used), ["\nthing:Terminal"])
    })
})

describe("the rows you used and the others", () => {
    const rows = async (made) => { await shown(made); return made.host.view.rows.map((row) => [row.label, row.section]) }

    it("have headings, once some were used and not all", async () => {
        const made = start(["Pear", "Apple", "Fig"])
        assert.deepEqual(await rows(made), [["Pear", undefined], ["Apple", undefined], ["Fig", undefined]])
        await pick(made, "Fig")
        assert.deepEqual(await rows(made), [["Fig", "Recently used"], ["Pear", "Other"], ["Apple", "Other"]])
        await made.host.type("p")
        assert.ok(made.host.view.rows.every((row) => row.section === undefined))
        await pick(made, "Apple")
        await pick(made, "Pear")
        assert.deepEqual(await rows(made), [["Pear", undefined], ["Apple", undefined], ["Fig", undefined]])
    })

    it("keep their headings while you type, where use decides first", async () => {
        const made = start(["Pear", "Apple", "Plum", "Grape"], { "ranking.whenTyped": "first" })
        await pick(made, "Plum")
        const typed = async (text) => { await made.host.type(text); return made.host.view.rows.map((row) => [row.label, row.section]) }
        await shown(made)
        const found = await typed("p")
        assert.deepEqual([found[0], new Set(found.slice(1).map(([, section]) => section))], [["Plum", "Recently used"], new Set(["Other"])])
        assert.deepEqual([found.length, made.host.view.rows[0].positions], [4, [0]], "the letters that match stay marked")
        // Of the rows found none was used, so there is nothing to tell apart.
        assert.deepEqual(await typed("pear"), [["Pear", undefined]])
        for (const settings of [{ "ranking.whenTyped": "first", "ranking.sections": false }, { "ranking.whenTyped": "bonus" }]) {
            const other = start(["Pear", "Plum"], settings)
            await pick(other, "Plum")
            await shown(other)
            await other.host.type("p")
            assert.deepEqual(other.host.view.rows.map((row) => row.section), [undefined, undefined], JSON.stringify(settings))
        }
    })

    it("are the last used up to a number, then all by name, as in VS Code", async () => {
        const made = start(["Pear", "Apple", "Fig", "Kiwi"], { "ranking.history": 2, "ranking.unused": "alphabetical", "ranking.sections": false })
        assert.deepEqual((await rows(made)).map(([label]) => label), ["Apple", "Fig", "Kiwi", "Pear"])
        for (const label of ["Kiwi", "Pear", "Fig"]) await pick(made, label)
        assert.deepEqual(await rows(made), [["Fig", undefined], ["Pear", undefined], ["Apple", undefined], ["Kiwi", undefined]])
    })
})

describe("shift+return", () => {
    const runs = []
    const zoom = () => ({
        name: "zoom", configurationDefaults: { "quickOpen.defaultPicker": "list" },
        commands: [
            ...["In", "Out"].map((label) => ({ id: `zoom.${label}`, title: `Zoom ${label}`, run: () => { runs.push(label) } })),
            { id: "zoom.to", title: "Zoom To", args: { size: { options: ["50", "100"] } }, run: ({ size }) => { runs.push(size) } },
        ],
        pickers: [{ name: "list", sources: ["commands"] }, { name: "more" }],
        sources: { "zoom.off": { mode: "list", pickers: ["list"], rows: () => [{ label: "Off", enabled: false, command: "zoom.In" }] } },
    })
    const open = async (keybindings) => {
        runs.length = 0
        const made = setup([zoom, plugin("ranking")], { keybindings: JSON.stringify(keybindings ?? [{ key: "shift+enter", command: "quickOpen.acceptInBackground" }]) })
        await shown(made, "zoom")
        return made
    }

    it("runs the row and keeps the launcher open on it, with the text", async () => {
        const made = await open()
        await made.host.pick("Zoom Out", ["shift"])
        assert.deepEqual([made.host.visible, made.host.view.query, made.host.labels()[made.host.view.selected]], [true, "zoom", "Zoom Out"])
        await made.host.pick("Zoom Out", ["shift"])
        assert.deepEqual(runs, ["Out", "Out"])
        // It is a use like any other, and return closes as before.
        assert.equal(made.host.labels()[0], "Zoom Out")
        await made.host.pick("Zoom Out")
        assert.deepEqual([made.kernel.isOpen(), runs.length], [false, 3])
    })

    it("comes back to the list after a question, whose answer it can pick too", async () => {
        const made = await open()
        await made.host.pick("Zoom To", ["shift"])
        await made.host.pick("100", ["shift"])
        assert.deepEqual([runs, made.kernel.isOpen(), made.host.view.query], [["100"], true, "zoom"])
    })

    it("does nothing on a row that cannot be picked, and works as another key", async () => {
        const made = await open([{ key: "ctrl+enter", command: "quickOpen.acceptInBackground" }])
        await made.host.type("")
        await made.host.pick("Off", ["ctrl"])
        assert.deepEqual([runs, made.kernel.isOpen()], [[], true])
        await made.host.pick("Zoom In", ["ctrl"])
        assert.deepEqual([runs, made.kernel.isOpen()], [["In"], true])
        assert.deepEqual(made.kernel.chords().open, [])
    })
})

describe("Reset Ranking", () => {
    it("forgets one row, with cmd+k on it, and is offered only for a row that was used", async () => {
        const made = start(ZOOM)
        await pick(made, "Zoom Out", "zoom")
        await pick(made, "Zoom Reset", "zoom")
        await shown(made)
        const actions = async (label) => { made.host.highlight(label); made.kernel.press("cmd+k"); await tick(); return made.host.labels() }
        assert.ok(!(await actions("Zoom In")).some((label) => /Reset Ranking/.test(label)))
        await shown(made)
        const label = (await actions("Zoom Reset")).find((each) => /Reset Ranking/.test(each))
        await made.host.pick(label)
        assert.deepEqual(await shown(made), ["Zoom Out", "Zoom In", "Zoom Reset"])
        assert.deepEqual(Object.keys(made.host.saved.rankings.ranking.used).filter((key) => key.includes("Zoom Reset")), [])
    })

    it("forgets everything after a question", async () => {
        const made = start(ZOOM)
        await pick(made, "Zoom Out", "zoom")
        made.kernel.executeCommand("ranking.resetAll")
        await tick()
        await made.host.pick("Yes")
        assert.deepEqual(await shown(made), ZOOM)
    })
})

describe("another ranker", () => {
    const by = (ranker) => () => ({ name: "mine", rankers: { mine: ranker } })
    const run = (ranker, settings = { "quickOpen.ranker": "mine" }) => setup([things(ZOOM), plugin("ranking"), by(ranker)], { settings: JSON.stringify(settings), state: undefined })

    it("is chosen by a setting, is told of each pick, and gets back what it saved", async () => {
        const told = []
        const loaded = []
        const ranker = { rank: (found) => [...found].reverse(), picked: (key, text) => { told.push([key, text]) }, save: () => told.length, load: (saved) => loaded.push(saved) }
        const made = run(ranker)
        assert.deepEqual(made.problems, [])
        assert.deepEqual(await shown(made), [...ZOOM].reverse())
        await made.host.type("zoom")
        await made.host.pick("Zoom In")
        assert.deepEqual(told, [["thing:Zoom In", "zoom"]])
        assert.deepEqual(made.host.saved.rankings, { mine: 1 })
        made.kernel.start({ settings: '{ "quickOpen.ranker": "mine" }' })
        assert.deepEqual(loaded, [undefined, 1])
    })

    it("loses no row, and adds none", async () => {
        const made = run({ rank: (found) => [found[2], { row: { label: "Foreign" }, key: "x", score: 1 }] })
        assert.deepEqual(await shown(made), ["Zoom Reset", "Zoom In", "Zoom Out"])
    })

    it("is a problem shown when it fails, and the better match comes first then", async () => {
        const made = run({ rank: () => { throw new Error("no") } })
        assert.deepEqual(await shown(made), ZOOM)
        assert.deepEqual(await shown(made), ZOOM)
        assert.deepEqual(made.kernel.getProblems().map((each) => each.message), ['the ranker "mine" failed: no'])
        assert.deepEqual(run({}, {}).problems.map((each) => each.message), ['rankers, mine: has no function "rank"'])
    })

    it("is not needed: without one the rows keep their order", async () => {
        for (const settings of [{ "quickOpen.ranker": "" }, { "ranking.enabled": false }]) {
            const made = start(ZOOM, settings)
            assert.deepEqual(made.problems, [])
            await pick(made, "Zoom Out")
            assert.deepEqual(await shown(made), ZOOM)
        }
    })
})
