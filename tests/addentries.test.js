// A link and a snippet made from what is in front, written by the settings window into the person's own files.

"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")
const jsonc = require("../CommandLayer.spoon2/lib/jsonc.js")

/** A launcher with files as texts, and what is in front as context keys. */
function launcher({ files = {}, front = {} } = {}) {
    const texts = { "settings.json": null, ...files }
    const opened = []
    const inFront = () => ({ name: "front", context: Object.fromEntries(["activeTab", "finderSelection", "openDocument", "selectedText", "wholeSelectedText", "clipboard"].map((key) => [key, async () => front[key]])) })
    const made = setup([plugin("workbench"), plugin("settingswindow"), inFront, plugin("quicklinks"), plugin("snippets"),
        () => ({ name: "system", commands: [{ id: "system.open", run: (args) => { opened.push(["system.open", args]) } }] }),
        () => ({ name: "browser", commands: [{ id: "browser.open", run: (args) => { opened.push(["browser.open", args]) } }],
            sources: { "browser.typedUrl": { mode: "search", rows: (query) => query.includes(".") ? [{ kind: "url", id: query, url: `https://${query}`, label: query }] : [] } } }),
    ], {
        settings: texts["settings.json"] ?? undefined,
        services: {
            userDir: () => "/u", userPath: (name) => `/u/${name}`, expand: (path) => path, after: () => {},
            readUserFile: (name) => texts[name] ?? null, writeUserFile: (name, text) => { texts[name] = text; return true },
            fs: { list: (folder) => Object.keys(texts).filter((name) => `/u/${name}`.startsWith(`${folder}/`)).map((name) => `/u/${name}`.slice(folder.length + 1)), read: (path) => texts[path.slice(3)] ?? null, modified: () => 1, exists: () => false, isDirectory: () => false },
            settingsWindow: { connect: () => {}, disconnect: () => {}, open: () => true },
        },
    })
    const wait = async () => { for (let i = 0; i < 20; i++) await tick() }
    /** Picks a command, picks its first answer by the label, and types the name over what is in the field. */
    async function add(id, label, name) {
        made.kernel.enter({ query: ">" })
        await wait()
        await made.host.pick(id)
        await wait()
        const labels = made.host.labels()
        if (label === undefined) return labels
        await made.host.pick(label)
        await wait()
        const suggested = made.host.view.query
        if (name !== undefined) await made.host.type(name)
        made.host.presenter.onPick(0, [])
        await wait()
        return suggested
    }
    return Object.assign(made, { texts, opened, add, wait, links: () => jsonc.parse(texts["settings.json"]).value["quicklinks.links"] })
}
const PAGE = { kind: "tab", id: "1", url: "https://example.org/a?b=${c}", label: "A page", command: "x" }

describe("Add Quicklink", () => {
    it("makes a link of the page in front, and keeps the others and the comments", async () => {
        const made = launcher({ files: { "settings.json": '{\n  // mine\n  "quicklinks.links": [\n    { "title": "Wiki", "url": "https://w.example" } // home\n  ]\n}\n' }, front: { activeTab: PAGE } })
        assert.equal(await made.add("Quicklinks: Add Quicklink…", "A page", "Shop"), "A page")
        assert.match(made.texts["settings.json"], /\/\/ mine[^]*\/\/ home/)
        assert.deepEqual(made.links(), [{ title: "Wiki", url: "https://w.example" }, { title: "Shop", url: "https://example.org/a?b=$%7Bc}" }])
        assert.deepEqual(made.host.alerts, ["Added to Quicklinks: Shop"])
    })

    it("offers a file, an address that is selected or copied, and one that is typed, but no other text", async () => {
        const front = { finderSelection: { kind: "file", id: "/a/b #1.pdf", path: "/a/b #1.pdf", label: "b #1.pdf" }, selectedText: { kind: "text", text: "only words" }, clipboard: " https://copied.example/x " }
        const made = launcher({ front })
        assert.deepEqual(await made.add("Quicklinks: Add Quicklink…"), ["b #1.pdf", "https://copied.example/x"])
        await made.host.type("typed.example")
        assert.deepEqual(made.host.labels(), ["typed.example"])
        made.kernel.hide()
        await made.add("Quicklinks: Add Quicklink…", "b #1.pdf")
        assert.deepEqual(made.links().at(-1), { title: "b #1.pdf", url: "file:///a/b%20%231.pdf" })
        // The shipped searches are still there, as they are when the settings window adds one.
        assert.ok(made.links().length > 1)
        const file = launcher({ files: { "settings.json": made.texts["settings.json"] } })
        file.kernel.enter()
        await file.wait()
        await file.host.pick("b #1.pdf")
        assert.deepEqual(file.opened, [["system.open", { target: "file:///a/b%20%231.pdf" }]])
    })

    it("does not touch a file with a mistake, nor take a name twice", async () => {
        const broken = '{ "quicklinks.links": [ }'
        const made = launcher({ files: { "settings.json": broken }, front: { activeTab: PAGE } })
        await made.add("Quicklinks: Add Quicklink…", "A page")
        assert.equal(made.texts["settings.json"], broken)
        assert.match(made.host.alerts.at(-1), /settings\.json was not changed/)
        const twice = launcher({ files: { "settings.json": '{ "quicklinks.links": [{ "title": "A page", "url": "https://w.example" }] }' }, front: { activeTab: PAGE } })
        await twice.add("Quicklinks: Add Quicklink…", "A page")
        assert.deepEqual([twice.links().length, twice.host.alerts], [1, ['There is a link "A page" already']])
    })
})

describe("Add Snippet", () => {
    const text = "Costs $5 and ${x}\nC:\\new\\$y {a}"

    it("keeps the copied text as it is, in a new file", async () => {
        const made = launcher({ front: { clipboard: text } })
        await made.add("Snippets: Add Snippet…", "Costs $5 and ${x} C:\\new\\$y {a}", "Price")
        assert.deepEqual(made.host.alerts, ["Added to Snippets: Price"])
        const { readSnippets, textOf } = require("../CommandLayer.spoon2/lib/snippets.js")
        const { snippets: [snippet] } = readSnippets(jsonc.parse(made.texts["snippets/my.code-snippets"]).value, undefined, false)
        assert.deepEqual([snippet.name, textOf(snippet.nodes, new Map(), {}).text], ["Price", text])
    })

    it("writes into the file that is there, offers the selected text first, and leaves a file with a mistake", async () => {
        const mine = '{\n  // mine\n  "Hi": { "body": "Hello" }\n}\n'
        const front = { wholeSelectedText: { kind: "text", text: "selected" }, clipboard: "copied" }
        const made = launcher({ files: { "snippets/a.code-snippets": mine }, front })
        assert.deepEqual(await made.add("Snippets: Add Snippet…"), ["selected", "copied"])
        made.kernel.hide()
        await made.add("Snippets: Add Snippet…", "selected", "New")
        assert.equal(made.texts["snippets/a.code-snippets"], '{\n  // mine\n  "Hi": { "body": "Hello" },\n  "New": {\n    "body": "selected"\n  }\n}\n')
        await made.add("Snippets: Add Snippet…", "selected", "Hi")
        assert.equal(made.host.alerts.at(-1), 'There is a snippet "Hi" already')
        const broken = launcher({ files: { "snippets/a.code-snippets": "{ 1" }, front })
        await broken.add("Snippets: Add Snippet…", "selected", "New")
        assert.equal(broken.texts["snippets/a.code-snippets"], "{ 1")
        assert.match(broken.host.alerts.at(-1), /a\.code-snippets|Correct this/)
    })
})
