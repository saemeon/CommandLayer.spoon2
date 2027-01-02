// What only real keys in the real window can show, each by its name. `npm run test:keys` runs these
// after the checks of `keys.js`, which it runs with real keys too.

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
        const { host, open, type, press, field } = launch(["workbench", "codicons"], { settings: { "pickers.icons.prefix": "icons " } })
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
        const { host, kernel, open, type, press } = launch(["workbench", "appmenus"])
        await open({ query: "" })
        await type("zoom in")
        await until("the menu item", () => host.view.rows[0]?.kind === "menu" && onTop(host, "zoom in"))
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
        await press("escape")
        await until("no preview", () => !host.previewed)
    },

    "real keys: Fix Spelling replaces the selection, and cmd+z brings it back": async ({ launch, until, needs, mac }) => {
        needs("Apple's language model", mac.hasProgram("fm"))
        const { host, open, type, press, editor } = launch(["workbench", "selection", "rewrite"], { runs: ["rewrite.text"] })
        const fix = async () => {
            await open({ query: "" })
            await type("fix spelling")
            await until("the command", () => onTop(host, "fix spelling"))
            await press("return")
        }
        const before = "I has two aples."
        await editor.write(before)
        await fix()
        await until("the right text", () => editor.read() === "I have two apples.", 20)
        await editor.press(["cmd"], "z")
        await until("the old text", () => editor.read() === before)
        // Something else is selected while it works, so nothing is pasted over it.
        await editor.write(before)
        await fix()
        await editor.write("something else")
        await until("a word on it", () => host.alerts.length, 20)
        equal(editor.read(), "something else")
    },
}
