"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")

const DEFINE = { title: "Define Word", url: "raycast://extensions/someone/dictionary/define", arguments: { word: "${query}", language: "en" } }
const PAGE = { title: "Ask about Copy", url: "raycast://extensions/raycast/ai/ai-chat?launchType=userInitiated", fallbackText: "${clipboard}" }

function launcher({ commands, installed = true, clipboard } = {}) {
    const opened = []
    const system = () => ({ name: "system", commands: [{ id: "system.open", run: ({ target }) => { opened.push(target) } }], context: { clipboard: () => clipboard } })
    const made = setup([plugin("workbench"), system, plugin("raycast")], {
        settings: commands && JSON.stringify({ "raycast.commands": commands }),
        services: { expand: (path) => path, fs: { exists: () => installed } },
    })
    const open = async (query = "") => { made.kernel.enter({ query }); await tick() }
    return Object.assign(made, { opened, open })
}

describe("the commands of Raycast", () => {
    it("open by their deeplink, and the one for AI asks for a text", async () => {
        const made = launcher()
        assert.deepEqual(made.problems, [])
        await made.open("raycast")
        await made.host.pick("Raycast: Search Files")
        await tick()
        await made.open("raycast")
        await made.host.pick("Raycast: AI Chat")
        await made.host.type("salt & pepper")
        await made.host.pick("salt & pepper")
        await tick()
        assert.deepEqual(made.opened, [
            "raycast://extensions/raycast/file-search/search-files",
            "raycast://extensions/raycast/ai/ai-chat?fallbackText=salt%20%26%20pepper",
        ])
    })

    it("get their arguments as JSON that no typed text can break", async () => {
        const made = launcher({ commands: [DEFINE] })
        await made.open()
        await made.host.pick("Define Word")
        await made.host.type('a "b" ${clipboard}')
        await made.host.pick('a "b" ${clipboard}')
        await tick()
        assert.deepEqual(made.opened, ["raycast://extensions/someone/dictionary/define?arguments=%7B%22word%22%3A%22a%20%5C%22b%5C%22%20%24%7Bclipboard%7D%22%2C%22language%22%3A%22en%22%7D"])
    })

    it("get a typed text that finds nothing", async () => {
        const made = launcher({ commands: [DEFINE] })
        await made.open("zzqqy")
        await made.host.pick("Raycast: Open Command with Text zzqqy")
        await made.host.pick("Define Word")
        await tick()
        assert.deepEqual(made.opened, ["raycast://extensions/someone/dictionary/define?arguments=%7B%22word%22%3A%22zzqqy%22%2C%22language%22%3A%22en%22%7D"])
    })

    it("take what is copied, behind what the deeplink has already, and open nothing without it", async () => {
        const made = launcher({ commands: [PAGE], clipboard: "two\nlines" })
        await made.open()
        await made.host.pick("Ask about Copy")
        await tick()
        assert.deepEqual(made.opened, ["raycast://extensions/raycast/ai/ai-chat?launchType=userInitiated&fallbackText=two%0Alines"])
        const empty = launcher({ commands: [PAGE] })
        await empty.open()
        await empty.host.pick("Ask about Copy")
        await tick()
        assert.deepEqual([empty.opened, empty.host.alerts], [[], ["There is no clipboard now, which the command of Raycast needs"]])
    })

    it("are not there without Raycast", async () => {
        const made = launcher({ installed: false })
        await made.open("raycast")
        assert.deepEqual(made.host.labels().filter((label) => label.startsWith("Raycast")), [])
    })
})
