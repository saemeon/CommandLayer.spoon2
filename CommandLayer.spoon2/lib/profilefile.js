// The file that a profile is given away in: JSON with what its files say, so that a person can read
// it before they take it. `version` changes when an older launcher could no longer read it.

"use strict"

const VERSION = 1
const EXTENSION = ".commandlayer-profile"
const PARTS = { settings: "settings.json", keybindings: "keybindings.json", tasks: "tasks.json" }
const SNIPPETS = "snippets"

const isObject = (value) => typeof value === "object" && value !== null && !Array.isArray(value)
// Only a name in the folder itself: the file comes from someone else.
const isSnippetFile = (name) => /^[^./:\\][^/:\\]*\.(?:code-snippets|json)$/.test(name)

/** @param {{ name: string, icon?: string, settings?: object, keybindings?: any[], tasks?: object, snippets?: Record<string, object> }} profile */
const written = (profile) => `${JSON.stringify({ version: VERSION, ...profile }, null, 2)}\n`

/**
 * Reads such a file.
 * @param {string | null} text
 * @returns {{ name: string, icon?: string, settings?: object, keybindings?: any[], tasks?: object, snippets?: Record<string, object> }}
 * @throws {Error} With what is wrong, for the person
 */
function read(text) {
    let found
    try { found = JSON.parse(text ?? "") } catch { throw new Error("it is not an exported profile") }
    if (!isObject(found) || !Number.isInteger(found.version)) throw new Error("it is not an exported profile")
    if (found.version > VERSION) throw new Error("a newer version of Command Layer made it. Update Command Layer first")
    const needs = (isRight, what) => { if (!isRight) throw new Error(what) }
    needs(typeof found.name === "string", '"name" is missing')
    for (const part of ["settings", "tasks", SNIPPETS]) needs(found[part] === undefined || isObject(found[part]), `"${part}" needs { }`)
    needs(found.keybindings === undefined || Array.isArray(found.keybindings), '"keybindings" needs [ ]')
    for (const [file, each] of Object.entries(found[SNIPPETS] ?? {})) needs(isSnippetFile(file) && isObject(each), `"${file}" cannot be a file of snippets`)
    needs([...Object.keys(PARTS), SNIPPETS].some((part) => found[part] !== undefined), "it has no settings, keys, tasks or snippets")
    const { name, icon, settings, keybindings, tasks, snippets } = found
    return { name, icon, settings, keybindings, tasks, snippets }
}

module.exports = { VERSION, EXTENSION, PARTS, SNIPPETS, isSnippetFile, written, read }
