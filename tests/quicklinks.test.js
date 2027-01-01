"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const path = require("node:path")
const { setup, tick, plugin } = require("./fakehost.js")

const WIKI = { title: "Team Wiki", url: "https://wiki.example.org/home" }
const SEARCH = { title: "Search Code", url: "https://code.example.org/search?q=${query}&type=all", prefix: "sc " }
const TWICE = { title: "Compare ${query} prices", url: "https://a.example/${query}?again=${query}", prefix: "cmp " }

function launcher(links) {
    const calls = []
    // Stands for plugins/system.js, so a test sees that the copy went through its command.
    const system = () => ({ name: "system", commands: [{ id: "system.copy", run: (args) => { calls.push(["system.copy", args]) } }] })
    const made = setup([plugin("workbench"), system, plugin("browser"), plugin("quicklinks")], {
        settings: links && JSON.stringify({ "quicklinks.links": links, "browser.application": "the.browser" }),
        services: {
            expand: (path) => path,
            applications: { running: () => [], frontmost: () => null },
            fs: { modified: () => 0, read: () => null },
            // Only `browser.open` adds the browser of its setting.
            open: async (target, options) => { calls.push([options.bundle === "the.browser" ? "browser.open" : "open", target]); return { code: 0 } },
        },
    })
    const quicklinks = () => made.host.view.rows.filter((row) => row.kind === "quicklink").map((row) => row.label)
    return Object.assign(made, { calls, quicklinks })
}

async function open(made, query = "") {
    made.kernel.enter({ query })
    await tick()
}

describe("quicklinks", () => {
    it("loads without problems, and every command with a title names an SF Symbol", () => {
        const { kernel, problems } = launcher([WIKI, SEARCH])
        assert.deepEqual(problems, [])
        const commands = kernel.getCommands().filter((command) => command.id.startsWith("quicklinks.") && command.title)
        assert.equal(commands.length, 2)
        for (const command of commands) assert.equal(typeof command.icon?.symbol, "string", command.id)
    })

    it("opens a link without ${query} through browser.open", async () => {
        const made = launcher([WIKI, SEARCH])
        await open(made)
        assert.deepEqual(made.quicklinks().sort(), ["Search Code", "Team Wiki"])
        await made.host.pick("Team Wiki")
        assert.deepEqual(made.calls, [["browser.open", "https://wiki.example.org/home"]])
        assert.equal(made.host.visible, false)
    })

    it("asks for the text of a link with ${query} and opens the URL with the text encoded", async () => {
        const made = launcher([WIKI, SEARCH])
        await open(made)
        await made.host.pick("Search Code")
        assert.equal(made.host.visible, true)
        assert.equal(made.host.view.placeholder, "Text for the link")
        await made.host.type("salt & pepper")
        await made.host.pick("salt & pepper")
        assert.deepEqual(made.calls, [["browser.open", "https://code.example.org/search?q=salt%20%26%20pepper&type=all"]])
    })

    it("fills every ${query}, and text that means something to a replacement stays text", async () => {
        const made = launcher([TWICE])
        await open(made)
        await made.host.type("cmp $'x")
        assert.deepEqual(made.quicklinks(), ["Compare $'x prices"])
        await made.host.type("")
        await made.host.pick("Compare … prices")
        await made.host.type("$'x")
        await made.host.pick("$'x")
        assert.deepEqual(made.calls, [["browser.open", "https://a.example/%24'x?again=%24'x"]])
        // By id too, as a keybinding gives it.
        await made.kernel.executeCommand("quicklinks.openWithText", { link: { url: "https://b.example/${query}" }, query: "a b" })
        assert.deepEqual(made.calls[1], ["browser.open", "https://b.example/a%20b"])
    })

    it("opens a link at once from its prefix and the text, and asks when there is only the prefix", async () => {
        const made = launcher([WIKI, SEARCH])
        await open(made)
        await made.host.type("sc a&b c")
        assert.deepEqual(made.quicklinks(), ["Search Code for “a&b c”"])
        await made.host.pick("Search Code for “a&b c”")
        assert.deepEqual(made.calls, [["browser.open", "https://code.example.org/search?q=a%26b%20c&type=all"]])
        await open(made)
        // The letters of "sc" are in the title too: still one row.
        await made.host.type("sc ")
        assert.deepEqual(made.quicklinks(), ["Search Code"])
        await made.host.escape()
        const other = launcher([{ ...SEARCH, prefix: "zz " }])
        await open(other)
        await other.host.type("zz ")
        await other.host.pick("Search Code")
        assert.equal(other.host.view.placeholder, "Text for the link")
    })

    it("puts the link whose prefix is typed above rows that match, with text and without", async () => {
        const made = launcher([{ title: "sc a", url: "https://other.example.org" }, SEARCH])
        await open(made)
        await made.host.type("sc a")
        // The letters of "sc a" are in the link's own title too.
        assert.deepEqual(made.quicklinks(), ["Search Code for “a”", "sc a", "Search Code"])
        await made.host.type("sc ")
        assert.deepEqual(made.quicklinks(), ["Search Code", "sc a"])
    })

    it("takes text that matches nothing, then asks which link, of those that take text", async () => {
        const made = launcher([WIKI, SEARCH])
        await open(made)
        await made.host.type("zzqq x")
        await made.host.pick("Quicklinks: Open Link with Text zzqq x")
        assert.deepEqual(made.host.labels(), ["Search Code"])
        await made.host.pick("Search Code")
        assert.deepEqual(made.calls, [["browser.open", "https://code.example.org/search?q=zzqq%20x&type=all"]])
    })

    it("does not offer Open Link with Text when no link takes text", async () => {
        const made = launcher([WIKI])
        await open(made)
        await made.host.type("zzqq x")
        assert.deepEqual(made.host.labels(), ["Browser: Search the Web for zzqq x"])
    })

    it("copies the URL of a row through system.copy", async () => {
        const made = launcher([WIKI, SEARCH])
        await open(made)
        made.host.highlight("Team Wiki")
        made.kernel.press("cmd+k")
        await tick()
        assert.deepEqual(made.host.labels(), ["Copy URL", "Run without History"])
        await made.host.pick("Copy URL")
        assert.deepEqual(made.calls, [["system.copy", { text: "https://wiki.example.org/home" }]])
    })

    it("shows each wrong entry as one problem and keeps the other links", async () => {
        const made = launcher([{ title: "No address" }, WIKI, null, { ...SEARCH, prefix: 3 }, TWICE])
        await open(made)
        assert.deepEqual(made.quicklinks().sort(), ["Compare … prices", "Team Wiki"])
        await made.host.type("wiki")
        await made.host.escape()
        await open(made)
        assert.deepEqual(made.kernel.getProblems().map((entry) => entry.message), ["quicklinks.links, entry 1: needs a url",
            "quicklinks.links, entry 3: must be object, not null", "quicklinks.links, entry 4, prefix: must be string, not number"])
        await made.host.pick("Team Wiki")
        assert.deepEqual(made.calls, [["browser.open", "https://wiki.example.org/home"]])
    })

    it("gives no rows and no problem without links", async () => {
        const made = launcher([])
        await open(made)
        assert.deepEqual(made.quicklinks(), [])
        await made.host.type("sc x")
        assert.deepEqual(made.quicklinks(), [])
        assert.deepEqual(made.kernel.getProblems(), [])
    })

    it("says so when a key names no link", async () => {
        const made = launcher([SEARCH])
        await made.kernel.executeCommand("quicklinks.openWithText", { link: "Search Code", query: "x" })
        assert.deepEqual(made.host.alerts, ["Quicklinks: there is no link to open"])
        assert.deepEqual(made.calls, [])
    })
})

describe("a quicklink with context", () => {
    const LINK = { title: "Scholar", url: "https://s.example/?q=${selectedText}" }

    it("is filled from what is in front, and not opened half filled", async () => {
        const made = launcher([LINK])
        let text = { kind: "text", text: "two words & more" }
        const alerts = []
        made.host.alert = (message) => alerts.push(message)
        made.kernel.use(() => ({ name: "selection", context: { selectedText: () => text } }))
        made.kernel.start({ settings: JSON.stringify({ "quicklinks.links": [LINK], "browser.application": "the.browser" }) })
        await open(made)
        assert.equal(made.host.view.rows.find((row) => row.label === "Scholar").description, "Quicklink with selectedText")
        await made.host.pick("Scholar")
        for (let i = 0; i < 4; i++) await tick()
        assert.deepEqual(made.calls, [["browser.open", "https://s.example/?q=two%20words%20%26%20more"]])
        text = undefined
        await open(made)
        await made.host.pick("Scholar")
        for (let i = 0; i < 4; i++) await tick()
        assert.equal(made.calls.length, 1)
        assert.match(alerts[0], /There is no selectedText now/)
    })

    it("takes the clipboard, the date and modifiers, each encoded, and says when nothing is copied", async () => {
        const url = "https://s.example/${date:YYYY}?q=${clipboard:/trim:/upcase}&x=${query:/downcase}"
        const made = launcher([{ title: "Mixed", url }])
        let clipboard = " a&b=${date}#'c "
        made.kernel.use(() => ({ name: "ambient", context: { clipboard: () => clipboard } }))
        made.kernel.start({ settings: JSON.stringify({ "quicklinks.links": [{ title: "Mixed", url }], "browser.application": "the.browser" }) })
        await open(made)
        // The modifier does not hide that the link takes text.
        await made.host.pick("Mixed")
        await made.host.type("Ä/B")
        await made.host.pick("Ä/B")
        for (let i = 0; i < 4; i++) await tick()
        assert.deepEqual(made.calls, [["browser.open", `https://s.example/${new Date().getFullYear()}?q=A%26B%3D%24%7BDATE%7D%23'C&x=%C3%A4%2Fb`]])
        clipboard = ""
        await made.kernel.executeCommand("quicklinks.open", { url, query: "x" })
        assert.deepEqual([made.calls.length, made.host.alerts], [1, ["There is no clipboard now, which the link needs"]])
    })

    it("is filled from its row too when it has only a date or a question", async () => {
        const made = launcher([{ title: "Today", url: "https://s.example/${date:YYYY}" }, { title: "Ask", url: "https://s.example/${input:Name}" }])
        await open(made)
        await made.host.pick("Today")
        for (let i = 0; i < 4; i++) await tick()
        assert.deepEqual(made.calls, [["browser.open", `https://s.example/${new Date().getFullYear()}`]])
        await open(made)
        await made.host.pick("Ask")
        for (let i = 0; i < 4; i++) await tick()
        assert.equal(made.host.view.placeholder, "Name")
        await made.host.type("a b")
        await made.host.pick("a b")
        for (let i = 0; i < 4; i++) await tick()
        assert.deepEqual(made.calls[1], ["browser.open", "https://s.example/a%20b"])
    })
})

describe("how a quicklink opens", () => {
    const calls = []
    const stub = (name, command) => () => ({ name, commands: [{ id: command, run: (args) => { calls.push(args) } }] })
    const PAGE = "https://app.example/"
    const LINKS = [
        { title: "Plain", url: PAGE },
        { title: "Ways", url: PAGE, application: "org.mozilla.firefox", revealIfOpen: true },
        { title: "Dated", url: `${PAGE}\${date:[x]}`, revealIfOpen: true },
        { title: "Find", url: `${PAGE}?q=\${query}`, prefix: "find ", application: "the.app" },
    ]

    async function opened(label, typed) {
        calls.length = 0
        const made = setup([plugin("workbench"), stub("browser", "browser.open"), plugin("quicklinks")], { settings: JSON.stringify({ "quicklinks.links": LINKS }) })
        assert.deepEqual(made.problems, [])
        await open(made)
        if (typed) await made.host.type(typed)
        await made.host.pick(label)
        for (let i = 0; i < 4; i++) await tick()
        return calls
    }

    it("is told to the browser plugin, for a link of each sort", async () => {
        assert.deepEqual(await opened("Plain"), [{ page: { url: PAGE } }])
        assert.deepEqual(await opened("Ways"), [{ page: { url: PAGE }, application: "org.mozilla.firefox", revealIfOpen: true }])
        assert.deepEqual(await opened("Dated"), [{ page: { url: `${PAGE}x` }, revealIfOpen: true }])
        assert.deepEqual(await opened("Find for “a b”", "find a b"), [{ page: { url: `${PAGE}?q=a%20b` }, application: "the.app" }])
    })
})

describe("the web searches that ship", () => {
    const shipped = () => {
        let links = []
        setup([plugin("quicklinks"), (cl) => ({ name: "reader", commands: [{ id: "reader.read", run: () => { links = cl.setting("quicklinks.links") } }] })]).kernel.executeCommand("reader.read")
        return links
    }

    it("each take a text, and have a title and a prefix of their own", () => {
        const links = shipped()
        assert.ok(links.some((link) => link.title === "Search Google Scholar"))
        for (const link of links) assert.match(link.url, /^https:\/\/[^$]+\$\{query\}$/)
        const own = (field) => links.map((link) => link[field]).filter(Boolean)
        for (const field of ["title", "prefix"]) assert.equal(new Set(own(field)).size, own(field).length)
    })

    it("have no prefix that a shipped list or command has", () => {
        const prefixes = shipped().map((link) => link.prefix).filter(Boolean)
        const folder = path.join(__dirname, "..", "CommandLayer.spoon2", "plugins")
        const taken = fs.readdirSync(folder).flatMap((file) => file === "quicklinks.js" ? [] : [...fs.readFileSync(path.join(folder, file), "utf8").matchAll(/\bprefix: "([^"]+)"/g)].map(([, prefix]) => prefix))
        assert.ok(taken.includes("files "))
        assert.deepEqual(prefixes.filter((prefix) => taken.some((other) => other.startsWith(prefix) || prefix.startsWith(other))), [])
    })

    it("search at once from a prefix", async () => {
        const made = launcher()
        await open(made)
        await made.host.type("scholar measurement error & networks")
        await made.host.pick(0)
        for (let i = 0; i < 4; i++) await tick()
        assert.deepEqual(made.calls, [["open", "https://scholar.google.com/scholar?q=measurement%20error%20%26%20networks"]])
    })

    it("give way to the person's own links, and can be taken out one by one", async () => {
        const own = launcher([WIKI])
        await open(own)
        assert.deepEqual(own.quicklinks(), ["Team Wiki"])
        const fewer = launcher(shipped().filter((link) => link.title !== "Search npm"))
        await open(fewer)
        assert.deepEqual([fewer.quicklinks().length, fewer.quicklinks().includes("Search npm")], [5, false])
    })

    it("asks for the text of a link whose only hole is a question", async () => {
        for (const [url, asked, opened] of [["https://a.example/${input:Which word}", "Which word", "https://a.example/one"], ["https://a.example/${pick:one,two}", "Which one", "https://a.example/one"]]) {
            const made = launcher([{ title: "Ask", url }])
            await open(made)
            await made.host.pick("Ask")
            for (let i = 0; i < 5; i++) await tick()
            assert.equal(made.host.view.placeholder, asked)
            if (asked === "Which word") await made.host.type("one")
            await made.host.pick("one")
            for (let i = 0; i < 5; i++) await tick()
            assert.deepEqual(made.calls, [["browser.open", opened]])
        }
    })
})
