"use strict"

// Each recipe of the page Recipes is loaded with the plugins that are on by default, as by a person who copies it.
const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const path = require("node:path")
const { setup, plugin, tick } = require("./fakehost.js")

const ROOT = path.join(__dirname, "..")
const PLUGINS = fs.readdirSync(path.join(ROOT, "CommandLayer.spoon2/plugins")).map((file) => plugin(file.replace(/\.js$/, "")))
const PAGE = fs.readFileSync(path.join(ROOT, "docs/use/recipes.md"), "utf8")
const settle = async () => { for (let i = 0; i < 20; i++) await tick() }

/** The recipes: what each puts into which file. */
const recipes = PAGE.split(/^## /m).slice(1).map((text) => ({
    title: text.split("\n")[0],
    files: Object.fromEntries([...text.matchAll(/^In `([\w.]+)`:\n\n```jsonc?\n([\s\S]*?)```/gm)].map(([, file, entry]) => [file, entry])),
    blocks: text.split("```").length / 2 | 0,
}))

/** A launcher with the files of a recipe. */
function load(files, services = {}) {
    const keyPanel = { isAvailable: () => true, show() {}, update() {}, hide() {}, highlighted: () => 0 }
    return setup(PLUGINS, {
        settings: `{ ${files["settings.json"] ?? ""} }`, keybindings: `[${files["keybindings.json"] ?? ""}]`,
        services: { presenters: { keyPanel }, readUserFile: (name) => name === "tasks.json" && files[name] ? `{ "version": "2.0.0", "tasks": [${files[name]}] }` : null, ...services },
    })
}

/** What is wrong with a recipe: what the launcher reports, and the arguments and lists of a key, which it finds only once the key is pressed. */
function mistakes(files) {
    const { kernel, problems } = load(files)
    const commands = new Map(kernel.getCommands().map((each) => [each.id, each]))
    const lists = kernel.getPickers()
    const calls = JSON.parse(`[${files["keybindings.json"] ?? ""}]`).flatMap((entry) => [entry, ...(entry.args?.commands ?? [])])
    return [
        ...problems.map(({ message }) => message),
        ...calls.flatMap(({ command, args = {} }) => {
            if (command === "quickOpen") return args.picker && !lists.some(({ name }) => name === args.picker) ? [`there is no list "${args.picker}"`] : []
            if (!command || command === "runCommands") return []
            return Object.keys(args).filter((name) => !(name in (commands.get(command)?.args ?? {}))).map((name) => `${command} takes no "${name}"`)
        }),
    ]
}

describe("the recipes", () => {
    it("are at most twelve, each with its entries under the name of their file", () => {
        assert.ok(recipes.length > 5 && recipes.length <= 12, String(recipes.length))
        for (const { title, files, blocks } of recipes) {
            assert.ok(blocks && Object.keys(files).length === blocks, title)
            for (const file of Object.keys(files)) assert.ok(["settings.json", "keybindings.json", "tasks.json"].includes(file), `${title}: ${file}`)
        }
    })

    for (const { title, files } of recipes) it(`${title}: has no mistake`, () => { assert.deepEqual(mistakes(files), []) })

    it("would fail with a wrong setting, command, argument, list, source or task", () => {
        const wrong = (files, message) => assert.match(mistakes(files).join("\n"), message)
        wrong({ "settings.json": '"translate.language": ["en"]' }, /translate\.language/)
        wrong({ "settings.json": '"translate.languages": "en"' }, /translate\.languages/)
        wrong({ "settings.json": '"pickers": { "mine": { "title": "Mine", "sources": ["tabs"] } }' }, /no source "tabs"/)
        wrong({ "settings.json": '"pickers": { "mine": { "title": "Mine", "commands": ["windows.left"] } }' }, /no command "windows\.left"/)
        wrong({ "keybindings.json": '{ "key": "ctrl+alt+j", "command": "calendar.joinnext", "global": true }' }, /no command "calendar\.joinnext"/)
        wrong({ "keybindings.json": '{ "key": "ctrl+alt+j", "command": "quickOpen", "args": { "picker": "window" }, "global": true }' }, /no list "window"/)
        wrong({ "keybindings.json": '{ "key": "ctrl+alt+j", "command": "runCommands", "args": { "commands": [{ "command": "audio.setVolume", "args": { "volume": "0" } }] } }' }, /takes no "volume"/)
        wrong({ "keybindings.json": '{ "key": "ctrl+alt+j", "command": "slack.open", "global": true }' }, /is off/)
        wrong({ "tasks.json": '{ "label": "Open", "type": "opens", "command": "x" }' }, /opens/)
    })

    it("do what the page says", async () => {
        const filesOf = (title) => recipes.find((each) => each.title === title)?.files ?? assert.fail(title)
        const opened = []
        const open = async (target) => { opened.push(target); return { code: 0, stdout: "", stderr: "" } }

        const apps = load(filesOf("Open all your work apps with one key"), { open })
        await apps.kernel.executeCommand("tasks.openWorkApps")
        await settle()
        assert.ok(apps.host.execs.some(({ command, args }) => [command, ...args].join(" ").includes("open -a Mail; open -a Calendar; open -a 'Visual Studio Code'")))

        const web = load(filesOf("Search a website from the first list"), { open })
        web.kernel.enter()
        await settle()
        await web.host.type("wiki ada lovelace")
        await settle()
        await web.host.pick(web.host.labels()[0])
        await settle()
        const ticket = load(filesOf("Open a ticket from its number in any text"), { open })
        await ticket.kernel.executeCommand("tasks.openTicket", { text: "see ABC-123" })
        await settle()
        assert.deepEqual(opened.flat(), ["https://en.wikipedia.org/w/index.php?search=ada%20lovelace", "https://example.com/browse/ABC-123"])
    })
})
