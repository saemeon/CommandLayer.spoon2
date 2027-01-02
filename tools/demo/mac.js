// A Mac that is not there, for the launcher to try on the home page: what the plugins read is made up, as in the
// pictures of the examples, and what they would do is only told.

"use strict"

const apps = require("../examples/apps.js")
const browser = require("../examples/browser.js")
const emoji = require("../examples/emoji.js")
const favorites = require("../examples/favorites.js")
const files = require("../examples/files.js")
const git = require("../examples/git.js")
const projects = require("../examples/projects.js")
const snippets = require("../examples/snippets.js")
const system = require("../examples/system.js")
const windows = require("../examples/windows.js")
const sum = require("./sum.js")

const HOME = "/Users/me"
const nameOf = (target) => String(target).split("/").filter(Boolean).at(-1) ?? ""
const APPS = Object.fromEntries([...apps.answers("mdfind").stdout.matchAll(/CFBundleIdentifier = (\S+) .*DisplayName = (.+)/g)].map(([, id, name]) => [id, name]))
const TAB = browser.answers("/usr/bin/osascript", ["-e", "set out to"])?.stdout.split("\n")[0].split("\t").slice(3) ?? []
const appOf = (id) => APPS[id] ?? "the app"

// The files, the folders that they are in, and what a person wrote. A plugin that looks for a free name needs to find one.
const FILES = files.answers("mdfind", ["-name", ""])?.stdout.split("\n") ?? []
const THERE = new Set([...FILES, "/System/Applications/Mail.app", ...projects.services.fs.list().flatMap((name) => [`${HOME}/Git/${name}`, `${HOME}/Git/${name}/.git`])]
    .flatMap((path) => path.split("/").map((_, index, parts) => parts.slice(0, index + 1).join("/"))))
const FOLDERS = [...THERE].filter((path) => path.startsWith(`${HOME}/`) && files.services.fs.isDirectory(path) && !path.endsWith(".git"))

/** What is missing in it does nothing, and the launcher tells only what was picked. */
const quiet = (given, answer = true) => new Proxy(given, { get: (all, name) => name in all ? all[name] : () => answer })

/** @param {(text: string) => void} tell Gets what would happen on a Mac */
function mac(tell) {
    const answers = (command, args, options) => {
        const program = nameOf(command)
        if (program === "bc") return sum(options?.input ?? "")
        if (program === "mdfind") {
            const query = args.join(" ")
            if (query.includes('== "public.folder"')) {
                const words = [...query.matchAll(/"\*(.+?)\*"/g)].map(([, word]) => word.toLowerCase())
                return { stdout: FOLDERS.filter((path) => words.every((word) => nameOf(path).toLowerCase().includes(word))).join("\n") }
            }
            return (query.includes("application-bundle") ? apps : files).answers(command, args)
        }
        if (["ls", "defaults"].includes(program)) return {}
        if (program === "plutil" || args?.at(-1)?.endsWith("emojimeta.dat")) return emoji.answers(command, args)
        // A script that is not for the tabs asks for the page in front, or does something with one.
        if (program === "osascript") return browser.answers(command, args) ?? { stdout: args[1].includes("://") ? "ok" : TAB.join("\n") }
        // Any other command of git is one that changes something.
        return (args?.some((each) => each.includes("refname")) ? git.answers(command, args) : undefined) ?? projects.answers(command)
    }
    return {
        home: HOME, now: () => Date.now(), after: (seconds, run) => { setTimeout(run, seconds * 1000) }, log() {},
        hasProgram: () => true, env: () => undefined, userName: (name) => name, userDir: snippets.services.userDir, userPath: (name) => `${snippets.services.userDir()}/${name}`,
        readUserFile: () => null, expand: (path) => path.replace(/^~/, HOME), isDark: () => false, ejectable: system.services.ejectable, defaultBrowser: browser.services.defaultBrowser,
        fs: {
            exists: (path) => THERE.has(path) || snippets.services.fs.exists(path) || path.endsWith("storage.json"), isDirectory: files.services.fs.isDirectory, modified: () => 1,
            list: (folder) => folder === `${HOME}/Git` ? projects.services.fs.list(folder) : snippets.services.fs.list(folder),
            read: (path) => snippets.services.fs.read(path) ?? projects.services.fs.read(path),
        },
        permissions: { granted: () => true },
        applications: quiet({
            ...apps.services.applications, frontmost: browser.services.applications.frontmost, isRunning: (id) => apps.services.applications.running().some((each) => each.id === id),
            launchOrFocus: (id) => { tell(`opens ${appOf(id)}`); return true }, hide: (id) => { tell(`hides ${appOf(id)}`); return true },
            quit: (id) => { tell(`quits ${appOf(id)}`); return true }, forceQuit: (id) => { tell(`quits ${appOf(id)} at once`); return true },
        }),
        windows: quiet({ ...windows.services.windows, focus: (id) => { const { title, app } = windows.services.windows.get(id); tell(`goes to the window “${title}” of ${app}`); return true } }),
        clipboard: { read: () => "", write: (text) => { tell(`copies “${text}”`); return true }, writeFiles: () => { tell("copies the file"); return true } },
        ...Object.fromEntries(["sleep", "lockScreen", "startScreenSaver", "restart", "keyStroke", "writeUserFile"].map((name) => [name, () => true])),
        notifications: quiet({}), menus: quiet({}, []), hammerspoon: { info: () => ({ id: "net.tenshu.Hammerspoon-2" }) }, heldModifiers: () => [], secureInput: () => false,
        open: async (target) => { tell(`opens ${[target].flat().join(", ")}`); return { code: 0, stdout: "", stderr: "" } },
        exec: async (command, args, options) => {
            await new Promise((resolve) => { setTimeout(resolve) })
            const answer = answers(command, args, options)
            if (!answer) tell(`runs ${[nameOf(command), ...args ?? []].join(" ")}`)
            return { code: 0, stdout: "", stderr: "", ...answer }
        },
    }
}

/** Stand-ins for plugins that the page does without, as others call their commands. */
const others = (tell) => Object.entries({
    terminal: { run: ({ cmd, title }) => `runs ${cmd ? [cmd].flat().join(" ") : title} in your terminal`, open: () => "opens the folder in your terminal" },
    editor: { open: ({ target }) => `opens ${nameOf(target)} in your editor` },
    applescript: { run: () => "asks macOS to do it" },
    appmenus: { select: ({ path }) => `chooses ${path.join(" > ")} in the menu of the app` },
}).map(([name, commands]) => () => ({
    name, commands: Object.entries(commands).map(([does, what]) => ({ id: `${name}.${does}`, title: does, palette: false, run: (args) => tell(what(args ?? {})) })),
}))

module.exports = { mac, others, settings: { ...projects.settings, ...favorites.settings } }
