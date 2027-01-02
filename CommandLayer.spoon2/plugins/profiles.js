/**
 * A profile is a set of settings, keys, tasks and snippets with a name, such as Work, as in [VS Code](https://code.visualstudio.com/docs/configure/profiles). What you have today is the profile Default. One profile is active, and each Mac remembers its own.
 *
 * | Command | What it does |
 * |---|---|
 * | New Profile… | Asks for a name and what to start from: nothing, or a copy of a profile. Then it is active |
 * | Switch Profile… | Changes to another one |
 * | Delete Profile… | Puts it in the Trash |
 *
 * - **Its files** are in `profiles/Work/` beside your `settings.json`: `settings.json`, `keybindings.json`, `tasks.json` and the folder `snippets/`. What you change in the settings window goes into the active profile, and "Open Settings (JSON)" opens its file.
 * - **From Default.** A new profile can take its settings, keys, tasks or snippets from Default. It then has no such file, and a change counts in both. To undo this, put the file into its folder.
 * - **A setting for all profiles.** Name it in `"workbench.settings.applyToAllProfiles"`, for example `["quickOpen.iconTheme"]`. Its value then comes from the `settings.json` of Default, in every profile. VS Code has the same setting.
 * - **Plugins** are switched on and off in the settings, so each profile has its own. Your `plugins/`, `sites/` and `templates/`, the passwords and tokens, and what you used are the same in all profiles.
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
 * - 0.1.0 (2027-01-02): Makes, switches and deletes profiles.
 *
 * ## For keys and plugins of your own
 *
 * - Context keys: `currentProfile` (its name, or `Default`), `hasProfiles`.
 * - `profiles.switchProfile` and `profiles.deleteProfile` with `{ profile }`, `profiles.newProfile`.
 */

// Makes profiles and changes between them. Which file counts is decided by `host/profiles.js`.

"use strict"

const { asker } = require("../lib/fill.js")

const DEFAULT = "Default"
const OWN = "Its own"
const EMPTY = "Empty"
const SNIPPETS = "snippets"
const PARTS = {
    "settings.json": { title: "Settings", empty: "{\n  \"$schema\": \"./settings.schema.json\"\n}\n" },
    "keybindings.json": { title: "Keys", empty: "[\n]\n" },
    "tasks.json": { title: "Tasks", empty: "{\n  \"version\": \"2.0.0\",\n  \"tasks\": []\n}\n" },
    [SNIPPETS]: { title: "Snippets", empty: undefined },
}

module.exports = (cl) => {
    const profiles = () => cl.host.profiles
    const names = () => profiles()?.list() ?? []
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

    // A part that the source takes from Default is copied from there.
    function fill(name, part, source) {
        if (part !== SNIPPETS) return profiles().write(name, part, (source === null ? null : cl.host.readUserFile(part, source)) ?? PARTS[part].empty)
        const isMade = profiles().write(name, part)
        if (source === null) return isMade
        const files = cl.host.fs.list(`${cl.host.userDir()}/${cl.host.userName(SNIPPETS, source)}`).filter((file) => /\.(?:code-snippets|json)$/.test(file))
        return files.every((file) => profiles().write(name, `${part}/${file}`, cl.host.readUserFile(`${part}/${file}`, source) ?? "") !== false) && isMade
    }

    async function newProfile() {
        const from = [EMPTY, ...[DEFAULT, ...names()].map((name) => `Copy of ${name}`)]
        const answers = await asker(cl, "New Profile")([
            { name: "name", placeholder: "Name" },
            { name: "source", placeholder: "Start from", options: from },
            ...Object.entries(PARTS).map(([part, { title }]) => ({ name: part, placeholder: title, options: [OWN, `From ${DEFAULT}`] })),
        ])
        if (!answers) return FAILED
        const name = String(answers.name).trim()
        const mistake = mistakeIn(name)
        if (mistake) return fail(mistake)
        const own = Object.keys(PARTS).filter((part) => answers[part] === OWN)
        if (!own.length) return fail("A profile needs something of its own")
        const index = from.indexOf(answers.source)
        const source = index === 0 ? null : ["", ...names()][index - 1]
        for (const part of own) if (fill(name, part, source) === false) return fail(`The profile "${name}" could not be written`)
        change(name)
        return undefined
    }

    async function deleteProfile({ profile }) {
        if (!names().includes(profile)) return fail(`There is no profile "${profile}"`)
        const wasActive = profiles().current() === profile
        const { code } = await profiles().trash(profile)
        if (code !== 0) return fail(`The profile "${profile}" could not be put in the Trash`)
        if (wasActive) change("")
        return undefined
    }

    const optionsOf = (all) => all.map((name) => ({ label: name, value: name, description: name === nameOf(profiles().current()) ? "Active" : "" }))
    const command = (id, title, description, symbol, run, more = {}) => ({ id: `profiles.${id}`, title, description, category: "Profiles", icon: { symbol }, run, ...more })

    return {
        name: "profiles", displayName: "Profiles", version: "0.1.0",
        description: "Sets of settings, keys, tasks and snippets with a name, such as Work and Private, and commands to change between them, as in VS Code.",
        categories: ["The Launcher"],
        links: { "VS Code": "https://code.visualstudio.com/docs/configure/profiles" },
        commands: [
            command("switchProfile", "Switch Profile…", "Changes to other settings, keys, tasks and snippets.", "person.2", switchProfile, {
                when: "hasProfiles", args: { profile: { options: () => optionsOf([DEFAULT, ...names()]), placeholder: "Which profile" } },
            }),
            command("newProfile", "New Profile…", "Makes settings, keys, tasks and snippets with a name, and changes to them.", "plus", newProfile),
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
