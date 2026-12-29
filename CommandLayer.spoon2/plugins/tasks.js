// The tasks of tasks.json in the person's folder, in VS Code's shape, each run in the terminal.

"use strict"

const { parse } = require("../lib/jsonc.js")
const { shellQuote } = require("../lib/fill.js")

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
    const variable = [task.command, ...wordsOf(task), String(task.options?.cwd ?? "")].map((text) => EDITOR_VARIABLE.exec(text)?.[0]).find(Boolean)
    return variable ? `uses ${variable}, which only VS Code fills` : null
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

    const rows = () => read().map((task) => ({
        kind: "task", id: task.label, label: task.label, description: `Task · ${[task.command, ...wordsOf(task)].join(" ")}`,
        icon: { symbol: "play" }, command: "tasks.runTask",
    }))

    return {
        name: "tasks", displayName: "Tasks",
        description: "Runs the tasks of the file tasks.json in your folder, in the terminal. The file has the same form as in VS Code.",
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

module.exports = Object.assign(plugin, { mistake, runArgs })
