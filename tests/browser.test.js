"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const os = require("node:os")
const path = require("node:path")
const { execFile, execFileSync } = require("node:child_process")
const { setup, tick } = require("./fakehost.js")
const { prefixed: plugin } = require("./prefixed.js")
const { parseSession } = require("../CommandLayer.spoon2/lib/chromiumsession.js")

const BRAVE = "com.brave.Browser"
const TABS = [
    "1\t1\tfalse\thttps://example.org/a\tPage A",
    "1\t2\ttrue\thttps://www.example.com/watch?v=1\tNow\tPlaying",
    "2\t1\ttrue\thttps://news.example.net/\tNews",
    "not a tab line",
    "",
].join("\n")
const BOOKMARKS = JSON.stringify({ roots: {
    bookmark_bar: { type: "folder", name: "Bookmarks", children: [
        { type: "url", name: "Wiki", url: "https://wiki.example.org/" },
        { type: "folder", name: "Work", children: [{ type: "url", name: "", url: "https://tracker.example.com/board" }] },
    ] },
    other: { type: "folder", name: "", children: [
        { type: "url", name: "Loose", url: "https://loose.example/" },
        { type: "folder", name: "Deep", children: [{ type: "url", name: "Down", url: "https://down.example/" }] },
    ] },
    sync_transaction_version: "1",
} })
const FILE = "~/Library/Application Support/BraveSoftware/Brave-Browser/Default/Bookmarks"
const HISTORY = "~/Library/Application Support/BraveSoftware/Brave-Browser/Default/History"
const CHROME_HISTORY = "~/Library/Application Support/Google/Chrome/Default/History"
const ICONS = "~/Library/Application Support/BraveSoftware/Brave-Browser/Default/Favicons"
const SESSIONS = "~/Library/Application Support/BraveSoftware/Brave-Browser/Default/Sessions"
const REFUSAL = { code: 1, stderr: "execution error: Not authorized to send Apple events to Brave Browser. (-1743)" }
const PAGES = [
    { id: 7, url: "https://www.example.org/new", title: "New page", visited: 30 },
    { id: 3, url: "https://example.org/old", title: "Old page", visited: 10 },
]

function launcher({ settings, defaultBrowser = "com.brave.browser", frontmost = BRAVE, running = [BRAVE], answer = {}, modified = { [FILE]: 5 }, opened } = {}) {
    const calls = []
    const state = { sessions: {}, icons: null, tabs: TABS, reads: 0, modified, history: { [HISTORY]: { stdout: JSON.stringify(PAGES) } } }
    const system = () => ({ name: "system", commands: [{ id: "system.copy", run: ({ text }) => { calls.push(["copy", text]) } }, ...opened ? [{ id: "system.open", run: (args) => { opened.push(args) } }] : []] })
    const made = setup([plugin("workbench"), plugin("apps"), plugin("browser"), system], {
        settings,
        services: {
            expand: (path) => path, defaultBrowser: () => defaultBrowser,
            env: (name) => name === "TMPDIR" ? "/private/tmp-of-person/" : undefined,
            applications: { running: () => running.map((id) => ({ id })), frontmost: () => ({ id: frontmost, name: "Front" }) },
            fs: { modified: (path) => state.modified[path] ?? 0, read: () => { state.reads++; return state.unreadable ? null : BOOKMARKS }, list: (folder) => folder === SESSIONS ? Object.keys(state.sessions) : [], readBytes: (file) => state.sessions[file.split("/").pop()] ?? null },
            open: async (target, options) => { calls.push(["open", target, options]); return { code: 0 } },
        },
    })
    made.host.answers = (command, args) => {
        if (command === "/usr/bin/mktemp") return { stdout: "/tmp/icons\n" }
        if (command === "/bin/sh") return args[3] === ICONS ? state.icons : state.history[args[3]]
        if (command !== "/usr/bin/osascript") return null
        const script = args[1]
        if (script.includes("set out to")) return answer.tabs ?? { stdout: state.tabs }
        if (script.includes("active tab of front window")) return answer.active ?? { stdout: "https://www.example.com/watch?v=1\nNow Playing\n" }
        return answer.onTab ?? { stdout: "ok\n" }
    }
    const scripts = () => made.host.execs.filter((call) => call.command === "/usr/bin/osascript").map((call) => call.args[1])
    const historyReads = () => made.host.execs.filter((call) => call.command === "/bin/sh").map((call) => call.args)
    return Object.assign(made, { calls, state, scripts, historyReads })
}

// Opens a picker and lets the tabs that are read behind it land.
async function open(made, query) {
    made.kernel.enter({ query })
    await tick()
    await tick()
}

// A session file, written by hand from Chromium's format: each record is its size in two bytes, its kind, and its numbers.
const int = (...numbers) => Buffer.concat(numbers.map((number) => { const four = Buffer.alloc(4); four.writeInt32LE(number); return four }))
const record = (kind, body) => { const size = Buffer.alloc(2); size.writeUInt16LE(body.length + 1); return Buffer.concat([size, Buffer.from([kind]), body]) }
const visit = (tab, index, url, title) => {
    const body = Buffer.concat([int(tab, index, url.length), Buffer.from(url.padEnd(Math.ceil(url.length / 4) * 4, "\0")), int(title.length), Buffer.from(title, "utf16le")])
    return record(6, Buffer.concat([int(body.length), body]))
}
const session = (version, ...records) => new Uint8Array(Buffer.concat([Buffer.from("SNSS"), int(version), ...records]))
// Window 70 has the tabs 1 and 2, window 80 is in front with tab 3, and window 90 is closed.
const RECORDS = [
    record(0, int(70, 1)), record(2, int(1, 1)), visit(1, 0, "https://a.example/old", "Old"), visit(1, 1, "https://a.example/x", "Später 🎉"), visit(1, 2, "https://a.example/later", "Gone back from"), record(7, int(1, 1)),
    record(0, int(70, 2)), record(2, int(2, 0)), visit(2, 0, "https://b.example/", ""), record(8, int(70, 0)),
    record(0, int(80, 3)), record(2, int(3, 0)), visit(3, 4, "https://c.example/1", "Front"), record(8, int(80, 0)),
    record(0, int(70, 4)), record(2, int(4, 2)), visit(4, 0, "https://closed.example/", "Closed tab"), record(16, int(4, 0, 0, 0)),
    record(0, int(90, 5)), visit(5, 0, "https://closed.example/window", "Closed window"), record(17, int(90, 0, 0, 0)),
    record(255, Buffer.alloc(0)), record(20, int(80)),
]
const SAVED = [
    { window: 1, index: 1, active: true, url: "https://c.example/1", title: "Front" },
    { window: 2, index: 1, active: true, url: "https://b.example/", title: "" },
    { window: 2, index: 2, active: false, url: "https://a.example/x", title: "Später 🎉" },
]

describe("browser", () => {
    it("reads the tabs of a session file, and no file that is encrypted, newer or something else", () => {
        for (const version of [1, 3]) assert.deepEqual(parseSession(session(version, ...RECORDS)), { version, tabs: SAVED })
        for (const version of [2, 4, 5]) assert.deepEqual(parseSession(session(version, ...RECORDS)), { version, tabs: null })
        for (const bytes of [new Uint8Array(0), new Uint8Array(Buffer.from("SNS")), new Uint8Array(Buffer.from("some other file"))]) assert.deepEqual(parseSession(bytes), { version: 0, tabs: null })
        // The browser is writing the last record, or a record has lengths that lead out of it.
        const whole = session(3, ...RECORDS)
        for (let length = 8; length < whole.length; length++) assert.ok(Array.isArray(parseSession(whole.subarray(0, length)).tabs))
        const wrong = [record(6, int(8, 9, 0, 4000)), record(6, int(8, 9, 0, -4)), record(6, Buffer.concat([int(8, 9, 0, 0), int(900)])), record(0, int(1)), record(16, Buffer.alloc(2))]
        assert.deepEqual(parseSession(session(1, ...wrong, ...RECORDS)).tabs, SAVED)
    })

    it("lists the tabs from the latest session file when macOS does not let the browser be asked", async () => {
        const made = launcher({ answer: { tabs: REFUSAL }, modified: { [`${SESSIONS}/Session_1`]: 1, [`${SESSIONS}/Session_2`]: 2, [`${SESSIONS}/Tabs_3`]: 3 } })
        made.state.sessions = { Session_1: session(1), Session_2: session(3, ...RECORDS), Tabs_3: session(1) }
        await open(made, "tabs ")
        assert.deepEqual([made.host.labels(), made.host.alerts], [["https://b.example/", "Später 🎉", "Front"], []], "the one you are on is last")
        const allowed = launcher()
        allowed.state.sessions = { Session_2: session(3, ...RECORDS) }
        await open(allowed, "tabs ")
        assert.equal(allowed.host.labels()[0], "Page A", "the browser itself knows better")
        const newer = launcher({ answer: { tabs: REFUSAL } })
        newer.state.sessions = { Session_2: session(7, ...RECORDS) }
        for (let i = 0; i < 2; i++) { await open(newer, "tabs "); await newer.host.escape() }
        await open(newer, "tabs ")
        assert.deepEqual(newer.host.labels(), ["macOS does not let Hammerspoon 2 control the browser"])
        assert.deepEqual(newer.host.logs.map((log) => JSON.stringify(log).includes("not known here: 7")), [true])
    })

    it("shows the icon of a website once it is read, and asks for the icons again only after an hour", async () => {
        const made = launcher({ modified: { [ICONS]: 5, [HISTORY]: 5, [FILE]: 5 } })
        made.state.icons = { stdout: JSON.stringify([{ host: "example.org", icon: 7, size: 900 }, { host: "news.example.net", icon: 8, size: 0 }]) }
        await open(made, "tabs ")
        await tick()
        await tick()
        const icon = { path: "/tmp/icons/7.png", fallback: { app: BRAVE } }
        assert.deepEqual(made.host.view.rows.map((row) => row.icon), [icon, { app: BRAVE }, { app: BRAVE }])
        await made.host.escape()
        await open(made, "history ")
        assert.deepEqual(made.host.view.rows.find((row) => row.label === "Old page").icon, icon)
        assert.equal(made.historyReads().filter((args) => args[3] === ICONS).length, 1)
        made.kernel.stop()
        assert.deepEqual(made.host.execs.at(-1).args, ["-r", "/tmp/icons"])
    })

    it("opens a new tab or window from any app, in the browser in front or the default one", async () => {
        const ask = async (options, id = "browser.newTab") => {
            const made = launcher(options)
            await made.kernel.executeCommand(id)
            return { script: made.scripts().at(-1), alerts: made.host.alerts, calls: made.calls }
        }
        const elsewhere = await ask({ frontmost: "com.apple.finder" })
        assert.match(elsewhere.script, /application id "com\.brave\.Browser"[\s\S]*tell front window to make new tab[\s\S]*activate/)
        assert.match((await ask({ frontmost: "com.apple.Safari", running: [BRAVE, "com.apple.Safari"] })).script, /com\.apple\.Safari[\s\S]*set current tab to \(make new tab\)/)
        assert.doesNotMatch((await ask({}, "browser.newWindow")).script, /new tab/)
        assert.match((await ask({ frontmost: "x", settings: '{ "browser.application": "com.google.Chrome" }', running: ["com.google.Chrome"] })).script, /com\.google\.Chrome/)
        assert.match((await ask({}, "browser.newPrivateWindow")).script, /make new window with properties \{mode:"incognito"\}/)
        const none = await ask({ frontmost: "x", defaultBrowser: "org.mozilla.firefox" })
        assert.deepEqual([none.script, none.alerts.length], [undefined, 1])
    })

    it("is in the first list from any app", async () => {
        const made = launcher({ frontmost: "com.apple.finder" })
        await open(made, "")
        await made.host.type("new tab")
        assert.equal(made.host.labels()[0], "Browser: New Tab")
    })

    it("starts a browser that is not running, which opens its own window", async () => {
        const opened = []
        const system = () => ({ name: "system", commands: [{ id: "system.open", run: (args) => { opened.push(args.bundle) } }] })
        const { kernel, host } = setup([plugin("workbench"), plugin("browser"), system], { services: { expand: (path) => path, env: () => undefined, defaultBrowser: () => BRAVE, applications: { running: () => [], frontmost: () => ({ id: "x", name: "X" }) }, fs: { modified: () => 0 } } })
        await kernel.executeCommand("browser.newTab")
        assert.deepEqual([opened, host.execs.filter((call) => call.command === "/usr/bin/osascript").length], [[BRAVE], 0])
    })

    it("loads without problems", () => {
        assert.deepEqual(launcher().problems, [])
    })

    it("reads the tab lines, a tab inside a title kept", () => {
        assert.deepEqual(plugin("browser").parseTabs(TABS), [
            { window: 1, index: 1, active: false, url: "https://example.org/a", title: "Page A" },
            { window: 1, index: 2, active: true, url: "https://www.example.com/watch?v=1", title: "Now\tPlaying" },
            { window: 2, index: 1, active: true, url: "https://news.example.net/", title: "News" },
        ])
    })

    it("reads typed text as an address only when it is one", () => {
        const { parseUrl } = plugin("browser")
        assert.equal(parseUrl("https://example.org/a b"), null)
        assert.equal(parseUrl(" https://example.org/{x} "), "https://example.org/%7Bx%7D")
        assert.equal(parseUrl("www.example.org"), "https://www.example.org")
        assert.equal(parseUrl("example.org/path"), "https://example.org/path")
        assert.equal(parseUrl("example.org"), null)
        assert.equal(parseUrl("file:///tmp/x"), "file:///tmp/x")
        assert.equal(parseUrl("a.b"), null)
        assert.equal(parseUrl("notes.md"), null)
    })

    it("reads bookmarks with the folders above them", () => {
        assert.deepEqual(plugin("browser").parseBookmarks(BOOKMARKS), [
            { name: "Wiki", url: "https://wiki.example.org/", folder: "Bookmarks" },
            { name: "https://tracker.example.com/board", url: "https://tracker.example.com/board", folder: "Bookmarks ▸ Work" },
            { name: "Loose", url: "https://loose.example/", folder: "" },
            { name: "Down", url: "https://down.example/", folder: "Deep" },
        ])
        assert.deepEqual(plugin("browser").parseBookmarks("{"), [])
    })

    it("lists a running browser's tabs late, the one you are on last", async () => {
        const made = launcher()
        // What the picker showed first, before the read landed.
        const show = made.host.presenter.show
        let first
        made.host.presenter.show = (view) => { first = view.rows.map((row) => row.label); show(view) }
        await open(made, "tabs ")
        assert.deepEqual(first, ["No tabs"])
        assert.deepEqual(made.host.view.rows.map((row) => [row.label, row.description]), [
            ["Page A", "Brave · example.org"], ["News", "Brave · news.example.net"], ["Now\tPlaying", "Brave · example.com"],
        ])
        assert.deepEqual(made.host.view.rows[0].icon, { app: BRAVE })
        assert.match(made.scripts()[0], /^set sep to character id 9\ntell application id "com\.brave\.Browser"/)
    })

    it("keeps the browser's order while another app is in front, and asks no stopped browser", async () => {
        const made = launcher({ frontmost: "com.apple.finder" })
        await open(made, "tabs ")
        assert.deepEqual(made.host.labels(), ["Page A", "Now\tPlaying", "News"])
        const stopped = launcher({ running: [] })
        await open(stopped, "tabs ")
        assert.deepEqual(stopped.scripts(), [])
        assert.deepEqual(stopped.host.labels(), ["No tabs"])
    })

    it("finds a tab in the root by a word of its URL and goes to it by URL", async () => {
        const made = launcher()
        await open(made, "")
        await made.host.type("watch")
        await made.host.pick("Now\tPlaying")
        await tick()
        const script = made.scripts().at(-1)
        assert.match(script, /if item i of urls is "https:\/\/www\.example\.com\/watch\?v=1" then/)
        assert.match(script, /set active tab index of theWindow to i\n\s+set index of theWindow to 1\n\s+activate/)
        assert.deepEqual(made.calls, [])
    })

    it("opens the URL when the tab is gone", async () => {
        const made = launcher({ answer: { onTab: { stdout: "gone\n" } }, settings: '{ "browser.application": "com.google.Chrome" }' })
        await made.kernel.executeCommand("browser.goToTab", { tab: { kind: "tab", url: "https://example.org/a", browser: BRAVE } })
        assert.deepEqual(made.calls, [["open", "https://example.org/a", { bundle: "com.google.Chrome" }]])
        assert.deepEqual(made.host.alerts, [])
    })

    it("says once how to allow control when macOS refuses it, and opens the URL", async () => {
        const refusal = { code: 1, stderr: "execution error: Not authorized to send Apple events to Brave Browser. (-1743)" }
        const made = launcher({ answer: { onTab: refusal, tabs: refusal } })
        await open(made, "tabs ")
        await tick()
        assert.deepEqual(made.host.labels(), ["macOS does not let Hammerspoon 2 control the browser"])
        await made.kernel.executeCommand("browser.goToTab", { tab: { kind: "tab", url: "https://example.org/a", browser: BRAVE } })
        assert.deepEqual(made.host.alerts, ["macOS does not let Hammerspoon 2 control the browser. The list Tabs leads to the setting"])
        assert.deepEqual(made.calls, [["open", "https://example.org/a", {}]])
    })

    it("knows a page by its address, without a slash at the end and a place that was not asked for", () => {
        const { isSamePage } = plugin("browser")
        const same = [["https://a.example/", "https://a.example"], ["https://a.example/x#top", "https://a.example/x/"], ["https://a.example/#/one", "https://a.example/#/one"]]
        const other = [["https://a.example/#/one", "https://a.example/#/two"], ["https://a.example/x", "https://a.example/"], ["https://a.example/?q=1", "https://a.example/"]]
        for (const [tab, url] of same) assert.equal(isSamePage(tab, url), true, `${tab} ${url}`)
        for (const [tab, url] of other) assert.equal(isSamePage(tab, url), false, `${tab} ${url}`)
    })

    it("goes to the tab of a page that is open when asked to, and opens the page otherwise", async () => {
        const reveal = async (url, options = {}, args = {}) => {
            const made = launcher({ frontmost: "com.apple.finder", ...options })
            await made.kernel.executeCommand("browser.open", { page: { url }, revealIfOpen: true, ...args })
            return { calls: made.calls, went: made.scripts().filter((script) => script.includes("set index of theWindow")), asked: made.scripts().length }
        }
        const there = await reveal("https://news.example.net")
        assert.deepEqual([there.calls, there.went.length], [[], 1])
        // By the address the tab has, as that is what it is found by.
        assert.match(there.went[0], /is "https:\/\/news\.example\.net\/" then/)
        assert.deepEqual((await reveal("https://other.example/")).calls, [["open", "https://other.example/", {}]])
        assert.deepEqual((await reveal("https://news.example.net", { answer: { onTab: { stdout: "gone\n" } } })).calls, [["open", "https://news.example.net", {}]])
        const closed = await reveal("https://news.example.net", { running: [] })
        assert.deepEqual([closed.asked, closed.calls.length], [0, 1])
        const plain = await reveal("https://news.example.net", {}, { revealIfOpen: false })
        assert.deepEqual([plain.asked, plain.calls.length], [0, 1])
    })

    it("looks in the browser that pages open in first, and in no other for a page with an app of its own", async () => {
        const CHROME = "com.google.Chrome"
        const opened = []
        const made = launcher({ running: [BRAVE, CHROME, "com.apple.Safari"], frontmost: "com.apple.finder", defaultBrowser: "com.google.chrome", opened })
        const ask = (args) => made.kernel.executeCommand("browser.open", { page: { url: "https://news.example.net/" }, revealIfOpen: true, ...args })
        await ask({})
        assert.deepEqual(made.scripts().map((script) => /application id "([^"]+)"/.exec(script)[1]), [CHROME, CHROME])
        made.host.execs.length = 0
        await ask({ application: BRAVE })
        assert.deepEqual(made.scripts().map((script) => /application id "([^"]+)"/.exec(script)[1]), [BRAVE, BRAVE])
        made.host.execs.length = 0
        await ask({ application: "org.mozilla.firefox" })
        assert.deepEqual([made.scripts(), opened], [[], [{ target: "https://news.example.net/", bundle: "org.mozilla.firefox" }]])
    })

    it("waits for a read of the tabs that runs already", async () => {
        const made = launcher({ frontmost: "com.apple.finder" })
        made.kernel.enter({ query: "tabs " })
        await made.kernel.executeCommand("browser.open", { page: { url: "https://news.example.net/" }, revealIfOpen: true })
        assert.deepEqual([made.scripts().length, made.calls], [2, []])
    })

    it("closes the tab in front without asking, and says when it is gone", async () => {
        const made = launcher()
        await made.kernel.executeCommand("browser.closeTab")
        assert.match(made.scripts().find((script) => script.includes("close tab")), /is "https:\/\/www\.example\.com\/watch\?v=1" then\n\s+close tab i of theWindow/)
        const gone = launcher({ answer: { onTab: { stdout: "gone\n" } } })
        await gone.kernel.executeCommand("browser.closeTab")
        assert.deepEqual(gone.host.alerts, ["That tab is gone"])
    })

    it("copies the URL of the page in front, plain and as a Markdown link", async () => {
        const made = launcher({ answer: { active: { stdout: "https://example.org/a\nA [draft] page\n" } } })
        await made.kernel.executeCommand("browser.copyUrl")
        await made.kernel.executeCommand("browser.copyMarkdownLink")
        assert.deepEqual(made.calls, [["copy", "https://example.org/a"], ["copy", "[A \\[draft\\] page](https://example.org/a)"]])
        const pages = [{ kind: "tab", label: "One", url: "https://one.example/" }, { kind: "url", label: "Two", url: "https://two.example/" }]
        await made.kernel.executeCommand("browser.copyUrl", { page: pages })
        await made.kernel.executeCommand("browser.copyMarkdownLink", { page: pages })
        assert.deepEqual(made.calls.slice(2), [["copy", "https://one.example/\nhttps://two.example/"], ["copy", "[One](https://one.example/)\n[Two](https://two.example/)"]])
    })

    it("asks which page when no browser is in front", async () => {
        const made = launcher({ frontmost: "com.apple.finder" })
        made.kernel.executeCommand("browser.copyUrl")
        await tick()
        await tick()
        assert.equal(made.host.visible, true)
        assert.equal(made.scripts().some((script) => script.includes("active tab of front window")), false)
        await made.host.pick("Wiki", ["cmd"])
        assert.deepEqual(made.calls, [["copy", "https://wiki.example.org/"]])
    })

    it("gives the page in front as url and pageTitle to a when clause", async () => {
        const made = launcher()
        made.kernel.use(() => ({
            name: "probe",
            commands: [{ id: "probe.onVideo", title: "On Video", when: "url =~ /example\\.com\\/watch/ && pageTitle == 'Now Playing'", run: () => {} }],
        }))
        made.kernel.start({ settings: null, keybindings: null })
        await open(made, ">On Video")
        await tick()
        assert.deepEqual(made.host.labels(), ["On Video"])
        assert.equal(made.scripts().filter((script) => script.includes("active tab of front window")).length, 1)
    })

    it("offers a typed address in the root and opens it", async () => {
        const made = launcher()
        await open(made, "")
        await made.host.type("example.org/docs")
        assert.equal(made.host.labels().at(-1), "https://example.org/docs")
        await made.host.pick("https://example.org/docs")
        assert.deepEqual(made.calls, [["open", "https://example.org/docs", {}]])
    })

    it("searches the web for typed text that matches nothing", async () => {
        const made = launcher({ settings: '{ "browser.searchUrl": "https://search.example/?q=%s&x=1" }' })
        await open(made, "")
        await made.host.type("zzqq café & tea")
        await made.host.pick("Browser: Search the Web for zzqq café & tea")
        assert.deepEqual(made.calls, [["open", "https://search.example/?q=zzqq%20caf%C3%A9%20%26%20tea&x=1", {}]])
    })

    it("leads to the setting when macOS does not let it read the bookmarks, and reads them when it does", async () => {
        const made = launcher()
        made.state.modified[FILE] = 1
        made.state.unreadable = true
        for (let i = 0; i < 2; i++) {
            await open(made, "bookmarks ")
            assert.deepEqual(made.host.view.rows.map(({ label, enabled }) => [label, enabled]), [["macOS does not let Hammerspoon 2 read Brave's bookmarks", true]])
            await made.host.escape()
        }
        assert.deepEqual(made.host.alerts, [])
        made.state.unreadable = false
        await open(made, "bookmarks ")
        assert.equal(made.host.labels()[0], "Wiki")
    })

    it("lists Safari's tabs with its own words, asked only while it is in front, and goes to one", async () => {
        const SAFARI = "com.apple.Safari"
        const front = { id: SAFARI }
        const made = launcher({ running: [SAFARI], frontmost: SAFARI, answer: { active: { stdout: "https://wiki.example.org/\nWiki\n" } } })
        made.host.applications.frontmost = () => ({ id: front.id, name: "Front" })
        made.state.tabs = "1\t1\ttrue\thttps://wiki.example.org/\tWiki\n1\t2\tfalse\thttps://example.org/a\tA page\n"
        const asked = () => made.scripts().filter((script) => script.includes("set out to")).length
        await open(made, "tabs ")
        await tick()
        await tick()
        assert.deepEqual(made.host.view.rows.map((row) => [row.label, row.description]), [["A page", "Safari · example.org"], ["Wiki", "Safari · wiki.example.org"]])
        assert.match(made.scripts().find((script) => script.includes("set out to")), /index of current tab of theWindow[^]*name of tabs of theWindow/)
        await made.host.pick("A page")
        await tick()
        assert.match(made.scripts().at(-1), /tell application id "com\.apple\.Safari"[^]*set current tab of theWindow to tab i of theWindow/)
        // In the background it keeps the last answer.
        front.id = "com.apple.finder"
        const before = asked()
        await open(made, "tabs ")
        assert.equal(asked(), before)
        assert.deepEqual(made.host.labels().sort(), ["A page", "Wiki"])
    })

    it("gives Safari's page in front", async () => {
        const made = launcher({ running: ["com.apple.Safari"], frontmost: "com.apple.Safari" })
        made.host.answers = (command, args) => args[1].includes("URL of front document") ? { stdout: "https://example.org/s\nS\n" } : null
        await made.kernel.executeCommand("browser.copyUrl")
        assert.deepEqual(made.calls, [["copy", "https://example.org/s"]])
    })

    it("separates the tabs' fields with the character, as `tab` is the browser's own word", async () => {
        const made = launcher()
        await open(made, "tabs ")
        const script = made.scripts().find((text) => text.includes("set out to"))
        assert.match(script, /^set sep to character id 9\ntell application/)
        assert.doesNotMatch(script, /& tab\b/)
    })

    it("lists bookmarks behind their prefix and reads the file again only when written", async () => {
        const made = launcher()
        await open(made, "bookmarks ")
        assert.deepEqual(made.host.view.rows.map((row) => [row.label, row.description]), [
            ["Wiki", "Brave · Bookmarks · wiki.example.org"],
            ["https://tracker.example.com/board", "Brave · Bookmarks ▸ Work · tracker.example.com"],
            ["Loose", "Brave · loose.example"],
            ["Down", "Brave · Deep · down.example"],
        ])
        await made.host.escape()
        await open(made, "bookmarks ")
        assert.equal(made.state.reads, 1)
        await made.host.escape()
        made.state.modified[FILE] = 6
        await open(made, "bookmarks ")
        assert.equal(made.state.reads, 2)
        await made.host.pick("Loose")
        assert.deepEqual(made.calls, [["open", "https://loose.example/", {}]])
    })

    it("lists the history behind its prefix, the latest first, and opens a page", async () => {
        const made = launcher({ modified: { [HISTORY]: 5 } })
        made.kernel.enter({ query: "history " })
        assert.deepEqual(made.host.labels(), ["Searching…"])
        await tick()
        await tick()
        assert.deepEqual(made.host.view.rows.map((row) => [row.label, row.description, row.kind, row.icon]), [
            ["New page", "Brave · example.org", "url", { app: BRAVE }], ["Old page", "Brave · example.org", "url", { app: BRAVE }],
        ])
        await made.host.type("history old")
        await made.host.pick("Old page")
        assert.deepEqual(made.calls, [["open", "https://example.org/old", {}]])
    })

    it("asks for a bounded number of pages, through a copy with one name in the person's temporary folder", async () => {
        const made = launcher({ modified: { [HISTORY]: 5 }, settings: '{ "browser.historyLimit": 20 }' })
        await open(made, "history ")
        const [[, , , from, copy, query]] = made.historyReads()
        assert.deepEqual([from, copy], [HISTORY, "/private/tmp-of-person/commandlayer-history"])
        assert.match(query, / limit 20$/)
        const shipped = launcher({ modified: { [HISTORY]: 5 } })
        await open(shipped, "history ")
        assert.match(shipped.historyReads()[0][5], / limit 300$/)
        // sqlite3 reads a negative limit as no limit, so it must not get one.
        const negative = launcher({ modified: { [HISTORY]: 5 }, settings: '{ "browser.historyLimit": -1 }' })
        await open(negative, "history ")
        assert.match(negative.historyReads()[0][5], / limit 300$/)
    })

    it("reads the history again only when its file was written, the pages from before on screen meanwhile", async () => {
        const made = launcher({ modified: { [HISTORY]: 5 } })
        await open(made, "history ")
        await made.host.escape()
        await open(made, "history ")
        assert.equal(made.historyReads().length, 1)
        await made.host.escape()
        made.state.modified[HISTORY] = 6
        made.state.history[HISTORY] = { stdout: JSON.stringify([{ id: 8, url: "https://example.org/newest", title: "Newest", visited: 40 }, ...PAGES]) }
        made.kernel.enter({ query: "history " })
        assert.deepEqual(made.host.labels(), ["New page", "Old page"])
        await tick()
        await tick()
        assert.equal(made.historyReads().length, 2)
        assert.deepEqual(made.host.labels(), ["Newest", "New page", "Old page"])
    })

    it("merges the history of two browsers by time, a page in both once", async () => {
        const made = launcher({ modified: { [HISTORY]: 5, [CHROME_HISTORY]: 5 } })
        made.state.history[CHROME_HISTORY] = { stdout: JSON.stringify([
            { id: 1, url: "https://example.org/old", title: "Old page in Chrome", visited: 20 },
            { id: 2, url: "https://example.com/older", title: "Older", visited: 5 },
        ]) }
        await open(made, "history ")
        await tick()
        await tick()
        assert.deepEqual(made.host.labels(), ["New page", "Old page in Chrome", "Older"])
    })

    it("leads to the setting when macOS guards the history, says once when it cannot be read, and never what is in it", async () => {
        const made = launcher({ modified: { [HISTORY]: 5 } })
        made.state.history[HISTORY] = { code: 1, stderr: "cp: History: Operation not permitted" }
        await open(made, "history ")
        await tick()
        assert.deepEqual([made.host.labels(), made.host.alerts], [["macOS does not let Hammerspoon 2 read Brave's history"], []])
        const broken = launcher({ modified: { [HISTORY]: 5 } })
        broken.state.history[HISTORY] = { stdout: "secret.example" }
        await open(broken, "history ")
        assert.deepEqual(broken.host.alerts, ["Could not read Brave's history"])
        assert.deepEqual(broken.host.logs, [])
    })

    it("keeps the history out of the entry picker, recent, questions and the saved state", async () => {
        const made = launcher({ modified: { [HISTORY]: 5 } })
        await open(made, "history ")
        await made.host.pick("Old page")
        assert.equal(made.host.saved !== null, true)
        assert.doesNotMatch(JSON.stringify(made.host.saved), /example\.org/)
        for (const query of ["", "<"]) {
            await open(made, query)
            await made.host.type(`${query}Old page`)
            assert.equal(made.host.labels().includes("Old page"), false)
            await made.host.escape()
        }
        made.kernel.use(() => ({ name: "probe", commands: [{ id: "probe.ask", title: "Ask", args: { page: { kind: "url" } }, run: () => {} }] }))
        made.kernel.start({ settings: null, keybindings: null })
        await open(made, "history ")
        await made.host.escape()
        made.kernel.executeCommand("probe.ask")
        await tick()
        await tick()
        assert.equal(made.host.visible, true)
        assert.equal(made.host.labels().includes("Old page"), false)
    })

    const noTools = process.platform === "darwin" && fs.existsSync("/usr/bin/sqlite3") ? false : "needs macOS with /usr/bin/sqlite3"
    it("reads a locked database with Chromium's tables and leaves no copy", { skip: noTools }, async (t) => {
        const folder = fs.mkdtempSync(path.join(os.tmpdir(), "browser-history-"))
        t.after(() => fs.rmSync(folder, { recursive: true }))
        const database = path.join(folder, "History")
        const temporary = path.join(folder, "tmp")
        fs.mkdirSync(temporary)
        execFileSync("/usr/bin/sqlite3", [database, `
            CREATE TABLE urls(id INTEGER PRIMARY KEY AUTOINCREMENT, url LONGVARCHAR, title LONGVARCHAR, visit_count INTEGER DEFAULT 0 NOT NULL,
                typed_count INTEGER DEFAULT 0 NOT NULL, last_visit_time INTEGER NOT NULL, hidden INTEGER DEFAULT 0 NOT NULL);
            CREATE TABLE visits(id INTEGER PRIMARY KEY AUTOINCREMENT, url INTEGER NOT NULL, visit_time INTEGER NOT NULL, from_visit INTEGER,
                transition INTEGER DEFAULT 0 NOT NULL, segment_id INTEGER, visit_duration INTEGER DEFAULT 0 NOT NULL);
            INSERT INTO urls(url, title, last_visit_time) VALUES ('https://a.example/', 'First "quoted" é', 13400000000000000),
                ('https://b.example/', 'Second', 13400000001000000), ('https://c.example/', NULL, 13400000002000000),
                ('https://d.example/', '', 13400000002000000), ('https://e.example/', 'Beyond the limit', 13300000000000000);`])
        // The lock a running browser holds.
        const browser = execFile("/usr/bin/sqlite3", [database])
        const locked = new Promise((resolve) => browser.stdout.on("data", (data) => { if (String(data).includes("locked")) resolve(null) }))
        browser.stdin.write("PRAGMA locking_mode = exclusive; BEGIN EXCLUSIVE; SELECT 'locked';\n")
        await locked
        t.after(() => browser.kill())
        assert.throws(() => execFileSync("/usr/bin/sqlite3", [database, "SELECT * FROM urls"], { stdio: "pipe" }), /locked/)

        // The copy of a run that was cut off.
        fs.writeFileSync(path.join(temporary, "commandlayer-history"), "left over", { mode: 0o644 })
        const { host, kernel } = setup([plugin("workbench"), plugin("apps"), plugin("browser")], {
            settings: '{ "browser.historyLimit": 2 }',
            services: {
                expand: (file) => file === HISTORY ? database : file,
                env: () => temporary,
                applications: { running: () => [], frontmost: () => null },
                fs: { modified: (file) => file === HISTORY ? 5 : 0, read: () => null },
                exec: (command, args) => new Promise((resolve) => {
                    execFile(command, args, (error, stdout, stderr) => resolve({ code: error ? 1 : 0, stdout, stderr }))
                }),
            },
        })
        kernel.enter({ query: "history " })
        for (let i = 0; i < 200 && host.labels()[0] === "Searching…"; i++) await new Promise((resolve) => setTimeout(resolve, 10))
        assert.deepEqual(host.alerts, [])
        assert.deepEqual(host.labels(), ["Second", 'First "quoted" é'])
        assert.deepEqual(fs.readdirSync(temporary), [])
    })

    it("takes the latest icon of each host from Chromium's tables, the one nearest to the size of a row", { skip: noTools }, async (t) => {
        const folder = fs.mkdtempSync(path.join(os.tmpdir(), "browser's-icons-"))
        t.after(() => fs.rmSync(folder, { recursive: true }))
        const database = path.join(folder, "Favicons")
        const made = path.join(folder, "made")
        fs.mkdirSync(made)
        execFileSync("/usr/bin/sqlite3", [database, `
            CREATE TABLE favicons(id INTEGER PRIMARY KEY, url LONGVARCHAR NOT NULL, icon_type INTEGER DEFAULT 1);
            CREATE TABLE favicon_bitmaps(id INTEGER PRIMARY KEY, icon_id INTEGER NOT NULL, last_updated INTEGER DEFAULT 0, image_data BLOB, width INTEGER DEFAULT 0, height INTEGER DEFAULT 0, last_requested INTEGER DEFAULT 0);
            CREATE TABLE icon_mapping(id INTEGER PRIMARY KEY, page_url LONGVARCHAR NOT NULL, icon_id INTEGER);
            INSERT INTO icon_mapping(page_url, icon_id) VALUES ('https://example.org/a?u=https://other.example/', 1), ('https://example.org', 2), ('https://none.example/', 3), ('chrome://settings/', 4);
            INSERT INTO favicon_bitmaps(icon_id, image_data, width) VALUES (1, 'old', 32), (2, 'small', 16), (2, 'right', 32), (2, 'large', 256), (4, 'own', 32);`])
        const { host, kernel } = setup([plugin("workbench"), plugin("apps"), plugin("browser")], { services: {
            expand: (file) => file === ICONS ? database : file, env: () => undefined,
            applications: { running: () => [{ id: BRAVE }], frontmost: () => null },
            fs: { modified: (file) => file === ICONS ? 5 : 0, read: () => null },
            exec: (command, args) => command === "/usr/bin/mktemp" ? Promise.resolve({ code: 0, stdout: `${made}\n`, stderr: "" })
                : command === "/usr/bin/osascript" ? Promise.resolve({ code: 0, stdout: TABS, stderr: "" })
                : new Promise((resolve) => { execFile(command, args, (error, stdout, stderr) => resolve({ code: error ? 1 : 0, stdout, stderr })) }),
        } })
        kernel.enter({ query: "tabs " })
        for (let i = 0; i < 200 && !host.view.rows[0]?.icon?.path; i++) await new Promise((resolve) => setTimeout(resolve, 10))
        assert.equal(host.view.rows[0].icon.path, `${made}/2.png`)
        assert.deepEqual(fs.readdirSync(made).filter((name) => fs.statSync(path.join(made, name)).size), ["2.png"])
        assert.equal(fs.readFileSync(path.join(made, "2.png"), "utf8"), "right")
    })
})
