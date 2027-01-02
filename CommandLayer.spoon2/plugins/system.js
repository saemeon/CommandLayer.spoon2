/**
 * Type the name of a command: `Lock Screen`, `Sleep`, `Sleep Displays`, `Start Screen Saver`, `Toggle Dark Mode`, `Toggle Hidden Files`, `Toggle Stage Manager` or `Start Dictation`. `Restart…`, `Shut Down…`, `Log Out…` and `Empty Trash…` ask first.
 *
 * ```launcher
 * # A disk is ejected from a list
 * type eject
 * press return
 * press down
 * ```
 *
 * Toggle Hidden Files shows or hides the files in Finder whose names start with a dot. Finder has to start again for it, so its windows close. While Finder is busy, such as with a copy, it does not quit and nothing changes.
 *
 * `Dismiss Notifications` closes the notifications on screen. Of a stack it clears all, and if Notification Centre is open, those in it too. It presses only their Close or Clear All, never another button such as Reply. It needs the permission to control other apps.
 *
 * `Eject…` lists the disks, sticks, disk images and network shares, and ejects the one you pick. When a disk cannot go, the alert says what macOS answers.
 *
 * Start Dictation picks the item of that name in the Edit menu of the app in front. An app without it cannot take dictation this way.
 *
 * ## Changelog
 *
 * - 0.1.4 (2027-01-02): No change for you: shared code.
 * - 0.1.3 (2027-01-02): `Open With…` also takes a tab.
 * - 0.1.2 (2027-01-02): Copying says "Copied".
 * - 0.1.1 (2027-01-02): The command `system.allowAccess` opens the page of System Settings for a permission.
 *
 * ## For keys and plugins of your own
 *
 * - Kinds of rows: `disk` (with `path`).
 * - Context keys: `isDark`, `showsHiddenFiles`, `stageManager`.
 * - `system.eject` with `{ disk }`, the source `system.disks`; `system.open` and `system.reveal` with `{ target, bundle, application, title }` (a path or URL; an alert when it fails, so prefer them to `cl.host.open`), `system.openWith` with `{ target, app: { path, name } }`, `system.copy` with `{ text, isPrivate }`, where `isPrivate` keeps it out of clipboard histories, and `system.paste` with `{ text }`. Both take `{ paths }` for files, and `{ copied: true }` for what is on the clipboard already. `system.copy` says "Copied", so a message of your own comes after it and takes its place; `system.allowAccess` with `{ id }`, which opens the page of System Settings for a permission, `system.sleepDisplays`, `system.toggleHiddenFiles`, `system.toggleStageManager`, `system.dismissNotifications`.
 */

// macOS itself: opening and revealing things, the clipboard, sleep, restart and the lock, the trash,
// Emoji & Symbols, dictation, notifications, hidden files and Stage Manager.

"use strict"

const { pressing } = require("../lib/press.js")
const { firstLine } = require("../lib/failed.js")

// The items macOS adds to the Edit menu, in the languages with their own word for them.
const DICTATION = /dictat|diktat|dictée|dictado|ditado|dettatura/i
const EMOJI = /^emoji.*s[iíy]mb/i

// Asking again while choosing costs nothing, and an app installed since is offered.
const OPENERS_SECONDS = 300

/**
 * Reads what to open from an item, and what the list of apps for it is kept under: its kind
 * and extension, or a URL's scheme.
 * @param {any} item A file, a folder, or what has a `url`
 * @returns {{ target: string, key: string } | null}
 */
function openWithTarget(item) {
    if (item?.url) {
        const scheme = /^([a-z][\w+.-]*):/i.exec(String(item.url ?? ""))?.[1]
        return scheme ? { target: item.url, key: `scheme:${scheme.toLowerCase()}` } : null
    }
    if (typeof item?.path !== "string" || item.path === "") return null
    const extension = /[^/]\.([^./]+)\/?$/.exec(item.path)?.[1]
    if (extension) return { target: item.path, key: `${item.kind}:.${extension.toLowerCase()}` }
    // The type of a file without an extension is read from the file, so it speaks for itself only.
    return { target: item.path, key: item.kind === "file" ? `path:${item.path}` : "folder" }
}

// The key that picked the command is let go only after it ran, and that would wake the displays.
const DISPLAYS_SECONDS = 1

// Finder reads the setting when it starts, and writes its own settings when it quits. It is asked
// to quit, not killed: while it copies files it stays, and then nothing changes.
const hiddenFilesScript = (shown) => `tell application "Finder" to quit
repeat 50 times
    if application "Finder" is not running then exit repeat
    delay 0.1
end repeat
if application "Finder" is running then error "Finder did not quit"
do shell script "/usr/bin/defaults write com.apple.finder AppleShowAllFiles -bool ${shown}"
launch application "Finder"`

// Those of a stack, or behind others, are there only after the first have gone.
const NOTIFICATIONS_SECONDS = 0.4
const NOTIFICATIONS_ROUNDS = 10

// The default first, then by name.
const byDefaultThenName = (a, b) => Number(b.isDefault) - Number(a.isDefault) || a.name.localeCompare(b.name)

function plugin(cl) {
    /** @type {Map<string, { apps: any[], at: number }>} */
    const openers = new Map()

    function openersOf({ target, key }) {
        const kept = openers.get(key)
        if (kept && cl.host.now() - kept.at < OPENERS_SECONDS * 1000) return kept.apps
        const apps = [...cl.host.openers(target)].sort(byDefaultThenName)
        // No app may be a file that is gone, so the next ask tries again.
        if (apps.length > 0) openers.set(key, { apps, at: cl.host.now() })
        return apps
    }

    function openerRows(query, ctx, signal, given) {
        const what = openWithTarget(given.target)
        return (what ? openersOf(what) : []).map((app) => ({
            label: app.name, description: app.isDefault ? "Default" : app.path, icon: { file: app.path },
            key: `opener:${app.path}`, value: { path: app.path, name: app.name },
        }))
    }

    async function openWith({ target: item, app }) {
        const what = openWithTarget(item)
        if (!what || !app?.path) return
        // Finder's whole selection, when the item stands for several. By path: two copies of an app share a bundle id.
        const target = item.paths?.length ? item.paths : what.target
        await cl.executeCommand("system.open", { target, application: app.path, title: app.name })
    }

    /**
     * Runs /usr/bin/open, which takes anything Launch Services knows.
     * @param {{ target?: string | string[], bundle?: string, application?: string, title?: string }} what
     * @param {string} verb
     * @param {boolean} reveal
     */
    async function open({ target, bundle, application, title }, verb, reveal) {
        const targets = [].concat(target ?? []).filter((each) => typeof each === "string" && each !== "")
        // Bare `open` opens a Finder window, so a missing target would look like it worked.
        if (targets.length === 0 && (reveal || !bundle)) return
        const result = await cl.host.open(targets, { bundle, application: bundle ? undefined : application, reveal })
        if (result.code !== 0) cl.alert(`Could not ${verb} ${title ?? targets[0] ?? bundle}`)
    }

    const press = pressing(cl)

    const script = (title, text) => cl.executeCommand("applescript.run", { title, script: text })

    // A switch of macOS as its settings have it. One that was never set is off.
    const isSet = async (domain, key) => /^(1|true|yes)$/i.test((await cl.exec("/usr/bin/defaults", ["read", domain, key])).stdout.trim())
    const showsHiddenFiles = () => isSet("com.apple.finder", "AppleShowAllFiles")
    const stageManager = () => isSet("com.apple.WindowManager", "GloballyEnabled")

    async function toggleStageManager() {
        const { code } = await cl.exec("/usr/bin/defaults", ["write", "com.apple.WindowManager", "GloballyEnabled", "-bool", String(!await stageManager())])
        if (code !== 0) cl.alert("Could not switch Stage Manager")
    }

    const sleepDisplays = () => cl.host.after(DISPLAYS_SECONDS, async () => {
        const { code } = await cl.exec("/usr/bin/pmset", ["displaysleepnow"])
        if (code !== 0) cl.alert("Could not put the displays to sleep")
    })

    // One of the actions in the Apple menu, or like them.
    // Other words people look for.
    const KEYWORDS = {
        emptyTrash: ["delete"], toggleDarkMode: ["light"], startDictation: ["speech", "voice"],
        sleepDisplays: ["screen", "monitor", "turn off"], toggleHiddenFiles: ["dotfiles", "invisible", "show", "finder"], toggleStageManager: ["windows"],
        dismissNotifications: ["close", "clear", "alerts", "banners"],
    }
    const action = (id, title, symbol, run, confirm = undefined) => ({ id: `system.${id}`, title, category: "System", ...(KEYWORDS[id] ? { keywords: KEYWORDS[id] } : {}), icon: { symbol }, ...(confirm ? { confirm } : {}), run })

    // Where an item is in the menus of an app, or null.
    function pathInMenus(app, title) {
        const find = (items, path) => {
            for (const item of items) {
                if (title.test(item.title) && !item.items) return [...path, item.title]
                const inside = item.items && find(item.items, [...path, item.title])
                if (inside) return inside
            }
            return null
        }
        return app ? find(cl.host.menus?.items(app) ?? [], []) : null
    }

    // No call and no key starts dictation for certain, but each app has it in its Edit menu.
    function startDictation(args, ctx) {
        const app = ctx.frontmostAppID
        const path = pathInMenus(app, DICTATION)
        if (!path) { cl.alert(`${ctx.frontmostAppName ?? "This app"} has no dictation in its Edit menu`); return undefined }
        return cl.executeCommand("appmenus.select", { app, path })
    }

    // The menus have the globe key for it, and ctrl+cmd+space opens it no more in every app. The key
    // is for an app without the item.
    function showEmoji(args, ctx) {
        const app = ctx.frontmostAppID
        const path = pathInMenus(app, EMOJI)
        return path ? cl.executeCommand("appmenus.select", { app, path }) : press(["ctrl", "cmd"], "space", "Emoji & Symbols did not open", ctx)
    }

    function dismissNotifications() {
        if (!cl.host.permissions.granted("accessibility")) {
            cl.alert("Hammerspoon may not control other apps yet, so it cannot close notifications")
            return cl.host.permissions.request("accessibility")
        }
        const close = (round) => {
            const { closed, left } = cl.host.notifications.close()
            if (closed && round < NOTIFICATIONS_ROUNDS) cl.host.after(NOTIFICATIONS_SECONDS, () => close(round + 1))
            else if (closed) cl.alert("There are still notifications on screen")
            else if (left) cl.alert(`${left === 1 ? "One notification" : `${left} notifications`} could not be closed`)
            else if (round === 1) cl.alert("Found no notifications on screen")
        }
        close(1)
        return undefined
    }

    const diskRows = () => cl.host.ejectable().map(({ path, name, isLocal, size }) => ({
        kind: "disk", id: path, path, label: name, isLocal, icon: { file: path },
        description: [isLocal ? "" : "Network", size >= 1e9 ? `${(size / 1e9).toFixed(size < 1e10 ? 1 : 0)} GB` : size ? `${Math.round(size / 1e6)} MB` : ""].filter(Boolean).join(" · "),
    }))

    // diskutil, since it says why a disk stays, such as a file on it that is open.
    async function eject({ disk: { path, label, isLocal } }) {
        const { code, stdout, stderr } = await cl.exec("/usr/sbin/diskutil", [isLocal === false ? "unmount" : "eject", path])
        cl.alert(code === 0 ? `${label} can be removed` : `${label} stays: ${firstLine(stderr) || firstLine(stdout)}`)
    }

    return {
        name: "system", displayName: "System", version: "0.1.4",
        description: "Locks, sleeps, restarts and shuts down the Mac, and logs out. Switches dark mode, hidden files and Stage Manager. Empties the trash, ejects disks, closes notifications and starts dictation. Opens an item with an app you choose.",
        categories: ["The Mac"],
        permissions: { "Control of Other Apps": "to close notifications and to start dictation", Automation: "of Finder and System Events, for the trash, hidden files, dark mode, restart, shut down and log out" },
        commands: [
            { id: "system.open", run: (args) => open(args, "open", false) },
            { id: "system.allowAccess", run: ({ id }) => cl.host.permissions.request(id) },
            { id: "system.reveal", run: (args) => open(args, "reveal", true) },
            {
                id: "system.openWith", title: "Open With…", description: "Opens the item with an app that you pick.", category: "File", icon: { symbol: "arrow.up.forward.app" },
                args: {
                    // By name: some sources of links need an earlier answer, such as a repository.
                    target: {
                        kind: ["file", "folder", "url"], pick: ["files", "projects", "browser.typedUrl"],
                        current: "currentFile", preferCurrent: true, placeholder: "Open what",
                    },
                    app: { pick: "system.openers", placeholder: "Open with", empty: "No app opens this" },
                },
                run: openWith,
            },
            {
                // The one place that says so. A caller that has more to say does it after this, in its place.
                id: "system.copy",
                run: ({ text, isPrivate, paths, copied }) => {
                    if (paths?.length) {
                        if (!cl.host.clipboard.writeFiles(paths)) { cl.alert("Could not copy the file"); return }
                    } else if (!copied) cl.host.clipboard[isPrivate ? "writePrivate" : "write"](String(text ?? ""))
                    cl.alert("Copied")
                },
            },
            {
                // Through the clipboard: typed keys drop characters on long text. What was pasted stays there.
                // `paths` pastes files themselves, as copied in Finder; `copied` what is on the clipboard already.
                id: "system.paste",
                run: ({ text, paths, copied }, ctx) => {
                    if (copied) { press(["cmd"], "v", "Copied, not pasted", ctx); return }
                    if (paths?.length) {
                        if (!cl.host.clipboard.writeFiles(paths)) { cl.alert("Could not copy the file"); return }
                    } else {
                        if (text === undefined || text === null || text === "") return
                        cl.host.clipboard.write(String(text))
                    }
                    press(["cmd"], "v", "Copied, not pasted", ctx)
                },
            },
            { id: "system.lockScreen", title: "Lock Screen", category: "System", icon: { symbol: "lock" }, run: () => cl.host.lockScreen() },
            action("sleep", "Sleep", "moon.zzz", () => cl.host.sleep()),
            action("sleepDisplays", "Sleep Displays", "display", sleepDisplays),
            action("startScreenSaver", "Start Screen Saver", "sparkles", () => cl.host.startScreenSaver()),
            action("restart", "Restart…", "arrow.clockwise", () => script("Restart", 'tell application "System Events" to restart'), "Restart this Mac?"),
            action("shutDown", "Shut Down…", "power", () => script("Shut Down", 'tell application "System Events" to shut down'), "Shut down this Mac?"),
            action("logOut", "Log Out…", "rectangle.portrait.and.arrow.right", () => script("Log Out", 'tell application "System Events" to log out'), "Log out now?"),
            // Finder fails on a trash that is empty already.
            action("emptyTrash", "Empty Trash…", "trash", () => script("Empty Trash", 'tell application "Finder" to if (count of items in trash) > 0 then empty trash'), "Empty the trash? This cannot be undone."),
            {
                id: "system.eject", title: "Eject…", category: "System", keywords: ["disk", "drive", "unmount", "usb"], icon: { symbol: "externaldrive" },
                args: { disk: { kind: "disk", pick: "system.disks", placeholder: "Which disk", empty: "No disk to eject" } }, run: eject,
            },
            { ...action("toggleDarkMode", "Toggle Dark Mode", "circle.lefthalf.filled", () => script("Toggle Dark Mode", 'tell application "System Events" to tell appearance preferences to set dark mode to not dark mode')), toggled: "isDark" },
            { ...action("toggleHiddenFiles", "Toggle Hidden Files", "eye", async () => script("Toggle Hidden Files", hiddenFilesScript(!await showsHiddenFiles()))), toggled: "showsHiddenFiles" },
            { ...action("toggleStageManager", "Toggle Stage Manager", "rectangle.3.group", toggleStageManager), toggled: "stageManager" },
            action("dismissNotifications", "Dismiss Notifications", "bell.slash", dismissNotifications),
            action("startDictation", "Start Dictation", "mic", startDictation),
            {
                id: "system.emojiAndSymbols", title: "Emoji & Symbols", category: "System", keywords: ["smiley", "characters"], icon: { symbol: "face.smiling" },
                run: showEmoji,
            },
        ],
        sources: { "system.openers": { mode: "list", rows: openerRows }, "system.disks": { mode: "list", kinds: ["disk"], rows: diskRows } },
        context: { isDark: () => cl.host.isDark(), showsHiddenFiles, stageManager },
    }
}

module.exports = Object.assign(plugin, { openWithTarget, hiddenFilesScript })
