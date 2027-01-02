"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick } = require("./fakehost.js")
const { prefixed: plugin } = require("./prefixed.js")

const leaf = (title, enabled = true) => ({ title, enabled, separator: false })
// The shape Hammerspoon 2 gave for Finder: a separator is an item with no title.
const MENUS = [
    { title: "Apple", enabled: true, separator: false, items: [leaf("About This Mac")] },
    { title: "Finder", enabled: true, separator: false, items: [
        leaf("About Finder"), leaf("", false), leaf(""),
        { title: "Services", enabled: true, separator: false, items: [leaf("Remove Paywall")] },
        leaf("Empty Trash", false),
    ] },
    { title: "File", enabled: true, separator: false, items: [
        { ...leaf("New Folder"), shortcut: "⇧⌘N" },
        { title: "Open With", enabled: true, separator: false, items: [
            leaf("Preview"),
            { title: "Other", enabled: true, separator: false, items: [leaf("Too Deep")] },
        ] },
        { title: "", enabled: true, separator: true },
    ] },
    leaf("Lonely"),
]
const LIMITS = { maxDepth: 3, maxItems: 400, skip: ["Apple", "Services"] }

function launcher({ settings, frontmost = { id: "com.apple.finder", name: "Finder" }, selects = true, running = true } = {}) {
    const calls = []
    const timers = []
    const state = { menus: MENUS }
    const made = setup([plugin("workbench"), plugin("apps"), plugin("appmenus"), () => ({ name: "system", commands: [{ id: "system.open", run: (args) => { calls.push(["open", args.bundle]) } }, { id: "system.copy", run: ({ text }) => { calls.push(["copy", text]) } }] })], {
        settings,
        services: {
            expand: (path) => path,
            applications: { running: () => [], frontmost: () => frontmost },
            menus: {
                items: (app) => { calls.push(["items", app]); return state.menus },
                activate: (app) => { calls.push(["activate", app]); return running },
                select: (app, path) => { calls.push(["select", app, path]); return typeof selects === "function" ? selects() : selects },
            },
            after: (seconds, fn) => timers.push([seconds, fn]),
        },
    })
    // Runs the timers that are waiting, as the app would after their delay.
    const elapse = () => { for (const [, fn] of timers.splice(0)) fn() }
    return Object.assign(made, { calls, timers, state, elapse })
}

describe("the menus service", () => {
    function service({ front = "a", enabled = true } = {}) {
        const clicks = []
        const app = {
            findMenuItemByPath: () => enabled === null ? null : { title: "x", enabled },
            selectMenuItemByPath: (path) => { clicks.push(path); return true },
        }
        globalThis.hs = { application: { matchingBundleID: (id) => id === "a" ? app : null, frontmost: () => ({ bundleID: front }) } }
        return { menus: require("../CommandLayer.spoon2/host/services/menus.js")({}).menus, clicks }
    }

    it("clicks an item only when its app is in front and the item is enabled", () => {
        const ready = service()
        assert.equal(ready.menus.select("a", ["x"]), true)
        assert.deepEqual(ready.clicks, [["x"]])
        for (const options of [{ front: "b" }, { enabled: false }, { enabled: null }]) {
            const not = service(options)
            assert.equal(not.menus.select("a", ["x"]), false)
            assert.deepEqual(not.clicks, [])
        }
        assert.equal(service().menus.select("gone", ["x"]), false)
    })
})

describe("reading a menu bar", () => {
    const { readMenus, shortcutOf } = require("../CommandLayer.spoon2/host/services/menus.js")
    const element = (attributes, children = []) => ({ attributeValue: (name) => attributes[name] ?? null, children: () => children })
    const item = (title, char, modifiers, code, more = {}) => element({ AXTitle: title, AXMenuItemCmdChar: char, AXMenuItemCmdModifiers: modifiers, AXMenuItemCmdVirtualKey: code, ...more })
    const menu = (title, ...items) => element({ AXTitle: title }, [element({}, items)])

    it("writes a shortcut as the menu does, from values read in the app", () => {
        const texts = [["W", 0], ["V", 3], ["H", 2], ["\b", 0, 51], ["⎋", 2, 53], ["\t", 12, 48], ["\uf700", 5, 124], [null, 28, 126], [" ", 4], ["K", null]]
            .map(([char, modifiers, code]) => shortcutOf(item("x", char, modifiers, code)))
        assert.deepEqual(texts, ["⌘W", "⌥⇧⌘V", "⌥⌘H", "⌘⌫", "⌥⌘⎋", "⌃⇥", "⌃⇧⌘→", "fn ⌃↑", "⌃⌘Space", "⌘K"])
        for (const char of [null, "", "\u0003", "\uf735"]) assert.equal(shortcutOf(item("x", char, 0)), undefined)
    })

    it("reads only the menus that are wanted", () => {
        const read = []
        const menu = (title) => ({ attributeValue: (name) => name === "AXTitle" ? title : null, children: () => { read.push(title); return [] } })
        const bar = { children: () => ["Apple", "Pages", "Ablage"].map(menu) }
        assert.deepEqual(readMenus(bar, () => 0, (title, place) => place === 2).map(({ title }) => title), ["Ablage"])
        assert.deepEqual([...new Set(read)], ["Ablage"])
    })

    it("copies the menus with their items, and leaves out separators", () => {
        const bar = element({}, [menu("File", item("New", "N", 0), item(null), item("Old", null, 0, null, { AXEnabled: false }), menu("Recent", item("a.md")))])
        assert.deepEqual(readMenus(bar, () => 0), [{ title: "File", enabled: true, items: [
            { title: "New", enabled: true, shortcut: "⌘N" }, { title: "Old", enabled: false, section: 1 },
            { title: "Recent", enabled: true, section: 1, items: [{ title: "a.md", enabled: true }] },
        ] }])
    })

    it("stops after three seconds and at 4000 items", () => {
        let time = 0
        const many = element({}, [menu("File", ...Array.from({ length: 5000 }, (none, index) => item(`i${index}`)))])
        assert.equal(readMenus(many, () => 0)[0].items.length, 3999)
        assert.ok(readMenus(many, () => time += 10)[0].items.length < 300)
    })
})

describe("appmenus", () => {
    it("loads without problems", () => {
        assert.deepEqual(launcher().problems, [])
    })

    it("lists the items that can be chosen, with their path", () => {
        assert.deepEqual(plugin("appmenus").flattenMenus(MENUS, LIMITS), [
            { title: "About Finder", path: ["Finder", "About Finder"] },
            { title: "New Folder", path: ["File", "New Folder"], shortcut: "⇧⌘N" },
            { title: "Preview", path: ["File", "Open With", "Preview"] },
        ])
    })

    it("stops at maxItems and follows maxDepth", () => {
        const { flattenMenus } = plugin("appmenus")
        assert.deepEqual(flattenMenus(MENUS, { ...LIMITS, maxItems: 2 }).map((item) => item.title), ["About Finder", "New Folder"])
        assert.deepEqual(flattenMenus(MENUS, { ...LIMITS, maxDepth: 4, skip: [] }).map((item) => item.title),
            ["About This Mac", "About Finder", "Remove Paywall", "New Folder", "Preview", "Too Deep"])
    })

    it("shows the picker first and the menu items a moment later", async () => {
        const { kernel, host, calls, timers, elapse } = launcher()
        kernel.enter({ query: "menus " })
        await tick()
        assert.equal(host.shows, 1)
        assert.deepEqual(calls, [])
        assert.deepEqual(host.labels(), ["No menu items"])
        assert.equal(timers[0][0], 0.05)
        elapse()
        await tick()
        assert.deepEqual(calls, [["items", "com.apple.finder"]])
        assert.deepEqual(host.view.rows.map((row) => [row.label, row.description]), [
            ["About Finder", "Finder ▸ Finder"], ["New Folder", "Finder ▸ File · ⇧⌘N"], ["Preview", "Finder ▸ File ▸ Open With"],
        ])
    })

    it("shows the kept items at once and reads again only after cacheSeconds", async () => {
        const { kernel, host, calls, timers, elapse } = launcher({ settings: '{ "appmenus.cacheSeconds": 10 }' })
        kernel.enter({ query: "menus " })
        await tick()
        elapse()
        await tick()
        await host.escape()
        host.time += 9_000
        kernel.enter({ query: "menus " })
        await tick()
        assert.equal(host.labels().length, 3)
        assert.equal(timers.length, 0)
        await host.escape()
        host.time += 2_000
        kernel.enter({ query: "menus " })
        await tick()
        assert.equal(timers.length, 1)
        elapse()
        assert.equal(calls.filter((call) => call[0] === "items").length, 2)
    })

    it("starts one read however often the picker opens before it lands", async () => {
        const { kernel, host, timers } = launcher()
        kernel.enter({ query: "menus " })
        await tick()
        await host.escape()
        kernel.enter({ query: "menus " })
        await tick()
        assert.equal(timers.length, 1)
    })

    it("lists menu items in the root picker", async () => {
        const { kernel, host, elapse } = launcher()
        kernel.enter()
        await tick()
        elapse()
        await tick()
        await host.type("new fold")
        assert.equal(host.labels()[0], "New Folder")
    })

    it("brings the app to the front, then chooses the item", async () => {
        const { kernel, host, calls, timers, elapse } = launcher()
        kernel.enter({ query: "menus " })
        await tick()
        elapse()
        await tick()
        calls.length = 0
        await host.pick("Preview")
        assert.equal(host.visible, false)
        assert.deepEqual(calls, [["activate", "com.apple.finder"]])
        assert.equal(timers[0][0], 0.08)
        elapse()
        assert.deepEqual(calls[1], ["select", "com.apple.finder", ["File", "Open With", "Preview"]])
        assert.deepEqual(host.alerts, [])
    })

    it("chooses an item by app and path, for a key", async () => {
        const { kernel, calls, elapse } = launcher()
        await kernel.executeCommand("appmenus.select", { app: "com.apple.mail", path: ["Mailbox", "Get All New Mail"] })
        elapse()
        assert.deepEqual(calls, [["activate", "com.apple.mail"], ["select", "com.apple.mail", ["Mailbox", "Get All New Mail"]]])
    })

    it("tries again while the app is still coming to the front, and chooses once", async () => {
        const answers = [false, false, true]
        const { kernel, host, calls, timers, elapse } = launcher({ selects: () => answers.shift() })
        await kernel.executeCommand("appmenus.select", { app: "a", path: ["x"] })
        for (let turn = 0; turn < 5; turn++) elapse()
        assert.equal(calls.filter((call) => call[0] === "select").length, 3)
        assert.deepEqual(timers, [])
        assert.deepEqual(host.alerts, [])
    })

    it("says so when the item cannot be chosen or the app is gone", async () => {
        const first = launcher({ selects: false })
        await first.kernel.executeCommand("appmenus.select", { app: "a", path: ["x"] })
        for (let turn = 0; turn < 11; turn++) first.elapse()
        assert.deepEqual(first.host.alerts, [])
        first.elapse()
        assert.deepEqual(first.host.alerts, ["Menu item unavailable"])
        assert.deepEqual(first.timers, [])
        const second = launcher({ running: false, selects: false })
        await second.kernel.executeCommand("appmenus.select", { app: "a", path: ["x"] })
        // An app that is not running is started, and has longer until its menus are there.
        assert.deepEqual(second.calls.filter(([name]) => name === "open"), [["open", "a"]])
        await tick()
        for (let turn = 0; turn < 30; turn++) second.elapse()
        assert.deepEqual([second.host.alerts, second.timers.length], [[], 1])
    })

    it("lists the File menu of a chosen app while another is in front, and picks from it", async () => {
        const menus = [{ title: "Apple", items: [leaf("Sleep")] }, { title: "Pages", items: [leaf("Hide")] }, { title: "Ablage", items: [leaf("New Letter"), leaf("Save", false), { ...leaf("Close"), section: 1 }, { ...leaf("Print"), section: 2 }, { title: "Recent", items: [leaf("Old")] }] }, { title: "View", items: [leaf("Zoom")] }]
        const start = async (apps, more = {}) => {
            const asked = []
            const timers = []
            const made = setup([plugin("workbench"), plugin("apps"), plugin("appmenus")], { settings: JSON.stringify({ "appmenus.apps": apps }), services: {
                expand: (path) => path, after: (seconds, fn) => timers.push(fn),
                applications: { running: () => [{ id: "pages", name: "Pages" }], frontmost: () => ({ id: "x", name: "X" }) },
                menus: { items: (app, wanted) => app === "pages" ? menus.filter(({ title }, place) => !wanted || wanted(title, place)) : [], activate: () => true, select: (app, path) => { asked.push([app, path]); return true } }, ...more,
            } })
            const elapse = async () => { for (const fn of timers.splice(0)) fn(); await tick(); await tick() }
            made.kernel.enter()
            await tick()
            await elapse()
            return { ...made, asked, elapse, menuRows: () => made.host.view.rows.filter((row) => row.kind === "menu").map((row) => [row.label, row.description]) }
        }
        const made = await start([{ app: "pages" }])
        assert.deepEqual([made.problems, made.menuRows()], [[], [["New Letter", "Pages ▸ Ablage"]]])
        await made.host.pick("New Letter")
        await made.elapse()
        assert.deepEqual(made.asked, [["pages", ["Ablage", "New Letter"]]])
        assert.deepEqual((await start([{ app: "pages", menus: ["View"] }])).menuRows(), [["Zoom", "Pages ▸ View"]])
        assert.deepEqual((await start([{ app: "pages", sections: 2 }])).menuRows().map(([label]) => label).sort(), ["Close", "New Letter"])
        assert.deepEqual((await start([{ app: "pages", items: ["Print"] }])).menuRows(), [["Print", "Pages ▸ Ablage"]])
        // An item that is asked for by name is there although it is grey from another app.
        assert.deepEqual((await start([{ app: "pages", items: ["Save"] }])).menuRows(), [["Save", "Pages ▸ Ablage"]])
        assert.deepEqual((await start([])).menuRows(), [])
    })

    it("lists the recent documents of an app that is not in front, and opens the one picked", async () => {
        const recent = { title: "Benutzte Dokumente", items: [leaf("b.txt"), leaf("a.txt"), { ...leaf("Gone", false) }, { ...leaf("Einträge löschen"), section: 1 }] }
        const menus = [{ title: "Apple", items: [{ title: "Recent Items", items: [leaf("Wrong")] }] }, { title: "TextEdit", items: [] }, { title: "Ablage", items: [leaf("Neu"), recent] }]
        const asked = []
        const timers = []
        const { kernel, host, problems } = setup([plugin("workbench"), plugin("apps"), plugin("appmenus")], { services: {
            expand: (file) => file, after: (seconds, fn) => timers.push(fn), fs: { exists: () => false },
            applications: { running: () => [{ id: "edit", name: "TextEdit" }], frontmost: () => ({ id: "x", name: "X" }) },
            menus: { items: (app, wanted) => app === "edit" ? menus.filter(({ title }, place) => wanted(title, place)) : [], activate: () => true, select: (app, at) => { asked.push([app, at]); return true } },
        } })
        const app = "kMDItemCFBundleIdentifier = "
        host.answers = () => ({ stdout: `/A/TextEdit.app   ${app}edit   kMDItemDisplayName = TextEdit\n/A/Other.app   ${app}other   kMDItemDisplayName = Other\n` })
        assert.deepEqual(problems, [])
        const actions = async (label) => { kernel.enter(); for (let i = 0; i < 4; i++) await tick(); host.highlight(label); kernel.press("cmd+k"); await tick() }
        await actions("Other")
        assert.ok(host.labels().includes("Launch or Focus") && !host.labels().includes("Open Recent…"), "an app that does not run has no menus")
        await host.away()
        await actions("TextEdit")
        await host.pick("Open Recent…")
        assert.deepEqual(host.labels(), ["b.txt", "a.txt"])
        timers.length = 0
        await host.pick("a.txt")
        for (const fn of timers.splice(0)) fn()
        assert.deepEqual(asked, [["edit", ["Ablage", "Benutzte Dokumente", "a.txt"]]])
    })

    it("finds no recent documents where the File menu has none, and keeps the last one that stands alone", () => {
        const { recentDocuments } = plugin("appmenus")
        const titles = (items) => recentDocuments([{ title: "File", items }]).map(({ title }) => title)
        assert.deepEqual(titles([leaf("Open Recent"), { title: "Share", items: [leaf("Mail")] }]), [])
        assert.deepEqual(titles([{ title: "Open Recent", items: [] }]), [])
        assert.deepEqual(titles([{ title: "Open Recent", items: [leaf("only.txt")] }]), ["only.txt"])
        assert.deepEqual(titles([{ title: "Ouvrir l’élément récent", items: [leaf("a"), { ...leaf("b"), section: 1 }, { ...leaf("c"), section: 1 }] }]), ["a", "b", "c"])
    })

    it("copies a menu item's path from its actions", async () => {
        const { kernel, host, calls, elapse } = launcher()
        kernel.enter({ query: "menus " })
        await tick()
        elapse()
        await tick()
        calls.length = 0
        host.highlight("Preview")
        kernel.press("cmd+k")
        await tick()
        await host.pick("Copy Menu Path")
        assert.deepEqual(calls, [["copy", "File > Open With > Preview"]])
    })

    it("lists nothing when no app is in front", async () => {
        const { kernel, host, timers } = launcher({ frontmost: null })
        kernel.enter({ query: "menus " })
        await tick()
        assert.deepEqual(host.labels(), ["No menu items"])
        assert.deepEqual(timers, [])
    })
})
