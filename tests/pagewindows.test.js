"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const path = require("node:path")
const vm = require("node:vm")
const { setup, tick, plugin } = require("./fakehost.js")

/** A window of the host whose page is this test. */
function pageWindow(works = true) {
    const page = {
        handler: null, opened: 0, closed: null,
        connect: (handler) => { page.handler = handler }, disconnect: () => { page.handler = null },
        open: (closed) => { page.opened++; page.closed = closed; return works },
        close: () => { const { closed } = page; page.closed = null; closed?.() },
        send: (message) => page.handler(JSON.stringify(message)),
        state: () => JSON.parse(page.send({ do: "state" }).state),
    }
    return page
}

const wait = async () => { for (let i = 0; i < 6; i++) await tick() }

describe("pages", () => {
    for (const name of ["welcome", "form"]) {
        it(`has a page for ${name} whose script parses`, () => {
            const html = fs.readFileSync(path.join(__dirname, `../CommandLayer.spoon2/pages/${name}.html`), "utf8")
            const script = /<script>([\s\S]*)<\/script>/.exec(html)?.[1] ?? ""
            assert.ok(script.includes("window.refresh"))
            assert.doesNotThrow(() => new vm.Script(script))
        })
    }
})

describe("form", () => {
    const made = ({ works = true, settings = {} } = {}) => {
        const form = pageWindow(works)
        const all = setup(["workbench", "form", "shell"].map(plugin), { settings: JSON.stringify(settings), services: { formWindow: form, after: (seconds, fn) => { setImmediate(fn) } } })
        assert.deepEqual(all.problems, [])
        return { ...all, form }
    }

    it("asks for every answer of a command at once, and runs it with them", async () => {
        const { kernel, host, form } = made()
        const running = kernel.executeCommand("shell.run", { cmd: ["dig", "${input:Which host}", "${pick:A,MX}", "${input:Which host}"], title: "Look Up" })
        await wait()
        assert.deepEqual({ ...form.state(), id: 0 }, { id: 0, title: "Look Up", fields: [{ label: "Which host" }, { label: "Which one", options: ["A", "MX"] }] })
        assert.match(form.send({ do: "submit", values: [" ", "1"] }).error, /"Which host" is empty/)
        assert.equal(host.execs.length, 0)
        form.send({ do: "submit", values: ["example.com", "1"] })
        await running
        assert.deepEqual([host.execs[0].command, ...host.execs[0].args], ["dig", "example.com", "MX", "example.com"])
    })

    it("hands the page the note, the button and a field with several lines", async () => {
        const { kernel, form } = made()
        const answered = kernel.executeCommand("form.open", { title: "Dictate", note: "Return", button: "Insert", fields: [{ name: "text", value: "a", multiline: true }] })
        await wait()
        assert.deepEqual({ ...form.state(), id: 0 }, { id: 0, title: "Dictate", note: "Return", button: "Insert", fields: [{ label: "text", value: "a", multiline: true }] })
        form.send({ do: "submit", values: ["a\nb"] })
        assert.deepEqual(await answered, { text: "a\nb" })
    })

    it("runs nothing when the form is left, by its button or its window", async () => {
        for (const leave of [(form) => form.send({ do: "cancel" }), (form) => form.close()]) {
            const { kernel, host, form } = made()
            const running = kernel.executeCommand("shell.run", { cmd: "echo ${input:One} ${input:Two}" })
            await wait()
            leave(form)
            assert.equal((await running).code, -1)
            assert.equal(host.execs.length, 0)
        }
    })

    it("fills a link, and a command that a list gives, from what was in front before the question", async () => {
        const form = pageWindow()
        const opened = []
        let front = "before"
        const others = () => ({ name: "browser", commands: [{ id: "browser.open", run: ({ page }) => { opened.push(page.url) } }], context: { url: () => front } })
        const { kernel, host } = setup(["workbench", "form", "shell", "quicklinks"].map(plugin).concat(others), { services: { formWindow: form, after: (seconds, fn) => { setImmediate(fn) } } })
        const link = kernel.executeCommand("quicklinks.open", { url: "https://e.com/${input:A}/${input:B}" })
        await wait()
        form.send({ do: "submit", values: ["a b", "c"] })
        await link
        assert.deepEqual(opened, ["https://e.com/a%20b/c"])
        const run = kernel.executeCommand("shell.run", { cmd: ["say", "${input:A}", "${input:B}", "${url}"] })
        await wait()
        front = "after"
        form.send({ do: "submit", values: ["1", "2"] })
        await run
        assert.deepEqual(host.execs[0].args, ["1", "2", "before"])
    })

    it("leaves one question to the launcher, and all of them without a window or when it is off", async () => {
        for (const [options, cmd, opened] of /** @type {[any, string, number][]} */ ([[{}, "echo ${input:One}", 0], [{ works: false }, "echo ${input:One} ${input:Two}", 1], [{ settings: { "form.enabled": false } }, "echo ${input:One} ${input:Two}", 0]])) {
            const { kernel, host, form } = made(options)
            kernel.executeCommand("shell.run", { cmd })
            await wait()
            assert.deepEqual([form.opened, host.view.placeholder], [opened, "One"])
        }
    })
})

describe("welcome", () => {
    const tool = () => ({ name: "tool", displayName: "Tool", description: "A tool.", requires: ["toolInstalled"], context: { toolInstalled: { title: "tool-cli", instant: true, get: () => false, hint: "brew install tool" } } })
    const extra = () => ({ name: "extra", displayName: "Extra", description: "More.", configurationDefaults: { "extra.enabled": false } })
    const made = (files = {}) => {
        const texts = { "settings.json": null, "keybindings.json": null, "settings.schema.json": "{}", ...files }
        const welcomeWindow = pageWindow()
        const asked = []
        const timers = []
        const all = setup(["workbench", "settingswindow", "welcome"].map(plugin).concat(tool, extra), {
            settings: texts["settings.json"],
            services: {
                welcomeWindow, settingsWindow: { connect() {}, disconnect() {}, open: () => true }, after: (seconds, fn) => { timers.push(fn) }, entryKeys: () => ["alt+space"], hasProgram: () => false,
                permissions: { list: () => [{ id: "accessibility", title: "Accessibility", description: "Windows.", granted: false }], request: (id) => { asked.push(id) } },
                readUserFile: (name) => texts[name], writeUserFile: (name, text) => { texts[name] = text; return true },
            },
        })
        for (const fn of timers.splice(0)) fn()
        return { ...all, texts, asked, page: welcomeWindow }
    }

    it("shows what is missing and what can be switched on", () => {
        const { page, problems } = made()
        assert.deepEqual(problems, [])
        const { key, permissions, programs, optional } = page.state()
        assert.equal(key, "⌥Space")
        assert.deepEqual(permissions.map((each) => each.granted), [false])
        assert.deepEqual(programs.map((each) => [each.displayName, each.title, each.hint]), [["Tool", "tool-cli", "brew install tool"]])
        assert.deepEqual(optional.map((each) => [each.displayName, each.on]), [["Extra", false]])
    })

    it("opens by itself on the very first start only", () => {
        assert.equal(made().page.opened, 0)
        assert.equal(made({ "settings.schema.json": null }).page.opened, 1)
    })

    it("switches a plugin on through the settings window, and changes nothing else", async () => {
        const { page, texts, asked } = made({ "settings.json": '{\n    // Mine.\n    "workbench.x": 1\n}\n' })
        assert.deepEqual(page.send({ do: "set", key: "extra.enabled", value: true }), { done: true })
        await tick()
        assert.match(texts["settings.json"], /\/\/ Mine\.[\s\S]*"extra.enabled": true/)
        const before = texts["settings.json"]
        assert.match(page.send({ do: "set", key: "tool.enabled", value: false }).error, /no switch/)
        await tick()
        assert.equal(texts["settings.json"], before)
        page.send({ do: "permission", id: "accessibility" })
        assert.deepEqual(asked, ["accessibility"])
    })
})
