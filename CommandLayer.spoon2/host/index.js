// The host: everything the launcher needs from Hammerspoon. The kernel and the plugins
// reach the world only through the object `create()` returns, so the Node tests can put a
// fake in its place.

"use strict"

const presenterModule = require("./presenter.js")
const keypanelModule = require("./keypanel.js")
const richchooserModule = require("./richchooser.js")
const taps = require("./taps.js")
const fieldkeys = require("./fieldkeys.js")
const profiles = require("./profiles.js")
const { encoded, textOf } = require("./output.js")

// Where command line tools are looked for, since Hammerspoon has no login shell's PATH.
const PATH = ["/opt/homebrew/bin", "/usr/local/bin", "/usr/bin", "/bin", "/usr/sbin", "/sbin"]

// What the launcher writes in the person's folder.
const WRITTEN = ["state.json", "status.json", "settings.schema.json", "keybindings.schema.json", "tasks.schema.json", "arrangements.json"]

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
        const program = command.includes("/") ? encoded(command, args) : encoded("/usr/bin/env", [command, ...args])
        const environment = {
            ...hs.appinfo.environment,
            PATH: [...PATH, hs.appinfo.environment.PATH ?? ""].join(":"),
            ...(options.env ?? {}),
        }
        let stdout = ""
        let stderr = ""
        const task = hs.task.create(
            program.command,
            program.args,
            (code, reason, error) => resolve({ code, stdout: textOf(stdout, (text) => hs.hashing.base64Decode(text)), stderr: stderr || error || "" }),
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
    }).catch((error) => ({ code: -1, stdout: "", stderr: String(error?.message ?? error) }))
}

/**
 * Creates the host.
 * @param {{ version?: string, userDir: string }} spoon The Spoon's settings, read when used
 * @returns {Record<string, any>}
 */
function create(spoon) {
    const presenter = Object.assign(presenterModule.create(), { displayName: "Hammerspoon Chooser" })
    const home = hs.fs.homeDirectory()
    const expand = (path) => path === "~" ? home : path.startsWith("~/") ? home + path.slice(1) : path
    // `isFile`, `isDirectory` and `attributes` do not follow a symbolic link, and dotfiles are
    // often linked, so a path is resolved first. One that does not exist stays as it is.
    const resolved = (path) => hs.fs.pathToAbsolute(expand(path)) ?? expand(path)
    /** @type {HSUIAlert | null} */
    let lastAlert = null

    /** @type {Record<string, any>} Services are added by the files in services/. */
    const host = {
        presenter,
        presenters: {
            richChooser: Object.assign(richchooserModule.create(presenterModule), { displayName: "RichChooser" }),
            grid: Object.assign(richchooserModule.create(presenterModule, "grid"), { displayName: "Grid", listsOnly: true }),
            keyPanel: Object.assign(keypanelModule.create(presenterModule.imageOf), { displayName: "Key Panel", keysOnly: true }),
        },
        home,
        version: spoon.version,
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

        // Files of the person: settings.json, keybindings.json, state.json, plugins/, sites/, snippets/.
        userDir: () => resolved(spoon.userDir),
        // `profile` is the active one when it is not given, and "" is the default one (`profiles.js`).
        readUserFile(name, profile) {
            const path = resolved(`${spoon.userDir}/${host.userName(name, profile)}`)
            // hs.fs.read logs an error for a file that is missing, and a missing file is normal.
            return hs.fs.isFile(path) ? hs.fs.read(path) : null
        },
        writeUserFile(given, text, profile) {
            const name = host.userName(given, profile)
            const dir = resolved(spoon.userDir)
            // A name can have a folder in it, such as `snippets/my.code-snippets`.
            const folder = name.includes("/") ? resolved(`${dir}/${name.slice(0, name.lastIndexOf("/"))}`) : dir
            if (!hs.fs.isDirectory(folder)) hs.fs.mkdir(folder)
            return hs.fs.write(resolved(`${dir}/${name}`), text)
        },
        // The JSON files of the person as one text, to tell whether a save changed anything:
        // those in the folder and one level below, without what the launcher writes itself, and the
        // same of the active profile.
        userFiles() {
            const dir = host.userDir()
            const names = (folder) => host.fs.list(folder).filter((name) => !name.startsWith(".")).sort()
            const filesIn = (folder) => names(`${dir}/${folder}`).flatMap((name) => host.fs.isDirectory(`${dir}/${folder}${name}`) ? names(`${dir}/${folder}${name}`).map((inner) => `${folder}${name}/${inner}`) : [`${folder}${name}`])
            const profile = host.profiles.current()
            const paths = [...filesIn(""), ...(profile ? filesIn(`profiles/${profile}/`) : [])]
            const isTheirs = (path) => /\.(?:jsonc?|code-snippets)$/.test(path) && !WRITTEN.includes(path.slice(path.lastIndexOf("/") + 1))
            return JSON.stringify(paths.filter(isTheirs).map((path) => [path, host.fs.read(`${dir}/${path}`)]))
        },
        saveState: (state) => host.writeUserFile("state.json", JSON.stringify(state)),

        hasProgram: (name) => PATH.some((folder) => hs.fs.exists(`${folder}/${name}`)),

        fs: {
            read: (path) => hs.fs.isFile(resolved(path)) ? hs.fs.read(resolved(path)) : null,
            readBytes: (path) => hs.fs.isFile(resolved(path)) ? hs.fs.withFile(resolved(path), "r", (file) => file.readBytes()) : null,
            exists: (path) => hs.fs.exists(expand(path)),
            isDirectory: (path) => hs.fs.isDirectory(resolved(path)),
            list: (path) => hs.fs.isDirectory(resolved(path)) ? hs.fs.list(resolved(path)) ?? [] : [],
            // Like hs.fs.read, hs.fs.attributes logs an error for a file that is missing.
            modified: (path) => hs.fs.exists(resolved(path)) ? hs.fs.attributes(resolved(path))?.modificationDate ?? 0 : 0,
        },

        after: (seconds, fn) => hs.timer.doAfter(seconds, fn),
        watchTaps: taps.watch,
        watchFieldKeys: fieldkeys.watch,
    }
    Object.assign(host, profiles(host))
    // Each file in services/ adds what one kind of plugin needs: `(host) => ({ name: service })`.
    for (const name of (hs.fs.list(`${__dirname}/services`) ?? []).filter((file) => file.endsWith(".js")).sort()) {
        Object.assign(host, require(`${__dirname}/services/${name}`)(host))
    }
    return host
}

module.exports = { create, exec }
