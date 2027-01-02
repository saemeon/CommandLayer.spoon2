// What only real keys in the real window can show, each by its name. `npm run test:keys` runs these
// after the checks of `keys.js`, which it runs with real keys too.
/* global hs, HSRect */

"use strict"

const equal = (got, wanted) => {
    if (JSON.stringify(got) !== JSON.stringify(wanted)) throw new Error(`got ${JSON.stringify(got)}, wanted ${JSON.stringify(wanted)}`)
}
const fail = (text) => { throw new Error(text) }
const onTop = (host, text) => (host.view.rows[0]?.label ?? "").toLowerCase().includes(text)
// Nobody has these on a key of their own.
const FREE = "ctrl+alt+shift+k"

module.exports = {
    "real keys: a list turns into a grid while its prefix is typed, and back": async ({ launch, until }) => {
        const { host, open, type, press, field } = launch(["workbench", "codicons"], { settings: { pickers: { icons: { prefix: "icons " } } } })
        await open({ query: "" })
        await type("icons gear")
        await until("the grid, with every letter", () => host.shownBy === host.presenters.grid && field() === "icons gear")
        await press("cmd+k")
        await until("a list over the grid", () => host.view.over)
        await press("escape")
        await until("the grid again", () => !host.view.over && field() === "icons gear")
        for (let count = 0; count < 5; count++) await press("delete")
        await until("the list", () => host.shownBy !== host.presenters.grid && field() === "icons")
    },

    "real keys: shift shift opens and closes, and only the right cmd is a key": async ({ launch, until }) => {
        const { kernel, tap } = launch(["workbench"], { keybindings: [
            { key: "shift shift", command: "quickOpen", global: true }, { key: "rightcmd", command: "quickOpen", args: { query: ">" }, global: true },
        ] })
        await tap(55, "leftCmd")
        equal(kernel.isOpen(), false)
        for (const wanted of [true, false]) {
            await tap(56, "leftShift")
            await tap(56, "leftShift")
            await until(wanted ? "it opens" : "it closes", () => kernel.isOpen() === wanted)
        }
        await tap(54, "rightCmd")
        await until("the right cmd opens it", () => kernel.isOpen())
    },

    "real keys: a key sequence shows its tiles, and the second key runs": async ({ launch, until }) => {
        const { host, kernel, pressGlobal } = launch(["workbench", "text"], { keybindings: [
            { key: `${FREE} w`, command: "text.count", global: true }, { key: `${FREE} u`, command: "text.pasteUuid", global: true },
        ] })
        await pressGlobal(FREE)
        await until("the two tiles", () => host.view?.rows.length === 2 && host.shownBy === host.presenters.keyPanel)
        await pressGlobal("w")
        await until("the command", () => host.picked.length)
        equal([host.picked[0].id, kernel.isOpen()], ["text.count", false])
    },

    "real keys: shift+return runs a menu item, and the launcher stays": async ({ launch, until }) => {
        const { host, kernel, open, type, press } = launch(["workbench", "apps", "appmenus"])
        await open({ query: "" })
        // It is there in every window of TextEdit.
        await type("dark background")
        await until("the menu item", () => host.view.rows[0]?.kind === "menu" && onTop(host, "dark background"))
        await press("shift+return")
        await until("the pick", () => host.picked.length)
        equal([host.picked[0].id, kernel.isOpen()], ["appmenus.select", true])
    },

    "real keys: the preview follows the highlight, and the arrow keys stay quick": async ({ launch, until, files }) => {
        const { host, open, type, press } = launch(["workbench", "files"], { settings: { "quickOpen.preview": true } })
        await open({ picker: "files" })
        await type(`${files}/`)
        await until("the folder", () => host.labels().includes("stones.txt"))
        const steps = host.labels().indexOf("stones.txt")
        const started = Date.now()
        for (let count = 0; count < steps; count++) await press("down")
        const each = (Date.now() - started) / steps
        await until("the text of the file", () => host.previewed?.text?.includes("granite"))
        // 50 ms of it are the pause of the hands.
        if (each > 150) fail(`an arrow key took ${Math.round(each)} ms`)
    },

    "real keys: Fix Spelling shows a suggestion, return puts it in place, and cmd+z brings the old text back": async ({ launch, until, needs, mac }) => {
        needs("Apple's language model", mac.hasProgram("fm"))
        const { host, open, type, press, editor } = launch(["workbench", "selection", "rewrite"], { runs: ["rewrite.text"] })
        const fix = async () => {
            await open({ query: "" })
            await type("fix spelling")
            await until("the command", () => onTop(host, "fix spelling"))
            await press("return")
            await until("the suggestion", () => host.labels()[0] === "I have two apples.", 20)
        }
        const before = "I has two aples."
        await editor.write(before)
        await fix()
        equal(editor.read(), before)
        await press("return")
        await until("the right text", () => editor.read() === "I have two apples.")
        await editor.press(["cmd"], "z")
        await until("the old text", () => editor.read() === before)
        // Something else is selected before it is accepted, so nothing is pasted over it.
        await editor.write(before)
        await fix()
        await editor.write("something else")
        await press("return")
        await until("a word on it", () => host.alerts.length)
        equal(editor.read(), "something else")
    },

    "real keys: capitals typed fast are no shift shift": async ({ launch, until }) => {
        const { kernel, tap, editor } = launch(["workbench"], { keybindings: [{ key: "shift shift", command: "quickOpen", global: true }] })
        await editor.write("")
        for (const letter of "abc") await tap(56, "leftShift", letter)
        await until("the capitals", () => editor.read().toUpperCase() === "ABC")
        equal(kernel.isOpen(), false)
    },

    "real keys: Expand Prefix puts the snippet in place of the word, with the cursor in its gap": async ({ launch, until }) => {
        const { pressGlobal, editor } = launch(["workbench", "selection", "snippets"], {
            runs: ["snippets.expandPrefix"], keybindings: [{ key: FREE, command: "snippets.expandPrefix", global: true }],
            files: { "snippets/mine.code-snippets": JSON.stringify({ Greeting: { prefix: "hlo", body: "Hello $0, bye" } }) },
        })
        await editor.write("so hlo", [6, 6])
        await pressGlobal(FREE)
        await until("the snippet", () => editor.read() === "so Hello , bye")
        await until("the cursor in the gap", () => editor.cursor() === "so Hello ".length)
    },

    "real keys: a snippet with two gaps asks in one window, which has the defaults": async ({ launch, until }) => {
        const { host, open, type, press, fillForm, editor } = launch(["workbench", "selection", "snippets", "form"], {
            runs: ["snippets.insert", "form.open"], files: { "snippets/mine.code-snippets": JSON.stringify({ "Two Names": { body: "${1:Anna} and ${2:Ben}" } }) },
        })
        await editor.write("")
        await open({ query: "" })
        await type("two names")
        await until("the snippet", () => onTop(host, "two names"))
        await press("return")
        await fillForm({ first: "", second: "Carl" })
        await until("the text", () => editor.read() === "Anna and Carl")
    },

    "real keys: cmd+. has the open document, and Copy Path takes it on a key": async ({ launch, until, files }) => {
        const { host, open, press, pressGlobal, kernel } = launch(["workbench", "context", "selection", "files"], {
            runs: ["files.copyPath"], keybindings: [{ key: FREE, command: "files.copyPath", global: true }],
        })
        await open({ query: "" })
        await press("cmd+.")
        await until("the document", () => host.labels().includes("command layer checks.txt"))
        await press("escape")
        if (kernel.isOpen()) await press("escape")
        await pressGlobal(FREE)
        await until("the path", () => host.picked.length)
        equal([host.picked[0].id, host.picked[0].args.text], ["system.copy", `${files}/editor/command layer checks.txt`])
    },

    "real keys: Append to Clipboard collects, and leaves a copied password alone": async ({ launch, until }) => {
        const { host, kernel, pressGlobal, editor } = launch(["workbench", "ambient", "selection", "text"], {
            runs: ["selection.appendToClipboard", "text.generatePassword", "system.copy"], keybindings: [{ key: FREE, command: "selection.appendToClipboard", global: true }],
        })
        hs.pasteboard.writeString("first")
        await editor.write("second")
        await pressGlobal(FREE)
        await until("both", () => /^first\s+second$/.test(hs.pasteboard.readString() ?? ""))
        await kernel.executeCommand("text.generatePassword")
        const password = hs.pasteboard.readString()
        equal([password?.length, hs.pasteboard.types().includes("org.nspasteboard.ConcealedType")], [20, true])
        host.alerts.length = 0
        await pressGlobal(FREE)
        await until("the reason", () => host.alerts.length)
        equal(hs.pasteboard.readString() === password, true)
    },

    "real keys: the layouts move the window in front, and Restore puts it back": async ({ launch, until }) => {
        const { kernel, editor } = launch(["workbench", "windows"], { runs: ["leftHalf", "bottomRightSixth", "lastFourth", "maximizeHeight", "restore"].map((name) => `windows.${name}`) })
        const screen = hs.screen.main()?.frame ?? fail("no screen")
        const before = editor.frame()
        const isAt = (x, y, w, h) => { const now = editor.frame(); return [now.x - x, now.y - y, now.w - w, now.h - h].every((off) => Math.abs(off) <= 2) }
        const part = (left, top, wide, high) => [screen.x + left * screen.w, screen.y + top * screen.h, wide * screen.w, high * screen.h]
        for (const [layout, ...place] of [["leftHalf", ...part(0, 0, 0.5, 1)], ["bottomRightSixth", ...part(2 / 3, 0.5, 1 / 3, 0.5)], ["lastFourth", ...part(0.75, 0, 0.25, 1)]]) {
            await kernel.executeCommand(`windows.${layout}`)
            await until(`${layout}, and not ${JSON.stringify(editor.frame())}`, () => isAt(...place), 2)
        }
        await kernel.executeCommand("windows.restore")
        await until("where it was before the last move", () => isAt(...part(2 / 3, 0.5, 1 / 3, 0.5)), 2)
        await kernel.executeCommand("windows.maximizeHeight")
        await until("the full height, and the same width", () => isAt(...part(2 / 3, 0, 1 / 3, 1)), 2)
        const window = hs.application.frontmost()?.focusedWindow
        if (window) window.frame = new HSRect(before.x, before.y, before.w, before.h)
    },

    "real windows: an app is restarted, and Force Quit ends it only after Yes": async ({ launch, until, needs, mac }) => {
        const app = { kind: "app", id: "com.apple.calculator", label: "Calculator", path: "/System/Applications/Calculator.app" }
        needs("Calculator, closed", !mac.applications.isRunning(app.id))
        const { kernel, editor, press } = launch(["workbench", "apps"], { settings: { "apps.confirmQuit": false }, runs: ["apps.restart", "apps.forceQuit"] })
        const pid = () => hs.application.matchingBundleID(app.id)?.pid
        try {
            await mac.exec("/usr/bin/open", ["-b", app.id])
            const before = await until("Calculator", pid, 10)
            await kernel.executeCommand("apps.restart", { app })
            await until("another Calculator", () => pid() && pid() !== before, 10)
            await until("it in front", () => hs.application.frontmost()?.bundleID === app.id, 10)
                .catch((error) => fail(`${error.message}; in front is ${hs.application.frontmost()?.name}, and it has ${hs.application.matchingBundleID(app.id)?.allWindows.length} windows`))
            await editor.open()
            const again = pid()
            kernel.executeCommand("apps.forceQuit", { app: [app] })
            await until("the question", () => kernel.isOpen())
            equal(pid(), again)
            await press("return")
            await until("its end", () => !pid())
        } finally {
            hs.application.matchingBundleID(app.id)?.kill()
            await editor.open()
        }
    },

    "real windows: cmd+. has the PDF in Preview, and Open Windows brings it out of the Dock": async ({ launch, until, needs, mac, files }) => {
        const PREVIEW = "com.apple.Preview"
        needs("Preview, closed", !mac.applications.isRunning(PREVIEW))
        const { host, kernel, editor, open, type, press } = launch(["workbench", "context", "files", "windows"], { runs: ["windows.focus"] })
        const focused = () => hs.window.focusedWindow()
        const text = focused()?.id
        try {
            await mac.exec("/usr/bin/open", ["-b", PREVIEW, `${files}/two pages.pdf`])
            await until("Preview in front", () => hs.application.frontmost()?.bundleID === PREVIEW && focused()?.title.startsWith("two pages"), 10)
            const { id } = focused()
            kernel.enter({ picker: "context" })
            await until("the PDF", () => host.labels().includes("two pages.pdf"))
            kernel.hide()
            await until("Preview again", () => focused()?.id === id)
            kernel.enter({ picker: "windows" })
            await until("the window used before first, and this one last", () => host.view.rows[0]?.id === String(text) && host.view.rows.at(-1)?.id === String(id))
            kernel.hide()
            hs.window.forID(id)?.minimize()
            await until("the window in the Dock", () => hs.window.forID(id)?.isMinimized)
            await editor.open()
            await open({ picker: "windows" })
            await type("two pages")
            await until("its row on top", () => host.view.rows[0]?.id === String(id) && host.view.rows[0].description.endsWith("minimised"))
            await press("return")
            await until("the window in front", () => focused()?.id === id && !focused()?.isMinimized)
        } finally {
            hs.application.matchingBundleID(PREVIEW)?.kill()
            await editor.open()
        }
    },

    "real windows: an arrangement is saved, and restored after a move": async ({ launch, until }) => {
        const { host, kernel, editor } = launch(["workbench", "windows"], { runs: ["saveArrangement", "restoreArrangement", "leftHalf"].map((name) => `windows.${name}`) })
        const ours = hs.window.focusedWindow()?.id
        // The windows of the person stay where they are.
        const { list } = host.windows
        host.windows = { ...host.windows, list: (source) => list(source).filter(({ id }) => id === ours) }
        const before = editor.frame()
        const off = () => { const now = editor.frame(); return Math.max(...["x", "y", "w", "h"].map((part) => Math.abs(now[part] - before[part]))) }
        await kernel.executeCommand("windows.saveArrangement", { name: "check" })
        equal(host.alerts, ["Saved 1 window as check"])
        await kernel.executeCommand("windows.leftHalf")
        await until("it has moved", () => off() > 2, 2)
        await kernel.executeCommand("windows.restoreArrangement", { arrangement: "check" })
        await until("it is back", () => off() <= 2, 2)
    },

    "real windows: Paste Latest Screenshot pastes the file itself": async ({ launch, until, files }) => {
        const { host, kernel, editor } = launch(["workbench", "screenshots"], { runs: ["screenshots.pasteLatest"] })
        const { exec } = host
        host.exec = (program, args, ...more) => program.endsWith("/defaults") ? Promise.resolve({ code: 0, stdout: `${files}\n`, stderr: "" })
            : program.endsWith("/mdfind") ? Promise.resolve({ code: 0, stdout: `${files}/picture.png   kMDItemFSCreationDate = 2026-01-01 10:00:00 +0000\n`, stderr: "" })
                : exec(program, args, ...more)
        await editor.write("")
        await kernel.executeCommand("screenshots.pasteLatest")
        await until("the file on the clipboard", () => hs.pasteboard.types().includes("public.file-url"))
        // A plain text takes a file as its path.
        await until("the paste", () => editor.read().includes("picture.png"))
    },
}
