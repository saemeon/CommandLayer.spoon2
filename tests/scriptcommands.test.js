"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")

const HEAD = "#!/bin/bash\n\n# @raycast.schemaVersion 1\n"
const TEXT = '# @raycast.argument1 { "type": "text", "placeholder": "Name" }\n'

// `files` are the scripts of ~/Scripts by name; `answer` is what a program gives, and `typed` the password.
function launcher(files, { names = ["scriptcommands"], directories = ["~/Scripts"], setting = "scriptcommands.directories", answer = { stdout: "" }, typed = null, pictures = [] } = {}) {
    const seen = { opened: [], pages: [], asked: [], reads: 0 }
    const read = (path) => { seen.reads++; return files[path.replace("/Users/me/Scripts/", "").replace("~/Scripts/", "")] ?? null }
    const system = () => ({ name: "system", commands: [{ id: "system.open", run: ({ target }) => { seen.opened.push(target) } }] })
    const webview = () => ({ name: "webview", commands: [{ id: "webview.open", run: (page) => { seen.pages.push(page) } }] })
    const watcher = (cl) => { seen.problems = () => cl.getProblems().map(({ message }) => message); return { name: "watcher" } }
    const made = setup([plugin("workbench"), system, webview, watcher, ...names.map(plugin)], {
        settings: JSON.stringify({ [setting]: directories }),
        services: {
            expand: (path) => path.replace(/^~/, "/Users/me"),
            fs: {
                list: () => Object.keys(files), read, isDirectory: (path) => path.startsWith("~/Scripts"),
                modified: (path) => files[path.split("/").pop()]?.length ?? 0, exists: (path) => path === "/Applications/Raycast.app" || pictures.includes(path),
            },
        },
    })
    made.host.answers = () => answer
    made.host.secrets.askOnce = async (title) => { seen.asked.push(title); return typed }
    const open = async (query = "") => { made.kernel.enter({ query }); await tick() }
    const pick = async (label) => { await open(); await made.host.pick(label); await tick(); await tick() }
    const ran = () => made.host.execs.map(({ command, args, options }) => [command, args, options.cwd])
    return Object.assign(made, { seen, open, pick, ran })
}

describe("script commands", () => {
    it("are the files with a title, and no templates", async () => {
        const made = launcher({
            "hello.sh": `${HEAD}# @raycast.title Hello\n# @raycast.packageName Greetings\n# @raycast.icon 👋\n`,
            "web.js": "#!/usr/bin/env node\n// @raycast.title Web\n// @raycast.icon https://example.org/a.png\n",
            "picture.sh": `${HEAD}# @raycast.title Picture\n# @raycast.icon images/a.png\n`,
            "fill.template.sh": `${HEAD}# @raycast.title Fill Me\n`, "plain.sh": "#!/bin/bash\necho hi\n", ".hidden.sh": `${HEAD}# @raycast.title Hidden\n`,
        }, { pictures: ["/Users/me/Scripts/images/a.png"] })
        assert.deepEqual(made.problems, [])
        await made.open("script command")
        const rows = made.host.view.rows.filter(({ kind }) => kind === "scriptCommand").map(({ label, description, icon }) => [label, description, icon])
        assert.deepEqual(rows.sort(([a], [b]) => a.localeCompare(b)), [
            ["Hello", "Script command · Greetings", { font: "Apple Color Emoji", glyph: "👋" }],
            ["Picture", "Script command · Scripts", { path: "/Users/me/Scripts/images/a.png" }],
            ["Web", "Script command · Scripts", { symbol: "chevron.left.forwardslash.chevron.right" }],
        ])
    })

    it("run with the program of their first line, in their folder or the one they name", async () => {
        const made = launcher({
            "a.py": "#!/usr/bin/env -S python3 -u\r\n# @raycast.title Python\r\n", "b.sh": `${HEAD}# @raycast.title There\n# @raycast.currentDirectoryPath ~/Code\n`,
            "c.sh": `${HEAD}# @raycast.title Beside\n# @raycast.currentDirectoryPath data\n`, "d.sh": "# @raycast.title Nothing\n",
        })
        for (const title of ["Python", "There", "Beside", "Nothing"]) await made.pick(title)
        assert.deepEqual(made.ran(), [
            ["/usr/bin/env", ["-S", "python3", "-u", "/Users/me/Scripts/a.py"], "/Users/me/Scripts"],
            ["/bin/bash", ["/Users/me/Scripts/b.sh"], "/Users/me/Code"],
            ["/bin/bash", ["/Users/me/Scripts/c.sh"], "/Users/me/Scripts/data"],
        ])
        assert.match(made.host.alerts.at(-1), /^Nothing: the first line of d\.sh has to name a program/)
    })

    it("show their output as their mode says", async () => {
        const script = (title, mode) => `${HEAD}# @raycast.title ${title}\n# @raycast.mode ${mode}\n`
        const made = launcher({ "a.sh": script("Full", "fullOutput"), "b.sh": script("Compact", "compact"), "c.sh": script("Silent", "silent"), "d.sh": script("Inline", "inline") },
            { answer: { stdout: "\u001b[31mone\u001b[0m <b>\ntwo\n\n" } })
        for (const title of ["Full", "Compact", "Silent", "Inline"]) await made.pick(title)
        assert.deepEqual(made.host.alerts, ["Compact: two", "Silent: two", "Inline: one <b>"])
        assert.deepEqual([made.seen.pages.length, made.seen.pages[0].title], [1, "Full"])
        assert.match(made.seen.pages[0].html, /<pre>one &lt;b&gt;\ntwo<\/pre>/)
    })

    it("get a typed text as one argument, which nothing else reads", async () => {
        const made = launcher({ "a.sh": `${HEAD}# @raycast.title Greet\n${TEXT}` })
        await made.pick("Greet")
        assert.equal(made.host.view.placeholder, "Name")
        await made.host.type('$(touch x) "a" ${clipboard}')
        await made.host.pick('$(touch x) "a" ${clipboard}')
        await tick()
        assert.deepEqual(made.ran(), [["/bin/bash", ["/Users/me/Scripts/a.sh", '$(touch x) "a" ${clipboard}'], "/Users/me/Scripts"]])
        await made.pick("Greet")
        await made.host.escape()
        await tick()
        assert.equal(made.ran().length, 1, "a question that was left runs nothing")
    })

    it("get a choice, an encoded text and an empty one in their places", async () => {
        const made = launcher({
            "a.sh": `${HEAD}# @raycast.title Mix\n# @raycast.argument1 { "type": "dropdown", "placeholder": "Size", "data": [{ "title": "Large", "value": "l" }, { "title": "Small", "value": "s" }] }\n`
                + '# @raycast.argument2 { "type": "text", "placeholder": "Note", "optional": true }\n# @raycast.argument3 { "type": "text", "placeholder": "Search", "percentEncoded": true }\n',
        })
        await made.pick("Mix")
        await made.host.pick("Small")
        await made.host.pick("Leave it empty")
        await made.host.type("a b&c")
        await made.host.pick("a b&c")
        await tick()
        assert.deepEqual(made.ran()[0][1], ["/Users/me/Scripts/a.sh", "s", "", "a%20b%26c"])
    })

    it("get a password from a dialog, and it is in no message and no log", async () => {
        const files = { "a.sh": `${HEAD}# @raycast.title Login\n# @raycast.argument1 { "type": "password", "placeholder": "PIN" }\n` }
        const made = launcher(files, { typed: "hunter2", answer: { code: 1, stderr: "wrong\n" } })
        await made.pick("Login")
        assert.deepEqual([made.seen.asked, made.ran()[0][1]], [["Login: PIN"], ["/Users/me/Scripts/a.sh", "hunter2"]])
        assert.deepEqual(made.host.alerts, ["Failed: Login\nwrong"])
        assert.ok(!made.host.logs.join("\n").includes("hunter2") && !JSON.stringify(made.host.saved).includes("hunter2"))
        const left = launcher(files)
        await left.pick("Login")
        assert.deepEqual(left.ran(), [])
    })

    it("ask first when they say so", async () => {
        const made = launcher({ "a.sh": `${HEAD}# @raycast.title Empty It\n# @raycast.needsConfirmation true\n` })
        await made.pick("Empty It")
        assert.deepEqual([made.ran(), made.host.labels()], [[], ["Yes", "No"]])
        await made.host.pick("Yes")
        await tick()
        assert.equal(made.ran().length, 1)
    })

    it("say what is wrong with an argument, and with a folder", async () => {
        const made = launcher({ "a.sh": `${HEAD}# @raycast.title Broken\n# @raycast.argument1 { type: text }\n` }, { directories: ["~/Scripts", "~/Gone"] })
        await made.pick("Broken")
        assert.deepEqual([made.ran(), made.host.alerts.at(-1)], [[], "Broken: @raycast.argument1 is not JSON in one line"])
        assert.deepEqual(made.seen.problems(), ['scriptcommands.directories: "~/Gone" is not a folder'])
    })

    it("are read again only when a file changed", async () => {
        const files = { "a.sh": `${HEAD}# @raycast.title First\n` }
        const made = launcher(files)
        await made.open()
        made.kernel.hide()
        await made.open()
        assert.equal(made.seen.reads, 1)
        files["a.sh"] = `${HEAD}# @raycast.title Second One\n`
        made.kernel.hide()
        await made.open("second")
        assert.ok(made.host.labels().includes("Second One"))
    })

    it("run through Raycast when the plugin Raycast has their folder", async () => {
        const made = launcher({ "a b.sh": `${HEAD}# @raycast.title Hello\n` }, { names: ["raycast"], setting: "raycast.scriptDirectories" })
        await made.pick("Hello")
        assert.deepEqual([made.seen.opened, made.ran()], [["raycast://script-commands/a%20b"], []])
    })
})
