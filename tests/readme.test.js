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
