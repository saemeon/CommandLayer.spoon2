// Profiles, as in VS Code: a folder in `profiles/` with files of its own. What is not in it comes from
// the person's usual files, which are the default profile. Each Mac remembers which one is active.

"use strict"

const jsonc = require("../lib/jsonc.js")

const FOLDER = "profiles"
const KEPT = "CommandLayer.profile"
const TRASH = "/usr/bin/trash"
// A profile has each of these as a whole, or not at all. All other files are for every profile.
const HISTORY = "state.json"
const ABOUT = "profile.json"
const PARTS = ["settings.json", "keybindings.json", "tasks.json", "snippets"]

module.exports = (host) => {
    const folderOf = (profile) => `${host.userDir()}/${FOLDER}/${profile}`
    // macOS can give "ü" as "u" and a sign, where a person types one letter. Both lead to the same folder.
    const list = () => host.fs.list(`${host.userDir()}/${FOLDER}`).filter((name) => !name.startsWith(".") && host.fs.isDirectory(folderOf(name))).map((name) => name.normalize("NFC")).sort()
    // One that was deleted or is not on this Mac is not active. "" is the default profile.
    const current = () => {
        const name = host.activeProfile.get()
        return typeof name === "string" && name !== "" && host.fs.isDirectory(folderOf(name)) ? name.normalize("NFC") : ""
    }
    /** What `profile.json` says of a profile, and what is wrong with the file. */
    function about(profile) {
        const text = profile === "" ? null : host.readUserFile(`${FOLDER}/${profile}/${ABOUT}`)
        return text === null ? { value: undefined, error: null } : jsonc.parse(text)
    }
    // The history is said there and not by its file, which stays on one Mac when the other files are on several.
    const has = (profile, part) => profile !== "" && (part === HISTORY ? about(profile).value?.ownHistory === true : host.fs.exists(`${folderOf(profile)}/${part}`))

    /**
     * Where a file of the person is, from their folder: `profiles/Work/settings.json`, or `settings.json`.
     * @param {string} name
     * @param {string} [profile] The active one when it is not given; "" is the default one
     */
    function userName(name, profile = current()) {
        const [part] = name.split("/")
        return [...PARTS, HISTORY].includes(part) && has(profile, part) ? `${FOLDER}/${profile}/${name}` : name
    }

    return {
        // Apart, so that a check has a place of its own and leaves the person's profile as it is.
        activeProfile: { get: () => hs.userdefaults.get(KEPT), set: (name) => { hs.userdefaults.set(KEPT, name) } },
        userName,
        userPath: (name) => `${host.userDir()}/${userName(name)}`,
        profiles: {
            list, current, has, about,
            set: (name) => { host.activeProfile.set(name) },
            /** Whether anything has this name in the folder, as the disk compares names. */
            exists: (name) => host.fs.exists(folderOf(name)),
            /** Writes a file of a profile, or makes its folder when there is no text. */
            write(profile, name, text) {
                const path = `${FOLDER}/${profile}/${name}`
                return text === undefined ? hs.fs.mkdir(`${host.userDir()}/${path}`) : host.writeUserFile(path, text)
            },
            /** Puts a profile in the Trash. */
            trash: (name) => host.exec(TRASH, [folderOf(name)]),
        },
    }
}
