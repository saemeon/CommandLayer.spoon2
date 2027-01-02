/**
 * A profile is a set of settings, keys, tasks and snippets with a name, such as Work, as in [VS Code](https://code.visualstudio.com/docs/configure/profiles). What you have today is the profile Default. One profile is active, and each Mac remembers its own.
 *
 * | Command | What it does |
 * |---|---|
 * | New Profile… | Asks for a name and what to start from: a copy of a profile, or nothing. Then it is active |
 * | Switch Profile… | Changes to another one |
 * | Change Profile Icon… | Gives it another icon in these lists |
 * | Export Profile… | Writes it into one file, which you can give away |
 * | Import Profile… | Makes a profile from such a file |
 * | Delete Profile… | Puts it in the Trash |
 *
 * ## Like Raycast, Alfred, Spotlight or VS Code
 *
 * "Like" in New Profile… makes the launcher more like another tool: its look, its keys and, where it is known, its ranking. This goes over what you start from: with Copy of Default you keep your links, your favourites and your own keys.
 *
 * | | Opens with | Looks | Its keys and words |
 * |---|---|---|---|
 * | Raycast | `alt+space` | One line for each row | `cmd+return` Reveal in Finder, `ctrl+n` and `ctrl+p` down and up, `cmd+f` Add to Favorites, `shift+cmd+up` and `shift+cmd+down` move a favorite, `cmd+w` closes, `cmd+,` Settings |
 * | Alfred | `alt+space` | Only a large search field until you type, then `cmd+1` to `cmd+9` on the rows | A space in the empty field finds files, `right` shows the commands on a row, `cmd+return` Reveal in Finder, `cmd+y` Quick Look, `alt+cmd+c` Clipboard, `cmd+,` Settings. The words `open`, `google`, `wiki`, `amazon`, `maps`, `lock`, `sleep`, `sleepdisplays`, `screensaver`, `restart`, `shutdown`, `logout`, `emptytrash`, `eject`, `quitall`, `volup`, `voldown`, `mute` and `snip` |
 * | Spotlight | `cmd+space` | Only a large search field until you type | `cmd+1` Applications, `cmd+2` Files, `cmd+3` Commands, `cmd+4` Clipboard, `cmd+r` Reveal in Finder |
 * | VS Code | Your key | Small rows | `ctrl+r` Projects, `ctrl+w` Windows, `cmd+,` Settings |
 *
 * - **Ranking.** Raycast: what you use often and lately comes first, and while you type the better match wins. VS Code: what you used last comes first, also while you type, and the letters match as in its command palette. Alfred and Spotlight do not say how they order, so the ranking stays that of the profile you start from.
 * - It comes close and is not the same.
 * - The looks need the Spoon [RichChooser](https://saemeon.github.io/CommandLayer.spoon2/plugin-richchooser.html), and the clipboard needs the app [Maccy](https://maccy.app).
 * - The other tool has to be closed or have another key, or both take the same one. For `cmd+space`, switch off "Show Spotlight search" in System Settings, Keyboard, Keyboard Shortcuts.
 * - It is a start: everything is in the files of the profile, where you can change it.
 *
 * ## Give a profile away
 *
 * - **Export Profile…** asks for the profile, for a folder and for the parts that go along. The file is `Work.commandlayer-profile`. What the profile takes from Default is in it too.
 * - **Look through the file before you give it away.** Any editor opens it. Your links, folders, addresses and commands are in it as they are, and so are the variables of your tasks (`options.env`). If you wrote a password or a token into one of them, take it out first. Those that a command such as `Set Token…` asked you for are not in the file, nor are comments and what you used.
 * - **Import Profile…** finds the file by its name. It is also under `cmd+k` on the file. First it says what is in the profile, and lists each command line and script that it can run, and the commands that web pages could run with a link. Take a profile only from someone you trust.
 * - The new profile is not active at once, so you can read its files in `profiles/` first. If you have one of that name, it is called Work 2. A part that is not in the file comes from your Default.
 * - Plugins of your own, in `plugins/`, do not go along. Settings of a plugin that the other Mac does not have are shown there as problems.
 * - VS Code's exported profiles are another kind of file, and cannot be imported.
 *
 * ## More about profiles
 *
 * - **Its files** are in `profiles/Work/` beside your `settings.json`: `settings.json`, `keybindings.json`, `tasks.json` and the folder `snippets/`. What you change in the settings window goes into the active profile, and `Open Settings (JSON)` opens its file.
 * - **A folder is a profile.** One that you make or copy into `profiles/` yourself is in Switch Profile… at once, with the name of the folder.
 * - **From Default.** A new profile can take its settings, keys, tasks or snippets from Default. It then has no such file, and a change counts in both. To give it its own again, put a file of that name into the folder of the profile.
 * - **A setting for all profiles.** Name it in `"workbench.settings.applyToAllProfiles"`, for example `["quickOpen.iconTheme"]`. Its value then comes from the `settings.json` of Default, in every profile. VS Code has the same setting.
 * - **Plugins** are switched on and off in the settings, so each profile has its own. Your `plugins/`, `sites/` and `templates/`, and the passwords and tokens, are the same in all profiles.
 * - **History** is what you used and the texts you typed, which decide the order of the rows. All profiles have the one of Default, so each knows what you use. With "Its own" in New Profile… it begins empty: good for Work, so that nothing private comes up there.
 * - **`profile.json`** in the folder of a profile holds its icon and whether it has its own history. `icon` is the name of a [codicon](https://microsoft.github.io/vscode-codicons/dist/codicon.html) that the list **Icons** has. Change them there at any time: `{ "icon": "briefcase", "ownHistory": true }`.
 * - An empty profile has the keys that the launcher comes with. If you open the launcher with another key, copy your keys or take them from Default.
 *
 * A key that changes to a profile, and one that works only in it:
 *
 * ```json
 * { "key": "ctrl+alt+w", "command": "profiles.switchProfile", "args": { "profile": "Work" }, "global": true },
 * { "key": "ctrl+alt+m", "command": "quickOpen", "args": { "picker": "tabs" }, "when": "currentProfile == 'Work'", "global": true }
 * ```
 *
 * ## Changelog
 *
 * - 0.4.6 (2027-01-02): Like Raycast and Like Alfred add no key for Reveal in Finder, as `cmd+return` does that in every profile.
 * - 0.4.5 (2027-01-02): Also takes rows of other plugins that count as a folder.
 * - 0.4.4 (2027-01-02): Like Alfred keeps the web searches that the launcher comes with.
 * - 0.4.3 (2027-01-02): The question before an import lists the command lines and scripts of the profile, and the commands that links may run.
 * - 0.4.2 (2027-01-02): Writes over no profile whose name has an umlaut or an accent, and leaves no half profile when a file cannot be written. An exported file has no token that stands in the settings.
 * - 0.4.1 (2027-01-02): Like Alfred shows `cmd+1` to `cmd+9` on the rows, and a space finds files.
 * - 0.4.0 (2027-01-02): Exports a profile into one file, and imports it.
 * - 0.3.1 (2027-01-02): The choice of another tool is called Like.
 * - 0.3.0 (2027-01-02): A profile can have an icon, and a history of its own.
 * - 0.2.0 (2027-01-02): Makes a profile like Raycast, Alfred, Spotlight or VS Code.
 * - 0.1.0 (2027-01-02): Makes, switches and deletes profiles.
 *
 * ## For keys and plugins of your own
 *
 * - Context keys: `currentProfile` (its name, or `Default`), `hasProfiles`; of a row `isProfileFile`.
 * - `profiles.exportProfile` with `{ profile, folder }`, `profiles.importProfile` with `{ file }` (an item or a path).
 * - `profiles.changeProfileIcon` with `{ profile, icon }`. `profiles.switchProfile` and `profiles.deleteProfile` with `{ profile }`, `profiles.newProfile`.
 */

// Makes profiles and changes between them. Which file counts is decided by `host/profiles.js`.

"use strict"

const { asker } = require("../lib/fill.js")
const { symbolFor } = require("./codicons.js")
const jsonc = require("../lib/jsonc.js")
const jsoncedit = require("../lib/jsoncedit.js")
const { TOOLS, laidOver, has } = require("../lib/liketools.js")
const profilefile = require("../lib/profilefile.js")
const { readTasks, factsOf } = require("../lib/tasks.js")
const { textRows } = require("../lib/textrows.js")
const { FOR_ALL, withShared } = require("../core/settings.js")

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

const INCLUDE = "Include"
const LEAVE_OUT = "Leave out"
// The fields of settings and keys that hold something to run, and the setting with the commands for links.
const RUNS = ["cmd", "script", "check"]
const LINKS = "urlhandler.commands"
// `-C` refuses a file that is there already.
const WRITE_NEW = 'set -C; cat > "$1"'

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

    // As in the names of the folders: a person or a file can give "ü" in another form.
    const asNamed = (name) => String(name).trim().normalize("NFC")

    // What is wrong with a name for a folder, or nothing.
    const mistakeIn = (name) => !name || /^\.|[/:\\]/.test(name) ? "A profile needs a name without / or :, which does not begin with a dot" : null
    // The disk of a Mac sees no difference between capitals and small letters, and has its own rules for
    // other letters. So it is asked too.
    const isTaken = (name) => [DEFAULT, ...names()].some((each) => each.toLowerCase() === name.toLowerCase()) || profiles().exists(name)

    /** Writes the files of a new profile, or leaves nothing of it. @returns {Promise<boolean>} */
    async function write(name, files, { hasSnippets = false } = {}) {
        if ((!hasSnippets || profiles().write(name, SNIPPETS) !== false) && Object.entries(files).every(([file, text]) => profiles().write(name, file, text) !== false)) return true
        const isGone = !profiles().exists(name) || (await profiles().trash(name)).code === 0
        cl.alert(`The profile "${name}" could not be written${isGone ? "" : `. A part of it is in profiles/${name}`}`)
        return false
    }

    function change(profile) {
        profiles().set(profile)
        // Before it loads again, so that a mistake in the files is what stays on the screen.
        cl.alert(`Profile: ${nameOf(profile)}`)
        cl.host.restart()
    }

    function switchProfile(given) {
        const profile = asNamed(given.profile)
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
            // A list in the file takes the place of the shipped one, so that one is its start.
            else made = jsoncedit.set(made.text, [key], laidOver(value?.[key] ?? (Array.isArray(over) ? cl.getConfiguration().find((each) => each.key === key)?.default : undefined), over))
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
        const found = cl.host.fs.list(`${cl.host.userDir()}/${cl.host.userName(SNIPPETS, source)}`).filter(profilefile.isSnippetFile)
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
        const name = asNamed(answers.name)
        const mistake = mistakeIn(name) ?? (isTaken(name) ? `There is a profile "${name}" already` : null)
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
        if (!await write(name, files, { hasSnippets: own.includes(SNIPPETS) })) return FAILED
        change(name)
        return undefined
    }

    function setIcon({ profile: given, icon }) {
        const profile = asNamed(given)
        if (!names().includes(profile)) return fail(`There is no profile "${profile}"`)
        const file = `profiles/${profile}/${ABOUT}`
        const { text, error } = jsoncedit.set(cl.host.readUserFile(file), ["icon"], icon || undefined)
        if (error) return fail(`${file}: ${error}`)
        return profiles().write(profile, ABOUT, text) === false ? fail(`${file} could not be written`) : undefined
    }

    // The first name that is free: Work, Work 2, Work 3.
    function freeName(name, isFree) {
        for (let number = 1; ; number++) {
            const tried = number === 1 ? name : `${name} ${number}`
            if (isFree(tried)) return tried
        }
    }

    // What a file of a profile says, or nothing when there is none.
    function valueOf(file, source) {
        const text = cl.host.readUserFile(file, source)
        const { value, error } = jsonc.parse(text ?? "")
        if (error) throw new Error(`${file}: ${error}`)
        return value
    }

    // With what the profile takes from Default, since the other person has another one.
    function contentOf(source, parts) {
        const made = {}
        for (const [part, file] of Object.entries(profilefile.PARTS)) if (parts.includes(file)) made[part] = valueOf(file, source)
        if (made.settings) {
            if (profiles().has(source, "settings.json")) made.settings = withShared(made.settings, valueOf("settings.json", "") ?? {})
            delete made.settings[FOR_ALL]
            // A token that a person wrote there by mistake.
            for (const { key, secret } of cl.getConfiguration()) if (secret) delete made.settings[key]
        }
        const files = parts.includes(SNIPPETS) ? Object.keys(filesOf(SNIPPETS, source)).map((file) => [file.slice(SNIPPETS.length + 1), valueOf(file, source)]) : []
        return { ...made, ...(files.length ? { snippets: Object.fromEntries(files) } : {}) }
    }

    async function exportProfile({ profile: given, folder }) {
        const profile = asNamed(given)
        if (profile !== DEFAULT && !names().includes(profile)) return fail(`There is no profile "${profile}"`)
        const answers = await asker(cl, `Export ${profile}`)(Object.entries(PARTS).map(([part, { title }]) => ({ name: part, placeholder: title, options: [INCLUDE, LEAVE_OUT] })))
        if (!answers) return FAILED
        const source = profile === DEFAULT ? "" : profile
        let text
        try {
            const content = contentOf(source, Object.keys(PARTS).filter((part) => answers[part] === INCLUDE))
            if (Object.values(content).every((part) => part === undefined)) return fail("There is nothing to export")
            const icon = aboutOf(source).value?.icon
            text = profilefile.written({ name: profile, ...(symbolFor(icon) ? { icon } : {}), ...content })
        } catch (error) {
            return fail(error.message)
        }
        const parent = cl.host.expand(folder.path ?? folder).replace(/(.)\/$/, "$1")
        const path = `${parent}/${freeName(profile, (name) => !cl.host.fs.exists(`${parent}/${name}${profilefile.EXTENSION}`))}${profilefile.EXTENSION}`
        const { code } = await cl.exec("/bin/sh", ["-c", WRITE_NEW, "sh", path], { input: text })
        if (code !== 0) return fail(`${path} could not be written`)
        await cl.executeCommand("system.reveal", { target: path })
        cl.alert("Look through the file before you give it away: your links, folders, commands and the variables of your tasks are in it")
        return undefined
    }

    const readFrom = (file) => profilefile.read(cl.host.fs.read(cl.host.expand(file.path ?? file)))

    // What a profile can run: each command line and script, wherever it stands, and what links may run.
    function whatItRuns({ settings = {}, keybindings = [], tasks }) {
        const textsIn = (value, about) => typeof value !== "object" || value === null ? [] : Object.entries(value).flatMap(([key, each]) =>
            RUNS.includes(key) && (typeof each === "string" || Array.isArray(each)) ? [{ text: [each].flat().join(" "), about }] : textsIn(each, about))
        return textRows([
            ...readTasks(tasks, { isOwn: true }).tasks.flatMap((entry) => entry.wrong ? [] : factsOf({ ...entry, label: `Task ${entry.label}` })),
            ...Object.entries(settings).flatMap(([key, value]) => textsIn(value, key)),
            ...keybindings.flatMap((entry) => textsIn(entry, `The key ${entry?.key}`)),
            ...[settings[LINKS] ?? []].flat().map((id) => ({ text: String(id), about: "Any web page can run it with a link" })),
        ])
    }

    /** A profile of someone else can run programs, so the person sees first what is in it. */
    async function isWanted(found) {
        const count = (number, one, many = `${one}s`) => number ? [`${number} ${number === 1 ? one : many}`] : []
        const has = [
            ...count(Object.keys(found.settings ?? {}).filter((key) => key !== "$schema").length, "setting"), ...count(found.keybindings?.length, "key"),
            ...count(found.tasks?.tasks?.length, "task"), ...count(Object.values(found.snippets ?? {}).flatMap(Object.keys).length, "snippet"),
        ]
        const runs = whatItRuns(found)
        return await cl.executeCommand("quickOpen.input", {
            placeholder: `Import "${found.name}" with ${has.join(", ") || "nothing in it"}?`,
            options: [
                { label: "Yes", value: true, description: `A profile can run programs, so take one only from someone you trust.${runs.length ? " Below is what this one can run" : ""}` }, { label: "No", value: false },
                ...runs,
            ],
        }) === true
    }

    // It is not made active, so that the person can read its files before anything in them counts.
    async function importProfile({ file }) {
        let found
        try { found = readFrom(file) } catch (error) { return fail(`The profile was not imported: ${error.message}`) }
        const wanted = asNamed(found.name)
        const mistake = mistakeIn(wanted)
        if (mistake) return fail(mistake)
        if (!await isWanted(found)) return FAILED
        const name = freeName(wanted, (tried) => !isTaken(tried))
        const files = {
            ...(symbolFor(found.icon) ? { [ABOUT]: { icon: found.icon } } : {}),
            ...Object.fromEntries(Object.entries(profilefile.PARTS).filter(([part]) => found[part] !== undefined).map(([part, own]) => [own, found[part]])),
            ...Object.fromEntries(Object.entries(found.snippets ?? {}).map(([own, value]) => [`${SNIPPETS}/${own}`, value])),
        }
        if (!await write(name, Object.fromEntries(Object.entries(files).map(([own, value]) => [own, `${JSON.stringify(value, null, 2)}\n`])))) return FAILED
        cl.alert(`Imported the profile "${name}". It counts once you pick it in Switch Profile…`)
        return undefined
    }

    async function deleteProfile(given) {
        const profile = asNamed(given.profile)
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
        name: "profiles", displayName: "Profiles", version: "0.4.6",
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
            command("exportProfile", "Export Profile…", "Writes a profile into one file, to give away or to use on another Mac.", "square.and.arrow.up", exportProfile, {
                args: {
                    profile: { options: () => optionsOf([DEFAULT, ...names()]), placeholder: "Which profile" },
                    folder: { kind: "folder", pick: "files.folders", placeholder: "Into which folder" },
                },
            }),
            command("importProfile", "Import Profile…", "Makes a profile from a file that Export Profile wrote.", "square.and.arrow.down", importProfile, {
                args: { file: { kind: "file", when: "isProfileFile", pick: "files", placeholder: `Type the name of the file, which ends in ${profilefile.EXTENSION}` } },
            }),
            command("deleteProfile", "Delete Profile…", "Puts its files in the Trash.", "trash", deleteProfile, {
                when: "hasProfiles", args: { profile: { options: () => optionsOf(names()), placeholder: "Delete which profile" } },
                confirm: ({ profile }) => `Put the profile "${profile}" in the Trash?`,
            }),
        ],
        context: {
            currentProfile: () => nameOf(profiles()?.current() ?? ""),
            hasProfiles: () => names().length > 0,
            isProfileFile: { item: true, get: (ctx, item) => String(item.path ?? "").endsWith(profilefile.EXTENSION) },
        },
    }
}
