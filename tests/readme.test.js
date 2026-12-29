"use strict"

// The plugin in the README is run as a person would copy it.
const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const path = require("node:path")
const { setup, plugin, tick } = require("./fakehost.js")

const README = fs.readFileSync(path.join(__dirname, "..", "README.md"), "utf8")
const settle = async () => { for (let i = 0; i < 10; i++) await tick() }

function example() {
    const code = /## Write a plugin[\s\S]*?```js\n([\s\S]*?)```/.exec(README)?.[1]
    assert.ok(code, "the README has a plugin example")
    const module = { exports: null }
    new Function("module", code)(module)
    return module.exports
}

function launcher(settings = null) {
    const opened = []
    const made = setup([...["workbench", "files", "system"].map(plugin), example()], {
        settings,
        services: {
            home: "/Users/me", expand: (file) => file.replace(/^~/, "/Users/me"), after: () => {},
            fs: { list: (folder) => folder === "/Users/me/Notes" ? ["a.md", "photo.jpg", "b.md"] : folder === "/tmp/n" ? ["c.md"] : [], read: () => null, exists: () => true, isDirectory: () => false, modified: () => 0 },
            open: async (target) => { opened.push([target].flat()[0]); return { code: 0, stdout: "", stderr: "" } },
        },
    })
    return { ...made, opened }
}

describe("the plugin in the README", () => {
    it("loads without problems, lists the notes and opens the one picked", async () => {
        const { kernel, host, problems, opened } = launcher()
        assert.deepEqual(problems, [])
        kernel.enter({ query: "notes " })
        await settle()
        assert.deepEqual(host.labels(), ["a.md", "b.md"])
        await host.pick("b.md")
        await settle()
        assert.deepEqual(opened, ["/Users/me/Notes/b.md"])
    })

    it("offers the file actions on a note", async () => {
        const { kernel, host } = launcher()
        kernel.enter({ query: "notes " })
        await settle()
        kernel.press("cmd+k")
        await settle()
        for (const label of ["Copy Path", "Reveal in Finder"]) assert.ok(host.labels().some((each) => each.includes(label)), host.labels().join())
    })

    it("reads the folder from the settings, and opens it with its command", async () => {
        const { kernel, host, opened } = launcher('{ "notes.folder": "/tmp/n" }')
        kernel.enter({ query: "notes " })
        await settle()
        assert.deepEqual(host.labels(), ["c.md"])
        await kernel.executeCommand("notes.openFolder")
        assert.deepEqual(opened, ["/tmp/n"])
    })
})

describe("the lists in the README", () => {
    const code = /## Lists and their order[\s\S]*?```json\n([\s\S]*?)```/.exec(README)?.[1]
    const settings = `{ ${code} }`

    it("name sources that exist", () => {
        const { kernel, problems } = setup(["workbench", "apps", "browser", "files", "projects", "ssh", "windows", "zoxide"].map(plugin), { settings })
        assert.deepEqual(problems, [])
        const known = kernel.getSources().map((source) => source.name)
        const named = /Sources for this include ([^\n]*?)\. New/.exec(README)?.[1].match(/`[^`]+`/g).map((name) => name.slice(1, -1)) ?? []
        assert.ok(named.length > 5)
        for (const name of [...named, "projects", "browser.tabs"]) assert.ok(known.includes(name), name)
    })

    it("put the sections first and add a list of two sources", async () => {
        const source = (name, labels) => () => ({
            name: name.split(".")[0],
            sources: { [name]: { mode: "list", pickers: ["root"], rows: () => labels.map((label) => ({ kind: "test", id: label, label })) } },
        })
        const { kernel, host, problems } = setup([
            source("apps", ["App"]), source("browser.tabs", ["T1", "T2", "T3", "T4"]), source("projects", ["P1", "P2", "P3", "P4"]), plugin("workbench"),
        ], { settings })
        assert.deepEqual(problems, [])
        kernel.enter()
        await settle()
        assert.deepEqual(host.labels().slice(0, 6), ["P1", "P2", "P3", "T1", "T2", "T3"])
        kernel.enter()
        kernel.enter({ query: "work " })
        await settle()
        assert.deepEqual(host.labels(), ["P1", "P2", "P3", "P4", "T1", "T2", "T3", "T4"])
    })
})

describe("the settings in the README and the design notes", () => {
    const controls = (made) => made.kernel.settingsSchema().properties

    for (const [file, after] of [["README.md", "### Settings of a plugin"], ["devdocs/design.md", "### Settings of a plugin"]]) {
        it(`${file} declares settings that load and are checked`, () => {
            const text = fs.readFileSync(path.join(__dirname, "..", file), "utf8")
            const code = /```js\n([\s\S]*?)```/.exec(text.slice(text.indexOf(after)))?.[1]
            const { configuration } = new Function(`return { ${code} }`)()
            const made = setup([() => ({ name: "mine", configuration })])
            assert.deepEqual(made.problems, [])
            for (const key of Object.keys(configuration)) assert.ok(controls(made)[`mine.${key}`], key)
            const list = Object.keys(configuration).find((key) => configuration[key].type === "array")
            const wrong = setup([() => ({ name: "mine", configuration })], { settings: JSON.stringify({ [`mine.${list}`]: [{}] }) })
            assert.equal(wrong.problems.length, 1)
        })
    }

    it("links only to headings that exist", () => {
        const headings = (text) => [...text.matchAll(/^#+ (.*)$/gm)].map(([, title]) => title.toLowerCase().replace(/[^\w\- ]/g, "").replace(/ /g, "-"))
        const design = headings(fs.readFileSync(path.join(__dirname, "..", "devdocs/design.md"), "utf8"))
        for (const [, anchor] of README.matchAll(/\]\(#([^)]+)\)/g)) assert.ok(headings(README).includes(anchor), anchor)
        for (const [, anchor] of README.matchAll(/\]\(devdocs\/design\.md#([^)]+)\)/g)) assert.ok(design.includes(anchor), anchor)
    })
})
