// What the keys do in the launcher with the real Mac behind it, each by its name. In
// `npm run test:app` the hands (`hands.js`) press no real key; in `npm run test:keys` they do.

"use strict"

const equal = (got, wanted) => {
    if (JSON.stringify(got) !== JSON.stringify(wanted)) throw new Error(`got ${JSON.stringify(got)}, wanted ${JSON.stringify(wanted)}`)
}
const nameOf = (path) => path.slice(path.lastIndexOf("/") + 1)
const onTop = (host, text) => (host.view.rows[0]?.label ?? "").toLowerCase().includes(text)

module.exports = {
    "keys: lists by their name, all lists with ?, and cmd+p for Files": async ({ launch, until }) => {
        const { host, open, type, press, field } = launch(["workbench", "help", "files", "projects"])
        for (const [name, placeholder] of [["files", "Search files by name"], ["projects", "Open a project"]]) {
            await open({ query: "" })
            await type(name)
            await until(`the list ${name} on top`, () => host.view.rows[0]?.label.toLowerCase() === name)
            await press("return")
            await until(`the list ${name}`, () => host.view.placeholder === placeholder)
        }
        await open({ query: "" })
        await type("?")
        await until("the lists", () => ["Files", "Projects"].every((name) => host.labels().includes(name)))
        await press("cmd+p")
        await until("Files with an empty field", () => host.view.placeholder === "Search files by name" && field() === "")
    },

    "keys: Copy takes all of a long selected text": async ({ launch, until }) => {
        const { host, open, type, press, editor } = launch(["workbench", "selection"], { runs: ["selection.copy"] })
        await editor.write("0123456789".repeat(150))
        await open({ query: "" })
        await type("selection: copy")
        await until("the command", () => onTop(host, "copy"))
        await press("return")
        await until("the copy", () => host.picked.length)
        equal([host.picked[0].id, host.picked[0].args.text?.length], ["system.copy", 1500])
    },

    "keys: return ticks three files, and one action takes them all": async ({ launch, until, files }) => {
        const { host, open, type, press, field } = launch(["workbench", "files"])
        await open({ picker: "files" })
        await type(`${files}/`)
        await until("the folder", () => host.labels().includes("data.csv"))
        const names = host.labels().slice(0, 3)
        await press("shift+cmd+s")
        await until("the checkboxes", () => host.view.rows[0].picked === false)
        for (let count = 1; count <= 3; count++) {
            if (count > 1) await press("down")
            await press("return")
            await until(`${count} marks`, () => host.view.rows.filter(({ picked }) => picked).length === count)
        }
        equal(field(), `${files}/`)
        await press("cmd+k")
        await type("copy path")
        await until("Copy Path on top", () => onTop(host, "copy path"))
        await press("return")
        await until("the pick", () => host.picked.length)
        equal([host.picked[0].id, host.picked[0].args.target.map(({ path }) => nameOf(path)).sort()], ["files.copyPath", names.sort()])
    },

    "keys: shift+cmd+k hands the typed text to a command, and escape brings it back": async ({ launch, until }) => {
        const { host, open, type, press, field } = launch(["workbench", "largetype"])
        await open({ query: "" })
        await type("berlin")
        await press("shift+cmd+k")
        await until("the panel", () => host.view.placeholder.includes("berlin"))
        equal(field(), "")
        await press("escape")
        await until("the text again", () => field() === "berlin")
        await press("shift+cmd+k")
        await until("the panel again", () => host.view.placeholder.includes("berlin"))
        await type("large")
        await until("Large Type on top", () => onTop(host, "large type"))
        await press("return")
        await until("the pick", () => host.picked.length)
        // Two commands do this, one for an item and one for a text.
        const { id, args } = host.picked[0]
        equal([id.startsWith("largetype."), args.item?.text ?? args.query], [true, "berlin"])
    },

    "keys: a text from before is replaced by the next letter, and arrow up brings it back": async ({ launch, until }) => {
        const { host, open, type, press, field, selected } = launch(["workbench", "text"])
        await open({ query: "" })
        await type("count words")
        await until("the command", () => onTop(host, "count words"))
        await press("return")
        await until("the pick", () => host.picked.length)
        await open({ query: "" })
        await press("up")
        await until("the earlier text", () => field() === "count words")
        await press("escape")
        await open()
        await until("the text from before, selected", () => selected() === "count words")
        await type("x")
        await until("the letter alone", () => field() === "x")
    },

    "keys: Add to Favorites puts a row on top of the empty launcher": async ({ launch, until }) => {
        const { host, load, open, type, press } = launch(["workbench", "text", "favorites", "settingswindow"], { runs: ["favorites.add", "settingswindow.set"] })
        await open({ query: "" })
        await type("count words")
        await until("the command", () => onTop(host, "count words"))
        await press("cmd+k")
        await type("add to fav")
        await until("the action", () => onTop(host, "add to favorites"))
        await press("return")
        await until("the setting", () => host.readUserFile("settings.json").includes("text.count"))
        await load()
        await open({ query: "" })
        await until("the favorite on top", () => onTop(host, "count words"))
    },

    "keys: search words of your own find a row": async ({ launch, until }) => {
        const { host, load, open, type, press } = launch(["workbench", "text", "aliases", "settingswindow"], { runs: ["aliases.addSearchWords", "settingswindow.set"] })
        await open({ query: "" })
        await type("count words")
        await until("the command", () => onTop(host, "count words"))
        await press("cmd+k")
        await type("add search")
        await until("the action", () => onTop(host, "add search words"))
        await press("return")
        await until("the question", () => host.view.placeholder.startsWith("Words that find it"))
        await type("zebra")
        await press("return")
        await until("the setting", () => host.readUserFile("settings.json").includes("zebra"))
        await load()
        await open({ query: "" })
        await type("zebra")
        await until("the command by its word", () => onTop(host, "count words"))
    },

    "keys: the compact launcher is only a field until arrow down or a letter": async ({ launch, until }) => {
        const { host, open, type, press } = launch(["workbench", "system"], { settings: { "quickOpen.compact": true } })
        await open({ query: "" })
        equal(host.view.rows.length, 0)
        await press("down")
        await until("the list", () => host.view.rows.length)
        await open({ query: "" })
        equal(host.view.rows.length, 0)
        await type("lock")
        await until("the list", () => host.view.rows.length)
    },

    "keys: files are gathered one by one, and one action takes them all": async ({ launch, until, files }) => {
        const { host, open, type, press } = launch(["workbench", "files", "collection"], { runs: ["collection.add"] })
        for (const name of ["data.csv", "stones.txt"]) {
            await open({ picker: "files", query: "" })
            await type(`${files}/${name.slice(0, 4)}`)
            await until(name, () => host.view.rows[0]?.label === name)
            await press("cmd+k")
            await type("add to coll")
            await until("the action", () => onTop(host, "add to collection"))
            await press("return")
            await until("the list again", () => host.view.placeholder === "Search files by name")
        }
        await open({ picker: "collection" })
        await until("both", () => host.view.rows[0]?.label === "All 2 Items")
        await press("return")
        await type("copy path")
        await until("Copy Path on top", () => onTop(host, "copy path"))
        await press("return")
        await until("the pick", () => host.picked.length)
        equal(JSON.stringify(host.picked[0]).includes("data.csv") && JSON.stringify(host.picked[0]).includes("stones.txt"), true)
    },

    "keys: a command with two questions gets both answers": async ({ launch, until }) => {
        const { host, open, type, press, fillForm } = launch(["workbench", "tasks", "form"], {
            runs: ["tasks.greetThem", "form.open"], files: { "tasks.json": JSON.stringify({
                version: "2.0.0", tasks: [{ label: "Greet Them", type: "shell", command: "echo ${input:First}-${input:Second}", presentation: { reveal: "never" } }],
                inputs: ["First", "Second"].map((id) => ({ id, type: "promptString", description: id })),
            }) },
        })
        await open({ query: "" })
        await type("greet")
        await until("the command", () => onTop(host, "greet them"))
        await press("return")
        await fillForm({ First: "Ada", Second: "Bob" })
        await until("the answer", () => host.alerts.includes("Greet Them: Ada-Bob"))
    },

    "keys: the right arrow at the end of the text shows the actions, and the left one goes back": async ({ launch, until }) => {
        const { host, open, type, press, field } = launch(["workbench", "text"])
        await open({ picker: "commands" })
        await type("copy")
        await until("a row", () => host.view.rows[0]?.kind === "command")
        const { placeholder } = host.view
        await press("right")
        await until("the commands", () => host.view.placeholder.startsWith("Commands for"))
        await press("left")
        await until("the list", () => host.view.placeholder === placeholder && field() === "copy")
    },

    "keys: a space in the empty field finds files, and one after a letter is a space": async ({ launch, until }) => {
        const { host, open, type, press, field } = launch(["workbench", "files"], { keybindings: [{ key: "space", command: "quickOpen", args: { picker: "files" }, when: "activePicker == 'root'" }], files: { "keybindings.json": "[{ \"key\": \"space\", \"command\": \"quickOpen\", \"args\": { \"picker\": \"files\" }, \"when\": \"activePicker == 'root'\" }]" } })
        await open({ query: "" })
        await type("a")
        await press("space")
        await until("the space", () => field() === "a ")
        await open({ query: "" })
        await press("space")
        await until("the files", () => host.view.placeholder === "Search files by name" && field() === "")
    },

    "keys: tab completes a path": async ({ launch, until, files }) => {
        const { host, open, type, press, field } = launch(["workbench", "files"])
        await open({ query: "" })
        await type(`${files}/sto`)
        await until("the file", () => host.labels().includes("stones.txt"))
        await press("tab")
        await until("the whole path", () => field() === `${files}/stones.txt`)
    },

    "keys: cmd+2 runs the second row, and not the first": async ({ launch, until }) => {
        const { host, open, type, press } = launch(["workbench", "text"])
        await open({ picker: "commands" })
        await type("copy")
        await until("two rows", () => host.view.rows.length > 1)
        const [, second] = host.view.rows
        await press("cmd+2")
        await until("the command", () => host.picked.length)
        equal(host.picked[0].id, second.id)
    },

    "keys: a snippet is pasted in place of the selected text, and can hold it": async ({ launch, until }) => {
        const { host, open, type, press, editor } = launch(["workbench", "selection", "snippets"], {
            runs: ["snippets.insert"], files: { "snippets/mine.code-snippets": JSON.stringify({ "Around It": { body: "<<${TM_SELECTED_TEXT}>>" } }) },
        })
        await editor.write("one two three", [4, 7])
        await open({ query: "" })
        await type("around it")
        await until("the snippet", () => onTop(host, "around it"))
        await press("return")
        await until("the text", () => editor.read() === "one <<two>> three")
    },

    "keys: Change Case, Encode and Paste UUID change the selected text": async ({ launch, until }) => {
        const { host, open, type, press, editor } = launch(["workbench", "selection", "text"], { runs: ["text.changeCase", "text.encode", "text.pasteUuid"] })
        const run = async (title, form = "") => {
            await open({ query: "" })
            await type(title)
            await until(title, () => onTop(host, title))
            await press("return")
            if (!form) return
            await until("the forms", () => host.view.placeholder === "Into which form" && host.view.rows.length > 1)
            await type(form)
            await until(form, () => onTop(host, form))
            await press("return")
        }
        await editor.write("one two three", [4, 7])
        await run("change case", "upper")
        await until("TWO", () => editor.read() === "one TWO three")
        await editor.write("a b")
        await run("encode or decode", "base64")
        await until("the Base64", () => editor.read() === "YSBi")
        await editor.write("id: ", [4, 4])
        await run("paste uuid")
        await until("the id", () => /^id: [0-9a-f]{8}-[0-9a-f-]{27}$/.test(editor.read()))
    },

    "keys: Format JSON changes the selected text": async ({ launch, until, needs }) => {
        needs("jq")
        const { host, open, type, press, editor } = launch(["workbench", "selection", "text"], { runs: ["text.formatJson"] })
        await editor.write('{"a":1}')
        await open({ query: "" })
        await type("format json")
        await until("the command", () => onTop(host, "format json"))
        await press("return")
        await until("the JSON", () => editor.read().trim() === '{\n  "a": 1\n}')
    },

    "keys: Copy Hash makes the hash of the selected text": async ({ launch, until }) => {
        const { host, open, type, press, editor } = launch(["workbench", "selection", "text"], { runs: ["text.copyHash"] })
        await editor.write("abc")
        await open({ query: "" })
        await type("copy hash")
        await until("the command", () => onTop(host, "copy hash"))
        await press("return")
        await until("the kinds", () => host.labels().some((label) => label.includes("SHA-256")))
        await type("sha-256")
        await until("SHA-256 first", () => onTop(host, "sha-256"))
        await press("return")
        await until("the copy", () => host.picked.length)
        // The example of the standard, FIPS 180-2.
        equal(host.picked.at(-1).args.text, "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad")
    },

    "keys: a rewritten text is shown first, and return puts it in place": async ({ launch, until, needs, mac }) => {
        needs("Apple's language model", mac.hasProgram("fm"))
        const { host, open, type, press, editor } = launch(["workbench", "selection", "rewrite"], { runs: ["rewrite.text"] })
        await editor.write("I has two aples.")
        await open({ query: "" })
        await type("fix spelling")
        await until("the command", () => onTop(host, "fix spelling"))
        await press("return")
        await until("the suggestion", () => host.labels()[0] === "I have two apples.", 20)
        equal(editor.read(), "I has two aples.")
        await press("return")
        await until("the right text", () => editor.read() === "I have two apples.")
    },
}
