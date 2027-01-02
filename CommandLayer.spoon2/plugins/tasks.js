/**
 * A task is a command that you write yourself. Your tasks are in the file `tasks.json`, beside `settings.json`: `Open User Tasks` makes it and opens it. The file has the form of [VS Code's](https://code.visualstudio.com/docs/debugtest/tasks), so a task from there works here.
 *
 * ```launcher
 * # Your own tasks are commands, here found by a word
 * type run my task
 * press return
 * type site
 * ```
 *
 * ```jsonc
 * {
 *   "version": "2.0.0",
 *   "tasks": [
 *     { "label": "Count Lines", "type": "shell", "command": "wc -l ${file}", "presentation": { "reveal": "never" } },
 *     { "label": "Open Ticket", "type": "open", "command": "https://example.com/browse/${0}", "match": "[A-Z]+-[0-9]+" },
 *     { "label": "Save in the Web Archive", "type": "open", "command": "https://web.archive.org/save/${url}" },
 *     { "label": "Build Site", "type": "shell", "command": "make html", "options": { "cwd": "~/Code/site" } },
 *     { "label": "Show Site", "type": "open", "command": "http://localhost:8000", "dependsOn": "Build Site" }
 *   ]
 * }
 * ```
 *
 * **Each task is a command.** "Count Lines" has the id `tasks.countLines`, so it can have a key and an alias. If you change the label, the id changes too, and a key or an alias no longer finds the task.
 *
 * **A variable says what a task is for.** It is then offered with `cmd+k` on such a row, and with `cmd+.` for what is in front. Started from the first list or a key, it takes what is in front, or asks.
 *
 * | In the task | It is for |
 * |---|---|
 * | `${file}`, `${fileBasename}`, `${fileDirname}`, `${relativeFile}` and the others of a file | a file |
 * | `${workspaceFolder}`, `${workspaceFolderBasename}` | a project or a folder |
 * | `${selectedText}` | a text |
 * | `${url}` | a link |
 *
 * - With `match`, a task is only for what fits the regular expression. `${0}` is what was found, `${1}` its first group. Without one of the variables above it is about a text.
 * - `when` is a further [condition](../configure/keys.md).
 * - `${clipboard}`, `${date}` and the other [placeholders](../configure/entries.md#placeholders) work too, and so do `${env:NAME}` and `${userHome}`. Questions are `inputs`, as in VS Code.
 *
 * **The types**
 *
 * | `type` | What `command` is |
 * |---|---|
 * | `shell` | A command line. `args` are quoted as in VS Code |
 * | `process` | A program, with `args` |
 * | `npm` | Not used. `script` names a script of `package.json`. In your own file it needs `options.cwd`. The lock file says whether npm, pnpm, yarn or bun runs it |
 * | `open` | An address or a file |
 * | `commandLayer` | The id of a command of the launcher. `args` is an object |
 *
 * `open` and `commandLayer` are additions of the launcher. VS Code does not know them, so they work in your own file only.
 *
 * **Where it runs.** A task runs in a terminal window. With `"presentation": { "reveal": "never" }` it runs in the background, and its last line is shown for a moment. With `"reveal": "silent"` a window shows all it said when it fails. `"close": true` closes the terminal at the end, and `"panel": "new"` takes a new one.
 *
 * **Several in order.** `dependsOn` runs other tasks first: all together, or one after the other with `"dependsOrder": "sequence"`. One that fails stops the rest.
 *
 * **What cannot work.** VS Code's `${lineNumber}`, `${config:…}` and `${command:…}`, the task types of its extensions, and an input that is a password. Such a task is left out. `problemMatcher`, `runOptions` and the rest of `presentation` have no effect. `Show Problems` names each of them.
 *
 * `Add to the Right-Click Menu` adds an entry to the menus of other apps, which opens the list Context, with your tasks first.
 *
 * ## In the settings window and in an editor
 *
 * The settings window shows your tasks on the page of this plugin, where you can change one or add one. What is rare has no field there, and stays in the file as it is. In an editor, `"$schema": "./tasks.schema.json"` turns on completion.
 *
 * ## Tasks of a project
 *
 * `Run Project Task…`, among the commands on a project, lists the tasks in its `.vscode/tasks.json`. The first time, it asks whether you trust the file, and again when the file has changed. Below the question is all that the task runs: its command, its variables, its shell and its folder, and those of the tasks that run before it. Yes counts for every task of the file.
 *
 * - `Run Project Task on File…` is offered on a file, when its project has tasks. It lists those with `${file}` or another variable of a file.
 * - `Run Build Task…` and `Run Test Task…` run the default task of that `group`.
 * - A task that cannot run here is grey and says why.
 *
 * ## Changelog
 *
 * - 0.2.3 (2027-01-02): The question before a project's task shows its variables, its shell and its folder too, and says that Yes counts for all tasks of the file.
 * - 0.2.2 (2027-01-02): Uses the tasks of the active profile.
 * - 0.2.1 (2027-01-02): Finds a file's project with the same code as Snippets.
 * - 0.2.0 (2027-01-02): Each own task is a command, for the file, folder, text or link that it names. Questions, `dependsOn`, `npm` and VS Code's quoting work. `options.env` is no longer ignored. The setting `actions.own` and the plugin Your Actions have ended; their entries are tasks now.
 *
 * ## For keys and plugins of your own
 *
 * - Kinds of rows: `task`.
 * - Context keys: `hasProjectTasks`.
 * - `tasks.<name>`, one for each own task, with `file`, `folder`, `text` or `link` for what it is about; `tasks.runTask` with `{ task }` (an item or its label), `tasks.runProjectTask` with `{ project, task }`, `tasks.runProjectTaskOnFile` with `{ file, task }`, `tasks.runBuildTask` and `tasks.runTestTask` with `{ project }`, `tasks.openUserTasks`, `tasks.addToRightClickMenu`.
 * - A value from an item or the screen is always a text for the shell. The answer to an input goes in as it was typed, as in VS Code.
 */

// Tasks in VS Code's form. Each of the person's own, in tasks.json, is a command: what its variables
// name is an argument, so a task with `${file}` is offered on a file. Those of a project are a list.

"use strict"

const { projectOf: findProject } = require("../lib/project.js")
const jsonc = require("../lib/jsonc.js")
const { fill, fillArgs, asker, Left } = require("../lib/fill.js")
const { slug, clausePattern } = require("../lib/slug.js")
const { page, escapeHtml } = require("../lib/html.js")
const { symbolFor } = require("./codicons.js")
const lib = require("../lib/tasks.js")

const FILE = "tasks.json"
const TEMPLATE = `// Your own tasks, in the form of VS Code's tasks.json. Each is a command of Command Layer:
// { "label", "type": "shell", "process", "npm", "open" or "commandLayer", "command", "args", "options": { "cwd", "env" } }
// With \${file}, \${workspaceFolder}, \${selectedText} or \${url} in it, a task is offered for such an item.
{
  "$schema": "./tasks.schema.json",
  "version": "2.0.0",
  "tasks": [
  ]
}
`
// The fields of an own task, for the settings window and an editor. What is rare is a text there.
const TASK = {
    type: "object", required: ["label"],
    properties: {
        label: { type: "string", description: "Its name. A new name is a new command." },
        type: { type: "string", enum: ["shell", "process", "npm", "open", "commandLayer"], enumDescriptions: ["A command line.", "A program with its args, without a shell.", "A script of package.json.", "An address or a file.", "A command of the launcher, by its id."], description: "What it runs. Without one it only runs the tasks that it depends on." },
        command: { type: "string", editPresentation: "multilineText", description: "The command line, the program, the address or the id. ${file}, ${workspaceFolder}, ${selectedText} and ${url} say for which item it is." },
        args: { type: ["array", "object"], description: "A list of texts; for a command of the launcher an object." },
        script: { type: "string", description: "For npm: the name of the script." },
        detail: { type: "string", description: "What its row says beside its name." },
        match: { type: "string", format: "regex", description: "Only for what fits this regular expression. ${0} is what was found, ${1} its first group." },
        when: { type: "string", format: "when", description: "Only while this holds." },
        options: { type: "object", properties: {
            cwd: { type: "string", title: "Folder", description: "The folder it runs in." }, env: { type: "object", title: "Variables", additionalProperties: { type: "string" }, description: "Variables for it." },
            shell: { type: ["object"], description: "Another shell, with its executable and args." },
        } },
        dependsOn: { type: ["string", "array"], items: { type: "string" }, description: "The names of the tasks that run first." },
        dependsOrder: { type: "string", enum: ["parallel", "sequence"], enumDescriptions: ["All together.", "One after the other."], description: "How those run." },
        presentation: { type: "object", properties: {
            reveal: { type: "string", enum: ["always", "silent", "never"], enumDescriptions: ["In a terminal.", "In the background, with a window when it fails.", "In the background."], description: "Where it runs." },
            close: { type: "boolean", description: "Closes the terminal at the end." }, panel: { type: "string", description: "new takes a new terminal window." },
        } },
        isBackground: { type: "boolean", description: "It does not end by itself." },
        hide: { type: "boolean", description: "It is in no list, and other tasks and keys can run it." },
        group: { type: ["string", "object"], description: "build or test." },
        icon: { type: "object", properties: { id: { type: "string", title: "Icon", description: "The name of a codicon." } } },
    },
}
const PROJECT_FILE = ".vscode/tasks.json"
const EVENT = "commandlayer-context"
// How often the launcher looks whether a terminal has reported.
const LOOK_SECONDS = 0.5
// Which program runs a script of package.json, by the lock file beside it, as VS Code finds it.
const MANAGERS = { "pnpm-lock.yaml": "pnpm", "yarn.lock": "yarn", "bun.lockb": "bun", "bun.lock": "bun" }

const SYMBOLS = { open: "link", commandLayer: "bolt" }
// What of a command line is read in one row, in the narrowest list.
const ROW_TEXT = /.{1,80}/gu
const nameOf = (path) => path.slice(path.lastIndexOf("/") + 1)
const parentOf = (path) => path.slice(0, path.lastIndexOf("/")) || "/"
const lastLine = (text) => text.split("\n").filter((line) => line.trim() !== "").pop() ?? ""
const baseOf = (variable) => /^[\w]+/.exec(variable)?.[0] ?? ""

/** Why a task does not run, for the person. */
class Refusal extends Error {}

// What an item is to a task, by what the task needs.
const ITEMS = {
    file: { spec: { kind: "file", pick: "files", current: "currentFile", preferCurrent: true, placeholder: "Which file" }, field: "path" },
    folder: { spec: { kind: ["project", "folder"], pick: "projects", current: "finderSelection", preferCurrent: true, placeholder: "Which project or folder" }, field: "path" },
    link: { spec: { kind: ["tab", "url"], pick: ["browser.tabs", "browser.bookmarks"], current: "activeTab", preferCurrent: true, placeholder: "Which page" }, field: "url" },
    text: { spec: { kind: ["text", "shellLine"], current: "wholeSelectedText", preferCurrent: true, optional: true }, field: "text" },
}

function plugin(cl) {
    let disposed = false

    // ----- running -----

    const wait = (seconds) => new Promise((resolve) => { cl.host.after(seconds, () => resolve(undefined)) })

    const projectOf = (path) => findProject(cl.host.fs, path)

    // What the variables stand for. Everything is read before the first question, which changes what is in front.
    async function valuesOf(all, { file, folder, text, url, match }, ctx, isOwn) {
        const values = new Map(Object.entries({ userHome: cl.host.home, pathSeparator: "/", "/": "/" }))
        const set = (more) => { for (const [name, value] of Object.entries(more)) if (value !== undefined) values.set(name, value) }
        const inside = folder ?? (file && projectOf(file))
        if (inside) set({ workspaceFolder: inside, workspaceRoot: inside, cwd: inside, workspaceFolderBasename: nameOf(inside), workspaceRootFolderName: nameOf(inside) })
        if (file) {
            const name = nameOf(file)
            const [, base, extension] = /^(.+?)(\.[^.]*)?$/s.exec(name) ?? [name, name, ""]
            const relative = file.startsWith(`${inside}/`) ? file.slice(inside.length + 1) : file
            set({
                file, fileBasename: name, fileBasenameNoExtension: base, fileExtname: extension ?? "", fileDirname: parentOf(file), fileDirnameBasename: nameOf(parentOf(file)),
                fileWorkspaceFolder: inside, relativeFile: relative, relativeFileDirname: relative.includes("/") ? parentOf(relative) : ".",
            })
        }
        set({ selectedText: text, url })
        if (match) set(Object.fromEntries([...[...match].map((part, index) => [String(index), part ?? ""]), ...Object.entries(match.groups ?? {})]))
        const keys = isOwn ? ["date", ...cl.getContextKeys()] : []
        const read = (key) => values.has(key) ? values.get(key) : cl.contextValue(ctx, key)
        for (const name of new Set(all.flatMap(lib.textsOf).flatMap(lib.holesIn))) {
            if (values.has(name) || name.startsWith("input:")) continue
            if (name.startsWith("env:")) {
                const value = cl.host.env(name.slice(4))
                if (value === undefined || value === null) throw new Refusal(`Hammerspoon has no variable ${name.slice(4)}. In a command line, write \${${name.slice(4)}} for the shell`)
                values.set(name, value)
            } else if (keys.includes(baseOf(name)) || values.has(baseOf(name))) values.set(name, await fill(`\${${name}}`, read))
        }
        return values
    }

    // A script of package.json as the program that runs it.
    function withProgram(entry, folder) {
        if (entry.type !== "npm") return entry
        const within = [folder, entry.folder].filter(Boolean).join("/")
        const lock = Object.keys(MANAGERS).find((name) => cl.host.fs.exists(`${within}/${name}`))
        return { ...entry, command: lock ? MANAGERS[lock] : "npm", args: ["run", entry.script, ...entry.args], cwd: within }
    }

    function folderFor(cwd, folder) {
        if (!cwd) return folder ?? cl.host.home
        return /^[/~]/.test(cwd) || !folder ? cl.host.expand(cwd) : `${folder}/${cwd}`
    }

    const isInTerminal = (entry) => !["open", "commandLayer"].includes(entry.type) && entry.reveal === "always"

    /**
     * Runs a task after those it depends on.
     * @param {any} entry
     * @param {{ byLabel: Map<string, any>, values: Map<string, string>, folder?: string, ctx: any }} how
     */
    async function runAll(entry, { byLabel, values, folder, ctx }) {
        /** @type {Map<string, Promise<boolean>>} Each runs once, whoever waits for it */
        const started = new Map()
        const others = (each) => each.dependsOn.map((label) => byLabel.get(label))
        // Several that do not run in sequence are one step, which starts them together.
        const stepsOf = (each) => [
            ...(each.isSequence || each.dependsOn.length < 2 ? others(each).flatMap(stepsOf) : [others(each)]),
            ...(lib.hasWork(each) ? [each] : []),
        ]
        const prepared = (each) => {
            const made = withProgram(each, folder ?? (each.type === "npm" ? cl.host.expand(lib.filledPlain(each.cwd ?? "", values)) : undefined))
            const run = lib.work(made, values)
            return { label: each.label, run, folder: folderFor(run.cwd, folder) }
        }

        async function inTerminal(group, isLast) {
            const steps = group.map(prepared)
            const last = group.at(-1)
            const title = `Task: ${last.label}`
            const how = { ...(last.close ? { keepOpen: false } : {}), ...(group.some((each) => each.isNewWindow) ? { newWindow: true } : {}) }
            if (isLast && steps.length === 1) {
                const [{ run, folder: target }] = steps
                const isPlain = !run.shell && !Object.keys(run.env).length
                return (await cl.executeCommand("terminal.run", { cmd: isPlain ? run.cmd : lib.programOf(run), target, title, ...how }))?.code ? false : true
            }
            const place = isLast ? "" : (await cl.exec("/usr/bin/mktemp", ["-d", "-t", "commandlayer-task"])).stdout.trim()
            if (!isLast && !place) throw new Refusal("there is no temporary folder")
            const report = `${place}/code`
            const begun = await cl.executeCommand("terminal.run", { cmd: ["/bin/zsh", "-lc", lib.scriptOf(steps, isLast ? undefined : report)], target: steps[0].folder, title, ...how })
            if (begun?.code) return false
            if (isLast) return true
            // A terminal does not say when a program has ended, so the program writes it down.
            let code = null
            while (!disposed && !code) {
                await wait(LOOK_SECONDS)
                code = cl.host.fs.read(report)?.trim()
            }
            if (disposed) return false
            await cl.exec("/bin/rm", ["-r", place])
            return code === "0"
        }

        async function inBackground(each) {
            const { run, folder: cwd } = prepared(each)
            const argv = Array.isArray(run.cmd) ? run.cmd : [run.shell?.executable ?? "/bin/zsh", ...(run.shell?.args ?? ["-lc"]), run.cmd]
            const result = await cl.exec(argv[0], argv.slice(1), { cwd, env: run.env })
            if (result.code === 0) {
                const said = lastLine(result.stdout)
                if (said) cl.alert(`${each.label}: ${said}`)
                return true
            }
            cl.alert(`Failed: ${each.label}`)
            cl.log("error", `${each.label}: ${result.stderr}`)
            if (each.reveal === "silent") await cl.executeCommand("webview.open", { html: page(`<pre>${escapeHtml(`${result.stdout}${result.stderr}`.trim() || "It said nothing.")}</pre>`), title: each.label })
            return false
        }

        async function inLauncher({ label, type, command, args }) {
            const read = (key) => values.has(key) ? values.get(key) : cl.contextValue(ctx, key)
            const plain = (value) => lib.mapTexts(value, (text) => text.replace(/\$\{(env:[^}]*|\/)\}/g, (hole, name) => values.get(name) ?? hole))
            if (type === "commandLayer") {
                const step = { command, args: await fillArgs(command, plain(args), Object.fromEntries(values), read) }
                return !(await cl.executeCommand("runCommands", { commands: [step] }))?.code
            }
            // In an address each value is one part of it; a path or an address alone is taken as it is.
            const target = plain(command).trim()
            const isAlone = /^\$\{[^{}]*\}$/.test(target)
            const result = await cl.executeCommand("system.open", { target: await fill(target, read, isAlone || !/^[a-z][a-z\d+.-]*:/i.test(target) ? String : encodeURIComponent), title: label })
            return !result?.code
        }

        async function runSteps(steps, isLast) {
            for (let i = 0; i < steps.length; i++) {
                const step = steps[i]
                if (Array.isArray(step)) {
                    const done = await Promise.all(step.map((each) => runSteps(stepsOf(each), isLast && i === steps.length - 1)))
                    if (done.includes(false)) return false
                    continue
                }
                let ends = started.get(step.label)
                if (!ends) {
                    const group = [step]
                    // Those that follow each other in a terminal share its window.
                    while (isInTerminal(step) && i + 1 < steps.length && !Array.isArray(steps[i + 1]) && isInTerminal(steps[i + 1]) && !started.has(steps[i + 1].label)) {
                        const next = steps[++i]
                        if (!group.includes(next)) group.push(next)
                    }
                    ends = isInTerminal(step) ? inTerminal(group, isLast && i === steps.length - 1)
                        : ["open", "commandLayer"].includes(step.type) ? inLauncher(step) : inBackground(step)
                    for (const each of group) started.set(each.label, ends)
                    const ok = await ends
                    if (!ok && (group.length > 1 || entry !== step) && !disposed) cl.alert(`"${entry.label}" did not run to its end`)
                    if (!ok) return false
                } else if (!await ends) return false
            }
            return true
        }
        return runSteps(stepsOf(entry), true)
    }

    /** Runs a task with what it needs, and says why when it cannot. Gives a code when it fails, so that what follows stops. */
    async function start(entry, { byLabel, inputs, given, ctx, folder, isOwn }) {
        const { all } = lib.withDependencies(entry, byLabel)
        const needs = lib.needsOf(all)
        try {
            const text = given.text ?? (needs.text && !isOwn ? await cl.contextValue(ctx, "wholeSelectedText") : undefined)
            const found = { folder, file: given.file?.path ?? given.file, text: text?.text ?? text, url: given.link?.url ?? given.link }
            for (const key of ["file", "folder"]) if (typeof found[key] === "string") found[key] = cl.host.expand(found[key])
            if (needs.text && typeof found.text !== "string") throw new Refusal("no text is selected")
            const subject = found.file ?? found.url ?? found.text ?? found.folder
            const match = entry.match === undefined ? undefined : new RegExp(entry.match, "u").exec(subject ?? "")
            if (match === null) throw new Refusal(`it is only for what fits ${entry.match}`)
            const values = await valuesOf(all, { ...found, match }, ctx, isOwn)
            const answers = needs.inputs.length ? await asker(cl, entry.label)(lib.questionsFor(needs.inputs, inputs)) : {}
            if (!answers) return { code: 1 }
            const filled = new Map([...byLabel].map(([label, each]) => [label, lib.answered(each, answers)]))
            return await runAll(filled.get(entry.label), { byLabel: filled, values, folder, ctx }) ? undefined : { code: 1 }
        } catch (error) {
            if (error instanceof Left) return { code: 1 }
            cl.alert(`"${entry.label}" did not run: ${error.message}`)
            return { code: 1 }
        }
    }

    // ----- the person's own -----

    function readOwn() {
        const { value, error } = jsonc.parse(cl.host.readUserFile?.(FILE) ?? "")
        if (error) { cl.problem(`${FILE}, ${error}`); return { tasks: [], inputs: [] } }
        const { tasks, inputs, mistakes } = lib.readTasks(value, { isOwn: true })
        for (const mistake of mistakes) cl.problem(`${FILE}${/^the field/.test(mistake) ? ":" : ""} ${mistake}`)
        for (const [index, { label, type, cwd, wrong, unused }] of tasks.entries()) {
            const place = `${FILE}: task ${index + 1}${label ? ` "${label}"` : ""}`
            const without = type === "npm" && !wrong && !cwd ? "needs options.cwd, the folder of its package.json" : wrong
            tasks[index].wrong = without
            if (without) cl.problem(`${place} ${without}, so it was left out`)
            else if (unused.length) cl.problem(`${place}: ${unused.join(", ")} ${unused.length > 1 ? "have" : "has"} no effect here`)
        }
        return { tasks: tasks.filter((entry) => !entry.wrong), inputs }
    }
    const own = readOwn()
    const ownByLabel = new Map(own.tasks.map((entry) => [entry.label, entry]))

    function commandOf(entry, id) {
        const needs = lib.needsOf(lib.withDependencies(entry, ownByLabel).all)
        const names = Object.keys(ITEMS).filter((name) => needs[name] && !(name === "folder" && needs.file))
        const args = Object.fromEntries(names.map((name, index) => {
            const { spec, field } = ITEMS[name]
            return [name, index === 0 && entry.match !== undefined ? { ...spec, when: `${field} =~ /${clausePattern(entry.match)}/u` } : spec]
        }))
        return {
            id, ...(entry.isHidden ? {} : { title: entry.label }), first: true, keywords: ["task"], when: entry.when, args,
            icon: { symbol: (entry.icon && symbolFor(entry.icon)) ?? SYMBOLS[entry.type] ?? "play" },
            run: (given, ctx) => start(entry, { byLabel: ownByLabel, inputs: own.inputs, given, ctx, isOwn: true, folder: given.folder ? cl.host.expand(given.folder.path ?? given.folder) : undefined }),
        }
    }

    const lineOf = (entry) => entry.detail ?? (entry.type === "npm" ? `npm run ${entry.script}` : entry.type === undefined ? entry.dependsOn.join(", ")
        : [entry.command, ...(Array.isArray(entry.args) ? entry.args.map((arg) => arg.value ?? arg) : [])].join(" "))

    // ----- the tasks of a project -----

    const pathOf = (project) => typeof project === "string" ? cl.host.expand(project) : project?.path
    const textOf = (folder) => cl.host.fs.read(`${folder}/${PROJECT_FILE}`)

    function projectFile(folder) {
        const { value, error } = jsonc.parse(textOf(folder) ?? "")
        const { tasks, inputs } = error ? { tasks: [], inputs: [] } : lib.readTasks(value, { isOwn: false })
        return { tasks: tasks.filter((entry) => entry.label), inputs, byLabel: new Map([...tasks].reverse().map((entry) => [entry.label, entry])) }
    }

    const needsFile = (entry, byLabel) => !entry.wrong && lib.needsOf(lib.withDependencies(entry, byLabel).all).file

    const projectValues = (folder) => new Map(Object.entries({ workspaceFolder: folder, workspaceFolderBasename: nameOf(folder), cwd: folder, userHome: cl.host.home }))

    function projectRows(folder, isShown = (/** @type {any} */ _entry, /** @type {any} */ _byLabel) => true) {
        const { tasks, byLabel } = projectFile(folder)
        const values = projectValues(folder)
        return tasks.filter((entry) => !entry.isHidden && isShown(entry, byLabel)).map((entry) => {
            const line = lib.filledPlain(lineOf(entry).replace(/\$\{input:[^}]*\}/g, "…"), values)
            return {
                label: entry.label, value: entry.label, enabled: !entry.wrong, icon: { symbol: (entry.icon && symbolFor(entry.icon)) ?? "play" }, key: `task:${folder}:${entry.label}`,
                description: entry.wrong ? `It ${entry.wrong}` : [line, entry.unused.length && `without ${entry.unused.join(", ")}`].filter(Boolean).join(" · "),
            }
        })
    }

    // All that decides what a task runs, as rows that cannot be picked: a field shows only the begin of a
    // long question, and the file comes from someone else.
    function whatItRuns(entry, byLabel, folder) {
        const values = projectValues(folder)
        const row = (text, description) => {
            const line = lib.filledPlain(text, values).replace(/\r?\n/g, " ⏎ ").replace(/[\p{C}\p{Zl}\p{Zp}]/gu, "�").replace(/\s{2,}/gu, " ").trim()
            return (line.match(ROW_TEXT) ?? []).map((label, index) => ({ label, description: index ? `${description}, continued` : description, enabled: false }))
        }
        return lib.withDependencies(entry, byLabel).all.filter(lib.hasWork).flatMap((each) => [
            ...row(lineOf({ ...each, detail: undefined }), each.label),
            ...Object.entries(each.env ?? {}).flatMap(([name, value]) => row(`${name}=${value}`, `${each.label}, a variable`)),
            ...(each.shell ? row([each.shell.executable, ...(each.shell.args ?? [])].join(" "), `${each.label}, the shell`) : []),
            ...[each.cwd, each.folder].filter(Boolean).flatMap((path) => row(path, `${each.label}, the folder`)),
        ])
    }

    /** Whether the person trusts the file, as it is now. */
    async function isTrusted(folder, entry, { tasks, byLabel }) {
        const text = textOf(folder)
        if (cl.host.trust.has(folder, text)) return true
        const answer = await cl.executeCommand("quickOpen.input", {
            placeholder: `Trust ${tasks.length === 1 ? "the task" : `all ${tasks.length} tasks`} of ${nameOf(folder)}? This one runs what is listed below`,
            options: [
                { label: "Yes", value: true, description: "Runs it, and from now on any task of this file until the file changes" }, { label: "No", value: false },
                ...whatItRuns(entry, byLabel, folder).map((row, index) => ({ ...row, key: `runs:${index}` })),
            ],
        })
        if (answer !== true) return false
        // The yes was for the file as it was.
        if (textOf(folder) !== text) { cl.alert(`${PROJECT_FILE} has just changed. Run the task again`); return false }
        cl.host.trust.add(folder, text)
        return true
    }

    async function runProjectTask(/** @type {{ folder: string, label: string, file?: string }} */ { folder, label, file }, ctx) {
        const found = projectFile(folder)
        const { inputs, byLabel } = found
        const entry = byLabel.get(label)
        if (!entry) { cl.alert(`There is no task "${label}" in ${PROJECT_FILE}`); return { code: 1 } }
        if (entry.wrong) { cl.alert(`"${label}" ${entry.wrong}`); return { code: 1 } }
        if (!await isTrusted(folder, entry, found)) return { code: 1 }
        if (!file && needsFile(entry, byLabel)) return cl.executeCommand("tasks.runProjectTaskOnFile", { task: label, project: folder })
        return start(entry, { byLabel, inputs, given: { file }, ctx, folder, isOwn: false })
    }

    // VS Code's build or test task of a project: the default one, or the only one, or the one that is picked.
    const groupCommand = (id, title, group) => ({
        id, title, category: "Tasks", icon: { symbol: group === "build" ? "hammer" : "checkmark.circle" }, args: { project: PROJECT },
        run: async ({ project }) => {
            const folder = pathOf(project)
            const all = projectFile(folder).tasks.filter((entry) => entry.group === group && !entry.wrong)
            const chosen = all.find((entry) => entry.isDefault) ?? (all.length === 1 ? all[0] : undefined)
            if (!all.length) { cl.alert(`No ${group} task in ${PROJECT_FILE}`); return { code: 1 } }
            const label = chosen?.label ?? await cl.executeCommand("quickOpen.input", { placeholder: `Which ${group} task`, options: all.map((entry) => entry.label) })
            return label === undefined ? { code: 1 } : cl.executeCommand("tasks.runProjectTask", { project, task: label })
        },
    })
    const PROJECT = { kind: ["project", "folder"], pick: "projects", placeholder: "A task of which project" }

    const openOwn = () => {
        if (cl.host.readUserFile(FILE) === null) cl.host.writeUserFile(FILE, TEMPLATE)
        return cl.host.open(cl.host.userPath(FILE), { text: true })
    }

    const fixed = [
        {
            id: "tasks.runTask", title: "Run My Task…", category: "Tasks", icon: { symbol: "play" },
            args: { task: { kind: "task", pick: "tasks", placeholder: "Which task", empty: `No tasks in ${FILE}` } },
            // A keybinding names a task by its label, as in VS Code.
            run: ({ task }) => {
                const label = typeof task === "string" ? task : task?.id
                const id = ids.get(label)
                if (!id) { cl.alert(`There is no task "${label}"`); return { code: 1 } }
                return cl.executeCommand(id)
            },
        },
        {
            id: "tasks.runProjectTask", title: "Run Project Task…", category: "Tasks", icon: { symbol: "play" },
            args: { project: PROJECT, task: { options: ({ project }) => projectRows(pathOf(project)), placeholder: "Which task", empty: `No tasks in ${PROJECT_FILE}` } },
            run: ({ project, task }, ctx) => runProjectTask({ folder: pathOf(project), label: task }, ctx),
        },
        {
            id: "tasks.runProjectTaskOnFile", title: "Run Project Task on File…", category: "Tasks", icon: { symbol: "play" },
            args: {
                file: { ...ITEMS.file.spec, when: "hasProjectTasks" },
                task: { options: ({ file, project }) => projectRows(project ?? projectOf(pathOf(file)), needsFile), placeholder: "Which task", empty: `No task for a file in ${PROJECT_FILE}` },
            },
            run: ({ file, project, task }, ctx) => runProjectTask({ folder: project ?? projectOf(pathOf(file)), label: task, file: pathOf(file) }, ctx),
        },
        groupCommand("tasks.runBuildTask", "Run Build Task…", "build"),
        groupCommand("tasks.runTestTask", "Run Test Task…", "test"),
        { id: "tasks.openUserTasks", title: "Open User Tasks", category: "Tasks", icon: { symbol: "gearshape" }, run: openOwn },
        {
            id: "tasks.addToRightClickMenu", title: "Add to the Right-Click Menu", category: "Tasks", icon: { symbol: "plus" },
            confirm: "Add “Command Layer…” to the right-click menu for text and files? It makes two Quick Actions in ~/Library/Services.",
            run: () => {
                const problem = cl.host.quickActions.add(EVENT)
                cl.alert(problem ?? "Added. It can take a moment to appear in an app's right-click menu, under Services")
            },
        },
    ]

    /** @type {Map<string, string>} The id of each own task, by its label */
    const ids = new Map()
    const taken = new Map(fixed.map(({ id }) => [id, "a command of the launcher"]))
    const commands = own.tasks.flatMap((entry) => {
        const id = `tasks.${slug(entry.label)}`
        if (id === "tasks." || taken.has(id)) { cl.problem(`${FILE}: "${entry.label}" ${id === "tasks." ? "needs a letter or a digit" : `would be ${id}, as ${taken.get(id)}`}, so it was left out`); return [] }
        taken.set(id, `"${entry.label}"`)
        ids.set(entry.label, id)
        return [commandOf(entry, id)]
    })

    // A right-click entry opens this address. It carries nothing and only shows the Context list, so
    // a page that opened it could do no more than that.
    cl.host.after?.(0, () => {
        if (disposed || cl.setting("enabled") !== true) return
        cl.host.urlEvents?.bind(EVENT, () => { if (!disposed) cl.executeCommand("quickOpen", { query: "context " }) })
        const known = new Set(cl.getCommands().map(({ id }) => id))
        for (const { label, type, command } of own.tasks) if (type === "commandLayer" && !known.has(command)) cl.problem(`${FILE}: "${label}": there is no command "${command}"`)
    })

    return {
        name: "tasks", displayName: "Tasks", version: "0.2.3",
        description: "Adds commands of your own, written in tasks.json in VS Code's form, also for a file, a folder, a text or a link. The right-click menu of other apps can offer them through a Quick Action. Also runs the tasks of a project, and asks before it runs a file that is new or has changed.",
        categories: ["Your Own Entries", "Developer Tools"],
        endedSettings: { "actions.own": "each action is a task in tasks.json now. Write its title as label, and cmd as a command of the type shell" },
        links: { "VS Code's form": "https://code.visualstudio.com/docs/debugtest/tasks", "Quick Action": "https://support.apple.com/guide/mac-help/perform-quick-actions-in-the-finder-on-mac-mchl97ff9142/mac" },
        files: { tasks: { title: "My Tasks", file: FILE, path: ["tasks"], schema: "tasks.schema.json", type: "array", default: [], items: TASK, description: "Each one is a command of the launcher, in VS Code's form." } },
        commands: [...fixed, ...commands],
        sources: {
            tasks: {
                mode: "list", kinds: ["task"],
                rows: () => own.tasks.filter((entry) => !entry.isHidden && ids.has(entry.label)).map((entry) => ({
                    kind: "task", id: entry.label, label: entry.label, description: lineOf(entry), icon: { symbol: (entry.icon && symbolFor(entry.icon)) ?? SYMBOLS[entry.type] ?? "play" }, command: ids.get(entry.label),
                })),
            },
        },
        context: {
            hasProjectTasks: { item: true, get: (ctx, item) => item?.kind === "file" && typeof item.path === "string" && cl.host.fs.exists(`${projectOf(item.path)}/${PROJECT_FILE}`) },
        },
        dispose() {
            disposed = true
            cl.host.urlEvents?.unbind(EVENT)
        },
    }
}

module.exports = plugin
