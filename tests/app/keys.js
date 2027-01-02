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

    "keys: cmd+down goes into a folder, and cmd+up out of it": async ({ launch, until, files }) => {
        const { host, open, type, press, field } = launch(["workbench", "files"], { runs: ["files.goIntoFolder", "files.goUp"] })
        await open({ picker: "files" })
        await type(`${files}/fruit`)
        await until("the folder", () => host.view.rows[0]?.kind === "folder" && onTop(host, "fruit"))
        await press("cmd+down")
        await until("what is in it", () => host.labels().includes("apples.txt"))
        await press("cmd+up")
        await until("the folder around it", () => host.labels().includes("stones.txt") && !field().includes("fruit"))
    },

    "keys: cmd+shift+a selects every file that is shown": async ({ launch, until, files }) => {
        const { host, open, type, press } = launch(["workbench", "files"])
        await open({ picker: "files" })
        await type(`${files}/`)
        await until("the folder", () => host.labels().includes("stones.txt"))
        const all = host.view.rows.filter(({ kind }) => kind === "file" || kind === "folder").length
        await press("shift+cmd+a")
        await until("all selected", () => host.view.rows.filter(({ picked }) => picked).length === all)
    },

    "keys: an alias with a text after it gives the text to its command": async ({ launch, until }) => {
        const { host, open, type, press } = launch(["workbench", "aliases", "largetype"], { settings: { "aliases.commands": [{ alias: "lt", command: "largetype.showTyped" }] } })
        await open({ query: "" })
        await type("lt berlin")
        await until("the row with the text", () => onTop(host, "berlin") && onTop(host, "large type"))
        await press("return")
        await until("the pick", () => host.picked.length)
        equal([host.picked[0].id, host.picked[0].args.query], ["largetype.showTyped", "berlin"])
    },

    "keys: Add Quicklink takes a typed address, and the link is in the first list": async ({ launch, until }) => {
        const { host, load, open, type, press } = launch(["workbench", "browser", "quicklinks", "settingswindow"], { runs: ["quicklinks.add", "settingswindow.set"] })
        await open({ query: "" })
        await type("add quicklink")
        await until("the command", () => onTop(host, "add quicklink"))
        await press("return")
        await until("the question", () => /address/i.test(host.view.placeholder))
        await type("https://example.com/zebra")
        await until("the address", () => host.view.rows[0]?.label.includes("example.com/zebra"))
        await press("return")
        await until("the name", () => host.view.placeholder.startsWith("Name of the link"))
        await type("Zebra Page")
        await press("return")
        await until("the setting", () => host.readUserFile("settings.json").includes("example.com/zebra"))
        await load()
        await open({ query: "" })
        await type("zebra page")
        await until("the link", () => onTop(host, "zebra page"))
        await press("return")
        await until("the page", () => JSON.stringify(host.picked).includes("https://example.com/zebra"))
    },

    "keys: Add Snippet takes the selected text, and the snippet is pasted": async ({ launch, until }) => {
        const { host, load, open, type, press, editor } = launch(["workbench", "selection", "snippets", "settingswindow"], { runs: ["snippets.add", "snippets.insert", "settingswindow.set"] })
        await editor.write("costs $5")
        await open({ query: "" })
        await type("add snippet")
        await until("the command", () => onTop(host, "add snippet"))
        await press("return")
        await until("the selected text", () => host.labels()[0] === "costs $5")
        await press("return")
        await until("the name", () => host.view.placeholder.startsWith("Name of the snippet"))
        await type("zebra price")
        await press("return")
        await until("the file", () => host.readUserFile("snippets/my.code-snippets")?.includes("zebra price"))
        await load()
        await editor.write("")
        await open({ query: "" })
        await type("zebra price")
        await until("the snippet", () => onTop(host, "zebra price"))
        await press("return")
        await until("the text", () => editor.read() === "costs $5")
    },

    "keys: with the keys of Raycast, backspace in an empty field goes back, and deletes a letter in another": async ({ launch, until }) => {
        const { TOOLS } = require("../../CommandLayer.spoon2/lib/liketools.js")
        const keybindings = TOOLS.Raycast.keybindings.filter(({ global }) => !global)
        const { host, open, type, press, field } = launch(["workbench", "help", "files", "favorites", "settingswindow"], { keybindings, files: { "keybindings.json": JSON.stringify([{ key: "alt+space", command: "-quickOpen" }, ...keybindings]) } })
        await open({ query: "" })
        await type("files")
        await until("the list on top", () => onTop(host, "files"))
        await press("return")
        await until("Files", () => host.view.placeholder === "Search files by name")
        await type("a")
        await press("backspace")
        await until("the empty field, still in Files", () => field() === "" && host.view.placeholder === "Search files by name")
        await press("backspace")
        await until("the first list", () => host.view.placeholder !== "Search files by name")
    },

    "keys: a file that was opened is first when its name is typed again": async ({ launch, until, files }) => {
        const { host, open, type, press } = launch(["workbench", "files", "ranking"], { runs: ["ranking.getUsed"] })
        const { exec } = host
        // Spotlight does not know the folder of the checks.
        const found = ["data.csv", "fruit/apples.txt", "stones.txt"].map((name) => `${files}/${name}`)
        host.exec = (program, ...more) => program.endsWith("/mdfind") ? Promise.resolve({ code: 0, stdout: `${found.join("\n")}\n`, stderr: "" }) : exec(program, ...more)
        const search = async () => {
            await open({ picker: "files", query: "" })
            await type("zebra")
            await until("the three", () => host.view.rows.length >= 3 && host.labels().includes("stones.txt"))
        }
        await search()
        equal(host.labels()[0], "data.csv")
        const index = host.labels().indexOf("stones.txt")
        for (let count = 0; count < index; count++) await press("down")
        await press("return")
        await until("the pick", () => host.picked.length)
        await search()
        await until("it on top", () => onTop(host, "stones.txt"))
    },

    "keys: Explain Key says what cmd+enter runs": async ({ launch, until }) => {
        const { host, open, type, press } = launch(["workbench", "files", "developer"], { runs: ["developer.explainKey"] })
        await open({ query: "" })
        await type("explain key")
        await until("the command", () => onTop(host, "explain key"))
        await press("return")
        await until("the question", () => host.view.placeholder.startsWith("A key"))
        await type("cmd+enter")
        await press("return")
        await until("its entries", () => host.view.rows.find(({ label, description }) => label === "Reveal in Finder" && /Runs where .*file/.test(description)))
    },

    "keys: cmd+return reveals a file, pastes a sum and copies an emoji": async ({ launch, until, files }) => {
        const { host, open, type, press } = launch(["workbench", "files", "calculator", "emoji"])
        const second = async (request, text, isThere, wanted) => {
            host.picked.length = 0
            await open(request)
            await type(text)
            await until(text, isThere)
            await press("cmd+return")
            await until(wanted, () => host.picked.length)
            equal(host.picked[0].id, wanted)
        }
        await second({ picker: "files", query: "" }, `${files}/stones`, () => onTop(host, "stones.txt"), "files.revealInFinder")
        await second({ query: "" }, "80 + 20%", () => onTop(host, "96"), "calculator.paste")
        await second({ picker: "emoji", query: "" }, "chequered", () => onTop(host, "chequered flag"), "emoji.copy")
    },

    "keys: cmd+k has the commands for a project and a number first, then those for a folder and a text": async ({ launch, until }) => {
        const { host, open, type, press } = launch(["workbench", "projects", "files", "calculator", "text", "largetype"])
        await open({ query: "" })
        await type("80 + 20%")
        await until("the sum", () => onTop(host, "96"))
        await press("cmd+k")
        await until("the commands", () => host.view.placeholder.startsWith("Commands"))
        equal([host.labels().slice(0, 2).sort(), host.labels().some((label) => label.includes("Large Type"))], [["Copy", "Paste"], true])
        await open({ picker: "projects" })
        await until("a project", () => host.view.rows.find(({ kind }) => kind === "project"))
        await press("cmd+k")
        await until("the commands", () => host.view.placeholder.startsWith("Commands"))
        equal([host.labels()[0], ["New File…", "New Folder…"].every((each) => host.labels().includes(each))], ["Open Project", true])
    },

    "keys: a command with two questions says which one it is": async ({ launch, until }) => {
        const { host, open, type, press } = launch(["workbench", "files", "new"], { runs: ["files.newFileFromTemplate"], files: { "templates/Letter.md": "Dear\n" } })
        const says = (step) => JSON.stringify([host.view.placeholder, host.view.footer?.(0)?.text]).includes(`New File from Template ${step}`)
        await open({ picker: "new" })
        await type("letter")
        await until("the template", () => onTop(host, "letter.md"))
        await press("return")
        await until("the first question", () => says("1/2"))
        await type("~/")
        await until("a folder", () => host.view.rows[0]?.kind === "folder")
        await press("return")
        await until("the second question", () => says("2/2"))
        await press("escape")
    },

    "keys: Quit asks for the app in front, and for two that are selected": async ({ launch, until, needs, mac }) => {
        const running = mac.applications.running().filter(({ id }) => id !== mac.hammerspoon.info().id)
        needs("two open apps", running.length > 1)
        const { host, open, type, press } = launch(["workbench", "apps"])
        const { name } = mac.applications.frontmost()
        await open({ query: "" })
        await type("app: quit")
        await until("the command", () => host.labels()[0] === "App: Quit")
        await press("return")
        await until("the question", () => host.labels()[0] === "Yes")
        equal(host.view.placeholder, `Quit ${name}?`)
        await press("escape")
        await open({ query: "" })
        await until("the apps", () => host.view.rows.filter(({ description }) => description === "Running").length > 1, 10)
        await press("shift+cmd+s")
        await until("the checkboxes", () => host.view.rows.some(({ picked }) => picked === false))
        const wanted = host.view.rows.filter(({ kind, description }) => kind === "app" && description === "Running").slice(0, 2)
        let at = host.view.selected
        for (const row of wanted) {
            const index = host.view.rows.findIndex(({ id }) => id === row.id)
            for (; at < index; at++) await press("down")
            for (; at > index; at--) await press("up")
            await press("return")
            await until("a tick", () => host.view.rows.find(({ id }) => id === row.id).picked)
        }
        await press("cmd+k")
        await type("quit")
        await until("Quit", () => host.labels()[0] === "Quit")
        await press("return")
        await until("the question for both", () => host.labels()[0] === "Yes")
        equal([wanted.every(({ label }) => host.view.placeholder.includes(label)), host.picked.length], [true, 0])
    },

    "keys: a key of your own runs the highlighted command": async ({ launch, until }) => {
        const mine = [{ key: "cmd+backspace", command: "text.count", when: "viewItem == 'command'" }]
        const { host, open, type, press } = launch(["workbench", "text"], { keybindings: mine, files: { "keybindings.json": JSON.stringify([{ key: "alt+space", command: "-quickOpen" }, ...mine]) } })
        await open({ query: "" })
        await type("count words")
        await until("the command", () => onTop(host, "count words"))
        await press("cmd+backspace")
        await until("the command", () => host.picked.length)
        equal(host.picked[0].id, "text.count")
    },

    "keys: the right arrow takes the grey letters first, then opens the commands": async ({ launch, until, files }) => {
        const { host, open, type, press, field } = launch(["workbench", "files"])
        await open({ query: "" })
        await type(`${files}/sto`)
        await until("the file", () => host.labels().includes("stones.txt"))
        await press("right")
        await until("the whole path", () => field() === `${files}/stones.txt`)
        await until("its row", () => onTop(host, "stones.txt"))
        await press("right")
        await until("the commands", () => host.view.placeholder.startsWith("Commands"))
    },

    "keys: a list of your own searches while you type, leads to another, and escape closes it": async ({ launch, until }) => {
        const lists = [
            { title: "Letters", prefix: "letters ", cmd: "printf '%s one\\n%s two\\n' ${query} ${query}", command: "shell.pickFromList", args: { list: "Below" } },
            { title: "Below", cmd: "printf 'below %s\\n' ${from}" },
        ]
        const { host, kernel, open, type, press } = launch(["workbench", "shell"], { settings: { "shell.lists": lists }, runs: ["shell.pickFromList"] })
        await open({ query: "" })
        await type("letters kiwi")
        await until("what the program found", () => host.labels().includes("kiwi two"))
        await press("return")
        await until("the second list", () => host.labels().includes("below kiwi one"))
        await press("escape")
        await until("it is closed", () => !kernel.isOpen())
    },

    "keys: Add to Favorites puts a list with its icon on top": async ({ launch, until }) => {
        const { host, load, open, type, press } = launch(["workbench", "help", "files", "favorites", "settingswindow"], { runs: ["favorites.add", "settingswindow.set"] })
        await open({ query: "" })
        await type("downloads")
        await until("the list", () => host.labels()[0] === "Downloads")
        await press("cmd+k")
        await type("add to fav")
        await until("the action", () => onTop(host, "add to favorites"))
        await press("return")
        await until("the setting", () => host.readUserFile("settings.json").includes("files.downloads"))
        await load()
        await open({ query: "" })
        await until("the list on top, with its icon", () => host.labels()[0] === "Downloads" && host.view.rows[0].icon)
    },
}
