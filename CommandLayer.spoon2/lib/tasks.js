// A tasks.json in VS Code's form: what each task says, why one cannot run here, which fields have
// no effect, and the command line of a task with VS Code's quoting. Nothing is run here.

"use strict"

const { shellQuote, fillPlaces } = require("./fill.js")

const isText = (value) => typeof value === "string" && value.trim() !== ""
const isObject = (value) => typeof value === "object" && value !== null && !Array.isArray(value)
const isTexts = (value) => Array.isArray(value) && value.every((each) => typeof each === "string")

// What a field has no effect as, unless it says what is so anyway.
const ANYWAY = {
    presentation: { echo: true, focus: false, panel: "shared", showReuseMessage: true, clear: false, revealProblems: "never", preserveTerminalName: false },
    task: { promptOnClose: false, inAgents: false },
}
const TAKEN = {
    file: ["version", "tasks", "inputs", "options", "presentation", "osx", "windows", "linux", "$schema"],
    task: ["label", "type", "command", "args", "script", "path", "options", "dependsOn", "dependsOrder", "isBackground", "osx", "windows", "linux", "presentation", "detail", "hide", "icon", "group"],
    own: ["match", "when"],
    options: ["cwd", "env", "shell"],
    presentation: ["reveal", "close"],
}
const NO_EFFECT = { task: ["problemMatcher", "runOptions", "promptOnClose", "inAgents"], presentation: [...Object.keys(ANYWAY.presentation), "group"] }

const TYPES = ["shell", "process", "npm"]
const OWN_TYPES = ["commandLayer", "open"]

const FILE = ["file", "relativeFile", "relativeFileDirname", "fileBasename", "fileBasenameNoExtension", "fileExtname", "fileDirname", "fileDirnameBasename", "fileWorkspaceFolder"]
const FOLDER = ["workspaceFolder", "workspaceFolderBasename", "workspaceRoot", "workspaceRootFolderName", "cwd"]
// Only an editor knows these.
const EDITOR = /^(?:lineNumber|columnNumber|execPath|defaultBuildTask|(?:config|command):.*|(?:file|relative|workspace)\w*:.*)$/

const HOLE = /\$\{([^{}$]*)\}/g
const holesIn = (text) => [...text.matchAll(HOLE)].map((found) => found[1])

/** Changes every text in a value. */
function mapTexts(value, change) {
    if (typeof value === "string") return change(value)
    if (Array.isArray(value)) return value.map((each) => mapTexts(each, change))
    return isObject(value) ? Object.fromEntries(Object.entries(value).map(([key, each]) => [key, mapTexts(each, change)])) : value
}

// The texts of a task in which VS Code fills variables.
function textsOf({ command, args, cwd, env, shell, folder }) {
    const texts = []
    mapTexts([command, args, cwd, env, shell, folder], (text) => { texts.push(text); return text })
    return texts
}

// ----- reading -----

// A system's own fields take the place of the general ones; options and presentation one by one.
function merged(...parts) {
    const all = parts.filter(isObject)
    const together = (key) => Object.assign({}, ...all.map((part) => part[key]).filter(isObject))
    const env = Object.assign({}, ...all.map((part) => part.options?.env).filter(isObject))
    const options = { ...together("options"), ...(Object.keys(env).length ? { env } : {}) }
    return { ...Object.assign({}, ...all), options, presentation: together("presentation") }
}

function mistakeIn(task, { isOwn }) {
    const { type, command, args, options, presentation, dependsOn, dependsOrder } = task
    const known = [...TAKEN.task, ...NO_EFFECT.task, ...(isOwn ? TAKEN.own : [])]
    const strange = Object.keys(task).find((field) => !known.includes(field))
    if (strange) return TAKEN.own.includes(strange) ? `has the field "${strange}", which only your own tasks can have` : `has the field "${strange}", which is not known here`
    const inOptions = Object.keys(options).find((field) => !TAKEN.options.includes(field))
    if (inOptions) return `has the field "options.${inOptions}", which is not known here`
    const inPresentation = Object.keys(presentation).find((field) => !TAKEN.presentation.includes(field) && !NO_EFFECT.presentation.includes(field))
    if (inPresentation) return `has the field "presentation.${inPresentation}", which is not known here`
    if (!isText(task.label)) return "has no label"
    if (type !== undefined && !TYPES.includes(type)) {
        const meant = [...TYPES, ...(isOwn ? OWN_TYPES : [])].find((each) => each.toLowerCase() === String(type).toLowerCase())
        if (meant && meant !== type) return `has the type ${JSON.stringify(type)}, which is written "${meant}"`
        if (!OWN_TYPES.includes(type)) return `has the type ${JSON.stringify(type)}, which only VS Code runs`
        if (!isOwn) return `has the type "${type}", which only your own tasks can have`
    }
    if (type === "npm" ? !isText(task.script) : type !== undefined && dependsOn === undefined && !isText(command)) return type === "npm" ? "has no script" : "has no command"
    if (type === undefined && command !== undefined) return "has a command and no type"
    if (type === undefined && dependsOn === undefined) return "has no type"
    if (command !== undefined && !isText(command)) return "has a command that is not a text"
    if (type === "commandLayer" ? args !== undefined && !isObject(args) : args !== undefined && !(Array.isArray(args) && args.every((arg) => typeof arg === "string" || isText(arg?.value) || arg?.value === ""))) return type === "commandLayer" ? "has args that are no object" : "has args that are not a list of texts"
    const quoting = type === "commandLayer" ? undefined : (args ?? []).map((arg) => arg?.quoting).find((how) => how !== undefined && !["escape", "strong", "weak"].includes(how))
    if (quoting !== undefined) return `has the quoting ${JSON.stringify(quoting)}; there are escape, strong and weak`
    if (options.cwd !== undefined && !isText(options.cwd)) return "has an options.cwd that is not a text"
    if (options.env !== undefined && !(isObject(options.env) && Object.values(options.env).every((value) => typeof value === "string"))) return "has a value in options.env that is not a text"
    if (options.env && Object.keys(options.env).some((name) => !/^[A-Za-z_]\w*$/.test(name))) return "has a name in options.env that is none for a variable"
    if (options.shell !== undefined && !(isText(options.shell?.executable) && (options.shell.args === undefined || isTexts(options.shell.args)))) return "has an options.shell without an executable, or with args that are not texts"
    if (presentation.reveal !== undefined && !["always", "silent", "never"].includes(presentation.reveal)) return `has the presentation.reveal ${JSON.stringify(presentation.reveal)}; there are always, silent and never`
    if (dependsOn !== undefined && ![dependsOn].flat().every(isText)) return "depends on a task of an extension, which only VS Code runs"
    if (dependsOrder !== undefined && !["parallel", "sequence"].includes(dependsOrder)) return `has the dependsOrder ${JSON.stringify(dependsOrder)}; there are parallel and sequence`
    if (task.match !== undefined) {
        try { new RegExp(task.match, "u") } catch { return "has a match that is no regular expression" }
    }
    if (task.when !== undefined && !isText(task.when)) return "has a when that is not a text"
    return null
}

const isNothing = (value) => value === undefined || value === null || (Array.isArray(value) && !value.length)

function withoutEffect(task) {
    const { presentation } = task
    return [
        ...NO_EFFECT.task.filter((field) => !isNothing(task[field]) && task[field] !== ANYWAY.task[field]),
        ...NO_EFFECT.presentation.filter((field) => presentation[field] !== undefined && presentation[field] !== ANYWAY.presentation[field] && !(field === "panel" && presentation.panel === "new")).map((field) => `presentation.${field}`),
        ...(task.icon?.color ? ["icon.color"] : []),
    ]
}

/** What the tasks that a task runs first need to be checked and run: each once, in order, the task last. */
function withDependencies(entry, byLabel) {
    const found = []
    const open = []
    /** @returns {string | null} What is wrong */
    function visit(each) {
        if (found.includes(each)) return null
        if (open.includes(each)) return `waits for itself through "${each.label}"`
        open.push(each)
        for (const label of each.dependsOn) {
            const other = byLabel.get(label)
            if (!other) return `depends on "${label}", which is not there`
            if (other.wrong) return `depends on "${label}", which ${other.wrong}`
            const wrong = visit(other)
            if (wrong) return wrong
        }
        open.pop()
        found.push(each)
        return null
    }
    const wrong = visit(entry)
    return { all: found, wrong }
}

const hasWork = ({ type }) => type !== undefined

/** What a task runs in one line, as it is written. */
const lineOf = ({ type, command, script, args, dependsOn }) => type === "npm" ? `npm run ${script}` : type === undefined ? dependsOn.join(", ")
    : [command, ...(Array.isArray(args) ? args.map((arg) => arg.value ?? arg) : [])].join(" ")

/** All that decides what a task runs. Each can turn an innocent command into another one. */
const factsOf = (entry) => !hasWork(entry) ? [] : [
    { text: lineOf(entry), about: entry.label },
    ...Object.entries(entry.env ?? {}).map(([name, value]) => ({ text: `${name}=${value}`, about: `${entry.label}, a variable` })),
    ...(entry.shell ? [{ text: [entry.shell.executable, ...(entry.shell.args ?? [])].join(" "), about: `${entry.label}, the shell` }] : []),
    ...[entry.cwd, entry.folder].filter(Boolean).map((text) => ({ text, about: `${entry.label}, the folder` })),
]

// A task that does not end may only be one that nothing waits for.
function waitsForEver(entry, byLabel, isLast = true) {
    if (entry.isBackground && !isLast) return entry.label
    const others = entry.dependsOn
    for (const [index, label] of others.entries()) {
        const lasts = isLast && !hasWork(entry) && (!entry.isSequence || index === others.length - 1)
        const found = waitsForEver(byLabel.get(label), byLabel, lasts)
        if (found) return found
    }
    return null
}

/**
 * Reads the value of a tasks.json.
 * @param {any} value
 * @param {{ isOwn: boolean }} how `isOwn` for the person's own file, which can hold more
 * @returns {{ tasks: any[], inputs: any[], mistakes: string[] }} Each task with `wrong`, why it cannot
 *   run or null, and `unused`, its fields without effect; `mistakes` are about the file
 */
function readTasks(value, { isOwn }) {
    if (value === undefined || value === null) return { tasks: [], inputs: [], mistakes: [] }
    if (!isObject(value)) return { tasks: [], inputs: [], mistakes: ["is no object"] }
    if (!Array.isArray(value.tasks)) return { tasks: [], inputs: [], mistakes: ["has no list of tasks"] }
    const mistakes = Object.keys(value).filter((field) => !TAKEN.file.includes(field) && !isNothing(value[field])).map((field) => `the field "${field}" has no effect here`)
    const inputs = Array.isArray(value.inputs) ? value.inputs.filter(isObject) : []
    const general = { options: value.options, presentation: value.presentation }
    const byLabel = new Map()
    const tasks = value.tasks.map((given) => {
        if (!isObject(given)) return { label: "", wrong: "is not an object", unused: [], dependsOn: [] }
        const { osx, ...rest } = given
        const task = merged(general, isObject(value.osx) ? { options: value.osx.options, presentation: value.osx.presentation } : {}, rest, osx)
        // VS Code names a script without a label itself.
        if (task.type === "npm" && task.label === undefined && isText(task.script)) task.label = `npm: ${task.script}${isText(task.path) ? ` - ${task.path}` : ""}`
        const { label, type, command, script, args, options, presentation } = task
        const entry = {
            label: isText(label) ? label : "", type, command, script, args: args ?? (type === "commandLayer" ? {} : []), folder: task.path,
            cwd: options.cwd, env: options.env, shell: options.shell,
            reveal: presentation.reveal ?? "always", close: presentation.close === true, isNewWindow: presentation.panel === "new",
            isBackground: task.isBackground === true, isSequence: task.dependsOrder === "sequence", dependsOn: task.dependsOn === undefined ? [] : [task.dependsOn].flat(),
            detail: isText(task.detail) ? task.detail : undefined, icon: task.icon?.id, isHidden: task.hide === true,
            group: isText(task.group) ? task.group : task.group?.kind, isDefault: Boolean(task.group?.isDefault), match: task.match, when: task.when,
            wrong: mistakeIn(task, { isOwn }) ?? (byLabel.has(label) ? "has the label of an earlier task" : null), unused: withoutEffect(task),
        }
        entry.wrong ??= wrongVariable(entry, inputs, isOwn)
        if (!byLabel.has(label)) byLabel.set(label, entry)
        return entry
    })
    const wrongs = tasks.map((entry) => {
        if (entry.wrong) return null
        const { wrong } = withDependencies(entry, byLabel)
        if (wrong) return wrong
        const endless = waitsForEver(entry, byLabel)
        return endless ? `waits for "${endless}", which has isBackground and does not end` : null
    })
    wrongs.forEach((wrong, index) => { tasks[index].wrong ??= wrong })
    return { tasks, inputs, mistakes }
}

// Why an input cannot ask with a command. What is in a project's file came from elsewhere, and runs no command.
function wrongCommand({ command, args }, isOwn) {
    if (!isOwn) return "with a command, which only your own tasks can do"
    if (!isText(command)) return "with a command that it does not name"
    if (args !== undefined && !isObject(args)) return "with a command whose args are no object"
    return command === "quickOpen" && !isText(args?.picker) ? "with a list that it does not name. Write its name as picker in args" : null
}

function wrongVariable(entry, inputs, isOwn) {
    for (const name of textsOf(entry).flatMap(holesIn)) {
        if (name.startsWith("pick:")) return `uses \${${name}}, which does not work in tasks. Use an input of the type pickString`
        if (EDITOR.test(name)) return `uses \${${name}}, which only an editor knows`
        const [, id] = /^input:(.*)$/.exec(name) ?? []
        if (id === undefined) continue
        const input = inputs.find((each) => each.id === id)
        if (!input) return `asks for "${id}", which is not among the inputs`
        if (input.type === "command") {
            const wrong = wrongCommand(input, isOwn)
            if (wrong) return `asks for "${id}" ${wrong}`
            continue
        }
        if (input.type === "promptString" ? input.password === true : input.type !== "pickString" || !Array.isArray(input.options)) return `asks for "${id}", ${input.password ? "a password, which would be seen in the terminal" : "which only VS Code can ask"}`
    }
    return null
}

/**
 * What a task and those it runs first need.
 * @param {any[]} all
 * @returns {{ file: boolean, folder: boolean, text: boolean, link: boolean, inputs: string[] }}
 */
function needsOf(all) {
    const names = all.flatMap(textsOf).flatMap(holesIn)
    const has = (...wanted) => names.some((name) => wanted.includes(name))
    const needs = { file: has(...FILE), folder: has(...FOLDER), text: has("selectedText"), link: has("url") }
    return {
        ...needs, text: needs.text || (all.some(({ match }) => match !== undefined) && !needs.file && !needs.folder && !needs.link),
        inputs: [...new Set(names.flatMap((name) => /^input:(.*)$/.exec(name)?.[1] ?? []))],
    }
}

/** The questions for inputs, as `asker` of `lib/fill.js` takes them. */
const questionsFor = (ids, inputs) => ids.map((id) => {
    const { type, description, options, default: suggested } = inputs.find((each) => each.id === id)
    const question = { name: id, placeholder: description ?? id }
    if (type !== "pickString") return { ...question, ...(isText(suggested) ? { value: suggested } : {}) }
    const choices = options.map((option) => isObject(option) ? { label: String(option.label ?? option.value), value: option.value } : { label: String(option), value: option })
    // The suggested one is first.
    return { ...question, options: choices.sort((a, b) => Number(b.value === suggested) - Number(a.value === suggested)) }
})

// ----- filling -----

// An answer is text of the person's own and goes in as it is, as in VS Code. This sign keeps what
// looks like a variable in it from being one.
const MARK = "\uE000"
const unmarked = (text) => text.replaceAll(MARK, "")

/**
 * A task with the answers to its inputs in it.
 * @param {any} entry
 * @param {Record<string, any>} answers What was typed or chosen from the task's own options
 * @param {Map<string, string>} variables The variable that holds the answer, for an input that a command asked.
 *   Such an answer can come from the web, so it is quoted as the value of any variable is
 */
function answered(entry, answers, variables) {
    const change = (text) => text.replace(/\$\{input:([^{}$]*)\}/g, (hole, id) => variables.has(id) ? `\${${variables.get(id)}}` : String(answers[id] ?? "").replaceAll("${", `$${MARK}{`))
    const { command, args, cwd, env, shell, folder } = entry
    return { ...entry, command: mapTexts(command, change), args: mapTexts(args, change), cwd: mapTexts(cwd, change), env: mapTexts(env, change), shell: mapTexts(shell, change), folder: mapTexts(folder, change) }
}

/** A text with what is known of its variables filled in, as it is. */
const filledPlain = (text, values) => unmarked(text.replace(HOLE, (hole, name) => values.has(name) ? values.get(name) : hole))

// Whether a shell would take a text apart at a space, as VS Code looks at it.
function isApart(text) {
    if (text.length >= 2 && /^(['"]).*\1$/s.test(text)) return false
    let quote
    for (let i = 0; i < text.length; i++) {
        if (text[i] === quote) quote = undefined
        else if (quote !== undefined) continue
        else if (text[i] === "\\") i++
        else if (text[i] === "'" || text[i] === '"') quote = text[i]
        else if (text[i] === " ") return true
    }
    return false
}

const QUOTE = {
    strong: shellQuote,
    weak: (text) => `"${text.replace(/"/g, '\\"')}"`,
    escape: (text) => text.replace(/[ "']/g, "\\$&"),
}
const wordOf = (arg) => typeof arg === "string" ? isApart(arg) ? QUOTE.strong(arg) : arg : (QUOTE[arg.quoting] ?? String)(arg.value)

/** The command line of a shell task, with VS Code's rules for what is quoted. */
function shellLine({ command, args }, values) {
    const line = args.length ? [command, ...args].map(wordOf).join(" ") : command
    return unmarked(fillPlaces(line, (name) => values.has(name) ? values.get(name) : undefined))
}

/**
 * What a task runs, filled in.
 * @param {any} entry With its answers in it
 * @param {Map<string, string>} values By the name of a variable
 * @returns {{ cmd: string | string[], cwd?: string, env: Record<string, string>, shell?: { executable: string, args: string[] } }}
 *   A text is for a shell, a list is a program with its arguments
 */
function work(entry, values) {
    const plain = (text) => filledPlain(text, values)
    return {
        cmd: entry.type === "shell" ? shellLine(entry, values) : [entry.command, ...entry.args.map((arg) => typeof arg === "string" ? arg : arg.value)].map(plain),
        cwd: entry.cwd === undefined ? undefined : plain(entry.cwd), env: mapTexts(entry.env ?? {}, plain),
        ...(entry.shell ? { shell: { executable: plain(entry.shell.executable), args: (entry.shell.args ?? ["-c"]).map(plain) } } : {}),
    }
}

/** The same as words of one program, which carries its variables and its shell with it. */
function programOf({ cmd, env, shell }) {
    const inner = Array.isArray(cmd) ? cmd : [shell?.executable ?? "/bin/zsh", ...(shell?.args ?? ["-c"]), cmd]
    // `env` and not `export`, which not every shell a person can choose has.
    const variables = Object.entries(env).map(([name, value]) => `${name}=${value}`)
    return variables.length ? ["/usr/bin/env", ...variables, ...inner] : inner
}

/**
 * Several tasks as one script for zsh: each in its folder, and none after one that fails.
 * @param {{ label: string, folder: string, run: any }[]} steps
 * @param {string} [report] A file that gets the exit code at the end, also when the window is closed
 */
function scriptOf(steps, report) {
    const lines = steps.map(({ label, folder, run }) => `(print -r -- ${shellQuote(`> ${label}`)} && cd ${shellQuote(folder)} && ${programOf(run).map(shellQuote).join(" ")})`)
    const ends = report ? `REPORT=${shellQuote(report)}\ntrap 'exit 130' INT\ntrap 'exit 129' HUP\ntrap 'exit 143' TERM\ntrap 'print -r -- $? > "$REPORT"' EXIT\n` : ""
    return ends + lines.join(" && ")
}

module.exports = { FILE, FOLDER, HOLE, readTasks, withDependencies, needsOf, questionsFor, answered, unmarked, filledPlain, shellLine, work, programOf, scriptOf, hasWork, lineOf, factsOf, holesIn, textsOf, mapTexts }
