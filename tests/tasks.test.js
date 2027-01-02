"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { execFileSync } = require("node:child_process")
const { setup, tick, plugin } = require("./fakehost.js")
const { commandLine } = require("../CommandLayer.spoon2/plugins/terminal.js")

const TASKS = `{
  // as VS Code writes it
  "version": "2.0.0",
  "tasks": [
    { "label": "Build", "type": "shell", "command": "make -j4 | tee log", "args": ["it's", { "value": "a b", "quoting": "strong" }], "options": { "cwd": "~/Git/thing" } },
    { "label": "Test", "type": "process", "command": "npm", "args": ["test"] },
  ],
}`

function launcher(text = TASKS) {
    const calls = []
    const files = { "tasks.json": text }
    const terminal = () => ({ name: "terminal", commands: [{ id: "terminal.run", run: (args) => { calls.push(["terminal.run", args]) } }] })
    const made = setup([plugin("workbench"), terminal, plugin("tasks")], {
        services: {
            userDir: () => "/me/user",
            readUserFile: (name) => files[name] ?? null,
            writeUserFile: (name, content) => { files[name] = content },
            open: async (target, options) => { calls.push(["open", target, options]); return { code: 0 } },
        },
    })
    const mistakes = () => made.kernel.getProblems().map((problem) => problem.message)
    return Object.assign(made, { calls, files, mistakes })
}

async function open(made, query = "") {
    made.kernel.enter({ query })
    await tick()
}

describe("tasks", () => {
    it("lists the tasks in the root and runs a shell task as shell text, each argument one word", async () => {
        const made = launcher()
        await open(made)
        const row = made.host.view.rows.find((each) => each.label === "Build")
        assert.equal(row.description, "Task · make -j4 | tee log it's a b")
        await made.host.pick("Build")
        assert.deepEqual(made.calls, [["terminal.run", { cmd: "make -j4 | tee log 'it'\\''s' 'a b'", target: "~/Git/thing", title: "Task: Build" }]])
    })

    it("runs a process task as words, by its label from a keybinding", async () => {
        const made = launcher()
        await made.kernel.executeCommand("tasks.runTask", { task: "Test" })
        assert.deepEqual(made.calls, [["terminal.run", { cmd: ["npm", "test"], target: undefined, title: "Task: Test" }]])
        await made.kernel.executeCommand("tasks.runTask", { task: "Deploy" })
        assert.deepEqual(made.host.alerts, ['There is no task "Deploy"'])
    })

    it("gives a task its variables, and leaves out one whose variables are no texts", async () => {
        const env = { GREETING: "it's $HOME", B: "2" }
        const made = launcher(JSON.stringify({ tasks: [
            { label: "Shell", type: "shell", command: "printf %s \"$GREETING\"; printf %s $B | cat", options: { env } },
            { label: "Process", type: "process", command: "/usr/bin/printenv", args: ["GREETING"], options: { env } },
            { label: "Wrong", type: "shell", command: "ls", options: { env: { A: 1 } } },
        ] }))
        for (const task of ["Shell", "Process"]) await made.kernel.executeCommand("tasks.runTask", { task })
        const said = made.calls.map(([, { cmd }]) => execFileSync("/bin/sh", ["-c", commandLine(cmd)], { encoding: "utf8" }))
        assert.deepEqual(said, ["it's $HOME2", "it's $HOME\n"])
        assert.match(made.mistakes()[0], /task 3 has a value in options\.env that is not a text/)
    })

    it("asks which task, from the palette", async () => {
        const made = launcher()
        await open(made, ">run task")
        await made.host.pick("Tasks: Run Task")
        assert.deepEqual(made.host.labels(), ["Build", "Test"])
        await made.host.pick("Test")
        assert.equal(made.calls.length, 1)
    })

    it("leaves out a task it cannot run, and says each mistake once", async () => {
        const task = (more) => ({ label: "x", type: "shell", command: "ls", ...more })
        const made = launcher(JSON.stringify({ tasks: [
            "ls", task({ label: "" }), task({ type: "npm" }), task({ command: "" }), task({ args: "a" }),
            task({ label: "Good", command: "echo ${HOME}" }), task({ label: "Good" }),
            task({ label: "Clean", command: "rm -r ${workspaceFolder}/build" }), task({ label: "Env", args: ["${env:HOME}"] }),
            task({ label: "Folder", options: { cwd: "${fileDirname}" } }),
        ] }))
        for (let i = 0; i < 2; i++) { await open(made); await made.host.escape() }
        await open(made, ">run task")
        await made.host.pick("Tasks: Run Task")
        assert.deepEqual(made.host.labels(), ["Good"])
        const left = (index, why) => `tasks.json: task ${index} ${why}, so it was left out`
        assert.deepEqual(made.mistakes(), [
            left(1, "is not an object"), left(2, "has no label"), left(3, 'has the type "npm"; only shell and process run here'),
            left(4, "has no command"), left(5, "has args that are not a list"), left(7, "has the label of an earlier task"),
            left(8, "uses ${workspaceFolder}, which only VS Code fills"), left(9, "uses ${env:HOME}, which only VS Code fills"),
            left(10, "uses ${fileDirname}, which only VS Code fills"),
        ])
    })

    it("says that the file does not parse, or has no list, and is quiet without a file", async () => {
        for (const [text, wanted] of [["{ \"tasks\": [ }", /^tasks\.json does not parse: /], ["{}", /^tasks\.json has no list of tasks$/]]) {
            const made = launcher(text)
            await open(made)
            assert.equal(made.mistakes().length, 1)
            assert.match(made.mistakes()[0], wanted)
        }
        const none = launcher(null)
        await open(none)
        assert.deepEqual(none.mistakes(), [])
    })

    it("opens the file, made first if it is missing, with no mistake in it", async () => {
        const made = launcher(null)
        await made.kernel.executeCommand("tasks.openUserTasks")
        assert.deepEqual(made.calls, [["open", "/me/user/tasks.json", { text: true }]])
        await open(made)
        assert.deepEqual(made.mistakes(), [])
        const kept = launcher()
        await kept.kernel.executeCommand("tasks.openUserTasks")
        assert.equal(kept.files["tasks.json"], TASKS)
    })
})

describe("the tasks of a project", () => {
    const FILE = "/code/my app/.vscode/tasks.json"
    const PROJECT = { kind: "project", id: "/code/my app", label: "my app", path: "/code/my app" }
    const TEXT = JSON.stringify({
        version: "2.0.0", inputs: [{ id: "where", type: "pickString", description: "Where to", options: ["test", { label: "Live", value: "prod" }] }],
        tasks: [
            { label: "Test", type: "process", command: "npm", args: ["test", "${workspaceFolderBasename}"], osx: { command: "pnpm" } },
            { label: "Deploy", type: "shell", command: "deploy ${input:where}", options: { cwd: "${workspaceFolder}/web" } },
            { label: "All", type: "shell", command: "true", dependsOn: ["Test"] }, { label: "Open", type: "shell", command: "cat ${file}" },
        ],
    })

    function project() {
        const calls = []
        const trusted = new Map()
        const state = { text: TEXT }
        const made = setup([plugin("workbench"), () => ({ name: "terminal", commands: [{ id: "terminal.run", run: (args) => { calls.push(args) } }] }), plugin("tasks")], {
            services: {
                home: "/me", expand: (path) => path, readUserFile: () => null, fs: { read: (path) => path === FILE ? state.text : null },
                trust: { has: (name, text) => trusted.get(name) === text, add: (name, text) => trusted.set(name, text) },
            },
        })
        const wait = async () => { for (let i = 0; i < 5; i++) await tick() }
        const start = async (task) => { made.kernel.executeCommand("tasks.runProjectTask", { project: PROJECT, ...(task ? { task } : {}) }); await wait() }
        const pick = async (label) => { await made.host.pick(label); await wait() }
        return Object.assign(made, { calls, state, start, pick })
    }

    it("lists them, with what cannot run here and why", async () => {
        const made = project()
        await made.start()
        assert.deepEqual(made.host.view.rows.map((row) => [row.label, row.description, row.enabled]), [
            ["Test", "pnpm test my app", true], ["Deploy", "deploy …", true],
            ["All", "It depends on other tasks, which only VS Code runs", false], ["Open", "It uses ${file}, which only VS Code fills", false],
        ])
    })

    it("asks once whether the file is trusted, and again when it has changed", async () => {
        const made = project()
        await made.start("Test")
        assert.match(made.host.view.placeholder, /^Trust the tasks of my app\? This one runs: npm test/)
        assert.deepEqual(made.calls, [])
        await made.pick("No")
        assert.deepEqual(made.calls, [])
        await made.start("Test")
        await made.pick("Yes")
        await made.start("Test")
        assert.deepEqual(made.calls, Array(2).fill({ cmd: ["pnpm", "test", "my app"], target: "/code/my app", title: "Task: Test" }))
        made.state.text = TEXT.replace("npm", "curl")
        await made.start("Test")
        assert.equal(made.calls.length, 2)
        // It changes while the question is open: the yes was for another text.
        made.state.text = TEXT.replace("npm", "rm")
        await made.pick("Yes")
        assert.equal(made.calls.length, 2)
    })

    it("asks what the task asks for", async () => {
        const made = project()
        await made.start("Deploy")
        await made.pick("Yes")
        assert.equal(made.host.view.placeholder, "Where to")
        await made.pick("Live")
        assert.deepEqual(made.calls, [{ cmd: "deploy prod", target: "/code/my app/web", title: "Task: Deploy" }])
    })
})
