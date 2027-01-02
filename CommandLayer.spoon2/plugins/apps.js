/**
 * `Quit`, `Restart`, `Force Quit`, `Hide` and `Hide Others` take the app in front. `cmd+k` on an app that runs has them too.
 *
 * ```launcher
 * # What can be done with an app is under cmd+k
 * type notes
 * press cmd+k
 * ```
 *
 * - `Quit` and `Restart` let the app ask to save. `Restart` opens it again once it has quit. If it has not quit after 30 seconds, `Restart` leaves it as it is.
 * - `Force Quit` does not ask the app, so anything unsaved is lost.
 * - `Hide` hides its windows, and `Hide Others` those of all other apps.
 *
 * `Quit` and `Restart` ask first, unless you switch `apps.confirmQuit` off. `Force Quit` always asks.
 *
 * `Quit All Apps…` quits every app that has an icon in the Dock, and `Quit All but This…` all but the one you picked. Both always ask first. They leave Finder and Hammerspoon running, and each app can still ask to save.
 *
 * ## Changelog
 *
 * - 0.1.2 (2027-01-02): No change for you: shared code.
 * - 0.1.1 (2027-01-02): `cmd+return` shows an app in Finder.
 *
 * ## For keys and plugins of your own
 *
 * - Kinds of rows: `app`.
 * - Context keys: `frontmostApp`, `frontmostAppID`, `frontmostAppName`, item key `appRunning`.
 * - `apps.open`, `apps.toggle`, `apps.quit`, `apps.restart`, `apps.forceQuit`, `apps.hideOthers`, `apps.quitAllButThis` with `{ app }`, `apps.quitAll`.
 */

// Every installed application, as Spotlight lists them: launch, focus, hide, quit, restart.

"use strict"

const { nameOf } = require("../lib/paths.js")
const { waiting } = require("../lib/wait.js")

const QUERY = 'kMDItemContentType == "com.apple.application-bundle"'

/**
 * Reads the lines `mdfind -attr` prints: a path, then `name = value` fields, three spaces apart.
 * @param {string} stdout
 * @returns {{ path: string, id: string | null, name: string, lastUsed: string | null }[]}
 */
function parseApplications(stdout) {
    const apps = []
    for (const line of stdout.split("\n")) {
        const [path, ...fields] = line.split("   ")
        if (!path.endsWith(".app")) continue
        const values = {}
        for (const field of fields) {
            const at = field.indexOf(" = ")
            if (at > 0) values[field.slice(0, at)] = field.slice(at + 3)
        }
        const known = (value) => value === undefined || value === "(null)" ? null : value
        apps.push({
            path,
            id: known(values.kMDItemCFBundleIdentifier),
            name: (known(values.kMDItemDisplayName) ?? nameOf(path)).replace(/\.app$/, ""),
            lastUsed: known(values.kMDItemLastUsedDate),
        })
    }
    return apps
}

const FINDER = "com.apple.finder"

// Apps outside every folder of apps.searchPaths. Their folder is not searched: it holds the
// system's own helpers.
const ALWAYS = [{ path: "/System/Library/CoreServices/Finder.app", id: FINDER, name: "Finder", lastUsed: null }]

// How long a restart waits for the app to quit. One that asks to save something waits for the person.
const QUIT_SECONDS = 30
const QUIT_CHECK_SECONDS = 0.25

function plugin(cl) {
    /** @type {{ path: string, id: string | null, name: string, lastUsed: string | null }[] | null} */
    let installed = null
    let reading = null
    /** @type {WeakMap<object, Set<string>>} The running apps, read once per open */
    const runningIn = new WeakMap()

    // Asks Spotlight. The list is kept, shown at once on the next open, and read again behind it.
    function read() {
        reading ??= (async () => {
            const args = []
            for (const path of cl.setting("searchPaths")) args.push("-onlyin", cl.host.expand(path))
            for (const attr of ["kMDItemCFBundleIdentifier", "kMDItemDisplayName", "kMDItemLastUsedDate"]) args.push("-attr", attr)
            const result = await cl.exec("/usr/bin/mdfind", [...args, QUERY])
            reading = null
            if (result.code !== 0) {
                cl.log("error", `mdfind: ${result.stderr}`)
                return installed ?? []
            }
            const found = parseApplications(result.stdout)
            // One that Spotlight lists too has the same id, and the kernel shows a row once.
            const extra = ALWAYS.filter((app) => cl.host.fs.exists(app.path))
            const apps = [...found, ...extra].sort((a, b) => a.name.localeCompare(b.name))
            const changed = installed !== null && JSON.stringify(apps) !== JSON.stringify(installed)
            installed = apps
            if (changed) { cl.invalidate("apps"); cl.invalidate("apps.recent") }
            return apps
        })()
        return reading
    }

    function running(ctx) {
        let ids = runningIn.get(ctx)
        if (!ids) {
            ids = new Set(cl.host.applications.running().map((app) => app.id))
            runningIn.set(ctx, ids)
        }
        return ids
    }

    const row = (app, isRunning) => ({
        kind: "app", id: app.id ?? app.path, label: app.name, path: app.path,
        description: isRunning ? "Running" : undefined,
        keywords: [nameOf(app.path).replace(/\.app$/, ""), app.id ?? ""].filter((word) => word && word !== app.name),
        icon: app.id ? { app: app.id } : { file: app.path },
        command: "apps.open",
    })

    // The list of the last open is shown at once, with no wait, and read again behind it.
    function rows(query, ctx, choose = null) {
        const build = (all) => {
            const apps = choose ? choose(all, running(ctx)) : all
            const ignored = cl.setting("ignore")
            const ids = running(ctx)
            return apps.filter((app) => !ignored.includes(app.name)).map((app) => row(app, ids.has(app.id)))
        }
        if (installed === null) return read().then(build)
        read()
        return build(installed)
    }

    // The apps that run or were ever used, by the date macOS keeps, the latest first.
    const recentRows = (query, ctx) => rows(query, ctx, (apps, ids) => apps
        .filter((app) => app.lastUsed || ids.has(app.id))
        .sort((a, b) => (b.lastUsed ?? "").localeCompare(a.lastUsed ?? "")))

    // An app that is running, by an item's id.
    const isRunning = (ctx, item) => running(ctx).has(item.id)

    async function open({ app }) {
        const byId = app.id && !app.id.startsWith("/") ? await cl.host.applications.launchOrFocus(app.id) : false
        if (byId) return
        if (!app.path) { cl.alert(`Could not open ${app.label}`); return }
        const result = await cl.host.open(app.path)
        if (result.code !== 0) cl.alert(`Could not open ${app.label}`)
    }

    const wait = waiting(cl)

    async function restart({ app }) {
        // Nothing would be left to open it again.
        if (app.id === cl.host.hammerspoon.info().id) { cl.alert(`${app.label} cannot restart itself from here`); return }
        if (!cl.host.applications.quit(app.id)) { cl.alert(`${app.label} is not running`); return }
        for (let waited = 0; cl.host.applications.isRunning(app.id); waited += QUIT_CHECK_SECONDS) {
            if (waited >= QUIT_SECONDS) { cl.alert(`${app.label} did not quit, so it was not restarted`); return }
            await wait(QUIT_CHECK_SECONDS)
        }
        await open({ app })
    }

    // The apps with an icon in the Dock, without this one: the launcher runs in it.
    const others = (app) => cl.host.applications.running().filter(({ id }) => id !== cl.host.hammerspoon.info().id && id !== app?.id)

    // macOS keeps Finder running too.
    const quittable = (app) => others(app).filter(({ id }) => id !== FINDER)

    // Each app is asked to quit, so one can still ask to save.
    function quitAll(app) {
        const all = quittable(app)
        if (all.length === 0) { cl.alert("No app to quit"); return }
        const left = all.filter(({ id }) => !cl.host.applications.quit(id))
        if (left.length > 0) cl.alert(`Could not quit ${left.map(({ name }) => name).join(", ")}`)
    }

    // No question when there is nothing to quit.
    const quitQuestion = (what, app) => quittable(app).length > 0 ? `Quit ${what} (${quittable(app).length})? Finder and Hammerspoon stay.` : null

    const several = (apps) => apps.map(({ label }) => label).join(", ")
    const current = { kind: "app", when: "viewItem == 'app' && appRunning", current: "frontmostApp", preferCurrent: true }

    return {
        name: "apps", displayName: "Applications", version: "0.1.2",
        description: "Finds your installed applications with Spotlight, and opens one or switches to it. Press cmd+k to hide, quit, force quit or restart one, or to show it in Finder.",
        categories: ["Apps and Windows"],
        links: { Spotlight: "https://support.apple.com/guide/mac-help/mchlp1008/mac" },
        configuration: {
            searchPaths: {
                type: "array", items: { type: "string" },
                default: ["/Applications", "/System/Applications", "~/Applications",
                    "/System/Library/CoreServices/Applications", "/Applications/Xcode.app/Contents/Applications"],
                description: "The folders apps are listed from.",
            },
            ignore: { type: "array", items: { type: "string" }, default: [], description: "Names of apps that are never listed." },
            confirmQuit: { type: "boolean", default: true, description: "Ask before quitting or restarting an app. Force Quit and the commands that quit several apps always ask." },
        },
        commands: [
            { id: "apps.open", title: "Launch or Focus", category: "App", icon: { symbol: "app" }, palette: false, args: { app: { kind: "app", canPickMany: true } }, run: async ({ app: apps }) => { for (const app of apps) await open({ app }) } },
            {
                id: "apps.quit", title: "Quit", category: "App", icon: { symbol: "power" }, args: { app: { ...current, canPickMany: true } },
                confirm: ({ app: apps }) => cl.setting("confirmQuit") ? `Quit ${several(apps)}?` : null,
                run: ({ app: apps }) => { for (const app of apps) if (!cl.host.applications.quit(app.id)) cl.alert(`${app.label} is not running`) },
            },
            {
                id: "apps.hide", title: "Hide", category: "App", icon: { symbol: "eye.slash" }, args: { app: { ...current, canPickMany: true } },
                run: ({ app: apps }) => { for (const app of apps) cl.host.applications.hide(app.id) },
            },
            {
                id: "apps.toggle", title: "Toggle", description: "Opens the app, or hides it when it is in front.", category: "App", icon: { symbol: "app" }, palette: false, args: { app: { kind: "app" } },
                run: (args, ctx) => {
                    const { app } = args
                    if (!isRunning(ctx, app)) return open(args)
                    if (ctx.frontmostAppID === app.id) return cl.host.applications.hide(app.id)
                    return open(args)
                },
            },
            {
                id: "apps.restart", title: "Restart", description: "Quits the app and opens it again.", category: "App", icon: { symbol: "arrow.clockwise" }, args: { app: current },
                confirm: ({ app }) => cl.setting("confirmQuit") ? `Restart ${app.label}?` : null,
                run: restart,
            },
            {
                id: "apps.forceQuit", title: "Force Quit", description: "Ends the app without asking it. What is not saved is lost.", category: "App", icon: { symbol: "xmark.octagon" }, args: { app: { ...current, canPickMany: true } },
                confirm: ({ app: apps }) => `Force quit ${several(apps)}? Anything unsaved in ${apps.length > 1 ? "them" : "it"} is lost.`,
                run: ({ app: apps }) => { for (const app of apps) if (!cl.host.applications.forceQuit(app.id)) cl.alert(`Could not force ${app.label} to quit`) },
            },
            {
                id: "apps.hideOthers", title: "Hide Others", category: "App", icon: { symbol: "eye.slash" }, args: { app: current },
                run: ({ app }) => { for (const { id } of others(app)) cl.host.applications.hide(id) },
            },
            {
                id: "apps.quitAllButThis", title: "Quit All but This…", category: "App", icon: { symbol: "power" }, args: { app: current },
                confirm: ({ app }) => quitQuestion(`all apps but ${app.label}`, app),
                run: ({ app }) => quitAll(app),
            },
            {
                id: "apps.quitAll", title: "Quit All Apps…", category: "App", icon: { symbol: "power" },
                confirm: () => quitQuestion("all apps"),
                run: () => quitAll(),
            },
            {
                id: "apps.revealInFinder", title: "Reveal in Finder", category: "App", icon: { symbol: "folder" },
                args: { app: { kind: "app", when: "viewItem == 'app' && path" } },
                run: ({ app }) => cl.host.open(app.path, { reveal: true }),
            },
        ],
        keybindings: [{ key: "cmd+enter", command: "apps.revealInFinder", when: "viewItem == 'app'" }],
        sources: {
            apps: { mode: "list", kinds: ["app"], pickers: ["root"], rows: (query, ctx) => rows(query, ctx) },
            "apps.recent": { mode: "list", kinds: ["app"], pickers: ["recent"], rows: recentRows },
        },
        context: {
            // The app in front when the launcher opened, as an item and by its parts.
            frontmostApp: () => {
                const app = cl.host.applications.frontmost()
                return app ? { kind: "app", id: app.id, label: app.name, path: app.path } : undefined
            },
            frontmostAppID: (ctx) => ctx.frontmostApp?.id,
            frontmostAppName: (ctx) => ctx.frontmostApp?.label,
            appRunning: { item: true, get: isRunning },
        },
    }
}

module.exports = Object.assign(plugin, { parseApplications })
