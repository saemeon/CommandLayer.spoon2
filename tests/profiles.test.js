// Profiles: with the real host on files in a temporary folder, so that it is seen which file counts.

"use strict"

const { describe, it, beforeEach, afterEach } = require("node:test")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const os = require("node:os")
const path = require("node:path")
const { spawnSync } = require("node:child_process")
const { setup, plugin, tick } = require("./fakehost.js")
const { withShared } = require("../CommandLayer.spoon2/core/settings.js")
const jsonc = require("../CommandLayer.spoon2/lib/jsonc.js")
const profilefile = require("../CommandLayer.spoon2/lib/profilefile.js")
const { TOOLS } = require("../CommandLayer.spoon2/lib/liketools.js")

const ALL = "workbench.settings.applyToAllProfiles"

let dir = ""
/** @type {any} */
let remembered = null
beforeEach(() => {
    dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "commandlayer-profiles-")))
    remembered = null
    const is = (what) => (file) => fs.statSync(file, { throwIfNoEntry: false })?.[what]() ?? false
    globalThis.hs = /** @type {any} */ ({
        userdefaults: { get: () => remembered, set: (_key, value) => { remembered = value } },
        fs: {
            homeDirectory: () => "/Users/me", isFile: is("isFile"), isDirectory: is("isDirectory"), exists: (file) => fs.existsSync(file), read: (file) => fs.readFileSync(file, "utf8"),
            write: (file, text) => { fs.writeFileSync(file, text); return true }, list: (file) => file.endsWith("/services") ? [] : fs.readdirSync(file),
            mkdir: (file) => { fs.mkdirSync(file, { recursive: true }); return true }, attributes: (file) => ({ modificationDate: fs.statSync(file).mtimeMs }), pathToAbsolute: (file) => fs.existsSync(file) ? file : null,
        },
    })
})
afterEach(() => { fs.rmSync(dir, { recursive: true }); delete globalThis.hs })

const put = (name, value) => {
    fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true })
    fs.writeFileSync(path.join(dir, name), typeof value === "string" ? value : JSON.stringify(value))
}
const text = (name) => fs.existsSync(path.join(dir, name)) ? fs.readFileSync(path.join(dir, name), "utf8") : null
const json = (name) => { const found = text(name); return found === null ? null : jsonc.parse(found).value }
const realHost = () => require("../CommandLayer.spoon2/host/index.js").create({ userDir: dir })

/** The launcher on these files, loaded again as `init.js` does it. */
function launcher({ form } = /** @type {any} */ ({})) {
    const real = realHost()
    const timers = []
    const trashed = []
    const page = /** @type {any} */ ({})
    const opened = []
    let load = () => /** @type {any[]} */ ([])
    let history = real.userName("state.json")
    const stateNow = () => JSON.parse(real.readUserFile("state.json") ?? "{}")
    const own = Object.fromEntries(["userDir", "userName", "userPath", "readUserFile", "writeUserFile", "fs"].map((name) => [name, real[name]]))
    const asked = []
    const formPlugin = () => ({ name: "form", commands: [{ id: "form.open", run: (args) => { asked.push(args); return form } }] })
    const made = setup([...["workbench", "ranking", "profiles", "settingswindow", "tasks", "snippets", "quicklinks", "todoist"].map(plugin), formPlugin], { state: stateNow(), services: {
        saveState: real.saveState, ...own, expand: (file) => file.replace(/^~/, "/Users/me"), home: "/Users/me", after: (_seconds, run) => { timers.push(run) }, restart: () => load(),
        profiles: { ...real.profiles, trash: async (name) => { trashed.push(name); fs.renameSync(path.join(dir, "profiles", name), path.join(dir, `trashed-${name}`)); return { code: 0 } } },
        open: async (file) => { opened.push(path.relative(dir, file)); return { code: 0 } },
        settingsWindow: { connect: (handler) => { page.handler = handler }, disconnect() {}, open: () => true },
    } })
    load = () => {
        const isOfProfile = real.userName("settings.json") !== "settings.json"
        const name = real.userName("state.json")
        const state = name === history ? undefined : stateNow()
        history = name
        const problems = made.kernel.start({ state, settings: real.readUserFile("settings.json"), keybindings: real.readUserFile("keybindings.json"), defaultSettings: isOfProfile ? real.readUserFile("settings.json", "") : undefined })
        for (const run of timers.splice(0)) run()
        return problems
    }
    const problems = load()
    const settle = async () => { for (let i = 0; i < 12; i++) await tick() }
    const state = () => JSON.parse(page.handler(JSON.stringify({ do: "state" })).state)
    const send = (message) => { state(); const answer = page.handler(JSON.stringify(message)); for (const run of timers.splice(0)) run(); return answer }
    const setting = (key) => state().settings.find((each) => each.key === key)?.value
    return { ...made, problems, run: (id, args) => made.kernel.executeCommand(`profiles.${id}`, args), settle, state, send, setting, opened, trashed, asked }
}

describe("the files of a profile", () => {
    it("are its own where it has them, and else those of Default", () => {
        put("settings.json", "default")
        put("keybindings.json", "default keys")
        put("profiles/Work/settings.json", "work")
        put("profiles/Work/snippets/a.code-snippets", "{}")
        put("sites/a.jsonc", "site")
        put("profiles/Work/sites/a.jsonc", "not read")
        const host = realHost()
        assert.deepEqual([host.profiles.list(), host.profiles.current(), host.readUserFile("settings.json")], [["Work"], "", "default"])
        // A folder that a person puts there is one too, at once.
        put("profiles/Travel/keybindings.json", "[]")
        put("profiles/.DS_Store", "")
        assert.deepEqual(host.profiles.list(), ["Travel", "Work"])
        host.profiles.set("Work")
        assert.deepEqual(["settings.json", "keybindings.json", "sites/a.jsonc", "tasks.json"].map((name) => host.readUserFile(name)), ["work", "default keys", "site", null])
        assert.equal(host.readUserFile("settings.json", ""), "default")
        assert.equal(host.userPath("snippets"), `${dir}/profiles/Work/snippets`)
        host.writeUserFile("settings.json", "new work")
        host.writeUserFile("keybindings.json", "new keys")
        host.writeUserFile("settings.json", "new default", "")
        assert.deepEqual([text("profiles/Work/settings.json"), text("keybindings.json"), text("settings.json"), text("profiles/Work/keybindings.json")], ["new work", "new keys", "new default", null])
    })

    it("are those of Default again when the folder is gone", () => {
        put("settings.json", "default")
        put("profiles/Work/settings.json", "work")
        const host = realHost()
        host.profiles.set("Work")
        fs.rmSync(path.join(dir, "profiles/Work"), { recursive: true })
        assert.deepEqual([host.profiles.current(), host.readUserFile("settings.json")], ["", "default"])
    })

    it("load the launcher again only when they are those of the active one", () => {
        put("profiles/Work/snippets/a.code-snippets", "{}")
        put("profiles/Play/settings.json", "{}")
        const host = realHost()
        host.profiles.set("Work")
        let before = host.userFiles()
        const changed = () => { const now = host.userFiles(); const is = now !== before; before = now; return is }
        put("profiles/Work/snippets/a.code-snippets", "[]")
        assert.equal(changed(), true)
        for (const name of ["profiles/Play/settings.json", "profiles/Work/settings.schema.json"]) { put(name, "[1]"); assert.equal(changed(), false, name) }
        host.profiles.set("Play")
        assert.equal(changed(), true)
    })
})

describe("settings for all profiles", () => {
    it("come from Default, also when it does not have them", () => {
        const values = { a: 1, b: 2, c: 3, [ALL]: ["c"] }
        assert.deepEqual(withShared(values, { a: 10, c: 30, [ALL]: ["a", "b"] }), { a: 10, c: 3, [ALL]: ["a", "b"] })
        assert.deepEqual(withShared(values, {}), { a: 1, b: 2, c: 3 })
        assert.deepEqual(withShared({ a: 1 }, { [ALL]: "a" }), { a: 1, [ALL]: "a" })
    })

    it("count in the launcher, and a mistake in either file is named", () => {
        put("settings.json", { "quickOpen.compact": true, "quickOpen.preview": true, [ALL]: ["quickOpen.compact", "no.such"] })
        put("profiles/Work/settings.json", { "quickOpen.compact": false, "quickOpen.smartCase": true })
        remembered = "Work"
        const made = launcher()
        assert.deepEqual(["quickOpen.compact", "quickOpen.preview", "quickOpen.smartCase"].map(made.setting), [true, false, true])
        assert.deepEqual(made.problems.map(({ message }) => message), [`${ALL}: "no.such" is not a setting`])
        put("settings.json", "{ \"a\" ")
        assert.deepEqual(launcher().problems.map(({ source }) => source), ["settings.json of the default profile"])
    })
})

describe("the commands for profiles", () => {
    const OWN = { "settings.json": "Its own", "keybindings.json": "Its own", "tasks.json": "Its own", snippets: "Its own" }

    it("make an empty one, which is active and loads without a mistake", async () => {
        put("settings.json", { "quickOpen.compact": true })
        const made = launcher({ form: { name: " Work ", source: "Empty", ...OWN } })
        await made.run("newProfile")
        assert.deepEqual([remembered, made.state().profile, made.host.alerts], ["Work", "Work", ["Profile: Work"]])
        assert.deepEqual(made.asked[0].fields.map(({ placeholder }) => placeholder), ["Name", "Start from", "Like", "Icon", "Settings", "Keys", "Tasks", "Snippets", "History"])
        assert.deepEqual(fs.readdirSync(path.join(dir, "profiles/Work")).sort(), ["keybindings.json", "settings.json", "snippets", "tasks.json"])
        assert.deepEqual([made.setting("quickOpen.compact"), made.kernel.getProblems()], [false, []])
    })

    it("make a copy, with what was chosen from Default", async () => {
        put("settings.json", "// mine\n{ \"quickOpen.compact\": true }")
        put("keybindings.json", [{ key: "cmd+j", command: "quickOpen" }])
        put("snippets/a.code-snippets", { A: { body: "a" } })
        const made = launcher({ form: { name: "Work", source: "Copy of Default", ...OWN, "keybindings.json": "From Default" } })
        await made.run("newProfile")
        assert.equal(text("profiles/Work/settings.json"), "// mine\n{ \"quickOpen.compact\": true }")
        assert.deepEqual([text("profiles/Work/keybindings.json"), json("profiles/Work/snippets/a.code-snippets")], [null, { A: { body: "a" } }])
        // A copy of one that takes its keys from Default has those keys.
        const second = launcher({ form: { name: "Third", source: "Copy of Work", ...OWN } })
        await second.run("newProfile")
        assert.deepEqual(json("profiles/Third/keybindings.json"), [{ key: "cmd+j", command: "quickOpen" }])
        // What is copied does not depend on which one is active.
        put("profiles/Third/keybindings.json", [])
        await launcher({ form: { name: "Fourth", source: "Copy of Default", ...OWN } }).run("newProfile")
        assert.deepEqual(json("profiles/Fourth/keybindings.json"), [{ key: "cmd+j", command: "quickOpen" }])
    })

    it("refuse a name that is taken or cannot be a folder, and one with nothing of its own", async () => {
        put("profiles/Work/settings.json", "{}")
        const shared = Object.fromEntries(Object.keys(OWN).map((part) => [part, "From Default"]))
        for (const form of [...["work", "default", "../x", ".a", " "].map((name) => ({ name, source: "Empty", ...OWN })), { name: "New", source: "Empty", ...shared }]) {
            const made = launcher({ form })
            assert.deepEqual(await made.run("newProfile"), { code: 1 })
            assert.deepEqual([remembered, fs.readdirSync(path.join(dir, "profiles")), made.host.alerts.length], [null, ["Work"], 1])
        }
    })

    // macOS can keep "ü" as "u" and a sign, which looks the same and is another text.
    it("know a name with an umlaut in both of its forms, and write over no profile", async () => {
        put(`profiles/${"Büro".normalize("NFD")}/settings.json`, "mine")
        const made = launcher({ form: { ...OWN, name: "büro", source: "Empty" } })
        assert.deepEqual(realHost().profiles.list(), ["Büro".normalize("NFC")])
        assert.deepEqual(await made.run("newProfile"), { code: 1 })
        assert.match(made.host.alerts.at(-1), /There is a profile "büro" already/)
        assert.equal(text("profiles/Büro/settings.json"), "mine")
        assert.equal(await made.run("switchProfile", { profile: "Büro".normalize("NFD") }), undefined)
        assert.equal(remembered, "Büro".normalize("NFC"))
    })

    it("write over nothing that is in the folder, also when it is no profile", async () => {
        put("profiles/Work", "a file of the person")
        const made = launcher({ form: { ...OWN, name: "Work", source: "Empty" } })
        assert.deepEqual(await made.run("newProfile"), { code: 1 })
        assert.equal(text("profiles/Work"), "a file of the person")
    })

    it("leave no half profile when a file could not be written", async () => {
        const write = globalThis.hs.fs.write
        const made = launcher({ form: { ...OWN, name: "Work", source: "Empty" } })
        globalThis.hs.fs.write = (file, content) => file.endsWith("keybindings.json") ? false : write(file, content)
        assert.deepEqual(await made.run("newProfile"), { code: 1 })
        assert.deepEqual([made.trashed, fs.existsSync(path.join(dir, "profiles/Work")), remembered], [["Work"], false, null])
        assert.match(made.host.alerts.at(-1), /"Work" could not be written/)
        // So the name is free for the next try.
        globalThis.hs.fs.write = write
        fs.rmSync(path.join(dir, "trashed-Work"), { recursive: true })
        assert.equal(await made.run("newProfile"), undefined)
    })

    it("switch, from a list or with a key, and say when there is none of that name", async () => {
        put("keybindings.json", [{ key: "ctrl+alt+j", command: "quickOpen", when: "currentProfile == 'Default'", global: true }])
        put("profiles/Work/keybindings.json", [])
        const made = launcher()
        made.run("switchProfile")
        await made.settle()
        assert.deepEqual(made.host.view.rows.map(({ label, description }) => [label, description]), [["Default", "Active"], ["Work", ""]])
        await made.host.pick("Work")
        await made.settle()
        assert.deepEqual([remembered, made.kernel.chords().global.includes("ctrl+alt+j")], ["Work", false])
        await made.run("switchProfile", { profile: "Default" })
        assert.deepEqual([remembered, made.kernel.chords().global.includes("ctrl+alt+j")], ["", true])
        assert.deepEqual(await made.run("switchProfile", { profile: "Gone" }), { code: 1 })
        assert.equal(made.host.alerts.at(-1), 'There is no profile "Gone"')
    })

    it("are not offered while there is only Default, apart from those that need no other one", async () => {
        const made = launcher()
        made.kernel.enter({ query: ">profile" })
        await made.settle()
        assert.deepEqual(made.host.labels().filter((label) => /^Profiles/.test(label)), ["Profiles: New Profile…", "Profiles: Export Profile…", "Profiles: Import Profile…"])
    })

    it("put one in the Trash after a question, and go back to Default", async () => {
        put("profiles/Work/settings.json", { "quickOpen.compact": true })
        remembered = "Work"
        const made = launcher()
        const running = made.run("deleteProfile", { profile: "Work" })
        await made.settle()
        assert.deepEqual(made.trashed, [])
        assert.match(JSON.stringify(made.host.view), /Put the profile .*Work.* in the Trash\?/)
        await made.host.pick(made.host.view.rows.find(({ enabled }) => enabled !== false).label)
        await made.settle()
        await running
        assert.deepEqual([made.trashed, remembered, made.setting("quickOpen.compact")], [["Work"], "", false])
    })
})

describe("the settings window and the files of a profile", () => {
    function inWork() {
        put("settings.json", { "quickOpen.compact": true, [ALL]: ["quickOpen.compact"] })
        put("profiles/Work/settings.json", { "quickOpen.preview": true })
        put("profiles/Work/tasks.json", { tasks: [] })
        remembered = "Work"
        return launcher()
    }

    it("writes to the active one, and to Default what counts in all", () => {
        const made = inWork()
        assert.equal(made.send({ do: "set", key: "quickOpen.smartCase", value: true }).done, true)
        assert.equal(made.send({ do: "set", key: "quickOpen.compact", value: false }).done, true)
        assert.equal(made.send({ do: "set", key: "tasks.tasks", value: [{ label: "A", type: "shell", command: "ls" }] }).done, true)
        assert.deepEqual(json("profiles/Work/settings.json"), { "quickOpen.preview": true, "quickOpen.smartCase": true })
        assert.deepEqual(json("settings.json"), { "quickOpen.compact": false, [ALL]: ["quickOpen.compact"] })
        assert.deepEqual([json("profiles/Work/tasks.json").tasks.length, text("tasks.json")], [1, null])
    })

    it("makes the value of the active one that of all when a setting is added", () => {
        const made = inWork()
        assert.equal(made.send({ do: "set", key: ALL, value: ["quickOpen.compact", "quickOpen.preview"] }).done, true)
        assert.deepEqual(json("settings.json"), { "quickOpen.compact": true, [ALL]: ["quickOpen.compact", "quickOpen.preview"], "quickOpen.preview": true })
        assert.equal(made.setting("quickOpen.preview"), true)
    })

    it("opens the file of the active one", async () => {
        const made = inWork()
        await made.kernel.executeCommand("workbench.openSettings")
        await made.kernel.executeCommand("tasks.openUserTasks")
        await made.kernel.executeCommand("workbench.openKeybindings")
        assert.deepEqual(made.opened, ["profiles/Work/settings.json", "profiles/Work/tasks.json", "keybindings.json"])
    })
})

describe("a profile like another tool", () => {
    const OWN = { "settings.json": "Its own", "keybindings.json": "Its own", "tasks.json": "From Default", snippets: "From Default" }

    it("goes over a copy, which keeps what is the person's", async () => {
        put("settings.json", `// mine
{
  "richchooser.layout": "large", // big
  "quicklinks.links": [{ "title": "Mine", "url": "https://x.org" }],
  "pickers": { "files": { "title": "Papers" }, "tabs": { "prefix": "t " } }
}`)
        put("keybindings.json", [{ key: "alt+space", command: "-quickOpen" }, { key: "cmd+j", command: "quickOpen", global: true }])
        await launcher({ form: { name: "A", source: "Copy of Default", tool: "Alfred", ...OWN } }).run("newProfile")
        const settings = json("profiles/A/settings.json")
        assert.match(text("profiles/A/settings.json") ?? "", /^\/\/ mine\n/)
        assert.equal(settings["richchooser.layout"], "spacious")
        assert.deepEqual(settings["quicklinks.links"].map(({ title }) => title), ["Mine", "Search Google", "Search Wikipedia", "Search Amazon", "Search Google Maps"])
        assert.deepEqual(settings.pickers, { files: { title: "Papers", prefix: "open " }, tabs: { prefix: "t " } })
        const keys = json("profiles/A/keybindings.json")
        assert.deepEqual(keys.slice(0, 3), [{ key: "alt+space", command: "-quickOpen" }, { key: "cmd+j", command: "quickOpen", global: true }, { key: "alt+space", command: "quickOpen", global: true }])
        assert.equal(text("profiles/A/tasks.json"), null)
        // Made twice, nothing is there twice.
        await launcher({ form: { name: "B", source: "Copy of A", tool: "Alfred", ...OWN } }).run("newProfile")
        assert.deepEqual([json("profiles/B/settings.json"), json("profiles/B/keybindings.json")], [settings, keys])
    })

    it("keeps the web searches that the launcher comes with, when the person has none of their own", async () => {
        for (const source of ["Copy of Default", "Empty"]) {
            await launcher({ form: { name: source, source, tool: "Alfred", ...OWN } }).run("newProfile")
            const titles = json(`profiles/${source}/settings.json`)["quicklinks.links"].map(({ title }) => title)
            assert.deepEqual([titles.length, titles[0], titles.at(-1)], [10, "Search Google Scholar", "Search Google Maps"])
        }
        put("settings.json", { "quicklinks.links": [] })
        await launcher({ form: { name: "None", source: "Copy of Default", tool: "Alfred", ...OWN } }).run("newProfile")
        assert.equal(json("profiles/None/settings.json")["quicklinks.links"].length, 4)
    })

    it("has settings and keys of its own even when Default's were chosen, and begins with those", async () => {
        put("settings.json", { "quickOpen.smartCase": true })
        await launcher({ form: { name: "R", source: "Empty", tool: "Raycast", ...OWN, "settings.json": "From Default", "keybindings.json": "From Default", "tasks.json": "Its own" } }).run("newProfile")
        assert.deepEqual([json("profiles/R/settings.json")["quickOpen.smartCase"], json("profiles/R/settings.json")["ranking.usage"], json("settings.json")], [true, "frecency", { "quickOpen.smartCase": true }])
        assert.deepEqual(json("profiles/R/tasks.json"), { version: "2.0.0", tasks: [] })
    })

    it("is not made from a file with a mistake, and leaves nothing behind", async () => {
        put("keybindings.json", "[ {")
        const made = launcher({ form: { name: "R", source: "Copy of Default", tool: "Raycast", ...OWN } })
        assert.deepEqual(await made.run("newProfile"), { code: 1 })
        assert.match(made.host.alerts.at(-1), /^keybindings\.json: /)
        assert.deepEqual([remembered, fs.existsSync(path.join(dir, "profiles"))], [null, false])
    })

    const everyPlugin = () => fs.readdirSync(path.join(__dirname, "../CommandLayer.spoon2/plugins")).map((file) => plugin(file.slice(0, -3)))
    for (const [name, { settings, keybindings }] of Object.entries(TOOLS)) it(`${name}: names only settings, commands, lists and keys that are there`, () => {
        const made = setup(everyPlugin(), { services: { userDir: () => dir, home: dir, expand: (file) => file, readUserFile: () => null, writeUserFile: () => true, after() {} } })
        const before = made.kernel.start({}).length
        assert.deepEqual(made.kernel.start({ settings: JSON.stringify(settings), keybindings: JSON.stringify(keybindings) }).slice(before), [])
        const lists = made.kernel.getPickers().map((picker) => picker.name)
        for (const { args } of keybindings) if (args && "picker" in args) assert.ok(lists.includes(args.picker), String(args.picker))
        const ids = made.kernel.getCommands().map((command) => command.id)
        for (const { command } of settings["aliases.commands"] ?? []) assert.ok(ids.includes(command), command)
    })

    it("Raycast: goes back with backspace in an empty field, and stays in the first list", async () => {
        const birds = () => ({ name: "birds", commands: [{ id: "birds.sing", title: "Sing", args: { bird: { kind: "bird" } }, run() {} }], sources: { birds: { mode: "list", pickers: ["root"], rows: () => [{ kind: "bird", id: "1", label: "Wren", command: "birds.sing" }] } } })
        const { kernel, host } = setup([plugin("workbench"), birds], { keybindings: JSON.stringify([...TOOLS.Raycast.keybindings.filter(({ key }) => key === "backspace"), { key: "cmd+k", command: "quickOpen.showActions" }]) })
        const back = async (text = "") => { const isTaken = kernel.pressInField("backspace", { text, from: text.length, length: 0 }); await tick(); return isTaken }
        kernel.enter()
        await host.type("wren")
        kernel.press("cmd+k")
        await tick()
        await host.type("s")
        assert.equal(await back("s"), false)
        await host.type("")
        assert.deepEqual([await back(), host.view.query], [true, "wren"])
        await host.type("")
        assert.deepEqual([await back(), host.visible], [false, true])
    })

    it("orders as the preset of that name in the settings", () => {
        const { presets } = plugin("ranking")(/** @type {any} */ ({ setting: () => undefined }))
        for (const [name, title] of [["Raycast", "Raycast"], ["VS Code", "VS Code, command palette"]]) {
            const preset = presets.find((each) => each.title === title).settings
            for (const key of Object.keys(preset)) assert.equal(TOOLS[name].settings[key], preset[key], `${name}: ${key}`)
        }
    })
})

describe("profile.json", () => {
    const SHARED = { "settings.json": "From Default", "keybindings.json": "From Default", "tasks.json": "From Default", snippets: "From Default" }

    it("has the icon and the history that New Profile… asked for, and is not written for nothing", async () => {
        await launcher({ form: { name: "Work", source: "Empty", icon: "Graduation Cap", ...SHARED, history: "Its own, empty at first" } }).run("newProfile")
        assert.deepEqual([json("profiles/Work/profile.json"), fs.readdirSync(path.join(dir, "profiles/Work"))], [{ icon: "mortar-board", ownHistory: true }, ["profile.json"]])
        await launcher({ form: { name: "Plain", source: "Empty", icon: "None", ...SHARED, snippets: "Its own", history: "From Default" } }).run("newProfile")
        assert.deepEqual(fs.readdirSync(path.join(dir, "profiles/Plain")), ["snippets"])
    })

    it("gives the lists their icon, and a command changes it and keeps the rest", async () => {
        put("profiles/Work/profile.json", "// mine\n{ \"icon\": \"briefcase\", \"ownHistory\": true }")
        put("profiles/Play/settings.json", "{}")
        const made = launcher()
        const icons = async () => {
            made.run("switchProfile")
            await made.settle()
            const shown = Object.fromEntries(made.host.view.rows.map(({ label, icon }) => [label, icon.symbol]))
            made.kernel.hide()
            return shown
        }
        assert.deepEqual(await icons(), { Default: "gearshape", Play: "person", Work: "briefcase" })
        await made.run("changeProfileIcon", { profile: "Work", icon: "heart" })
        assert.equal(text("profiles/Work/profile.json"), "// mine\n{ \"icon\": \"heart\", \"ownHistory\": true }")
        await made.run("changeProfileIcon", { profile: "Play", icon: "coffee" })
        assert.deepEqual(await icons(), { Default: "gearshape", Play: "cup.and.saucer", Work: "heart" })
        await made.run("changeProfileIcon", { profile: "Work", icon: "" })
        assert.deepEqual(json("profiles/Work/profile.json"), { ownHistory: true })
        assert.deepEqual(await made.run("changeProfileIcon", { profile: "Gone", icon: "" }), { code: 1 })
    })

    it("has its mistakes shown", () => {
        put("profiles/A/profile.json", { icon: "nothing", ownHistory: "yes", color: 1 })
        put("profiles/B/profile.json", "{ ")
        put("profiles/C/profile.json", [])
        const said = launcher().problems.map(({ message }) => message)
        assert.deepEqual(said.filter((each) => !each.startsWith("profiles/B")), [
            'profiles/A/profile.json: "icon" needs the name of a codicon, such as briefcase', 'profiles/A/profile.json: "ownHistory" needs true or false', 'profiles/A/profile.json: "color" has no effect here',
            "profiles/C/profile.json: needs { } around what it says",
        ])
        assert.equal(said.length, 5)
    })

    it("keeps what was used apart only where it says so", async () => {
        put("state.json", { rankings: {}, inputs: ["of default"] })
        put("profiles/Work/profile.json", { ownHistory: true })
        put("profiles/Play/settings.json", "{}")
        const made = launcher()
        const use = async (words) => { made.kernel.enter({ query: words }); await made.settle(); await made.host.pick(made.host.view.rows[0].label); await made.settle() }
        const inputsIn = (name) => json(name)?.inputs
        await made.run("switchProfile", { profile: "Work" })
        await use("show problems")
        assert.deepEqual([inputsIn("profiles/Work/state.json"), inputsIn("state.json")], [["show problems"], ["of default"]])
        await made.run("switchProfile", { profile: "Play" })
        await use("open settings")
        assert.deepEqual([inputsIn("state.json"), text("profiles/Play/state.json")], [["of default", "open settings"], null])
        await made.run("switchProfile", { profile: "Work" })
        await use("new profile")
        assert.deepEqual(inputsIn("profiles/Work/state.json"), ["show problems", "new profile"])
        // Each has the texts of its own picks only, and the use without a text.
        const textsIn = (name) => [...new Set(Object.keys(json(name).rankings.ranking.used).map((key) => key.split("\n")[0]))].sort()
        assert.deepEqual([textsIn("profiles/Work/state.json"), textsIn("state.json")], [["", "new profile", "show problems"], ["", "open settings"]])
    })
})

describe("an exported profile", () => {
    const ALL_PARTS = { "settings.json": "Include", "keybindings.json": "Include", "tasks.json": "Include", snippets: "Include" }
    const FIXTURE = path.join(__dirname, "fixtures/profile-1.commandlayer-profile")
    const exported = (made) => JSON.parse(made.host.execs.at(-1).options.input)
    const settled = async (made, running) => {
        await made.settle()
        const question = JSON.stringify(made.host.view)
        await made.host.pick(made.host.view.rows.find(({ enabled }) => enabled !== false).label)
        await made.settle()
        return { question, result: await running }
    }

    it("has what counts in the profile, also from Default, and no comments", async () => {
        put("settings.json", { "quickOpen.compact": true, "quickOpen.preview": true, [ALL]: ["quickOpen.compact"] })
        put("keybindings.json", [{ key: "cmd+j", command: "quickOpen" }])
        put("profiles/Work/settings.json", "{\n // private\n \"quickOpen.compact\": false, \"quickOpen.smartCase\": true }")
        put("profiles/Work/profile.json", { icon: "briefcase", ownHistory: true })
        put("profiles/Work/state.json", { inputs: ["private"] })
        put("profiles/Work/snippets/a.code-snippets", { A: { body: "a" } })
        const made = launcher({ form: ALL_PARTS })
        fs.writeFileSync(path.join(dir, "Work.commandlayer-profile"), "there already")
        await made.run("exportProfile", { profile: "Work", folder: { path: `${dir}/` } })
        const { command, args } = made.host.execs.at(-1)
        assert.deepEqual([command, args.at(-1)], ["/bin/sh", `${dir}/Work 2.commandlayer-profile`])
        assert.deepEqual(exported(made), {
            version: 1, name: "Work", icon: "briefcase", settings: { "quickOpen.compact": true, "quickOpen.smartCase": true },
            keybindings: [{ key: "cmd+j", command: "quickOpen" }], snippets: { "a.code-snippets": { A: { body: "a" } } },
        })
        assert.match(made.host.alerts.at(-1), /^Look through the file/)
    })

    it("leaves out a token that a person wrote into the settings", async () => {
        put("settings.json", { "quickOpen.compact": true, "todoist.token": "abc" })
        put("profiles/Work/settings.json", { "todoist.token": "def", [ALL]: [] })
        const made = launcher({ form: ALL_PARTS })
        for (const profile of ["Default", "Work"]) {
            await made.run("exportProfile", { profile, folder: dir })
            assert.doesNotMatch(made.host.execs.at(-1).options.input, /token|abc|def/)
        }
    })

    it("leaves out what was not asked for, and is not written for nothing or with a mistake in a file", async () => {
        put("settings.json", { "quickOpen.compact": true, [ALL]: ["quickOpen.compact"] })
        put("keybindings.json", "[ {")
        const made = launcher({ form: { ...ALL_PARTS, "keybindings.json": "Leave out" } })
        await made.run("exportProfile", { profile: "Default", folder: dir })
        assert.deepEqual(exported(made), { version: 1, name: "Default", settings: { "quickOpen.compact": true } })
        for (const form of [ALL_PARTS, Object.fromEntries(Object.keys(ALL_PARTS).map((part) => [part, "Leave out"]))]) {
            const other = launcher({ form })
            assert.deepEqual([await other.run("exportProfile", { profile: "Default", folder: dir }), other.host.execs.length], [{ code: 1 }, 0])
        }
    })

    it("is written by the real shell, and never over a file", () => {
        const source = fs.readFileSync(path.join(__dirname, "../CommandLayer.spoon2/plugins/profiles.js"), "utf8")
        const script = /const WRITE_NEW = '(.*)'/.exec(source)?.[1] ?? ""
        const write = (input) => spawnSync("/bin/sh", ["-c", script, "sh", path.join(dir, "a b")], { input }).status
        assert.equal(write("one"), 0)
        assert.notEqual(write("two"), 0)
        assert.equal(text("a b"), "one")
    })

    // The file of version 1 stays readable: people have such files.
    it("is imported after a question, and is not active", async () => {
        put("profiles/work/settings.json", "{}")
        const made = launcher()
        const { question } = await settled(made, made.run("importProfile", { file: FIXTURE }))
        assert.match(question, /Import .*Work.* with 2 settings, 1 key, 1 task, 1 snippet\?.*A profile can run programs/)
        const given = JSON.parse(fs.readFileSync(FIXTURE, "utf8"))
        assert.deepEqual(["settings.json", "keybindings.json", "tasks.json", "snippets/work.code-snippets", "profile.json"].map((name) => json(`profiles/Work 2/${name}`)), [
            given.settings, given.keybindings, given.tasks, given.snippets["work.code-snippets"], { icon: "briefcase" },
        ])
        assert.equal(remembered, null)
        assert.deepEqual(await made.run("switchProfile", { profile: "Work 2" }), undefined)
        assert.deepEqual(made.kernel.getProblems(), [])
    })

    it("is imported beside a profile with the same umlaut, and leaves nothing when it fails", async () => {
        put(`profiles/${"Büro".normalize("NFD")}/settings.json`, "mine")
        put("a.commandlayer-profile", { version: 1, name: "Büro".normalize("NFC"), settings: {}, keybindings: [] })
        const made = launcher()
        const file = path.join(dir, "a.commandlayer-profile")
        const write = globalThis.hs.fs.write
        globalThis.hs.fs.write = (to, content) => to.endsWith("keybindings.json") ? false : write(to, content)
        assert.deepEqual((await settled(made, made.run("importProfile", { file }))).result, { code: 1 })
        assert.deepEqual(realHost().profiles.list(), ["Büro"])
        globalThis.hs.fs.write = write
        assert.equal((await settled(made, made.run("importProfile", { file }))).result, undefined)
        assert.deepEqual([text("profiles/Büro/settings.json"), json("profiles/Büro 2/settings.json")], ["mine", {}])
    })

    it("is shown before the import with all that it can run", async () => {
        put("a.commandlayer-profile", {
            version: 1, name: "A",
            settings: { "shell.commands": [{ title: "Flush", cmd: "dscacheutil -flushcache" }], "applescript.scripts": [{ title: "Say", script: "say 1" }], contextKeys: { vpn: { check: ["scutil", "--nc"] } }, "urlhandler.commands": ["system.sleep"] },
            keybindings: [{ key: "cmd+j", command: "shell.run", args: { cmd: "rm -r x" } }],
            tasks: { version: "2.0.0", tasks: [{ label: "Test", type: "shell", command: "npm test", options: { env: { PATH: "./evil" } } }] },
        })
        const made = launcher()
        const running = made.run("importProfile", { file: path.join(dir, "a.commandlayer-profile") })
        await made.settle()
        assert.deepEqual(made.host.view.rows.slice(2).map(({ label, description, enabled }) => [label, description, enabled]), [
            ["npm test", "Task Test", false], ["PATH=./evil", "Task Test, a variable", false], ["dscacheutil -flushcache", "shell.commands", false], ["say 1", "applescript.scripts", false],
            ["scutil --nc", "contextKeys", false], ["rm -r x", "The key cmd+j", false], ["system.sleep", "Any web page can run it with a link", false],
        ])
        await made.host.pick("No")
        assert.deepEqual([await running, realHost().profiles.list()], [{ code: 1 }, []])
    })

    it("is refused when it is none, is newer, or has a file name that leads elsewhere", () => {
        const good = { version: 1, name: "A", settings: {} }
        for (const [given, said] of /** @type {[any, RegExp][]} */ ([
            ["no", /not an exported profile/], [{ name: "VS Code", settings: "{}" }, /not an exported profile/], [{ ...good, version: 2 }, /newer version/], [{ ...good, name: 1 }, /"name"/],
            [{ ...good, settings: "text" }, /"settings"/], [{ ...good, keybindings: {} }, /"keybindings"/], [{ version: 1, name: "A" }, /no settings/],
            ...["../../init.js", "../a.json", ".a.json", "a/b.json", "a.js"].map((file) => [{ ...good, snippets: { [file]: {} } }, /cannot be a file of snippets/]),
        ])) assert.throws(() => profilefile.read(typeof given === "string" ? given : JSON.stringify(given)), said)
        assert.equal(profilefile.read(JSON.stringify(good)).name, "A")
    })

    it("says what is wrong with a file and writes nothing, also for a name that is no folder", async () => {
        for (const given of ["no", { version: 1, name: "../x", settings: {} }]) {
            put("a.commandlayer-profile", given)
            const made = launcher()
            const running = made.run("importProfile", { file: path.join(dir, "a.commandlayer-profile") })
            await made.settle()
            assert.deepEqual(await running, { code: 1 })
            assert.deepEqual([made.host.alerts.length, fs.existsSync(path.join(dir, "profiles"))], [1, false])
        }
    })
})
