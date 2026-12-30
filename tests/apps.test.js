"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")

const MDFIND = [
    "/Applications/Brave Browser.app   kMDItemCFBundleIdentifier = com.brave.Browser   kMDItemDisplayName = Brave Browser   kMDItemLastUsedDate = 2026-12-28 08:20:54 +0000",
    "/Applications/Visual Studio Code.app   kMDItemCFBundleIdentifier = com.microsoft.VSCode   kMDItemDisplayName = Code   kMDItemLastUsedDate = (null)",
    "/System/Applications/Mail.app   kMDItemCFBundleIdentifier = com.apple.mail   kMDItemDisplayName = Mail.app   kMDItemLastUsedDate = (null)",
    "/Applications/Odd.app   kMDItemCFBundleIdentifier = (null)   kMDItemDisplayName = (null)   kMDItemLastUsedDate = (null)",
    "",
].join("\n")

function launcher(extra = {}) {
    const calls = []
    const services = {
        expand: (path) => path.replace(/^~/, "/Users/me"),
        fs: { exists: () => false },
        open: async (target, options) => { calls.push(["open", target, options]); return { code: 0 } },
        applications: {
            running: () => [{ id: "com.apple.mail", name: "Mail" }, { id: "com.brave.Browser", name: "Brave Browser" }],
            frontmost: () => ({ id: "com.brave.Browser", name: "Brave Browser", path: "/Applications/Brave Browser.app" }),
            launchOrFocus: async (id) => { calls.push(["launchOrFocus", id]); return id !== "com.broken" },
            hide: (id) => calls.push(["hide", id]),
            quit: (id) => { calls.push(["quit", id]); return true },
        },
        ...extra,
    }
    const made = setup([plugin("workbench"), plugin("apps")], { services, settings: extra.settings })
    made.host.answers = (command) => command === "/usr/bin/mdfind" ? { stdout: made.stdout ?? MDFIND } : null
    made.calls = calls
    return made
}

describe("apps", () => {
    it("loads with the workbench without problems", () => {
        assert.deepEqual(launcher().problems, [])
    })

    it("reads what mdfind prints", () => {
        assert.deepEqual(plugin("apps").parseApplications(MDFIND), [
            { path: "/Applications/Brave Browser.app", id: "com.brave.Browser", name: "Brave Browser", lastUsed: "2026-12-28 08:20:54 +0000" },
            { path: "/Applications/Visual Studio Code.app", id: "com.microsoft.VSCode", name: "Code", lastUsed: null },
            { path: "/System/Applications/Mail.app", id: "com.apple.mail", name: "Mail", lastUsed: null },
            { path: "/Applications/Odd.app", id: null, name: "Odd", lastUsed: null },
        ])
    })

    it("asks Spotlight in the folders of apps.searchPaths", async () => {
        const { kernel, host } = launcher({ settings: '{ "apps.searchPaths": ["/Applications", "~/Applications"] }' })
        kernel.enter()
        await tick()
        assert.deepEqual(host.execs[0].args.slice(0, 4), ["-onlyin", "/Applications", "-onlyin", "/Users/me/Applications"])
        assert.equal(host.execs[0].args.at(-1), 'kMDItemContentType == "com.apple.application-bundle"')
    })

    it("lists installed apps in the root, the running ones marked", async () => {
        const { kernel, host } = launcher()
        kernel.enter()
        await tick()
        await host.type("a")
        const rows = Object.fromEntries(host.view.rows.map((row) => [row.label, row]))
        assert.equal(rows["Brave Browser"].description, "Running")
        assert.deepEqual(rows.Mail.icon, { app: "com.apple.mail" })
        assert.deepEqual(rows.Odd, undefined)
        await host.type("code")
        assert.deepEqual([host.view.rows[0].label, host.view.rows[0].description], ["Code", undefined])
        await host.type("odd")
        assert.deepEqual(host.view.rows[0].icon, { file: "/Applications/Odd.app" })
    })

    it("lists Finder, which is in none of the folders, once and only where it exists", async () => {
        const finder = "/System/Library/CoreServices/Finder.app"
        const there = launcher({ fs: { exists: (path) => path === finder } })
        there.kernel.enter()
        await tick()
        const rows = there.host.view.rows.filter((row) => row.label === "Finder")
        assert.deepEqual(rows.map((row) => [row.id, row.icon]), [["com.apple.finder", { app: "com.apple.finder" }]])
        await there.host.pick("Finder")
        assert.deepEqual(there.calls.at(-1), ["launchOrFocus", "com.apple.finder"])

        const listed = launcher({ fs: { exists: () => true } })
        listed.stdout = `${MDFIND}\n${finder}   kMDItemCFBundleIdentifier = com.apple.finder   kMDItemDisplayName = Finder   kMDItemLastUsedDate = (null)`
        listed.kernel.enter()
        await tick()
        assert.equal(listed.host.view.rows.filter((row) => row.label === "Finder").length, 1)

        const missing = launcher({ fs: { exists: () => false } })
        missing.kernel.enter()
        await tick()
        assert.ok(!missing.host.labels().includes("Finder"))
    })

    it("opens Recent on cmd+r with the apps used or running, the latest first", async () => {
        const made = launcher()
        made.stdout = [
            "/Applications/Old.app   kMDItemCFBundleIdentifier = com.old   kMDItemDisplayName = Old   kMDItemLastUsedDate = 2025-01-02 08:00:00 +0000",
            "/Applications/New.app   kMDItemCFBundleIdentifier = com.new   kMDItemDisplayName = New   kMDItemLastUsedDate = 2026-12-27 08:00:00 +0000",
            "/Applications/Never.app   kMDItemCFBundleIdentifier = com.never   kMDItemDisplayName = Never   kMDItemLastUsedDate = (null)",
            "/System/Applications/Mail.app   kMDItemCFBundleIdentifier = com.apple.mail   kMDItemDisplayName = Mail   kMDItemLastUsedDate = (null)",
            "",
        ].join("\n")
        const { kernel, host } = made
        kernel.enter()
        await tick()
        const key = kernel.getKeybindings().find((entry) => entry.key === "cmd+r")
        assert.deepEqual([key.command, key.args], ["quickOpen", { query: "recent " }])
        await kernel.executeCommand(key.command, key.args)
        await tick()
        assert.deepEqual(host.view.rows.map((row) => [row.label, row.description, row.section]),
            [["New", undefined, "Recent apps"], ["Old", undefined, "Recent apps"], ["Mail", "Running", "Recent apps"]])
    })

    it("finds an app by its file name and bundle id", async () => {
        const { kernel, host } = launcher()
        kernel.enter()
        await tick()
        await host.type("visual studio")
        assert.deepEqual(host.labels(), ["Code"])
        await host.type("vscode")
        assert.equal(host.labels()[0], "Code")
    })

    it("leaves out the apps of apps.ignore", async () => {
        const { kernel, host } = launcher({ settings: '{ "apps.ignore": ["Mail"] }' })
        kernel.enter()
        await tick()
        await host.type("mail")
        assert.ok(!host.labels().includes("Mail"))
    })

    it("launches or focuses the picked app by bundle id", async () => {
        const { kernel, host, calls } = launcher()
        kernel.enter()
        await tick()
        await host.type("code")
        await host.pick("Code")
        assert.deepEqual(calls, [["launchOrFocus", "com.microsoft.VSCode"]])
        assert.equal(kernel.isOpen(), false)
    })

    it("opens an app without a bundle id by its path", async () => {
        const { kernel, host, calls } = launcher()
        kernel.enter()
        await tick()
        await host.type("odd")
        await host.pick("Odd")
        assert.deepEqual(calls, [["open", "/Applications/Odd.app", undefined]])
    })

    it("shows the list it has at once on the next open and reads it again behind it", async () => {
        const made = launcher()
        const { kernel, host } = made
        const closed = kernel.enter()
        await tick()
        await host.escape()
        await closed
        made.stdout = MDFIND + "/Applications/New.app   kMDItemCFBundleIdentifier = com.new   kMDItemDisplayName = New\n"
        kernel.enter()
        // Before Spotlight has answered again: the list of the last open.
        host.presenter.onQuery("mail")
        assert.equal(host.labels()[0], "Mail")
        host.presenter.onQuery("new")
        assert.ok(!host.labels().includes("New"))
        await tick()
        await tick()
        assert.equal(host.labels()[0], "New")
    })

    it("quits the app in front after asking, from the palette", async () => {
        const { kernel, host, calls } = launcher()
        kernel.enter({ query: ">quit" })
        await tick()
        await host.pick("App: Quit")
        assert.equal(host.view.placeholder, "Quit Brave Browser?")
        await host.pick("Yes")
        assert.deepEqual(calls, [["quit", "com.brave.Browser"]])
    })

    it("does not ask before quitting with apps.confirmQuit off", async () => {
        const { kernel, calls } = launcher({ settings: '{ "apps.confirmQuit": false }' })
        await kernel.executeCommand("apps.quit")
        assert.deepEqual(calls, [["quit", "com.brave.Browser"]])
    })

    it("offers Quit and Hide on cmd+k only for a running app", async () => {
        const { kernel, host } = launcher()
        kernel.enter()
        await tick()
        await host.type("code")
        host.highlight("Code")
        kernel.press("cmd+k")
        await tick()
        assert.deepEqual(host.labels(), ["Launch or Focus", "Toggle", "Reveal in Finder", "Run without History"])
        await host.escape()
        await host.type("mail")
        host.highlight("Mail")
        kernel.press("cmd+k")
        await tick()
        assert.deepEqual(host.labels(), ["Launch or Focus", "Quit", "Hide", "Toggle", "Reveal in Finder", "Run without History"])
        await host.pick("Reveal in Finder")
    })

    it("toggles: hides the app in front, focuses one behind, launches one not running", async () => {
        const { kernel, calls } = launcher()
        await kernel.executeCommand("apps.toggle", { app: { kind: "app", id: "com.brave.Browser", label: "Brave Browser" } })
        await kernel.executeCommand("apps.toggle", { app: { kind: "app", id: "com.apple.mail", label: "Mail" } })
        await kernel.executeCommand("apps.toggle", { app: { kind: "app", id: "com.microsoft.VSCode", label: "Code" } })
        assert.deepEqual(calls, [["hide", "com.brave.Browser"], ["launchOrFocus", "com.apple.mail"], ["launchOrFocus", "com.microsoft.VSCode"]])
    })

    it("sets the app in front as context keys", async () => {
        const { kernel, host } = launcher({
            settings: '{ "pickers": { "root": { "sources": ["probe.rows"] } } }',
        })
        kernel.use(() => ({
            name: "probe",
            sources: { "probe.rows": { mode: "list", rows: () => [{ label: "in brave", when: "frontmostAppID == 'com.brave.Browser' && frontmostAppName =~ /^Brave/" }] } },
        }))
        kernel.start({ settings: '{ "pickers": { "root": { "sources": ["probe.rows"] } } }' })
        kernel.enter()
        await tick()
        assert.ok(host.labels().includes("in brave"))
    })
})
