"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")

const VSCODE = { id: "com.microsoft.VSCode", name: "Code" }
const FINDER = { id: "com.apple.finder", name: "Finder" }
const CODE = "/opt/homebrew/bin/code"
const BUNDLED = "/Applications/Visual Studio Code.app/Contents/Resources/app/bin/code"

const leaf = (title) => ({ title, enabled: true, separator: false })
const menu = (title, ...items) => ({ ...leaf(title), items })
// The titles of VS Code 1.151's English menu bar. One item has the shortcut VS Code appends
// when macOS cannot draw it.
const MENUS = [
    menu("Code", leaf("About Visual Studio Code")),
    menu("View",
        leaf("Command Palette..."), leaf(""),
        menu("Appearance", leaf("Full Screen"), leaf("Primary Side Bar")),
        menu("Editor Layout", leaf("Split Up"), leaf("Split Right")),
        leaf("Source Control"), leaf("Extensions"), leaf("Terminal [⌃⇧,]")),
    menu("Go", leaf("Back"), leaf("Go to File...")),
    menu("Terminal", leaf("New Terminal"), leaf("Run Task...")),
]

const MENU_COMMANDS = {
    commandPalette: ["View", "Command Palette..."],
    goToFile: ["Go", "Go to File..."],
    toggleTerminal: ["View", "Terminal [⌃⇧,]"],
    newTerminal: ["Terminal", "New Terminal"],
    runTask: ["Terminal", "Run Task..."],
    toggleSidebar: ["View", "Appearance", "Primary Side Bar"],
    splitEditor: ["View", "Editor Layout", "Split Right"],
    sourceControl: ["View", "Source Control"],
    extensions: ["View", "Extensions"],
}

const TITLES = [
    "Command Palette…", "Go to File…", "Toggle Terminal", "New Terminal", "Show Task Menu…", "Toggle Sidebar", "Split Editor",
    "Source Control", "Extensions", "Open in VS Code", "Open in VS Code (New Window)", "Open File at Line…",
    "Open Setting…",
].map((title) => `VS Code: ${title}`)

const FILES = [
    { kind: "file", id: "/a/b c.txt", path: "/a/b c.txt", label: "b c.txt" },
    { kind: "folder", id: "/a/src", path: "/a/src", label: "src" },
]

function launcher({ frontmost = VSCODE, running = [VSCODE], menus = MENUS, installed = [CODE], settings = undefined } = {}) {
    const calls = []
    const timers = []
    const things = () => ({ name: "things", sources: { things: { mode: "list", kinds: ["file", "folder"], pickers: ["root"], rows: () => FILES } } })
    const made = setup([plugin("workbench"), plugin("apps"), plugin("appmenus"), plugin("system"), plugin("vscode"), things], {
        settings,
        services: {
            expand: (path) => path.replace(/^~/, "/Users/me"),
            fs: { exists: (path) => installed.includes(path) },
            applications: { running: () => running, frontmost: () => frontmost },
            menus: {
                items: (app) => { calls.push(["items", app]); return menus },
                activate: (app) => { calls.push(["activate", app]); return true },
                select: (app, path) => { calls.push(["select", app, path]); return true },
            },
            open: async (targets) => { calls.push(["open", ...targets]); return { code: 0 } },
            after: (seconds, fn) => timers.push(fn),
        },
    })
    // Runs the timers that wait, and those they start, as the app would after their delay.
    const elapse = async () => {
        while (timers.length) {
            for (const fn of timers.splice(0)) fn()
            await tick()
        }
    }
    const programs = () => made.host.execs.filter((call) => call.command.endsWith("/code")).map((call) => [call.command, call.args])
    return { ...made, calls, elapse, programs }
}

const paletteRows = async ({ kernel, host }) => {
    kernel.enter({ query: ">" })
    await tick()
    return host.labels().filter((label) => label.startsWith("VS Code: "))
}

describe("vscode", () => {
    it("loads without problems", () => {
        assert.deepEqual(launcher().problems, [])
    })

    it("offers its commands while VS Code is in front", async () => {
        assert.deepEqual((await paletteRows(launcher())).sort(), [...TITLES].sort())
    })

    it("offers while another app is in front only what brings something to VS Code", async () => {
        const anywhere = ["Open File at Line…", "Open Setting…", "Open in VS Code"].map((title) => `VS Code: ${title}`)
        assert.deepEqual((await paletteRows(launcher({ frontmost: FINDER }))).sort(), anywhere)
        assert.deepEqual(await paletteRows(launcher({ frontmost: FINDER, installed: [] })), [])
    })

    for (const [id, path] of Object.entries(MENU_COMMANDS)) {
        it(`${id} chooses ${path.join(" > ")} with the titles the menu bar has`, async () => {
            const { kernel, host, calls, elapse } = launcher()
            await kernel.executeCommand(`vscode.${id}`)
            await elapse()
            assert.deepEqual(calls, [["items", VSCODE.id], ["activate", VSCODE.id], ["select", VSCODE.id, path]])
            assert.deepEqual(host.alerts, [])
        })
    }

    it("closes the launcher before it reads the menus", async () => {
        const { kernel, host, calls, elapse } = launcher()
        kernel.enter({ query: ">go to file" })
        await tick()
        await elapse()
        calls.length = 0
        await host.pick("VS Code: Go to File…")
        assert.equal(kernel.isOpen(), false)
        assert.deepEqual(calls, [])
        await elapse()
        assert.deepEqual(calls.at(-1), ["select", VSCODE.id, ["Go", "Go to File..."]])
    })

    it("says so when VS Code is not running", async () => {
        const { kernel, host, calls, elapse } = launcher({ running: [FINDER] })
        await kernel.executeCommand("vscode.goToFile")
        await elapse()
        assert.deepEqual(host.alerts, ["VS Code is not running"])
        assert.deepEqual(calls, [])
    })

    it("names the menu item that a menu bar in another language does not have", async () => {
        const { kernel, host, calls, elapse } = launcher({ menus: [menu("Ansicht", leaf("Befehlspalette..."))] })
        await kernel.executeCommand("vscode.toggleSidebar")
        await elapse()
        assert.deepEqual(host.alerts, ["VS Code has no menu item View > Appearance > Primary Side Bar"])
        assert.deepEqual(calls, [["items", VSCODE.id]])
    })

    it("opens a picked row in the window in use, or in a new one", async () => {
        const { kernel, host, programs } = launcher()
        for (const title of ["Open in VS Code", "Open in VS Code (New Window)"]) {
            kernel.enter()
            await tick()
            host.highlight("src")
            kernel.press("cmd+k")
            await tick()
            await host.pick(host.labels().find((label) => label.endsWith(title)))
            await tick()
        }
        assert.deepEqual(programs(), [[CODE, ["--reuse-window", "/a/src"]], [CODE, ["--new-window", "/a/src"]]])
    })

    it("opens every path of an item, and a path given by id", async () => {
        const { kernel, programs } = launcher()
        await kernel.executeCommand("vscode.open", { target: { kind: "file", path: "/a/1", paths: ["/a/1", "/a/2"] } })
        await kernel.executeCommand("vscode.open", { target: "~/notes" })
        assert.deepEqual(programs().map(([, args]) => args), [["--reuse-window", "/a/1", "/a/2"], ["--reuse-window", "/Users/me/notes"]])
    })

    it("uses the CLI inside the app when none is on the PATH, and says so when there is none", async () => {
        const bundled = launcher({ installed: [BUNDLED] })
        await bundled.kernel.executeCommand("vscode.open", { target: "/a" })
        assert.deepEqual(bundled.programs(), [[BUNDLED, ["--reuse-window", "/a"]]])
        const none = launcher({ installed: [] })
        await none.kernel.executeCommand("vscode.open", { target: "/a" })
        assert.deepEqual(none.programs(), [])
        assert.deepEqual(none.host.alerts, ["This needs VS Code: brew install --cask visual-studio-code"])
    })

    it("says so when the CLI fails, and when an item has no path", async () => {
        const { kernel, host, programs } = launcher()
        host.answers = (command) => command === CODE ? { code: 1 } : undefined
        await kernel.executeCommand("vscode.open", { target: "/a" })
        await kernel.executeCommand("vscode.open", { target: { kind: "file" } })
        assert.deepEqual(host.alerts, ["Could not open /a in VS Code", "No file or folder to open"])
        assert.equal(programs().length, 1)
    })

    it("asks for a file, then a line, and opens the file there", async () => {
        const { kernel, host, programs } = launcher()
        kernel.enter({ query: ">open file at line" })
        await tick()
        await host.pick("VS Code: Open File at Line…")
        assert.deepEqual(host.labels(), ["b c.txt"])
        await host.pick("b c.txt")
        await host.type("12:5")
        await host.pick(0)
        await tick()
        assert.deepEqual(programs(), [[CODE, ["--goto", "/a/b c.txt:12:5"]]])
    })

    it("refuses a line that is not a number or line:column", async () => {
        const { kernel, host, programs } = launcher()
        for (const line of ["twelve", "12:", "1:2:3"]) await kernel.executeCommand("vscode.openAtLine", { target: "/a", line })
        assert.deepEqual(host.alerts, Array(3).fill("A line is a number, or line:column"))
        await kernel.executeCommand("vscode.openAtLine", { target: "/a", line: 7 })
        assert.deepEqual(programs(), [[CODE, ["--goto", "/a:7"]]])
    })

    it("hands a repository and a setting to VS Code's own URL handlers", async () => {
        const { kernel, calls } = launcher()
        await kernel.executeCommand("vscode.cloneRepository", { repository: "https://example.com/a?b=c&d" })
        await kernel.executeCommand("vscode.openSetting", { setting: "editor.fontSize" })
        assert.deepEqual(calls, [
            ["open", "vscode://vscode.git/clone?url=https%3A%2F%2Fexample.com%2Fa%3Fb%3Dc%26d"],
            ["open", "vscode://settings/editor.fontSize"],
        ])
    })

    it("offers its clone only when a setting says so", async () => {
        for (const [settings, shown] of [[undefined, false], ['{ "vscode.showCloneRepository": true }', true]]) {
            const { kernel, host } = launcher({ settings })
            kernel.enter({ query: ">" })
            await tick()
            assert.equal(host.labels().includes("VS Code: Clone Repository…"), shown)
        }
    })
})
