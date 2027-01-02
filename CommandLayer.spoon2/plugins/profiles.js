/**
 * A profile is a set of settings, keys, tasks and snippets with a name, such as Work, as in [VS Code](https://code.visualstudio.com/docs/configure/profiles). What you have today is the profile Default. One profile is active, and each Mac remembers its own.
 *
 * | Command | What it does |
 * |---|---|
 * | New Profile… | Asks for a name and what to start from: a copy of a profile, or nothing. Then it is active |
 * | Switch Profile… | Changes to another one |
 * | Change Profile Icon… | Gives it another icon in these lists |
 * | Delete Profile… | Puts it in the Trash |
 *
 * ## Like Raycast, Alfred, Spotlight or VS Code
 *
 * "Like" in New Profile… makes the launcher more like another tool: its look, its keys and, where it is known, its ranking. This goes over what you start from: with Copy of Default you keep your links, your favorites and your own keys.
 *
 * | | Opens with | Looks | Its keys and words |
 * |---|---|---|---|
 * | Raycast | `alt+space` | One line for each row | `cmd+return` Reveal in Finder, `ctrl+n` and `ctrl+p` down and up, `cmd+f` Add to Favorites, `shift+cmd+up` and `shift+cmd+down` move a favorite, `cmd+w` closes, `cmd+,` Settings |
 * | Alfred | `alt+space` | Only a large search field until you type | `cmd+return` Reveal in Finder, `cmd+y` Quick Look, `alt+cmd+c` Clipboard, `cmd+,` Settings. The words `open`, `google`, `wiki`, `amazon`, `maps`, `lock`, `sleep`, `sleepdisplays`, `screensaver`, `restart`, `shutdown`, `logout`, `emptytrash`, `eject`, `quitall`, `volup`, `voldown`, `mute` and `snip` |
 * | Spotlight | `cmd+space` | Only a large search field until you type | `cmd+1` Applications, `cmd+2` Files, `cmd+3` Commands, `cmd+4` Clipboard, `cmd+r` Reveal in Finder |
 * | VS Code | Your key | Small rows | `ctrl+r` Projects, `ctrl+w` Windows, `cmd+,` Settings |
 *
 * - **Ranking.** Raycast: what you use often and lately comes first, and while you type the better match wins. VS Code: what you used last comes first, also while you type, and the letters match as in its command palette. Alfred and Spotlight do not say how they order, so the ranking stays that of the profile you start from.
 * - It comes close and is not the same. In Alfred, `cmd+1` to `cmd+9` pick a row, a space finds files and the right arrow shows the actions. Here the word `open` finds files and `cmd+k` shows the actions.
 * - The looks need the Spoon [RichChooser](https://saemeon.github.io/CommandLayer.spoon2/plugin-richchooser.html), and the clipboard needs the app [Maccy](https://maccy.app).
 * - The other tool has to be closed or have another key, or both take the same one. For `cmd+space`, switch off "Show Spotlight search" in System Settings, Keyboard, Keyboard Shortcuts.
 * - It is a start: everything is in the files of the profile, where you can change it.
 *
 * ## More about profiles
 *
 * - **Its files** are in `profiles/Work/` beside your `settings.json`: `settings.json`, `keybindings.json`, `tasks.json` and the folder `snippets/`. What you change in the settings window goes into the active profile, and "Open Settings (JSON)" opens its file.
 * - **From Default.** A new profile can take its settings, keys, tasks or snippets from Default. It then has no such file, and a change counts in both. To undo this, put the file into its folder.
 * - **A setting for all profiles.** Name it in `"workbench.settings.applyToAllProfiles"`, for example `["quickOpen.iconTheme"]`. Its value then comes from the `settings.json` of Default, in every profile. VS Code has the same setting.
 * - **Plugins** are switched on and off in the settings, so each profile has its own. Your `plugins/`, `sites/` and `templates/`, and the passwords and tokens, are the same in all profiles.
 * - **History** is what you used and the texts you typed, which decide the order of the rows. All profiles have the one of Default, so each knows what you use. With "Its own" in New Profile… it begins empty: good for Work, so that nothing private comes up there.
 * - **`profile.json`** in the folder of a profile holds these two. `icon` is the name of a [codicon](https://microsoft.github.io/vscode-codicons/dist/codicon.html) that the list **Icons** has. Change them there at any time: `{ "icon": "briefcase", "ownHistory": true }`.
 * - An empty profile has the keys that the launcher comes with. If you open the launcher with another key, copy your keys or take them from Default.
 *
 * A key that changes to a profile, and one that works only in it:
 *
 * ```json
 * { "key": "ctrl+alt+w", "command": "profiles.switchProfile", "args": { "profile": "Work" }, "global": true },
 * { "key": "ctrl+alt+m", "command": "quickOpen", "args": { "picker": "browser.tabs" }, "when": "currentProfile == 'Work'", "global": true }
 * ```
 *
 * ## Changelog
 *
 * - 0.3.1 (2027-01-02): The choice of another tool is called Like.
 * - 0.3.0 (2027-01-02): A profile can have an icon, and a history of its own.
 * - 0.2.0 (2027-01-02): Makes a profile like Raycast, Alfred, Spotlight or VS Code.
 * - 0.1.0 (2027-01-02): Makes, switches and deletes profiles.
 *
 * ## For keys and plugins of your own
 *
 * - Context keys: `currentProfile` (its name, or `Default`), `hasProfiles`.
 * - `profiles.changeProfileIcon` with `{ profile, icon }`. `profiles.switchProfile` and `profiles.deleteProfile` with `{ profile }`, `profiles.newProfile`.
 */

// Makes profiles and changes between them. Which file counts is decided by `host/profiles.js`.

"use strict"

const { asker } = require("../lib/fill.js")
const { symbolFor } = require("./codicons.js")
const jsonc = require("../lib/jsonc.js")
const jsoncedit = require("../lib/jsoncedit.js")
const { TOOLS, laidOver, has } = require("../lib/liketools.js")

const DEFAULT = "Default"
const OWN = "Its own"
const EMPTY = "Empty"
const PLAIN = "No other tool"
const SNIPPETS = "snippets"
const ABOUT = "profile.json"
const NO_ICON = "None"
// Some of VS Code's codicons. `profile.json` can name any other one.
const ICONS = {
    Briefcase: "briefcase", Home: "home", "Graduation Cap": "mortar-board", Book: "book", Code: "code", Terminal: "terminal", Globe: "globe", Person: "person",
    "Light Bulb": "lightbulb", Lightning: "zap", Heart: "heart", Flame: "flame", Coffee: "coffee", Game: "game", Music: "music",
}
const FIELDS = {
    icon: (value) => typeof value === "string" && symbolFor(value) ? null : "needs the name of a codicon, such as briefcase",
    ownHistory: (value) => typeof value === "boolean" ? null : "needs true or false",
}
const PARTS = {
    "settings.json": { title: "Settings", empty: "{\n  \"$schema\": \"./settings.schema.json\"\n}\n" },
    "keybindings.json": { title: "Keys", empty: "[\n]\n" },
    "tasks.json": { title: "Tasks", empty: "{\n  \"version\": \"2.0.0\",\n  \"tasks\": []\n}\n" },
    [SNIPPETS]: { title: "Snippets", empty: undefined },
}

// What another tool changes.
const CHANGED = ["settings.json", "keybindings.json"]

module.exports = (cl) => {
    const profiles = () => cl.host.profiles
    const names = () => profiles()?.list() ?? []
    const aboutOf = (name) => profiles()?.about?.(name) ?? { value: undefined, error: null }
    const symbolOf = (name) => symbolFor(aboutOf(name).value?.icon) ?? (name === "" ? "gearshape" : "person")
    for (const name of names()) {
        const { value, error } = aboutOf(name)
        const file = `profiles/${name}/${ABOUT}`
        if (error) cl.problem(`${file}: ${error}`)
        else if (value !== undefined && (typeof value !== "object" || value === null || Array.isArray(value))) cl.problem(`${file}: needs { } around what it says`)
        else for (const [key, each] of Object.entries(value ?? {})) {
            const mistake = Object.hasOwn(FIELDS, key) ? FIELDS[key](each) : "has no effect here"
            if (mistake) cl.problem(`${file}: "${key}" ${mistake}`)
        }
    }
    const nameOf = (profile) => profile || DEFAULT
    const FAILED = { code: 1 }
    const fail = (message) => { cl.alert(message); return FAILED }

    // What is wrong with a name for a folder, or nothing.
    function mistakeIn(name) {
        if (!name || /^\.|[/:\\]/.test(name)) return "A profile needs a name without / or :, which does not begin with a dot"
        // The disk of a Mac sees no difference between capitals and small letters.
        return [DEFAULT, ...names()].some((each) => each.toLowerCase() === name.toLowerCase()) ? `There is a profile "${name}" already` : null
    }

    function change(profile) {
        profiles().set(profile)
        // Before it loads again, so that a mistake in the files is what stays on the screen.
        cl.alert(`Profile: ${nameOf(profile)}`)
        cl.host.restart()
    }

    function switchProfile({ profile }) {
        if (profile !== DEFAULT && !names().includes(profile)) return fail(`There is no profile "${profile}"`)
        change(profile === DEFAULT ? "" : profile)
        return undefined
    }

    // The text of a file with what makes the launcher like another tool.
    function withTool(text, part, tool) {
        const changed = part === "settings.json" ? TOOLS[tool].settings : TOOLS[tool].keybindings
        const { value, error } = jsonc.parse(text)
        let made = { text, error }
        for (const [key, over] of Object.entries(changed)) {
            if (made.error) throw new Error(`${part}: ${made.error}`)
            if (Array.isArray(changed)) { if (!has(value ?? [], over)) made = jsoncedit.set(made.text, [-1], over) }
            else made = jsoncedit.set(made.text, [key], laidOver(value?.[key], over))
        }
        if (made.error) throw new Error(`${part}: ${made.error}`)
        return made.text
    }

    // What a new profile has of a part, by the name of each file. A part that the source takes from
    // Default is copied from there.
    function filesOf(part, source, tool) {
        if (part !== SNIPPETS) {
            const text = (source === null ? null : cl.host.readUserFile(part, source)) ?? PARTS[part].empty
            return { [part]: tool && CHANGED.includes(part) ? withTool(text, part, tool) : text }
        }
        if (source === null) return {}
        const found = cl.host.fs.list(`${cl.host.userDir()}/${cl.host.userName(SNIPPETS, source)}`).filter((file) => /\.(?:code-snippets|json)$/.test(file))
        return Object.fromEntries(found.map((file) => [`${part}/${file}`, cl.host.readUserFile(`${part}/${file}`, source) ?? ""]))
    }

    async function newProfile() {
        const all = ["", ...names()]
        const from = [...all.map((name) => `Copy of ${nameOf(name)}`), EMPTY]
        const answers = await asker(cl, "New Profile")([
            { name: "name", placeholder: "Name" },
            { name: "source", placeholder: "Start from", options: from },
            { name: "tool", placeholder: "Like", options: [PLAIN, ...Object.keys(TOOLS)] },
            { name: "icon", placeholder: "Icon", options: [NO_ICON, ...Object.keys(ICONS)] },
            ...Object.entries(PARTS).map(([part, { title }]) => ({ name: part, placeholder: title, options: [OWN, `From ${DEFAULT}`] })),
            { name: "history", placeholder: "History", options: [`From ${DEFAULT}`, `${OWN}, empty at first`] },
        ])
        if (!answers) return FAILED
        const name = String(answers.name).trim()
        const mistake = mistakeIn(name)
        if (mistake) return fail(mistake)
        const tool = Object.hasOwn(TOOLS, answers.tool) ? answers.tool : undefined
        // What another tool changes is a file of the profile's own, and then begins as the one of Default.
        const isOwn = (part) => answers[part] === OWN
        const own = Object.keys(PARTS).filter((part) => isOwn(part) || (tool && CHANGED.includes(part)))
        const ownHistory = String(answers.history).startsWith(OWN)
        if (!own.length && !ownHistory) return fail("A profile needs something of its own")
        const source = all[from.indexOf(answers.source)] ?? null
        const about = { ...(Object.hasOwn(ICONS, answers.icon) ? { icon: ICONS[answers.icon] } : {}), ...(ownHistory ? { ownHistory } : {}) }
        const files = Object.keys(about).length ? { [ABOUT]: `${JSON.stringify(about, null, 2)}\n` } : {}
        // All is made before anything is written, so that a mistake leaves no half profile.
        try {
            for (const part of own) Object.assign(files, filesOf(part, isOwn(part) ? source : "", tool))
        } catch (error) {
            return fail(error.message)
        }
        const isWritten = (!own.includes(SNIPPETS) || profiles().write(name, SNIPPETS) !== false) && Object.entries(files).every(([file, text]) => profiles().write(name, file, text) !== false)
        if (!isWritten) return fail(`The profile "${name}" could not be written`)
        change(name)
        return undefined
    }

    function setIcon({ profile, icon }) {
        if (!names().includes(profile)) return fail(`There is no profile "${profile}"`)
        const file = `profiles/${profile}/${ABOUT}`
        const { text, error } = jsoncedit.set(cl.host.readUserFile(file), ["icon"], icon || undefined)
        if (error) return fail(`${file}: ${error}`)
        return profiles().write(profile, ABOUT, text) === false ? fail(`${file} could not be written`) : undefined
    }

    async function deleteProfile({ profile }) {
        if (!names().includes(profile)) return fail(`There is no profile "${profile}"`)
        const wasActive = profiles().current() === profile
        const { code } = await profiles().trash(profile)
        if (code !== 0) return fail(`The profile "${profile}" could not be put in the Trash`)
        if (wasActive) change("")
        return undefined
    }

    const optionsOf = (all) => all.map((name) => ({ label: name, value: name, icon: { symbol: symbolOf(name === DEFAULT ? "" : name) }, description: name === nameOf(profiles().current()) ? "Active" : "" }))
    const command = (id, title, description, symbol, run, more = {}) => ({ id: `profiles.${id}`, title, description, category: "Profiles", icon: { symbol }, run, ...more })

    return {
        name: "profiles", displayName: "Profiles", version: "0.3.1",
        description: "Sets of settings, keys, tasks and snippets with a name, such as Work and Private, and commands to change between them, as in VS Code.",
        categories: ["The Launcher"],
        links: { "VS Code": "https://code.visualstudio.com/docs/configure/profiles" },
        commands: [
            command("switchProfile", "Switch Profile…", "Changes to other settings, keys, tasks and snippets.", "person.2", switchProfile, {
                when: "hasProfiles", args: { profile: { options: () => optionsOf([DEFAULT, ...names()]), placeholder: "Which profile" } },
            }),
            command("newProfile", "New Profile…", "Makes settings, keys, tasks and snippets with a name, and changes to them.", "plus", newProfile),
            command("changeProfileIcon", "Change Profile Icon…", "Gives a profile another icon in these lists.", "paintpalette", setIcon, {
                when: "hasProfiles", args: {
                    profile: { options: () => optionsOf(names()), placeholder: "Which profile" },
                    icon: { options: [...Object.entries(ICONS).map(([label, value]) => ({ label, value, icon: { symbol: symbolFor(value) } })), { label: NO_ICON, value: "", icon: { symbol: "person" } }], placeholder: "Which icon" },
                },
            }),
            command("deleteProfile", "Delete Profile…", "Puts its files in the Trash.", "trash", deleteProfile, {
                when: "hasProfiles", args: { profile: { options: () => optionsOf(names()), placeholder: "Delete which profile" } },
                confirm: ({ profile }) => `Put the profile "${profile}" in the Trash?`,
            }),
        ],
        context: {
            currentProfile: () => nameOf(profiles()?.current() ?? ""),
            hasProfiles: () => names().length > 0,
        },
    }
}
