"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { execFileSync } = require("node:child_process")
const { setup, tick, plugin } = require("./fakehost.js")

const BRAVE = "com.brave.Browser"
const WATCH = "https://player.example/watch?v=1"
const PLAYER = `// The keys of an invented video site.
{
  "name": "Player",
  "match": "player\\\\.example/watch", // a regular expression over the URL
  "commands": [
    { "title": "Mute", "keys": "m" },
    { "title": "Next video", "keys": "shift+n" },
    { "title": "Copy \\"title\\"", "js": "-1; say(\\"a\\\\\\\\b\\")" },
  ],
}`

// Opens the launcher over a page; `files` are those of the folder `sites`.
function launcher({ files = { "player.jsonc": PLAYER }, url = WATCH, frontmost = BRAVE, answer, plugins = [] } = {}) {
    const events = []
    const timers = []
    const state = { url, secureInput: null }
    const made = setup([plugin("workbench"), plugin("apps"), plugin("browser"), plugin("sites"), ...plugins.map(plugin)], {
        services: {
            expand: (path) => path,
            env: () => undefined,
            userDir: () => "/person",
            applications: { running: () => [], frontmost: () => ({ id: frontmost, name: "Front" }) },
            fs: {
                modified: () => 0,
                list: (folder) => folder === "/person/sites" ? Object.keys(files) : [],
                read: (path) => files[path.replace("/person/sites/", "")] ?? null,
            },
            secureInput: () => state.secureInput,
            after: (seconds, fn) => timers.push({ seconds, fn }),
            keyStroke: (modifiers, key) => events.push([modifiers, key, made.host.visible]),
        },
    })
    made.host.answers = (command, args) => args[1].includes("active tab of front window)") && !args[1].includes("argv") ? { stdout: `${state.url}\nA page\n` } : answer
    const scripts = () => made.host.execs.filter((call) => call.args[1].includes("argv"))
    const offered = () => made.host.labels().filter((label) => /^(Player|Board)/.test(label))
    return Object.assign(made, { events, timers, state, scripts, offered })
}

async function open(made, query = ">") {
    made.kernel.enter({ query })
    for (let i = 0; i < 4; i++) await tick()
}

const settle = async () => { for (let i = 0; i < 4; i++) await tick() }
const messages = (files) => launcher({ files }).problems.map((problem) => problem.message)
const site = (fields) => JSON.stringify({ name: "Player", match: "x", commands: [], ...fields })
const command = (fields) => site({ commands: [{ title: "Mute", ...fields }] })

describe("sites", () => {
    it("loads without a folder, and with an empty file", () => {
        assert.deepEqual(messages({}), [])
        assert.deepEqual(messages({ "a.jsonc": "// nothing yet\n" }), [])
    })

    it("offers a site's commands only while the page in front matches", async () => {
        const made = launcher()
        assert.deepEqual(made.problems, [])
        await open(made)
        assert.deepEqual(made.offered().sort(), ['Player: Copy "title"', "Player: Mute", "Player: Next video"])
        const elsewhere = launcher({ url: "https://player.example/about" })
        await open(elsewhere)
        assert.deepEqual(elsewhere.offered(), [])
        const noBrowser = launcher({ frontmost: "com.apple.finder" })
        await open(noBrowser)
        assert.deepEqual(noBrowser.offered(), [])
    })

    it("reads every .json and .jsonc file, each one site or a list, and no other file", async () => {
        const board = (name) => ({ name, match: "example", commands: [{ title: "Go", keys: "g" }] })
        const made = launcher({ files: {
            "b.json": JSON.stringify([board("Board one"), board("Board two")]), "a.jsonc": JSON.stringify(board("Board three")),
            "notes.txt": "x", ".hidden.jsonc": "{", "c.jsonc.bak": "{",
        } })
        assert.deepEqual(made.problems, [])
        await open(made)
        assert.deepEqual(made.offered().sort(), ["Board one: Go", "Board three: Go", "Board two: Go"])
    })

    it("takes a pattern with slashes, escaped or not", async () => {
        for (const match of ["^https://player\\.example/watch", "^https:\\/\\/player\\.example\\/watch", "[/]watch"]) {
            const made = launcher({ files: { "a.jsonc": site({ match, commands: [{ title: "Mute", keys: "m" }] }) } })
            assert.deepEqual(made.problems, [], match)
            await open(made)
            assert.deepEqual(made.offered(), ["Player: Mute"], match)
        }
    })

    it("presses the site's key a moment after the launcher has closed", async () => {
        const made = launcher()
        await open(made)
        await made.host.pick("Player: Next video")
        await settle()
        assert.deepEqual(made.events, [])
        assert.deepEqual(made.timers.map((timer) => timer.seconds), [0.1])
        made.timers[0].fn()
        assert.deepEqual(made.events, [[["shift"], "n", false]])
        assert.deepEqual(made.scripts(), [])
    })

    it("says so in place of a key press that Secure Input would drop, as it is when the key is due", async () => {
        const made = launcher({ plugins: ["secureinput"] })
        await made.kernel.executeCommand("sites.player.mute")
        made.state.secureInput = { app: "Vault" }
        made.timers[0].fn()
        made.state.secureInput = { app: null }
        made.timers[0].fn()
        assert.deepEqual(made.events, [])
        assert.deepEqual(made.host.alerts, ["Player: Mute was not pressed: Secure Input is on in Vault", "Player: Mute was not pressed: Secure Input is on"])
        made.state.secureInput = null
        made.timers[0].fn()
        assert.deepEqual(made.events, [[[], "m", false]])
    })

    it("runs the site's JavaScript in the browser in front, as an argument and not in the script", async () => {
        const made = launcher()
        await open(made)
        await made.host.pick('Player: Copy "title"')
        await settle()
        const [call, ...more] = made.scripts()
        assert.deepEqual(more, [])
        assert.equal(call.command, "/usr/bin/osascript")
        assert.equal(call.args[0], "-e")
        assert.match(call.args[1], /tell application id "com\.brave\.Browser" to execute \(active tab of front window\) javascript \(item 1 of argv\)/)
        assert.deepEqual(call.args.slice(2), ["--", '-1; say("a\\\\b")'])
        assert.deepEqual(made.host.alerts, [])
        assert.deepEqual(made.timers, [])
    })

    it("hands osascript the JavaScript unchanged", { skip: process.platform !== "darwin" && "osascript is macOS's" }, async () => {
        const made = launcher()
        await made.kernel.executeCommand("sites.player.copyTitle")
        const args = made.scripts()[0].args
        // The same call with the line that talks to the browser replaced: no browser is asked.
        const script = args[1].replace(/tell application .*/, "return item 1 of argv")
        assert.equal(execFileSync("/usr/bin/osascript", ["-e", script, ...args.slice(2)], { encoding: "utf8" }), '-1; say("a\\\\b")\n')
    })

    it("does nothing but say so when run by id on another page", async () => {
        const made = launcher({ url: "https://other.example/" })
        await made.kernel.executeCommand("sites.player.mute")
        await made.kernel.executeCommand("sites.player.copyTitle")
        assert.deepEqual(made.host.alerts, ["Player is not the page in front", "Player is not the page in front"])
        assert.deepEqual(made.timers, [])
        assert.deepEqual(made.scripts(), [])
    })

    it("says where to allow JavaScript or Automation, and names the command on any other failure", async () => {
        const said = async (stderr) => {
            const made = launcher({ answer: { code: 1, stderr } })
            await made.kernel.executeCommand("sites.player.copyTitle")
            await tick()
            return made.host.visible ? made.host.labels() : made.host.alerts
        }
        assert.deepEqual(await said("execution error: Brave Browser got an error: Executing JavaScript through AppleScript is turned off. (12)"),
            ["Allow JavaScript in the browser: View > Developer > Allow JavaScript from Apple Events"])
        assert.deepEqual(await said("Not authorised to send Apple events. (-1743)"),
            ["Open Automation in System Settings"])
        assert.deepEqual(await said("boom"), ['Failed: Player: Copy "title"'])
    })

    it("names the file for a text that does not parse or holds no site", () => {
        const [message, ...more] = messages({ "a.jsonc": '{ "name": }' })
        assert.deepEqual(more, [])
        assert.match(message, /^sites\/a\.jsonc, ./)
        assert.deepEqual(messages({ "a.jsonc": "3" }), ["sites/a.jsonc, must hold a site or a list of sites"])
    })

    it("names the file and the site for a mistake in a site", () => {
        const cases = [
            [site({ name: "?!" }), 'site 1 "?!": "name" must be a text with a letter or a digit'],
            [site({ match: "" }), 'site 1 "Player": "match" must be a text'],
            [site({ commands: {} }), 'site 1 "Player": "commands" must be a list'],
            [site({ colour: "red" }), 'site 1 "Player": there is no field "colour"'],
            ["[null]", "site 1: must be an object"],
        ]
        for (const [text, message] of cases) assert.deepEqual(messages({ "a.jsonc": text }), [`sites/a.jsonc, ${message}`])
        const [wrong, ...more] = messages({ "a.jsonc": site({ match: "(" }) })
        assert.deepEqual(more, [])
        assert.match(wrong, /^sites\/a\.jsonc, site 1 "Player": "match": .*regular expression/i)
    })

    it("names the file, the site and the command for a mistake in a command", () => {
        const cases = [
            [site({ commands: ["m"] }), "command 1: must be an object"],
            [command({ title: "–", keys: "m" }), 'command 1 "–": "title" must be a text with a letter or a digit'],
            [command({}), 'command 1 "Mute": needs either "keys" or "js"'],
            [command({ keys: "m", js: "x" }), 'command 1 "Mute": needs either "keys" or "js"'],
            [command({ js: " " }), 'command 1 "Mute": "js" must be a text'],
            [command({ keys: "shfit+n" }), 'command 1 "Mute": "keys": "shfit+n" is not a key'],
            [command({ keys: "m", key: "m" }), 'command 1 "Mute": there is no field "key"'],
            [site({ commands: [{ title: "Mute", keys: "m" }, { title: "mute!", keys: "n" }] }), 'command 2 "mute!": the id "sites.player.mute" is used twice'],
        ]
        for (const [text, message] of cases) assert.deepEqual(messages({ "a.jsonc": text }), [`sites/a.jsonc, site 1 "Player", ${message}`])
    })

    it("keeps the commands and sites beside a wrong one", async () => {
        const made = launcher({ files: { "a.jsonc": JSON.stringify([
            { name: "Board", match: "(", commands: [{ title: "Go", keys: "g" }] },
            { name: "Player", match: "player", commands: [{ title: "Bad", keys: "nokey" }, { title: "Mute", keys: "m" }] },
        ]) } })
        assert.equal(made.problems.length, 2)
        await open(made)
        assert.deepEqual(made.offered(), ["Player: Mute"])
    })

    it("reads a chord in the spellings of keybindings.json", () => {
        const { parseKeys } = plugin("sites")
        assert.deepEqual(parseKeys("m"), { modifiers: [], key: "m" })
        assert.deepEqual(parseKeys("Command+Option+Enter"), { modifiers: ["cmd", "alt"], key: "return" })
        assert.deepEqual(parseKeys("cmd++"), { modifiers: ["cmd"], key: "+" })
        assert.deepEqual(parseKeys("+"), { modifiers: [], key: "+" })
        assert.deepEqual(parseKeys("shift+f12"), { modifiers: ["shift"], key: "f12" })
        for (const wrong of ["", "shift", "shift+", "a+b", "f21", "constructor+a", 3, null]) assert.equal(parseKeys(wrong), null, String(wrong))
    })
})
