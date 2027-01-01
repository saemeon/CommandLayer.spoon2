// macOS itself: opening and revealing things, the clipboard, sleep, restart and the lock, the trash,
// Emoji & Symbols, dictation, notifications, the screenshots, hidden files and Stage Manager.

"use strict"

// The items macOS adds to the Edit menu, in the languages with their own word for them.
const DICTATION = /dictat|diktat|dictée|dictado|ditado|dettatura/i
const EMOJI = /^emoji.*s[iíy]mb/i

// By bundle id: the app has lived in more than one folder.
const SCREENSHOT_BUNDLE = "com.apple.screenshot.launcher"

// How long a key waits for the modifiers of the key that asked for it to be let go.
const RELEASE_SECONDS = 0.05
const RELEASE_TRIES = 40

// Asking again while choosing costs nothing, and an app installed since is offered.
const OPENERS_SECONDS = 300

/**
 * Reads what to open from an item, and what the list of apps for it is kept under: its kind
 * and extension, or a URL's scheme.
 * @param {any} item A file, folder, project or url
 * @returns {{ target: string, key: string } | null}
 */
function openWithTarget(item) {
    if (item?.kind === "url") {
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

    // A key reaches the app that had focus only after the launcher has closed. A password field
    // has its Secure Input back only then too, and the key is dropped. The host is asked at that
    // moment, as the context key keeps the value it was first read with. The key exists only
    // while the plugin `secureinput` is on. `blocked` says what did not happen.
    // Bound to a key of its own, a command starts with that key's modifiers still down, and some
    // apps add them to the key: it waits for up to two seconds.
    const press = (modifiers, key, blocked, ctx, seconds = 0.1, tries = RELEASE_TRIES) => cl.host.after(seconds, () => {
        if (tries > 0 && cl.host.heldModifiers?.().length) { press(modifiers, key, blocked, ctx, RELEASE_SECONDS, tries - 1); return }
        const held = "secureInput" in ctx ? cl.host.secureInput() : null
        if (held) cl.alert(`${blocked}: Secure Input is on${held.app ? ` in ${held.app}` : ""}`)
        else cl.host.keyStroke(modifiers, key)
    })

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
        cl.alert(code === 0 ? `${label} can be removed` : `${label} stays: ${(stderr.trim() || stdout.trim()).split("\n")[0]}`)
    }

    // macOS's own shortcuts, so the system takes the picture.
    const capture = (id, title, modifiers, key) => ({
        id: `system.${id}`, title, category: "Screenshot", icon: { symbol: id.startsWith("copy") ? "doc.on.clipboard" : "camera" },
        run: (args, ctx) => press(modifiers, key, `${title} did not start`, ctx),
    })

    return {
        name: "system", displayName: "System",
        description: "Locks, restarts and shuts down the Mac, empties the trash, ejects disks, closes notifications, shows hidden files, switches Stage Manager, starts dictation and takes screenshots. Opens an item with an app you choose. Other plugins open and copy through it. Uses macOS itself.",
        commands: [
            { id: "system.open", run: (args) => open(args, "open", false) },
            { id: "system.reveal", run: (args) => open(args, "reveal", true) },
            {
                id: "system.openWith", title: "Open With…", category: "File", icon: { symbol: "arrow.up.forward.app" },
                args: {
                    // By name: some sources of links need an earlier answer, such as a repository.
                    target: {
                        kind: ["file", "folder", "project", "url"], pick: ["files", "projects", "browser.typedUrl"],
                        current: "currentFile", preferCurrent: true, placeholder: "Open what",
                    },
                    app: { pick: "system.openers", placeholder: "Open with", empty: "No app opens this" },
                },
                run: openWith,
            },
            { id: "system.copy", run: ({ text, isPrivate }) => isPrivate ? cl.host.clipboard.writePrivate(String(text ?? "")) : cl.host.clipboard.write(String(text ?? "")) },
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
            {
                id: "system.screenshotToolbar", title: "Show Toolbar", category: "Screenshot", keywords: ["recording", "capture"], icon: { symbol: "camera.viewfinder" },
                run: () => open({ bundle: SCREENSHOT_BUNDLE, title: "Screenshot" }, "open", false),
            },
            capture("captureScreen", "Capture Entire Screen", ["cmd", "shift"], "3"),
            capture("captureSelection", "Capture Selected Portion", ["cmd", "shift"], "4"),
            capture("copyScreen", "Copy Entire Screen", ["ctrl", "cmd", "shift"], "3"),
            capture("copySelection", "Copy Selected Portion", ["ctrl", "cmd", "shift"], "4"),
        ],
        sources: { "system.openers": { mode: "list", rows: openerRows }, "system.disks": { mode: "list", kinds: ["disk"], rows: diskRows } },
        context: { isDark: () => cl.host.isDark(), showsHiddenFiles, stageManager },
    }
}

module.exports = Object.assign(plugin, { openWithTarget, hiddenFilesScript })
