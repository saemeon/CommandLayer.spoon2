"use strict"

const { describe, it, before, after } = require("node:test")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const os = require("node:os")
const path = require("node:path")
const { spawnSync } = require("node:child_process")

const CHECK = path.join(__dirname, "../CommandLayer.spoon2/check.js")

describe("check.js", () => {
    let home = ""
    before(() => { home = fs.mkdtempSync(path.join(os.tmpdir(), "check-")) })
    after(() => { fs.rmSync(home, { recursive: true }) })

    /** Writes files in a new folder below the home folder, and gives its path. */
    function folder(files, name = fs.mkdtempSync(path.join(home, "f-"))) {
        for (const [file, text] of Object.entries(files)) {
            fs.mkdirSync(path.dirname(path.join(name, file)), { recursive: true })
            fs.writeFileSync(path.join(name, file), typeof text === "string" ? text : JSON.stringify(text))
        }
        return name
    }
    const call = (...words) => spawnSync(process.execPath, [CHECK, ...words], { encoding: "utf8", env: { ...process.env, HOME: home } })
    function check(...words) {
        const { status, stdout, stderr } = call(...words, "--json")
        assert.equal(stderr, "")
        const made = JSON.parse(stdout)
        const lines = (all) => all.map(({ source, message }) => `${source}: ${message}`)
        return { ...made, status, problems: lines(made.problems), warnings: lines(made.warnings) }
    }
    const MINE = `require("fs").writeFileSync(__dirname + "/ran", "")
module.exports = (cl) => ({ name: "mine", commands: [{ id: "mine.hello", title: "Hello", run() {} }] })`

    it("finds nothing in files that are right", () => {
        const dir = folder({
            "settings.json": '{ // mine\n "$schema": "./settings.schema.json", "quickOpen.screen": "mouse", "slack.enabled": true, }',
            "keybindings.json": [{ key: "cmd+j", command: "system.lockScreen" }], "tasks.json": { tasks: [{ label: "A", type: "shell", command: "ls" }] },
        })
        const { status, problems, warnings, files } = check(dir)
        assert.deepEqual([status, problems, warnings, files], [0, [], [], ["settings.json", "keybindings.json", "tasks.json"]])
    })

    it("says the mistakes of each file as the launcher does, and writes nothing", () => {
        const dir = folder({
            "settings.json": {
                "quickOpen.screen": "mose", "apps.nope": 1, pikers: {}, "quickOpen.fallbacks": ["shell.rum"], "windows.layouts": [{ title: "Odd" }],
                pickers: { own: { sources: ["apps.recnt"] } }, "shell.lists": [{ title: "L", command: "touch ran" }],
            },
            "keybindings.json": [{ key: "cmd+j", command: "system.lockScren" }, { key: "cmd+i", command: "system.lockScreen", systemWide: true }],
            "tasks.json": { tasks: [{ label: "A", type: "shell" }, { label: "B", type: "commandLayer", command: "shell.rum" }] },
            "snippets/a.code-snippets": { X: { prefix: "x" } },
        })
        const files = () => fs.readdirSync(dir, { recursive: true }).map((name) => [name, fs.statSync(path.join(dir, String(name))).mtimeMs])
        const earlier = files()
        const { status, problems, warnings } = check(dir)
        assert.equal(status, 1)
        for (const said of [
            'settings.json: quickOpen.screen: must be one of "focusedWindow", "mouse", "primary"', 'settings.json: "apps.nope" is not a setting', 'settings.json: "pikers" is not a setting',
            'settings.json: quickOpen.fallbacks, entry 1: there is no command "shell.rum"', 'picker own: there is no source "apps.recnt"',
            'plugin windows: windows.layouts: "Odd" needs a unit, or one of x, y, width and height', 'keybindings.json: cmd+j: there is no command "system.lockScren"',
            'plugin tasks: tasks.json: task 1 "A" has no command, so it was left out', 'plugin tasks: tasks.json: "B": there is no command "shell.rum"',
            'plugin snippets: snippets/a.code-snippets: "X" has no body, so it was left out',
        ]) assert.ok(problems.includes(said), `${said}\n\n${problems.join("\n")}`)
        assert.ok(problems.some((each) => each.includes('"systemWide" is called "global" here')))
        assert.deepEqual(warnings, [])
        assert.deepEqual(files(), earlier)
        assert.match(call(dir).stdout, /\nsettings\.json: "pikers" is not a setting\n[\s\S]*mistakes and 0 warnings in settings\.json/)
    })

    it("only warns of what a Spoon could bring", () => {
        const dir = folder({
            "settings.json": {
                "lamp.color": "red", "spoons.WiiM.volume": 3, "quickOpen.presenter": "fancy", "quickOpen.fallbacks": ["lamp.say"],
                pickers: { own: { sources: ["lamp.all"], without: ["lamp"], presenter: "fancy", sections: [{ source: "lamp.some" }], commands: ["lamp.on", { picker: "lamps" }] } },
            },
            "keybindings.json": [{ key: "cmd+j", command: "lamp.on", global: true, when: "lampOn" }, { command: "-lamp.off" }],
        })
        const { status, problems, warnings } = check(dir)
        assert.deepEqual([status, problems], [0, []])
        for (const name of ["lamp.color", "spoons.WiiM.volume", "quickOpen.presenter", "lamp.say", "lamp.all", '"lamp"', '"fancy"', "lamp.some", "lamp.on", "lamps", "lampOn", "lamp.off"]) assert.ok(warnings.some((each) => each.includes(name)), `${name}\n\n${warnings.join("\n")}`)
    })

    it("loads the plugins of another folder only when it is told", () => {
        const dir = folder({ "plugins/mine.js": MINE, "keybindings.json": [{ key: "cmd+j", command: "mine.hello" }, { key: "cmd+i", command: "mine.helo" }] })
        const careful = check(dir)
        assert.deepEqual([careful.status, careful.problems, careful.warnings.length, careful.notLoaded], [0, [], 2, ["plugins/mine.js"]])
        assert.ok(!fs.existsSync(path.join(dir, "plugins/ran")))
        const told = check(dir, "--plugins")
        assert.deepEqual([told.status, told.problems, told.warnings, told.notLoaded], [1, ['keybindings.json: cmd+i: there is no command "mine.helo"'], [], []])
    })

    it("loads the plugins of the person's own launcher", () => {
        const dir = folder({ "plugins/mine.js": MINE, "keybindings.json": [{ key: "cmd+j", command: "mine.hello" }] }, path.join(home, ".config/Hammerspoon2/commandlayer"))
        const { status, warnings, notLoaded } = check(dir)
        assert.deepEqual([status, warnings, notLoaded], [0, [], []])
    })

    it("reads a profile with the files and settings that it takes from the default one", () => {
        const dir = folder({
            "settings.json": { "workbench.settings.applyToAllProfiles": ["quickOpen.screen"], "quickOpen.screen": "mose", "apps.nope": 1 },
            "keybindings.json": [{ key: "cmd+j", command: "apps.nope" }], "profiles/Work/settings.json": { "apps.neither": 1 },
        })
        const { files, problems } = check(path.join(dir, "profiles/Work"))
        assert.deepEqual(files, ["profiles/Work/settings.json", "keybindings.json"])
        assert.deepEqual(problems.map((each) => each.split(": ").slice(1).join(": ")).sort(), [
            '"apps.neither" is not a setting', 'cmd+j: there is no command "apps.nope"', 'quickOpen.screen: must be one of "focusedWindow", "mouse", "primary"',
        ])
    })

    it("checks what a plugin declares, also one that is off at first", () => {
        const dir = folder({
            "good.js": "module.exports = () => ({ name: 'good', commands: [{ id: 'good.a', title: 'A', run() {} }] })",
            "bad.js": "module.exports = () => ({ name: 'bad', colour: 1, configurationDefaults: { 'bad.enabled': false }, commands: [{ id: 'bad.a', title: 'A' }] })",
            "broken.js": "module.exports = { name: 'broken' }",
            "sound.js": "module.exports = (cl) => { cl.host.audio.outputs(); return { name: 'sound' } }",
            "direct.js": "module.exports = () => ({ name: hs.appinfo.name })",
        })
        const of = (name) => { const { status, problems, warnings } = check("--plugin", path.join(dir, name)); return [status, problems, warnings] }
        assert.deepEqual(of("good.js"), [0, [], []])
        assert.deepEqual(of("bad.js"), [1, ['plugin bad: there is no field "colour"', 'plugin bad: the command "bad.a" has no function "run"'], []])
        assert.deepEqual(of("broken.js"), [1, ["plugin: a plugin did not load: broken.js: it must export a function"], []])
        for (const [name, needs] of [["sound.js", "cl.host.audio"], ["direct.js", "hs"]]) {
            const [status, problems, [warning]] = of(name)
            assert.deepEqual([status, problems], [0, []])
            assert.ok(warning.endsWith(`It asked for ${needs}, which is there only in Hammerspoon`), warning)
        }
        assert.equal(of(path.relative(dir, path.join(__dirname, "../CommandLayer.spoon2/plugins/apps.js")))[0], 0)
    })

    it("says how to use it when there is nothing to check", () => {
        for (const words of [[], [folder({})], [path.join(home, "none")], ["--plugin", path.join(home, "none.js")], [home, "--wrong"]]) {
            const { status, stderr } = call(...words)
            assert.equal(status, 2)
            assert.match(stderr, /^Usage: node check\.js/)
        }
    })
})
