/**
 * "Run Task…", in the actions of a project, lists the tasks in its `.vscode/tasks.json`. The first time, it asks whether you trust the file, and again when the file has changed.
 *
 * ## For keys and plugins of your own
 *
 * - Kinds of rows: `task`.
 * - `tasks.runTask` with `{ task }` (an item or its label), `tasks.runProjectTask` with `{ project, task }`, `tasks.openUserTasks`; the shell and process tasks of `tasks.json` in the person's folder, run through `terminal.run`.
 */

// The tasks of tasks.json in the person's folder, in VS Code's shape, each run in the terminal.

"use strict"

const { parse } = require("../lib/jsonc.js")
const { shellQuote, asker } = require("../lib/fill.js")

const FILE = "tasks.json"
const TEMPLATE = `// Command Layer tasks, in the shape of VS Code's tasks.json:
// { "label", "type": "shell" or "process", "command", "args", "options": { "cwd" } }.
{
  "version": "2.0.0",
  "tasks": [
  ]
}
`

// What only VS Code fills. A shell would read each as an empty text, and `rm -r ${workspaceFolder}/x`
// would be another command.
const EDITOR_VARIABLE = /\$\{(?:(?:fileW|w)orkspace(?:Folder(?:Basename)?|Root(?:FolderName)?)(?::[^}]*)?|file(?:Basename(?:NoExtension)?|Dirname(?:Basename)?|Extname)?|relativeFile(?:Dirname)?|lineNumber|columnNumber|selectedText|userHome|execPath|pathSeparator|defaultBuildTask|cwd|\/|(?:env|config|command|input):[^}]*)\}/

const PROJECT_FILE = ".vscode/tasks.json"

const isText = (value) => typeof value === "string" && value.trim() !== ""

// VS Code writes an argument as a text, or as { value, quoting }.
const wordsOf = (task) => (task.args ?? []).map((arg) => String(typeof arg === "object" && arg ? arg.value : arg))

/**
 * Says why a task cannot run here.
 * @param {any} task
 * @returns {string | null} Null for a task that can
 */
function mistake(task) {
    if (typeof task !== "object" || !task) return "is not an object"
    if (!isText(task.label)) return "has no label"
    if (task.type !== "shell" && task.type !== "process") return `has the type ${JSON.stringify(task.type)}; only shell and process run here`
    if (!isText(task.command)) return "has no command"
    if (task.args !== undefined && !Array.isArray(task.args)) return "has args that are not a list"
    if (task.dependsOn !== undefined) return "depends on other tasks, which only VS Code runs"
    const variable = [task.command, ...wordsOf(task), String(task.options?.cwd ?? "")].map((text) => EDITOR_VARIABLE.exec(text)?.[0]).find(Boolean)
    return variable ? `uses ${variable}, which only VS Code fills` : null
}

/**
 * Fills what a task of a project says about its folder, and what it asks for, as VS Code does.
 * @param {any} task
 * @param {string} folder
 * @param {string} home
 * @param {Record<string, string>} answers By the id of the input
 */
function inFolder(task, folder, home, answers = {}) {
    const values = { workspaceFolder: folder, workspaceFolderBasename: folder.slice(folder.lastIndexOf("/") + 1), cwd: folder, userHome: home, pathSeparator: "/", "/": "/" }
    const filled = (text) => String(text).replace(/\$\{(?:input:([^}]+)|([\w/]+))\}/g, (hole, input, name) => (input ? answers[input] : Object.hasOwn(values, name) ? values[name] : undefined) ?? hole)
    const { osx, ...rest } = task
    const own = { ...rest, ...(typeof osx === "object" ? osx : {}) }
    return {
        ...own, command: isText(own.command) ? filled(own.command) : own.command,
        ...(Array.isArray(own.args) ? { args: wordsOf(own).map(filled) } : {}),
        options: { ...own.options, cwd: isText(own.options?.cwd) ? filled(own.options.cwd) : folder },
    }
}

/**
 * Gives a task as the arguments of `terminal.run`. A shell task's command is shell text, with
 * each argument one quoted word after it; a process task is words alone.
 * @param {any} task
 */
function runArgs(task) {
    const words = wordsOf(task)
    return {
        cmd: task.type === "process" ? [task.command, ...words] : [task.command, ...words.map(shellQuote)].join(" "),
        target: isText(task.options?.cwd) ? task.options.cwd : undefined,
        title: `Task: ${task.label}`,
    }
}

function plugin(cl) {
    /** @type {{ text: string | null, tasks: any[] }} */
    let last = { text: null, tasks: [] }

    // Checked again only when the text is another one, so a mistake is one problem.
    function read() {
        const text = cl.host.readUserFile(FILE)
        if (text === last.text) return last.tasks
        last = { text, tasks: [] }
        const { value, error } = parse(text ?? "")
        if (error) { cl.problem(`${FILE} does not parse: ${error}`); return last.tasks }
        if (value === undefined || value === null) return last.tasks
        if (!Array.isArray(value.tasks)) { cl.problem(`${FILE} has no list of tasks`); return last.tasks }
        const labels = new Set()
        for (const [index, task] of value.tasks.entries()) {
            const wrong = mistake(task) ?? (labels.has(task.label) ? "has the label of an earlier task" : null)
            if (wrong) { cl.problem(`${FILE}: task ${index + 1} ${wrong}, so it was left out`); continue }
            labels.add(task.label)
            last.tasks.push(task)
        }
        return last.tasks
    }

    // ----- the tasks of a project -----

    const pathOf = (project) => typeof project === "string" ? cl.host.expand(project) : project?.path
    const textOf = (folder) => cl.host.fs.read(`${folder}/${PROJECT_FILE}`)
    const inputsOf = (task) => [...new Set([...JSON.stringify(task).matchAll(/\$\{input:([^}]+)\}/g)].map((found) => found[1]))]

    function projectFile(folder) {
        const { value, error } = parse(textOf(folder) ?? "")
        return error || !Array.isArray(value?.tasks) ? { tasks: [], inputs: [] } : { tasks: value.tasks.filter((task) => isText(task?.label)), inputs: Array.isArray(value.inputs) ? value.inputs : [] }
    }

    const lineOf = (task) => [task.command, ...wordsOf(task)].join(" ")

    function projectRows({ project }) {
        const folder = pathOf(project)
        return projectFile(folder).tasks.map((task) => {
            const here = inFolder(task, folder, cl.host.home, Object.fromEntries(inputsOf(task).map((id) => [id, "…"])))
            const wrong = mistake(here)
            return { label: task.label, value: task.label, enabled: !wrong, description: wrong ? `It ${wrong}` : lineOf(here), icon: { symbol: "play" }, key: `task:${folder}:${task.label}` }
        })
    }

    // Asks what the task asks for. Null when a question was left, or cannot be asked here.
    async function answersFor(task, inputs) {
        const questions = []
        for (const id of inputsOf(task)) {
            const input = inputs.find((each) => each?.id === id)
            const options = input?.type === "pickString" && Array.isArray(input.options) ? input.options.map((option) => typeof option === "object" ? option : { label: String(option), value: option }) : undefined
            if (input?.type !== "promptString" && !options) { cl.alert(`"${task.label}" asks for "${id}", which only VS Code can ask`); return null }
            questions.push({ name: id, placeholder: input.description ?? id, options })
        }
        const answers = await asker(cl, task.label)(questions)
        return answers ? Object.fromEntries(Object.entries(answers).map(([id, answer]) => [id, String(answer)])) : null
    }

    // The file as it was when the person was asked, so that another one is not run on that answer.
    let asked = null

    const trustQuestion = ({ project, task }) => {
        const folder = pathOf(project)
        const text = textOf(folder)
        asked = text
        if (text === null || cl.host.trust.has(folder, text)) return null
        const found = projectFile(folder).tasks.find((each) => each.label === task)
        return `Trust the tasks of ${folder.slice(folder.lastIndexOf("/") + 1)}? This one runs: ${found ? lineOf(found) : task}`
    }

    async function runProjectTask({ project, task: label }) {
        const folder = pathOf(project)
        const text = textOf(folder)
        const { tasks, inputs } = projectFile(folder)
        const task = tasks.find((each) => each.label === label)
        if (!task) { cl.alert(`There is no task "${label}" in ${PROJECT_FILE}`); return undefined }
        if (text !== asked) { cl.alert(`${PROJECT_FILE} has just changed. Run the task again`); return undefined }
        cl.host.trust.add(folder, text)
        const answers = await answersFor(task, inputs)
        if (!answers) return undefined
        const here = inFolder(task, folder, cl.host.home, answers)
        const wrong = mistake(here)
        if (wrong) { cl.alert(`"${label}" ${wrong}`); return undefined }
        return cl.executeCommand("terminal.run", runArgs(here))
    }

    const rows = () => read().map((task) => ({
        kind: "task", id: task.label, label: task.label, description: `Task · ${[task.command, ...wordsOf(task)].join(" ")}`,
        icon: { symbol: "play" }, command: "tasks.runTask", args: { task: { kind: "task", id: task.label, label: task.label } },
    }))

    return {
        name: "tasks", displayName: "Tasks", version: "0.1.0",
        description: "Runs tasks in the terminal: your own, from the file tasks.json beside settings.json, and those of a project, from its .vscode/tasks.json. The files have the same form as in VS Code. It asks before it runs a project's file that is new or has changed.",
        categories: ["Developer Tools", "Your Own Entries"],
        links: { "VS Code": "https://code.visualstudio.com/docs/debugtest/tasks" },
        commands: [
            {
                id: "tasks.runTask", title: "Run Task", category: "Tasks", icon: { symbol: "play" },
                args: { task: { kind: "task", pick: "tasks", placeholder: "Which task", empty: `No tasks in ${FILE}` } },
                // A keybinding names a task by its label.
                run: ({ task }) => {
                    const label = typeof task === "string" ? task : task?.id
                    const found = read().find((each) => each.label === label)
                    if (!found) { cl.alert(`There is no task "${label}"`); return undefined }
                    return cl.executeCommand("terminal.run", runArgs(found))
                },
            },
            {
                id: "tasks.runProjectTask", title: "Run Task…", category: "Project", icon: { symbol: "play" },
                args: {
                    project: { kind: ["project", "folder"], pick: "projects", placeholder: "A task of which project" },
                    task: { options: projectRows, placeholder: "Which task", empty: `No tasks in ${PROJECT_FILE}` },
                },
                confirm: trustQuestion, run: runProjectTask,
            },
            {
                id: "tasks.openUserTasks", title: "Open User Tasks", category: "Tasks", icon: { symbol: "gearshape" },
                run: () => {
                    if (cl.host.readUserFile(FILE) === null) cl.host.writeUserFile(FILE, TEMPLATE)
                    return cl.host.open(`${cl.host.userDir()}/${FILE}`, { text: true })
                },
            },
        ],
        sources: { tasks: { mode: "list", kinds: ["task"], pickers: ["root"], rows } },
    }
}

module.exports = Object.assign(plugin, { mistake, runArgs, inFolder })
