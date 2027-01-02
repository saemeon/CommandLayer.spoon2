/**
 * Texts that you write often. They are files in the folder `snippets/` beside `settings.json`, in the form of [VS Code's snippets](https://code.visualstudio.com/docs/editing/userdefinedsnippets): `*.code-snippets`, or `python.json` for one language. `Configure Snippets` makes the first file, or opens one.
 *
 * ```launcher
 * # Each snippet is in the first list, by its name or its prefix
 * type reply
 * ```
 *
 * ```jsonc
 * {
 *   "Reply": {
 *     "prefix": "reply",
 *     "body": ["Dear ${1:name},", "", "$0", "", "Kind regards", "Ada"],
 *     "description": "An answer to a mail"
 *   },
 *   "Quote": { "prefix": "quote", "body": "> ${CLIPBOARD}" },
 *   "Name and Path": { "body": "${TM_FILENAME}: ${TM_FILEPATH}" }
 * }
 * ```
 *
 * | Command | What it does |
 * |---|---|
 * | Add Snippet… | Makes one of the selected or the copied text, and asks for its name. It is written into your file `my.code-snippets`, or your first one. Also under `cmd+k` on a text |
 * | Insert Snippet… | Pastes it into the app in front. Each snippet is also in the first list |
 * | Copy Snippet… | Copies it |
 * | Expand Prefix | For a [key](../configure/keys.md) of your own. Type `reply`, press the key, and the snippet is in its place. Or select a text that is a prefix |
 * | Insert Snippet for File…, Copy Snippet for File… | On a file's row: a snippet with the name or path of a file in it |
 * | Insert Project Snippet…, Copy Project Snippet… | On a project's row: a snippet of that project |
 *
 * - **Gaps.** The launcher asks for `$1`, `${2:name}` and `${3|a,b|}` first, all in one window, and then pastes. In VS Code you go from gap to gap with tab; that is not possible in another app. After that, the cursor goes to `$0`, if at most 500 characters follow it.
 * - **Variables.** Those of VS Code, such as `${CLIPBOARD}`, `${TM_SELECTED_TEXT}`, `${CURRENT_YEAR}` and `${UUID}`. An empty one takes its default: `${CLIPBOARD:nothing}`. Changes such as `${1/(.*)/${1:/upcase}/}` work as in VS Code.
 * - **Added here:** every context key, such as `${pageTitle}`, and [dates](../configure/entries.md#placeholders) such as `${date+7d:D MMMM}`.
 * - `include` and `exclude` say for which files a snippet with a file's name is, for example `["*.md"]`.
 * - **What differs.** `TM_LINE_NUMBER`, `WORKSPACE_NAME` and others that only an editor knows need a default, or the snippet is left out. `scope` does not limit a snippet; its row names the language. `isFileTemplate` has no effect: see [new files](files.md#new-files-and-folders). `Show Problems` names these.
 * - Your own snippets in VS Code are there too. They are only read. `"snippets.includeVSCode": false` leaves them out.
 * - **Of a project.** The snippets in the `.vscode` folder of a project are offered on its row, and those for a file on its files. They are only read, and are not in the first list. `${WORKSPACE_NAME}` and `${WORKSPACE_FOLDER}` work in them.
 * - A key pastes one with `"command": "snippets.insert", "args": { "snippet": "Reply" }`.
 * - The text goes through the clipboard and stays there.
 * - Expand Prefix needs an app that tells macOS what is selected. It does not work in a terminal.
 * - Nothing watches what you type. The Spoon [Snippets](https://github.com/treyg/hs2-spoons) does that. While it is loaded, the launcher shows its snippets beside your own and pastes them as they are. The Spoon's own `!date`, `!time` and `!ts` are not shown.
 * - If [Raycast](https://www.raycast.com) keeps your snippets, the row `Raycast: Search Snippets` of the plugin Raycast opens its search.
 * - The settings window shows your snippets on the page of this plugin, where you can change one or add one. Those of VS Code are only shown.
 *
 * ## Changelog
 *
 * - 0.5.1 (2027-01-02): No change for you: shared code.
 * - 0.5.0 (2027-01-02): `Add Snippet…`.
 * - 0.4.3 (2027-01-02): `cmd+return` copies a snippet.
 * - 0.4.2 (2027-01-02): Also takes rows of other plugins that count as a folder.
 * - 0.4.1 (2027-01-02): Uses the snippets of the active profile.
 * - 0.4.0 (2027-01-02): Offers the snippets of a project on its row and on its files.
 * - 0.3.0 (2027-01-02): The snippets that you have in VS Code are there from the start.
 * - 0.2.0 (2027-01-02): Snippets are files in the form of VS Code's, with its gaps and variables. A command copies one, and a key expands a prefix. The setting `snippets.snippets` has ended.
 *
 * ## For keys and plugins of your own
 *
 * - Kinds of rows: `snippet` (without its text).
 * - Context keys: `hasSnippets`, `hasFileSnippets`, `hasProjectSnippets`.
 * - `snippets.insert` and `snippets.copy` with `{ snippet }` (an item or its name), `snippets.insertForFile` and `snippets.copyForFile` with `{ file, snippet }`, `snippets.insertOfProject` and `snippets.copyOfProject` with `{ project, snippet }`, `snippets.expandPrefix`, `snippets.configure`, `snippets.add` with `{ item }`, which has a `text`. A second snippet with one name is `name (file)`.
 */

// Texts of the person's own, in files as VS Code's, and those of the Spoon Snippets: pasted or
// copied with their gaps and variables filled in.

"use strict"

const { projectOf } = require("../lib/project.js")
const jsonc = require("../lib/jsonc.js")
const lib = require("../lib/snippets.js")
const { fill, asker } = require("../lib/fill.js")
const { pressing } = require("../lib/press.js")
const { nameOf } = require("../lib/paths.js")
const { waiting } = require("../lib/wait.js")

// https://github.com/treyg/hs2-spoons: it replaces a trigger while you type, and holds its texts by trigger.
const SPOON = "Snippets"
const SHORT = 60
const FOLDER = "snippets"
const PROJECT_FOLDER = ".vscode"
const VSCODE_FOLDER = "~/Library/Application Support/Code/User/snippets"
const IS_FILE = /^[^.].*\.(?:code-snippets|json)$/
const NEW_FILE = "my.code-snippets"
const TEMPLATE = `// Your own snippets, in the form of VS Code's. "prefix" finds one, and Expand Prefix puts the body
// in its place. $1 and \${2:name} ask you, $0 is where the cursor goes, \${CLIPBOARD} is what you copied.
{
  // "Reply": {
  //   "prefix": "reply",
  //   "body": ["Dear \${1:name},", "", "$0", "", "Kind regards"],
  //   "description": "An answer to a mail"
  // }
}
`
// The fields of a snippet, for the settings window.
const ENTRY = {
    type: "object", required: ["body"],
    properties: {
        prefix: { type: ["string", "array"], items: { type: "string" }, description: "The text that finds it, and that Expand Prefix replaces." },
        body: { type: ["string", "array"], items: { type: "string" }, editPresentation: "multilineText", isLines: true, description: "The text. ${1:name} asks you, $0 is where the cursor goes, ${CLIPBOARD} is what you copied." },
        description: { type: ["string", "array"], items: { type: "string" }, description: "What its row says beside its name." },
    },
}
// Nothing can be selected with keys in these.
const TERMINALS = ["com.apple.Terminal", "com.github.wez.wezterm", "com.googlecode.iterm2", "net.kovidgoyal.kitty", "com.mitchellh.ghostty", "dev.warp.Warp-Stable", "org.alacritty"]
// A prefix such as `;sig` has signs that are no part of a word.
const MOST_SIGNS = 3
const LOOK_SECONDS = 0.1
const LOOKS = 25
// Each step back is a key, so a long way is left to the person.
const MOST_STEPS = 500

const textOf = (value) => typeof value === "object" && value !== null ? value.text ?? value.url ?? value.path : value

function short(text) {
    const line = text.trim().replace(/\s+/g, " ")
    return line.length > SHORT ? `${line.slice(0, SHORT)}…` : line
}

// The arrow goes over an accent or an emoji as one sign.
function signsIn(text) {
    const Segmenter = /** @type {any} */ (Intl).Segmenter
    return Segmenter ? [...new Segmenter().segment(text)].length : [...text].length
}

module.exports = (cl) => {
    let disposed = false
    const press = pressing(cl)
    const wait = waiting(cl)

    // ----- the files -----

    /** @type {Map<string, { modified: number, snippets: any[] }>} Read again only when it was written */
    const files = new Map()

    /** @param {string} path @param {"" | "VS Code" | "project"} [from] Whose it is: nothing is the person's own */
    function readFile(path, from = "") {
        const isOwn = !from
        const modified = cl.host.fs.modified?.(path) ?? 0
        const known = files.get(path)
        if (known && known.modified === modified) return known.snippets
        const file = nameOf(path)
        const { value, error } = jsonc.parse(cl.host.fs.read(path) ?? "")
        // VS Code says the mistakes in its own files.
        const say = (message) => { if (isOwn) cl.problem(`${FOLDER}/${file}${message}`) }
        if (error) say(`, ${error}`)
        const { snippets, mistakes } = error ? { snippets: [], mistakes: [] } : lib.readSnippets(value, file.endsWith(".json") ? file.slice(0, -5) : undefined, from === "project")
        for (const mistake of mistakes) say(` ${mistake}`)
        for (const { name, wrong, unused } of snippets) {
            if (wrong) say(`: "${name}" ${wrong}, so it was left out`)
            else if (unused.length) say(`: "${name}": ${unused.join(", ")} ${unused.length > 1 ? "have" : "has"} no effect here`)
        }
        const read = snippets.filter(({ wrong }) => !wrong || !isOwn).map((snippet) => ({ ...snippet, file, from }))
        files.set(path, { modified, snippets: read })
        return read
    }

    const filesIn = (folder) => (cl.host.fs?.list?.(folder) ?? []).filter((name) => IS_FILE.test(name)).sort().map((name) => `${folder}/${name}`)
    const vscodeFiles = () => filesIn(cl.host.expand?.(VSCODE_FOLDER) ?? "")
    const ownFolder = () => cl.host.userPath?.(FOLDER) ?? ""

    // The other .json files there are VS Code's settings.
    const projectFiles = (folder) => filesIn(`${folder}/${PROJECT_FOLDER}`).filter((each) => each.endsWith(".code-snippets"))

    /** Snippets with an id: its name, or its name and file when another one has that name. */
    function withIds(found) {
        const byId = new Map()
        for (const snippet of found) {
            const id = byId.has(snippet.name) ? `${snippet.name} (${snippet.file})` : snippet.name
            byId.set(id, { ...snippet, id })
        }
        return byId
    }
    const everywhere = () => [
        ...filesIn(ownFolder()).flatMap((path) => readFile(path)),
        ...(cl.setting("includeVSCode") ? vscodeFiles().flatMap((path) => readFile(path, "VS Code")) : []),
    ]
    const all = () => withIds(everywhere())
    const ofProject = (folder) => withIds(projectFiles(folder).flatMap((path) => readFile(path, "project")))
    // A file has those of its project too.
    const around = (path) => withIds([...everywhere(), ...projectFiles(projectOf(cl.host.fs, path)).flatMap((each) => readFile(each, "project"))])
    const spoonTexts = () => cl.host.spoons?.texts(SPOON, "snippets") ?? []

    // The row names the snippet and does not carry its text, so what is saved of a row does not either.
    const row = (id, label, description, more = {}) => ({ kind: "snippet", id, label, description, icon: { symbol: "text.quote" }, command: "snippets.insert", args: { snippet: id }, ...more })
    const rowOf = ({ id, name, wrong, description, body, prefixes, language, unused, from }) => row(id, name, wrong ? `It ${wrong}`
        : [description || short(body ?? ""), prefixes.join(", "), language, from === "project" ? "of the project" : from, unused.length && `without ${unused.join(", ")}`].filter(Boolean).join(" · "), { enabled: !wrong, keywords: prefixes })

    // Of two with one name the first is shown by its name, and `insert` takes that one too.
    const rows = () => {
        const own = all()
        return [...[...own.values()].map(rowOf), ...spoonTexts().filter(({ name }) => !own.has(name)).map(({ name, text }) => row(name, name, ["Spoon Snippets", text && short(text)].filter(Boolean).join(" · ")))]
    }

    // ----- a snippet's text -----

    // What the variables stand for, read before the first question, which changes what is in front.
    async function valuesOf({ nodes }, { ctx, file, folder, isExpanding }) {
        const now = new Date()
        const keys = cl.getContextKeys()
        const values = new Map()
        const unknown = []
        for (const name of lib.namesOf(nodes)) {
            if (name === "date") values.set(name, await fill("${date}", () => undefined))
            else if (lib.SELECTED.includes(name)) values.set(name, isExpanding ? "" : textOf(await cl.contextValue(ctx, "wholeSelectedText")))
            else if (name === "CLIPBOARD") values.set(name, textOf(await cl.contextValue(ctx, "clipboard")))
            else if (folder && lib.PROJECT.includes(name)) values.set(name, name === "WORKSPACE_NAME" ? nameOf(folder) : folder)
            else if (lib.KNOWN.includes(name)) values.set(name, lib.valueOf(name, { now, file }))
            else if (keys.includes(name)) values.set(name, textOf(await cl.contextValue(ctx, name)))
            else if (!lib.EDITOR.includes(name)) unknown.push(name)
        }
        const dates = []
        lib.everyNode(nodes, ({ date }) => { if (date) dates.push(date) })
        for (const date of dates) values.set(date, await fill(date, () => undefined))
        for (const [name, value] of values) values.set(name, String(value ?? ""))
        return { values, unknown }
    }

    /** The text with its answers, and where the cursor goes. Nothing when a question was left. */
    async function filled(snippet, how) {
        const { values, unknown } = await valuesOf(snippet, how)
        // VS Code makes a gap of a variable that nobody knows, with its name in it.
        const questions = [...lib.questionsOf(snippet.nodes, values), ...unknown.map((name) => ({ name, placeholder: name, value: name, optional: true }))]
        const answers = questions.length ? await asker(cl, snippet.name)(questions) : {}
        if (!answers) return undefined
        for (const name of unknown) values.set(name, String(answers[name] ?? ""))
        return lib.textOf(snippet.nodes, values, answers)
    }

    async function paste({ text, cursor }, ctx) {
        await cl.executeCommand("system.paste", { text })
        const steps = cursor === null ? 0 : signsIn(text.slice(cursor))
        if (!steps || steps > MOST_STEPS) return
        // The key for pasting goes out after a moment, and only once the modifiers are let go.
        await wait(2 * LOOK_SECONDS)
        for (let i = 0; i < LOOKS && cl.host.heldModifiers?.().length; i++) await wait(LOOK_SECONDS)
        await wait(LOOK_SECONDS)
        if (disposed || ("secureInput" in ctx && cl.host.secureInput())) return
        for (let i = 0; i < steps; i++) cl.host.keyStroke([], "left")
    }

    const FAILED = { code: 1 }
    const pathOf = (item) => item?.path ?? (typeof item === "string" ? cl.host.expand(item) : undefined)

    async function use(/** @type {{ snippet: any, file?: any, project?: any }} */ { snippet: given, file: target, project }, ctx, { isCopy = false, isExpanding = false } = {}) {
        const id = given?.id ?? given
        const file = pathOf(target)
        const folder = pathOf(project)
        const snippet = (folder ? ofProject(folder) : file ? around(file) : all()).get(id)
        if (!snippet && !folder && spoonTexts().some(({ name }) => name === id)) {
            // As the Spoon has it: what looks like a gap is a part of its text.
            const { value, error } = cl.host.spoons.text(SPOON, "snippets", id)
            if (error) throw new Error(error)
            return cl.executeCommand(isCopy ? "system.copy" : "system.paste", { text: value })
        }
        if (!snippet || snippet.wrong) { cl.alert(snippet ? `The snippet "${id}" ${snippet.wrong}` : `There is no snippet "${id}"`); return FAILED }
        if (snippet.needsFile && !file) return cl.executeCommand(isCopy ? "snippets.copyForFile" : "snippets.insertForFile", { snippet: id })
        const made = await filled(snippet, { ctx, file, folder: folder ?? (file && projectOf(cl.host.fs, file)), isExpanding })
        if (!made) return FAILED
        if (isCopy) return cl.executeCommand("system.copy", { text: made.text })
        return paste(made, ctx)
    }

    // ----- the prefix before the cursor -----

    // An app takes a moment to say what the key has selected.
    async function selectionOtherThan(before) {
        for (let i = 0; i < LOOKS && !disposed; i++) {
            await wait(LOOK_SECONDS)
            const text = cl.host.selection?.read()
            if (typeof text === "string" && text !== "" && text !== before) return text
        }
        return undefined
    }

    async function expand(_args, ctx) {
        if (TERMINALS.includes(ctx.frontmostAppID)) { cl.alert("Not in a terminal: a word cannot be selected there from outside"); return FAILED }
        const usable = [...all().values()].filter(({ wrong }) => !wrong)
        const named = (prefix) => {
            const same = usable.filter(({ prefixes }) => prefixes.includes(prefix))
            return same.length ? same : usable.filter(({ prefixes }) => prefixes.some((each) => each.toLowerCase() === prefix.toLowerCase()))
        }
        const selected = cl.host.selection?.read()
        let word = selected || undefined
        if (!word) {
            press(["alt", "shift"], "left", "Not expanded", ctx)
            word = await selectionOtherThan("")
            if (!word) { cl.alert("This app does not say what is before the cursor"); return FAILED }
            // The sign before the word can be a part of the prefix, and the longest one wins.
            const first = word
            let best = named(word).length ? word : undefined
            const isLonger = (text) => usable.some(({ prefixes }) => prefixes.some((each) => each.toLowerCase().endsWith(text.toLowerCase()) && each.length > text.length))
            for (let i = 0; i < MOST_SIGNS && isLonger(word); i++) {
                press(["shift"], "left", "Not expanded", ctx)
                const longer = await selectionOtherThan(word)
                if (!longer || !longer.endsWith(first)) break
                word = longer
                if (named(word).length) best = word
            }
            // Back to the longest that was found.
            for (let steps = best ? signsIn(word) - signsIn(best) : 0; best && steps > 0; steps--) { press(["shift"], "right", "Not expanded", ctx); await wait(2 * LOOK_SECONDS) }
            word = best ?? word
        }
        const found = named(word.trim())
        if (!found.length) {
            if (!selected) press([], "right", "Not expanded", ctx)
            cl.alert(`No snippet has the prefix "${short(word)}"`)
            return FAILED
        }
        const id = found.length === 1 ? found[0].id : await cl.executeCommand("quickOpen.input", { placeholder: `Which one for ${word}`, options: found.map((each) => ({ label: each.name, description: rowOf(each).description, value: each.id })) })
        return id === undefined ? FAILED : use({ snippet: id }, ctx, { isExpanding: true })
    }

    // ----- commands -----

    const open = (name) => cl.host.open(`${ownFolder()}/${name}`, { text: true })

    async function configure() {
        const names = filesIn(ownFolder()).map(nameOf)
        if (!names.length) { cl.host.writeUserFile(`${FOLDER}/${NEW_FILE}`, TEMPLATE); return open(NEW_FILE) }
        const name = names.length === 1 ? names[0] : await cl.executeCommand("quickOpen.input", { placeholder: "Which file", options: names })
        return name === undefined ? FAILED : open(name)
    }

    // ----- a new one -----

    /** What is there to make a snippet from. */
    async function textRows(query, ctx) {
        const selected = textOf(await cl.contextValue(ctx, "wholeSelectedText"))
        const copied = await cl.contextValue(ctx, "clipboard")
        return [["selectedText", "Selected text", selected], ["copiedText", "Copied text", copied]]
            .flatMap(([id, description, text]) => typeof text === "string" && text.trim() ? [{ kind: "text", id, text, label: short(text), description, icon: { symbol: "text.quote" } }] : [])
    }

    async function add({ item }) {
        const name = (await cl.executeCommand("quickOpen.input", { placeholder: `Name of the snippet “${short(item.text)}”` }))?.trim()
        if (!name) return undefined
        if (all().has(name)) { cl.alert(`There is a snippet "${name}" already`); return FAILED }
        const names = filesIn(ownFolder()).map(nameOf)
        const file = [NEW_FILE, ...names].find((each) => names.includes(each)) ?? NEW_FILE
        // A sign that means something in a snippet is a part of this text.
        const lines = item.text.replace(/[\\$]/g, "\\$&").split(/\r?\n/)
        const { value } = jsonc.parse(cl.host.readUserFile(`${FOLDER}/${file}`) ?? "")
        // It writes the file, and refuses when there is a mistake in it.
        const isWritten = await cl.executeCommand("settingswindow.set", { key: `snippets.${file}`, value: { ...value, [name]: { body: lines.length > 1 ? lines : lines[0] } } })
        if (!isWritten) return FAILED
        cl.alert(`Added to Snippets: ${name}`)
        return undefined
    }

    const optionOf = (snippet) => ({ label: snippet.name, description: rowOf(snippet).description, value: snippet.id })
    const forFile = ({ file }) => [...around(pathOf(file)).values()].filter((snippet) => snippet.needsFile && !snippet.wrong && lib.isFor(snippet, pathOf(file))).map(optionOf)
    // One that needs a file is offered on the files of the project.
    const forProject = (folder) => [...ofProject(folder).values()].filter((snippet) => !snippet.needsFile && !snippet.wrong)
    const SNIPPET = { kind: "snippet", pick: "snippets.list", placeholder: "Which snippet", empty: "No snippets" }
    const command = (id, title, symbol, run, more = {}) => ({ id: `snippets.${id}`, title, category: "Snippets", keywords: ["paste", "template"], icon: { symbol }, when: "hasSnippets", args: { snippet: SNIPPET }, run, ...more })
    const FOR_FILE = { args: {
        file: { kind: "file", when: "hasFileSnippets", pick: "files", current: "currentFile", preferCurrent: true, placeholder: "For which file" },
        snippet: { options: forFile, placeholder: "Which snippet", empty: "No snippet for this file" },
    } }

    const FOR_PROJECT = { when: undefined, args: {
        project: { kind: "folder", when: "hasProjectSnippets", pick: "projects", placeholder: "A snippet of which project" },
        snippet: { options: ({ project }) => forProject(pathOf(project)).map(optionOf), placeholder: "Which snippet", empty: `No snippet in ${PROJECT_FOLDER} of this project` },
    } }

    // The setting is known only after every plugin has loaded. Mistakes are to be seen before the first use.
    cl.host.after?.(0, () => { if (!disposed && cl.setting("enabled") === true) all() })

    const fileOf = (name, more) => ({ title: nameOf(name), file: name, path: [], type: "object", default: {}, additionalProperties: ENTRY, ...more })
    // Read while it loads, as a change of a file loads the launcher again.
    const own = filesIn(ownFolder()).map(nameOf)
    const shown = {
        ...Object.fromEntries((own.length ? own : [NEW_FILE]).map((name) => [name, fileOf(`${FOLDER}/${name}`, { description: "Your own snippets, in VS Code's form." })])),
        ...Object.fromEntries(vscodeFiles().map((path) => [`vscode.${nameOf(path)}`, fileOf(path, { description: "Snippets of VS Code. They are changed there.", isReadOnly: true, shownWith: "snippets.includeVSCode" })])),
    }

    return {
        name: "snippets", displayName: "Snippets", version: "0.5.1",
        description: "Pastes or copies texts that you write often, with the date, the copied text or your answers filled in. They are files in the form of VS Code's snippets, and those that you have in VS Code are there too. Also shows the texts of the Spoon Snippets.",
        categories: ["Text", "Your Own Entries"],
        permissions: { "Control of Other Apps": "to paste, and to read the word before the cursor" },
        links: { "VS Code's snippets": "https://code.visualstudio.com/docs/editing/userdefinedsnippets", "Spoon Snippets": "https://github.com/treyg/hs2-spoons" },
        endedSettings: { "snippets.snippets": "each snippet is an entry in a file in snippets/ now. The command Configure Snippets makes one. Write its title as the name of the entry, ${input:Name} as ${1:Name}, and ${clipboard} as ${CLIPBOARD}" },
        configuration: {
            includeVSCode: { type: "boolean", default: true, description: "Shows the snippets that you have in VS Code too. They are read there and never changed." },
        },
        files: shown,
        commands: [
            command("insert", "Insert Snippet…", "text.quote", (args, ctx) => use(args, ctx)),
            command("copy", "Copy Snippet…", "doc.on.doc", (args, ctx) => use(args, ctx, { isCopy: true })),
            command("insertForFile", "Insert Snippet for File…", "text.quote", (args, ctx) => use(args, ctx), FOR_FILE),
            command("copyForFile", "Copy Snippet for File…", "doc.on.doc", (args, ctx) => use(args, ctx, { isCopy: true }), FOR_FILE),
            command("insertOfProject", "Insert Project Snippet…", "text.quote", (args, ctx) => use(args, ctx), FOR_PROJECT),
            command("copyOfProject", "Copy Project Snippet…", "doc.on.doc", (args, ctx) => use(args, ctx, { isCopy: true }), FOR_PROJECT),
            command("expandPrefix", "Expand Prefix", "textformat.abc", expand, { args: undefined }),
            command("add", "Add Snippet…", "plus", add, {
                when: undefined, keywords: ["new", "create"], description: "Keeps the selected or the copied text as a snippet.",
                args: { item: { kind: "text", pick: "snippets.texts", current: "wholeSelectedText", placeholder: "A snippet of which text", empty: "No text is selected or copied" } },
            }),
            command("configure", "Configure Snippets", "gearshape", configure, { args: undefined, when: undefined, keywords: ["edit", "file"] }),
        ],
        keybindings: [{ key: "cmd+enter", command: "snippets.copy", when: "viewItem == 'snippet'" }],
        sources: { "snippets.list": { mode: "list", kinds: ["snippet"], pickers: ["root"], rows }, "snippets.texts": { mode: "list", rows: textRows } },
        context: {
            hasSnippets: () => all().size > 0 || spoonTexts().length > 0,
            hasFileSnippets: { item: true, get: (ctx, item) => item?.kind === "file" && typeof item.path === "string" && forFile({ file: item }).length > 0 },
            hasProjectSnippets: { item: true, get: (ctx, item) => ["project", "folder"].includes(item?.kind) && typeof item.path === "string" && forProject(item.path).length > 0 },
        },
        dispose() { disposed = true },
    }
}
