// The host: everything the launcher needs from Hammerspoon. The kernel and the plugins
// reach the world only through the object `create()` returns, so the Node tests can put a
// fake in its place.

"use strict"

const presenterModule = require("./presenter.js")

// Where command line tools are looked for, since Hammerspoon has no login shell's PATH.
const PATH = ["/opt/homebrew/bin", "/usr/local/bin", "/usr/bin", "/bin", "/usr/sbin", "/sbin"]

/**
 * Runs a program and resolves with its exit code and output. It never rejects.
 * @param {string} command A full path, or a name looked up on the PATH
 * @param {string[]} [args]
 * @param {{ cwd?: string, input?: string, signal?: AbortSignal, env?: Record<string, string> }} [options]
 *   `signal` ends the program when it aborts
 * @returns {Promise<{ code: number, stdout: string, stderr: string }>}
 */
function exec(command, args = [], options = {}) {
    return new Promise((resolve) => {
        if (options.signal?.aborted) {
            resolve({ code: -1, stdout: "", stderr: "aborted" })
            return
        }
        const direct = command.includes("/")
        const environment = {
            ...hs.appinfo.environment,
            PATH: [...PATH, hs.appinfo.environment.PATH ?? ""].join(":"),
            ...(options.env ?? {}),
        }
        let stdout = ""
        let stderr = ""
        const task = hs.task.create(
            direct ? command : "/usr/bin/env",
            direct ? args : [command, ...args],
            (code, reason, error) => resolve({ code, stdout, stderr: stderr || error || "" }),
            environment,
            (stream, data) => { if (stream === "stdout") stdout += data; else stderr += data },
        )
        if (options.cwd) task.workingDirectory = options.cwd
        task.start()
        if (options.input !== undefined) {
            task.sendInput(options.input)
            task.closeInput()
        }
        options.signal?.addEventListener("abort", () => { if (task.isRunning) task.terminateProcessGroup() })
    })
}

/**
 * Describes a running application as plain data.
 * @param {HSApplication | null} app
 * @returns {{ id: string, name: string, pid: number, path: string | null, hidden: boolean } | null}
 */
function describeApplication(app) {
    if (!app) return null
    return { id: app.bundleID ?? app.name ?? String(app.pid), name: app.name ?? "", pid: app.pid, path: app.bundlePath, hidden: app.isHidden }
}

/**
 * Creates the host.
 * @param {{ userDir: string, width: number, rows: number }} spoon The Spoon's settings, read when used
 */
function create(spoon) {
    const presenter = presenterModule.create(spoon)
    const home = hs.fs.homeDirectory()
    const expand = (path) => path === "~" ? home : path.startsWith("~/") ? home + path.slice(1) : path
    /** @type {HSUIAlert | null} */
    let lastAlert = null

    const host = {
        presenter,
        home,
        expand,
        exec,
        now: () => Date.now(),

        alert(text, seconds = 3) {
            lastAlert?.close()
            lastAlert = hs.ui.alert(text).duration(seconds).show()
        },

        log(level, text) {
            if (level === "error") console.error(`[CommandLayer] ${text}`)
            else console.log(`[CommandLayer] ${text}`)
        },

        // Files of the person: settings.json, keybindings.json, state.json, plugins/.
        userDir: () => expand(spoon.userDir),
        readUserFile: (name) => hs.fs.read(`${expand(spoon.userDir)}/${name}`),
        writeUserFile(name, text) {
            const dir = expand(spoon.userDir)
            if (!hs.fs.isDirectory(dir)) hs.fs.mkdir(dir)
            return hs.fs.write(`${dir}/${name}`, text)
        },
        saveState: (state) => host.writeUserFile("state.json", JSON.stringify(state)),

        fs: {
            read: (path) => hs.fs.read(expand(path)),
            exists: (path) => hs.fs.exists(expand(path)),
            isDirectory: (path) => hs.fs.isDirectory(expand(path)),
            list: (path) => hs.fs.list(expand(path)) ?? [],
            modified: (path) => hs.fs.attributes(expand(path))?.modificationDate ?? 0,
        },

        // Opens a URL or a path with the system, as /usr/bin/open does.
        open: (target, options = {}) => {
            const args = []
            if (options.bundle) args.push("-b", options.bundle)
            if (options.application) args.push("-a", options.application)
            if (options.reveal) args.push("-R")
            if (options.text) args.push("-t")
            return exec("/usr/bin/open", [...args, ...[].concat(target)])
        },

        clipboard: {
            read: () => hs.pasteboard.readString(),
            write: (text) => hs.pasteboard.writeString(text),
        },

        applications: {
            running: () => hs.application.runningApplications()
                .filter((app) => app.kind === "standard").map(describeApplication),
            frontmost: () => describeApplication(hs.application.frontmost()),
            launchOrFocus: (id) => hs.application.launchOrFocus(id),
            hide: (id) => { hs.application.matchingBundleID(id)?.hide() },
            quit: (id) => hs.application.matchingBundleID(id)?.kill() ?? false,
        },

        after: (seconds, fn) => hs.timer.doAfter(seconds, fn),
    }
    return host
}

module.exports = { create, exec }
