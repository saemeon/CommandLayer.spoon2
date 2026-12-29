"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")

const CLIPBOARD = "raycast://extensions/raycast/clipboard-history/clipboard-history"
const FILES = "raycast://extensions/raycast/file-search/search-files"
const EMOJI = { title: "Raycast: Emoji", url: "raycast://extensions/raycast/emoji-symbols/search-emoji-symbols" }

// Loads the plugin with the real system plugin on an `open` that only records its targets.
// `folders` is `{ path: { modified, files: { name: text } } }`.
function launcher({ installed = true, code = 0, settings = {}, folders = {} } = {}) {
    const opened = []
    const reads = []
    const made = setup([plugin("workbench"), plugin("system"), plugin("raycast")], {
        settings: JSON.stringify(settings),
        services: {
            fs: {
                exists: (path) => installed && path === "/Applications/Raycast.app",
                isDirectory: (path) => path in folders,
                list: (path) => Object.keys(folders[path]?.files ?? {}),
                modified: (path) => folders[path]?.modified ?? 0,
                read: (path) => {
                    reads.push(path)
                    const at = path.lastIndexOf("/")
                    return folders[path.slice(0, at)]?.files[path.slice(at + 1)] ?? null
                },
            },
            open: async (target) => { opened.push(target); return { code } },
        },
    })
    const rows = () => made.host.view.rows.filter((row) => row.kind === "raycastCommand")
    const labels = () => rows().map((row) => row.label).sort()
    return Object.assign(made, { opened, reads, rows, labels })
}

async function open(made) {
    made.kernel.enter({ query: "" })
    await tick()
}

const messages = (made) => made.kernel.getProblems().map((entry) => entry.message)

describe("raycast.open", () => {
    it("opens a deeplink when it runs by id", async () => {
        const { kernel, host, opened, problems } = launcher()
        assert.deepEqual(problems, [])
        await kernel.executeCommand("raycast.open", { target: EMOJI.url })
        assert.deepEqual(opened, [[EMOJI.url]])
        assert.deepEqual(host.alerts, [])
    })

    it("adds the fallback text encoded, after a ? or after the arguments there are", async () => {
        const { kernel, opened } = launcher()
        await kernel.executeCommand("raycast.open", { target: FILES, fallbackText: "salt & pepper" })
        await kernel.executeCommand("raycast.open", { target: `${FILES}?launchType=userInitiated`, fallbackText: "a" })
        assert.deepEqual(opened, [[`${FILES}?fallbackText=salt%20%26%20pepper`], [`${FILES}?launchType=userInitiated&fallbackText=a`]])
    })

    it("says so, and opens nothing, without a deeplink or without Raycast", async () => {
        const { kernel, host, opened } = launcher()
        await kernel.executeCommand("raycast.open", {})
        assert.deepEqual(host.alerts, ["Raycast: there is no deeplink to open"])
        const without = launcher({ installed: false })
        await without.kernel.executeCommand("raycast.open", { target: FILES })
        assert.deepEqual(without.host.alerts, ["Raycast is not installed"])
        assert.deepEqual([...opened, ...without.opened], [])
    })

    it("is in no list", async () => {
        const made = launcher()
        made.kernel.enter({ query: ">" })
        await tick()
        assert.equal(made.host.labels().some((label) => /raycast/i.test(label) && !label.includes("Confetti")), false)
        assert.equal(made.host.labels().includes("System: Lock Screen"), true)
    })
})

describe("raycast.commands", () => {
    it("ships Clipboard History and Search Files, and a pick opens the deeplink", async () => {
        const made = launcher()
        await open(made)
        assert.deepEqual(made.labels(), ["Raycast: Clipboard History", "Raycast: Search Files"])
        assert.deepEqual(made.rows()[0].icon, { app: "com.raycast.macos" })
        await made.host.pick("Raycast: Clipboard History")
        assert.deepEqual(made.opened, [[CLIPBOARD]])
        assert.equal(made.host.visible, false)
    })

    it("shows the deeplinks of the setting in place of the shipped ones", async () => {
        const made = launcher({ settings: { "raycast.commands": [EMOJI] } })
        await open(made)
        assert.deepEqual(made.labels(), ["Raycast: Emoji"])
        await made.host.pick("Raycast: Emoji")
        assert.deepEqual(made.opened, [[EMOJI.url]])
    })

    it("names the row in the alert when its deeplink does not open", async () => {
        const made = launcher({ code: 1, settings: { "raycast.commands": [EMOJI] } })
        await open(made)
        await made.host.pick("Raycast: Emoji")
        assert.deepEqual(made.host.alerts, ["Could not open Raycast: Emoji"])
    })

    it("shows each wrong entry as one problem and keeps the others", async () => {
        const made = launcher({ settings: { "raycast.commands": [{ title: "No url" }, EMOJI, null, { title: " ", url: FILES }] } })
        await open(made)
        assert.deepEqual(made.labels(), ["Raycast: Emoji"])
        await made.host.escape()
        await open(made)
        assert.deepEqual(messages(made), ["raycast.commands, entry 1: needs a url", "raycast.commands, entry 3: must be object, not null", "raycast.commands, entry 4: needs a title"])
    })

    it("gives no rows without Raycast", async () => {
        const made = launcher({ installed: false, settings: { "raycast.scriptDirectories": ["~/scripts"] }, folders: { "~/scripts": { modified: 1, files: { "a.sh": "# @raycast.title A" } } } })
        await open(made)
        assert.deepEqual(made.labels(), [])
    })
})

describe("raycast.scriptDirectories", () => {
    const settings = { "raycast.commands": [], "raycast.scriptDirectories": ["~/scripts"] }

    it("makes a row of each file with a title in its header, which Raycast runs by the file's name", async () => {
        const folders = {
            "~/scripts": {
                modified: 1,
                files: {
                    "say-hello.sh": "#!/bin/bash\n# @raycast.schemaVersion 1\n# @raycast.title Say Hello  \n# @raycast.packageName Greetings\necho hello",
                    "my timer.js": "// @raycast.title Start Timer\n// @raycast.title Second Title",
                    "lock.applescript": "-- @raycast.title Lock Up",
                    "notes.txt": "no header",
                    "late.sh": `${"\n".repeat(40)}# @raycast.title Too Late`,
                    ".hidden.sh": "# @raycast.title Hidden",
                    subfolder: null,
                },
            },
        }
        const made = launcher({ settings, folders })
        await open(made)
        assert.deepEqual(made.labels(), ["Lock Up", "Say Hello", "Start Timer"])
        const description = (label) => made.rows().find((row) => row.label === label).description
        assert.equal(description("Say Hello"), "Raycast script · Greetings")
        assert.equal(description("Lock Up"), "Raycast script")
        await made.host.pick("Say Hello")
        await open(made)
        await made.host.pick("Start Timer")
        assert.deepEqual(made.opened, [["raycast://script-commands/say-hello"], ["raycast://script-commands/my%20timer"]])
    })

    it("reads the files again only when the folder changed", async () => {
        const folders = { "~/scripts": { modified: 1, files: { "a.sh": "# @raycast.title A" } } }
        const made = launcher({ settings, folders })
        await open(made)
        await made.host.escape()
        await open(made)
        assert.deepEqual(made.labels(), ["A"])
        assert.deepEqual(made.reads, ["~/scripts/a.sh"])
        await made.host.escape()
        folders["~/scripts"] = { modified: 2, files: { "b.sh": "# @raycast.title B" } }
        await open(made)
        assert.deepEqual(made.labels(), ["B"])
    })

    it("shows an entry that is not a folder as one problem and keeps the others", async () => {
        const folders = { "~/scripts": { modified: 1, files: { "a.sh": "# @raycast.title A" } } }
        const made = launcher({ settings: { ...settings, "raycast.scriptDirectories": ["~/gone", 3, "~/scripts"] }, folders })
        await open(made)
        assert.deepEqual(made.labels(), ["A"])
        await made.host.escape()
        await open(made)
        assert.deepEqual(messages(made), ["raycast.scriptDirectories, entry 2: must be string, not number", 'raycast.scriptDirectories: "~/gone" is not a folder'])
    })
})
