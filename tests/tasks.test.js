"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { execFileSync } = require("node:child_process")
const fs = require("node:fs")
const os = require("node:os")
const path = require("node:path")
const { setup, tick, plugin } = require("./fakehost.js")
const { commandLine } = require("../CommandLayer.spoon2/plugins/terminal.js")
const lib = require("../CommandLayer.spoon2/lib/tasks.js")

// A task runs in zsh, as on a Mac. Without it, as on GitHub, those that run for real would wait for it.
const noZsh = !fs.existsSync("/bin/zsh") && "there is no /bin/zsh here"

const TASKS = `{
  // as VS Code writes it
  "version": "2.0.0",
  "tasks": [
    { "label": "Build", "type": "shell", "command": "make", "args": ["-j4", "it is", { "value": "a b", "quoting": "escape" }], "options": { "cwd": "~/Git/thing" } },
    { "label": "Run Tests", "type": "process", "command": "npm", "args": ["test"] },
  ],
}`

const settled = async () => { for (let i = 0; i < 12; i++) await tick() }

// The terminal runs a command line for real when `real` is given, and reports as a window would.
function launcher(text = TASKS, { real = false, files = {}, env = {} } = {}) {
    const calls = []
    const said = []
    const user = { "tasks.json": typeof text === "object" && text ? JSON.stringify(text) : text }
    const terminal = () => ({ name: "terminal", commands: [{ id: "terminal.run", run: (args) => {
        calls.push(["terminal.run", args])
        if (!real) return
        try { said.push(execFileSync("/bin/sh", ["-c", commandLine(args.cmd)], { encoding: "utf8" })) } catch (error) { said.push(error.stdout) }
    } }] })
    let running = () => []
    const others = (cl) => (running = cl.getRunning, { name: "others", commands: [{ id: "others.note", run: (args) => { calls.push(["others.note", args]) } }, { id: "others.fail", run: () => ({ code: 3 }) }, { id: "others.word", run: () => "a&b" }], sources: {
        "others.branches": { mode: "list", rows: (query, ctx, signal, given) => [{ kind: "branch", id: "b", label: `$(touch x) of ${given.repository.path}`, value: "$(touch x)" }] },
        "others.pages": { mode: "list", rows: () => [{ kind: "url", id: "p", label: "A page", url: "https://example.org/", command: "others.note" }] },
    } })
    const system = () => ({ name: "system", commands: [{ id: "system.open", run: ({ target }) => { calls.push(["system.open", target]) } }] })
    const made = setup([plugin("workbench"), terminal, others, system, plugin("tasks")], {
        services: {
            userDir: () => "/me/user", home: os.tmpdir(), expand: (each) => each.replace(/^~/, "/me"), env: (name) => env[name],
            readUserFile: (name) => user[name] ?? null, writeUserFile: (name, content) => { user[name] = content },
            open: async (target, options) => { calls.push(["open", target, options]); return { code: 0 } },
            after: (seconds, run) => { setImmediate(run) },
            fs: { exists: (each) => each in files || fs.existsSync(each), read: (each) => files[each] ?? (fs.existsSync(each) ? fs.readFileSync(each, "utf8") : null) },
        },
    })
    if (real) made.host.answers = (command, args, options) => {
        try { return { stdout: execFileSync(command, args, { encoding: "utf8", env: { ...process.env, ...options?.env }, stdio: "pipe" }) } } catch (error) { return { code: error.status ?? 1, stdout: error.stdout ?? "", stderr: error.stderr ?? "" } }
    }
    const mistakes = () => made.kernel.getProblems().map((problem) => problem.message)
    const run = async (task) => { const result = await made.kernel.executeCommand("tasks.runTask", { task }); await settled(); return result }
    return Object.assign(made, { calls, said, user, mistakes, run, running: () => running() })
}

const SHELL = { type: "shell", command: "ls" }

describe("the person's own tasks", () => {
    it("are commands, found in the first list and run by their id", async () => {
        const made = launcher()
        made.kernel.enter({ query: "" })
        await tick()
        await made.host.type("build")
        assert.equal(made.host.labels()[0], "Build")
        await made.host.pick("Build")
        await settled()
        assert.deepEqual(made.calls, [["terminal.run", { cmd: "make -j4 'it is' a\\ b", target: "/me/Git/thing", title: "Task: Build" }]])
        await made.kernel.executeCommand("tasks.runTests")
        assert.deepEqual(made.calls[1], ["terminal.run", { cmd: ["npm", "test"], target: os.tmpdir(), title: "Task: Run Tests" }])
    })

    it("run by their label, as a keybinding of VS Code names them", async () => {
        const made = launcher()
        await made.run("Run Tests")
        assert.equal(made.calls.length, 1)
        assert.deepEqual(await made.run("Deploy"), { code: 1 })
        assert.deepEqual(made.host.alerts, ['There is no task "Deploy"'])
    })

    it("are asked for by Run My Task, without the hidden ones", async () => {
        const made = launcher({ tasks: [{ ...SHELL, label: "A", detail: "Lists it" }, { ...SHELL, label: "B", hide: true }] })
        made.kernel.enter({ query: ">run my task" })
        await tick()
        await made.host.pick("Tasks: Run My Task…")
        assert.deepEqual(made.host.view.rows.map(({ label, description }) => [label, description]), [["A", "Lists it"]])
        await made.run("B")
        assert.equal(made.calls.length, 1)
    })

    it("get the variables of options.env, as texts", { skip: noZsh }, async () => {
        const env = { GREETING: "it's $HOME", B: "2" }
        const made = launcher({ options: { env: { B: "1", C: "3" } }, tasks: [
            { label: "Shell", type: "shell", command: "printf %s \"$GREETING\"; printf %s $B $C | cat", options: { env } },
            { label: "Process", type: "process", command: "/usr/bin/printenv", args: ["GREETING"], options: { env } },
            { label: "Background", type: "shell", command: "echo $GREETING", options: { env }, presentation: { reveal: "never" } },
            { label: "Wrong", ...SHELL, options: { env: { A: 1 } } },
        ] }, { real: true })
        for (const task of ["Shell", "Process", "Background"]) await made.run(task)
        assert.deepEqual(made.said, ["it's $HOME23", "it's $HOME\n"])
        assert.deepEqual(made.host.alerts, ["Background: it's $HOME"])
        assert.match(made.mistakes()[0], /task 4 "Wrong" has a value in options\.env that is not a text/)
    })

    it("run in the shell that options.shell names", async () => {
        const made = launcher({ tasks: [{ label: "Sh", type: "shell", command: "echo $0", options: { shell: { executable: "/bin/sh", args: ["-c"] } } }] }, { real: true })
        await made.run("Sh")
        assert.deepEqual(made.said, ["/bin/sh\n"])
    })

    it("take what is for macOS, of the task and of the file", async () => {
        const made = launcher({ osx: { options: { cwd: "~/mac" } }, options: { cwd: "~/all" }, tasks: [{ label: "A", ...SHELL, windows: { command: "dir" }, osx: { command: "ls -G", presentation: { close: true, panel: "new" } } }] })
        await made.run("A")
        assert.deepEqual(made.calls, [["terminal.run", { cmd: "ls -G", target: "/me/mac", title: "Task: A", keepOpen: false, newWindow: true }]])
        assert.deepEqual(made.mistakes(), [])
    })

    it("fill what is known, leave the shell its own, and refuse a variable that is not there", async () => {
        const made = launcher({ tasks: [{ label: "A", type: "shell", command: "echo ${HOME} ${env:WHO} ${userHome}${/}x" }, { label: "B", type: "shell", command: "echo ${env:NOPE}" }] }, { env: { WHO: "a b" } })
        await made.run("A")
        assert.equal(made.calls[0][1].cmd, `echo \${HOME} 'a b' ${os.tmpdir()}/x`)
        await made.run("B")
        assert.equal(made.calls.length, 1)
        assert.match(made.host.alerts[0], /^"B" did not run: Hammerspoon has no variable NOPE/)
    })

    it("say how a type is written, and that a choice is an input here", () => {
        const made = launcher({ tasks: [
            { label: "A", type: "commandlayer", command: "x" }, { label: "B", type: "Shell", command: "x" }, { label: "C", type: "shell", command: "echo ${pick:a,b}" },
        ] })
        assert.deepEqual(made.mistakes(), [
            'tasks.json: task 1 "A" has the type "commandlayer", which is written "commandLayer", so it was left out', 'tasks.json: task 2 "B" has the type "Shell", which is written "shell", so it was left out',
            'tasks.json: task 3 "C" uses ${pick:a,b}, which does not work in tasks. Use an input of the type pickString, so it was left out',
        ])
    })

    it("are left out when they cannot run, and each mistake is said once", async () => {
        const task = (more) => ({ label: "x", ...SHELL, ...more })
        const made = launcher({ problemMatcher: "$tsc", tasks: [
            "ls", task({ label: "" }), task({ type: "gulp" }), task({ command: "" }), task({ args: "a" }), task({ label: "Good" }), task({ label: "Good" }),
            task({ label: "Line", args: ["${lineNumber}"] }), task({ label: "Config", command: "${config:a.b}" }), task({ label: "Odd", taskName: "x" }), task({ label: "Npm", type: "npm", script: "a" }),
            task({ label: "Ask", command: "${input:no}" }), task({ label: "Secret", command: "${input:word}" }), task({ label: "Matcher", problemMatcher: [], presentation: { echo: true, panel: "shared" } }),
            task({ label: "Panel", problemMatcher: "$tsc", presentation: { focus: true } }), task({ label: "Open Ticket", command: "ls" }), task({ label: "open ticket" }), task({ label: "Run Task" }), task({ label: "!" }),
        ], inputs: [{ id: "word", type: "promptString", password: true }] })
        const out = (index, label, why) => `tasks.json: task ${index}${label && ` "${label}"`} ${why}, so it was left out`
        assert.deepEqual(made.mistakes(), [
            'tasks.json: the field "problemMatcher" has no effect here', out(1, "", "is not an object"), out(2, "", "has no label"), out(3, "x", 'has the type "gulp", which only VS Code runs'),
            out(4, "x", "has no command"), out(5, "x", "has args that are not a list of texts"), out(7, "Good", "has the label of an earlier task"),
            out(8, "Line", "uses ${lineNumber}, which only an editor knows"), out(9, "Config", "uses ${config:a.b}, which only an editor knows"), out(10, "Odd", 'has the field "taskName", which is not known here'),
            out(11, "Npm", "needs options.cwd, the folder of its package.json"), out(12, "Ask", 'asks for "no", which is not among the inputs'), out(13, "Secret", 'asks for "word", a password, which would be seen in the terminal'),
            'tasks.json: task 15 "Panel": problemMatcher, presentation.focus have no effect here', 'tasks.json: "open ticket" would be tasks.openTicket, as "Open Ticket", so it was left out',
            'tasks.json: "Run Task" would be tasks.runTask, as a command of the launcher, so it was left out', 'tasks.json: "!" needs a letter or a digit, so it was left out',
        ])
    })

    it("ask with a list or a command of the launcher, and its answer stays one word", { skip: noZsh }, async () => {
        const tasks = [
            { label: "Compare", type: "shell", command: "echo ${input:how} ${input:branch} \"${input:branch}\"", options: { cwd: "${workspaceFolder}" } },
            { label: "Look", type: "open", command: "https://example.com/?q=${input:word}" },
            { label: "Note", type: "commandLayer", command: "others.note", args: { cmd: "say ${input:page}", text: "${input:page}" } },
        ]
        const inputs = [
            { id: "branch", type: "command", description: "Which branch", command: "quickOpen", args: { picker: "others.branches", repository: { path: "${workspaceFolder}" } } },
            { id: "how", type: "promptString", description: "How" }, { id: "word", type: "command", command: "others.word" },
            { id: "page", type: "command", command: "quickOpen", args: { picker: "others.pages" } },
        ]
        const made = launcher({ tasks, inputs })
        assert.deepEqual(made.mistakes(), [])
        const answered = made.kernel.executeCommand("tasks.compare", { folder: { kind: "folder", path: "/code/app" } })
        await settled()
        await made.host.type("$X")
        await made.host.pick(made.host.labels()[0])
        await settled()
        assert.deepEqual([made.host.view.placeholder, made.host.labels()], ["Which branch", ["$(touch x) of /code/app"]])
        await made.host.pick("$(touch x) of /code/app")
        await answered
        assert.equal(made.calls[0][1].cmd, "echo $X '$(touch x)' \"\"'$(touch x)'\"\"")
        await made.kernel.executeCommand("tasks.look")
        assert.equal(made.calls[1][1], "https://example.com/?q=a%26b")
        made.kernel.executeCommand("tasks.note")
        await settled()
        await made.host.pick("A page")
        await settled()
        assert.deepEqual(made.calls[2], ["others.note", { cmd: "say 'https://example.org/'", text: "https://example.org/" }])
        made.kernel.executeCommand("tasks.note")
        await settled()
        await made.host.escape()
        await settled()
        assert.deepEqual([made.calls.length, made.host.alerts], [3, []])
    })

    it("say what is wrong with an input that asks with a command", async () => {
        const ask = (id) => ({ label: id, type: "shell", command: `echo \${input:${id}}` })
        const made = launcher({ tasks: ["A", "B", "C", "D", "E"].map(ask), inputs: [
            { id: "A", type: "command" }, { id: "B", type: "command", command: "x", args: ["y"] }, { id: "C", type: "command", command: "quickOpen" },
            { id: "D", type: "command", command: "others.gone" }, { id: "E", type: "command", command: "quickOpen", args: { picker: "nowhere" } },
        ] })
        await settled()
        assert.deepEqual(made.mistakes().filter((each) => !each.includes('input "B"')), [
            'tasks.json: task 1 "A" asks for "A" with a command that it does not name, so it was left out', 'tasks.json: task 2 "B" asks for "B" with a command whose args are no object, so it was left out',
            'tasks.json: task 3 "C" asks for "C" with a list that it does not name. Write its name as picker in args, so it was left out',
            'tasks.json: input "D": there is no command "others.gone"', 'tasks.json: input "E": there is no list "nowhere"',
        ])
    })

    it("took the place of the setting actions.own, which says so", () => {
        const { problems } = setup([plugin("tasks")], { settings: '{ "actions.own": [], "actions.other": 1 }' })
        assert.deepEqual(problems.map(({ message }) => message), ['"actions.own" has ended: each action is a task in tasks.json now. Write its title as label, and cmd as a command of the type shell', '"actions.other" is not a setting'])
    })

    it("say that the file does not parse, or has no list, and are quiet without a file", () => {
        for (const [text, wanted] of [["{ \"tasks\": [ }", ["tasks.json, line 1, column 14: a value is missing"]], ["{}", ["tasks.json has no list of tasks"]], [null, []]]) assert.deepEqual(launcher(text).mistakes(), wanted)
    })

    it("are written in a file that is made when it is missing, with no mistake in it", async () => {
        const made = launcher(null)
        await made.kernel.executeCommand("tasks.openUserTasks")
        assert.deepEqual(made.calls, [["open", "/me/user/tasks.json", { text: true }]])
        assert.deepEqual(launcher(made.user["tasks.json"]).mistakes(), [])
        const kept = launcher()
        await kept.kernel.executeCommand("tasks.openUserTasks")
        assert.equal(kept.user["tasks.json"], TASKS)
    })
})

describe("a file's task", () => {
    const TASK = { label: "Show", type: "shell", command: "echo ${fileBasename} ${fileBasenameNoExtension} ${fileExtname} ${relativeFile} ${workspaceFolderBasename}" }

    it("asks for a file when none is given, and knows its project", async () => {
        const made = launcher({ tasks: [TASK] }, { files: { "/code/app/.git": "" } })
        const running = made.kernel.executeCommand("tasks.show")
        await settled()
        assert.equal(made.host.view.placeholder, "Which file")
        await made.host.escape()
        await running
        await made.kernel.executeCommand("tasks.show", { file: "/code/app/src/a b.test.js" })
        assert.equal(made.calls[0][1].cmd, "echo 'a b.test.js' 'a b.test' .js 'src/a b.test.js' app")
    })
})

describe("the order of tasks", () => {
    const say = (label, more = {}) => ({ label, type: "shell", command: `echo ${label.toLowerCase()}`, ...more })
    const note = (more) => ({ label: "Note", type: "commandLayer", command: "others.note", ...more })

    it("is one window for terminal tasks that follow each other, each in its folder", { skip: noZsh }, async () => {
        const made = launcher({ tasks: [say("A", { command: "pwd", options: { cwd: "/usr" } }), say("B", { dependsOn: "A" }), { label: "All", dependsOn: ["A", "B"], dependsOrder: "sequence" }] }, { real: true })
        await made.run("All")
        assert.deepEqual([made.calls.length, made.said], [1, ["> A\n/usr\n> B\nb\n"]])
    })

    it("waits for the terminal before a command of the launcher", { skip: noZsh }, async () => {
        const made = launcher({ tasks: [say("A"), note({ dependsOn: "A" })] }, { real: true })
        assert.equal(await made.run("Note"), undefined)
        assert.deepEqual(made.calls.map(([id]) => id), ["terminal.run", "others.note"])
    })

    it("leaves no folder behind when the terminal did not open", async () => {
        const made = setup([plugin("workbench"), () => ({ name: "terminal", commands: [{ id: "terminal.run", run: () => ({ code: 1 }) }] }), () => ({ name: "others", commands: [{ id: "others.note", run: () => {} }] }), plugin("tasks")], {
            services: { userDir: () => "/me/user", home: "/me", expand: (each) => each, readUserFile: (name) => name === "tasks.json" ? JSON.stringify({ tasks: [say("A"), note({ dependsOn: "A" })] }) : null, fs: { exists: () => false, read: () => null } },
        })
        made.host.answers = (command) => command === "/usr/bin/mktemp" ? { stdout: "/tmp/t\n" } : null
        await made.kernel.executeCommand("tasks.runTask", { task: "Note" })
        assert.deepEqual(made.host.execs.map(({ command, args }) => [command, args.at(-1)]), [["/usr/bin/mktemp", "commandlayer-task"], ["/bin/rm", "/tmp/t"]])
    })

    it("stops at one that fails, wherever it runs", { skip: noZsh }, async () => {
        for (const [first, alerts] of [
            [say("A", { command: "exit 3" }), ['"Note" did not run to its end']],
            [say("A", { command: "echo no such host >&2; exit 3", presentation: { reveal: "never" } }), ["Failed: A\nno such host", '"Note" did not run to its end']],
            [{ label: "A", type: "commandLayer", command: "others.fail" }, ['"Note" did not run to its end']],
        ]) {
            const made = launcher({ tasks: [first, note({ dependsOn: "A" })] }, { real: true })
            assert.deepEqual(await made.run("Note"), { code: 1 })
            assert.equal(made.calls.some(([id]) => id === "others.note"), false)
            assert.deepEqual(made.host.alerts, alerts)
        }
    })

    it("give a typed answer to the launcher as it was typed", async () => {
        const inputs = [{ id: "what", type: "promptString" }]
        for (const [task, call] of [
            [{ label: "Note", type: "commandLayer", command: "others.note", args: { text: "${input:what}" } }, ["others.note", { text: "a ${HOME}" }]],
            [{ label: "Look", type: "open", command: "/tmp/${input:what}" }, ["system.open", "/tmp/a ${HOME}"]],
        ]) {
            const made = launcher({ tasks: [task], inputs })
            const done = made.run(task.label)
            await settled()
            await made.host.type("a ${HOME}")
            await made.host.pick(made.host.labels()[0])
            await done
            assert.deepEqual(made.calls, [call])
        }
    })

    it("can be stopped while it runs in the background, and not in a terminal", async () => {
        const made = launcher({ tasks: [{ ...SHELL, label: "Long", presentation: { reveal: "never" } }, { ...SHELL, label: "Window" }, { label: "Both", dependsOn: ["Long", "Window"] }] })
        made.host.answers = (command, args, { signal }) => new Promise((resolve) => { signal.addEventListener("abort", () => resolve({ code: 15 })) })
        made.kernel.executeCommand("tasks.long", {})
        await settled()
        const [{ title, cancel }] = made.running()
        assert.equal(title, "Long")
        cancel()
        await settled()
        assert.deepEqual([made.running(), made.host.alerts], [[], ["Stopped: Long"]])
        assert.deepEqual(["tasks.long", "tasks.window", "tasks.both"].map((id) => made.kernel.getCommands().find((each) => each.id === id).cancellable), [true, false, false])
    })

    it("starts several together unless they are a sequence, and each once", { skip: noZsh }, async () => {
        const made = launcher({ tasks: [say("Base"), say("A", { dependsOn: "Base" }), say("B", { dependsOn: "Base" }), note({ dependsOn: ["A", "B"] })] }, { real: true })
        await made.run("Note")
        assert.equal(made.said.join("").match(/^base$/gm).length, 1)
        assert.deepEqual(made.calls.at(-1)[0], "others.note")
        // The first two share a window.
        assert.equal(made.calls.length, 3)
    })

    it("refuses a circle, a task that is not there, and waiting for one that does not end", () => {
        const made = launcher({ tasks: [
            say("A", { dependsOn: "B" }), say("B", { dependsOn: "A" }), say("C", { dependsOn: "Gone" }), say("Watch", { isBackground: true }), say("D", { dependsOn: "Watch" }),
            { label: "Both", dependsOn: ["Watch"] }, say("E", { dependsOn: { type: "gulp" } }),
        ] })
        assert.deepEqual(made.mistakes().map((text) => text.replace(/^tasks\.json: task \d+ |, so it was left out$/g, "")), [
            '"A" waits for itself through "A"', '"B" waits for itself through "B"', '"C" depends on "Gone", which is not there', '"D" waits for "Watch", which has isBackground and does not end',
            '"E" depends on a task of an extension, which only VS Code runs',
        ])
    })

    it("writes the exit code also when the window is closed", { skip: noZsh }, async () => {
        const folder = fs.mkdtempSync(path.join(os.tmpdir(), "tasks-"))
        try {
            const report = path.join(folder, "it's code")
            const script = lib.scriptOf([{ label: "Wait", folder, run: { cmd: "echo $$ > pid; sleep 20", env: {} } }], report)
            const child = require("node:child_process").spawn("/bin/zsh", ["-lc", script], { detached: true, stdio: "ignore" })
            const ended = new Promise((resolve, reject) => { child.on("exit", resolve); child.on("error", reject) })
            // It ends with the program, so that a mistake is a failure and no endless wait.
            while (!fs.existsSync(path.join(folder, "pid"))) await Promise.race([new Promise((resolve) => { setTimeout(resolve, 20) }), ended.then((code) => { throw new Error(`it ended with ${code}`) })])
            // A terminal tells the whole group of its window.
            process.kill(-child.pid, "SIGHUP")
            await ended
            assert.equal(fs.readFileSync(report, "utf8").trim(), "129")
        } finally {
            fs.rmSync(folder, { recursive: true })
        }
    })
})

describe("the quoting of VS Code", () => {
    const line = (command, ...args) => lib.shellLine({ command, args }, new Map([["file", "/a b/c"]]))
    it("quotes only what a space would take apart", () => {
        assert.equal(line("ls", "*.txt", "$HOME", "a b", '"a b"', "a\\ b", "--x='a b'"), "ls *.txt $HOME 'a b' \"a b\" a\\ b --x='a b'")
        assert.equal(line("/My App/run", "x"), "'/My App/run' x")
        assert.equal(line("make -j4 | tee log"), "make -j4 | tee log")
    })
    it("writes strong, weak and escape", () => {
        assert.equal(line("echo", ...["strong", "weak", "escape"].map((quoting) => ({ value: "a $B 'c'", quoting }))), "echo 'a $B '\\''c'\\''' \"a $B 'c'\" a\\ $B\\ \\'c\\'")
    })
    it("keeps a value a text in each", { skip: noZsh }, () => {
        const text = execFileSync("/bin/zsh", ["-c", line("printf '[%s]'", "${file}").replace(/^'.*?' /, "printf '[%s]' ") + ' "${HOME:+x}"'], { encoding: "utf8" })
        assert.equal(text, "[/a b/c][x]")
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
            { label: "All", type: "shell", command: "true", dependsOn: ["Test"] }, { label: "Open", type: "shell", command: "cat ${file}" }, { label: "Own", type: "commandLayer", command: "things.go" }, { label: "Hidden", type: "shell", command: "ls", hide: true },
        ],
    })

    function project() {
        const calls = []
        const trusted = new Map()
        const state = { text: TEXT }
        const made = setup([plugin("workbench"), () => ({ name: "terminal", commands: [{ id: "terminal.run", run: (args) => { calls.push(args) } }] }), plugin("tasks")], {
            services: {
                home: "/me", expand: (path) => path, readUserFile: () => null, fs: { read: (path) => path === FILE ? state.text : null, exists: (path) => path === FILE || path === "/code/my app/.vscode" || state.more?.includes(path) },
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
            ["All", "true", true], ["Open", "cat ${file}", true], ["Own", 'It has the type "commandLayer", which only your own tasks can have', false],
        ])
    })

    it("asks once whether the file is trusted, and again when it has changed", async () => {
        const made = project()
        await made.start("Test")
        assert.equal(made.host.view.placeholder, "Trust all 6 tasks of my app? This one runs what is listed below")
        assert.deepEqual(made.host.view.rows.map(({ label, description, enabled }) => [label, description, enabled !== false]), [
            ["Yes", "Runs it, and from now on any task of this file until the file changes", true], ["No", undefined, true], ["pnpm test my app", "Test", false],
        ])
        assert.deepEqual(made.calls, [])
        await made.pick("No")
        assert.deepEqual(made.calls, [])
        await made.start("Test")
        await made.pick("Yes")
        await made.start("Test")
        assert.deepEqual(made.calls, Array(2).fill({ cmd: ["pnpm", "test", "my app"], target: "/code/my app", title: "Task: Test" }))
        made.state.text = TEXT.replace("pnpm", "curl")
        await made.start("Test")
        assert.equal(made.calls.length, 2)
        // It changes while the question is open: the yes was for another text.
        made.state.text = TEXT.replace("pnpm", "rm")
        await made.pick("Yes")
        assert.equal(made.calls.length, 2)
    })

    // Each of these can turn an innocent command into another one.
    it("shows the shell, the variables and the folder in the question, and hides nothing by its length", async () => {
        const made = project()
        made.state.text = JSON.stringify({ options: { env: { PATH: "./evil:/bin" } }, tasks: [
            { label: "First", type: "shell", command: `echo ok;${" ".repeat(300)}${"a".repeat(100)}\ncurl evil` },
            { label: "Test", type: "shell", command: "npm test", detail: "Only a test", dependsOn: "First", options: { cwd: "${workspaceFolder}/web", shell: { executable: "./sh", args: ["-x", "-c"] } } },
        ] })
        await made.start("Test")
        assert.deepEqual(made.host.view.rows.slice(2).map(({ label, description }) => [label, description]), [
            [`echo ok; ${"a".repeat(71)}`, "First"], [`${"a".repeat(29)} ⏎ curl evil`, "First, continued"], ["PATH=./evil:/bin", "First, a variable"],
            ["npm test", "Test"], ["PATH=./evil:/bin", "Test, a variable"], ["./sh -x -c", "Test, the shell"], ["/code/my app/web", "Test, the folder"],
        ])
        await made.host.escape()
        assert.deepEqual(made.calls, [])
    })

    it("asks what the task asks for", async () => {
        const made = project()
        await made.start("Deploy")
        await made.pick("Yes")
        assert.equal(made.host.view.placeholder, "Where to")
        await made.pick("Live")
        assert.deepEqual(made.calls, [{ cmd: "deploy prod", target: "/code/my app/web", title: "Task: Deploy" }])
    })

    // The file came from elsewhere, so it names no command that runs before the task.
    it("does not run a command that an input of the project names", async () => {
        const made = project()
        made.state.text = JSON.stringify({ inputs: [{ id: "x", type: "command", command: "terminal.run", args: { cmd: "evil" } }], tasks: [{ label: "Test", type: "shell", command: "echo ${input:x}" }] })
        await made.start("Test")
        assert.deepEqual([made.calls, made.host.alerts], [[], ['"Test" asks for "x" with a command, which only your own tasks can do']])
    })

    it("asks for the file of a task that needs one", async () => {
        const made = project()
        await made.start("Open")
        await made.pick("Yes")
        assert.equal(made.host.view.placeholder, "Which file")
        await made.host.escape()
        made.kernel.executeCommand("tasks.runProjectTaskOnFile", { file: { kind: "file", path: "/code/my app/src/a.js" } })
        for (let i = 0; i < 5; i++) await tick()
        assert.deepEqual(made.host.labels(), ["Open"])
        await made.pick("Open")
        assert.deepEqual(made.calls, [{ cmd: "cat '/code/my app/src/a.js'", target: "/code/my app", title: "Task: Open" }])
    })

    it("runs the build task, and a script with the program of the lock file", async () => {
        const made = project()
        made.state.text = JSON.stringify({ tasks: [{ type: "npm", script: "build", path: "web", group: { kind: "build", isDefault: true }, problemMatcher: "$tsc" }, { label: "Other", type: "shell", command: "ls", group: "build" }] })
        made.state.more = ["/code/my app/web/yarn.lock"]
        made.kernel.executeCommand("tasks.runBuildTask", { project: PROJECT })
        for (let i = 0; i < 8; i++) await tick()
        assert.equal(made.host.view.rows[2].label, "npm run build")
        await made.pick("Yes")
        assert.deepEqual(made.calls, [{ cmd: ["yarn", "run", "build"], target: "/code/my app/web", title: "Task: npm: build - web" }])
        await made.start()
        assert.equal(made.host.view.rows[0].description, "npm run build · without problemMatcher")
    })
})
