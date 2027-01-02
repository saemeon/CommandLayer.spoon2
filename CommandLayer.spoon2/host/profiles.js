// Profiles, as in VS Code: a folder in `profiles/` with files of its own. What is not in it comes from
// the person's usual files, which are the default profile. Each Mac remembers which one is active.

"use strict"

const FOLDER = "profiles"
const KEPT = "CommandLayer.profile"
const TRASH = "/usr/bin/trash"
// A profile has each of these as a whole, or not at all. All other files are for every profile.
const PARTS = ["settings.json", "keybindings.json", "tasks.json", "snippets"]

module.exports = (host) => {
    const folderOf = (profile) => `${host.userDir()}/${FOLDER}/${profile}`
    const list = () => host.fs.list(`${host.userDir()}/${FOLDER}`).filter((name) => !name.startsWith(".") && host.fs.isDirectory(folderOf(name))).sort()
    // One that was deleted or is not on this Mac is not active. "" is the default profile.
    const current = () => {
        const name = hs.userdefaults.get(KEPT)
        return typeof name === "string" && name !== "" && host.fs.isDirectory(folderOf(name)) ? name : ""
    }
    const has = (profile, part) => profile !== "" && host.fs.exists(`${folderOf(profile)}/${part}`)

    /**
     * Where a file of the person is, from their folder: `profiles/Work/settings.json`, or `settings.json`.
     * @param {string} name
     * @param {string} [profile] The active one when it is not given; "" is the default one
     */
    function userName(name, profile = current()) {
        const [part] = name.split("/")
        return PARTS.includes(part) && has(profile, part) ? `${FOLDER}/${profile}/${name}` : name
    }

    return {
        userName,
        userPath: (name) => `${host.userDir()}/${userName(name)}`,
        profiles: {
            list, current, has,
            set: (name) => { hs.userdefaults.set(KEPT, name) },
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
