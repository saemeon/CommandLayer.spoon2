// Fills `${key}` in a command given as data (a setting, a keybinding's args) from the context.

"use strict"

/** A value as one word of a shell command line. */
const shellQuote = (value) => `'${String(value).replace(/'/g, "'\\''")}'`

/** A value as an AppleScript string, with its quotes. */
const appleScriptString = (value) => `"${String(value).replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`

/**
 * Fills `${key}` and `${key.field}` in a text.
 * @param {string} text
 * @param {(key: string) => any} read Gives the value of a key, or a promise of it
 * @param {(value: string) => string} [escape] How a value is written into the text
 * @returns {Promise<string>} A key with no value leaves nothing, written with `escape` too
 */
async function fill(text, read, escape = String) {
    const keys = [...new Set([...text.matchAll(/\$\{([\w.]+)\}/g)].map((found) => found[1].split(".")[0]))]
    const values = new Map()
    for (const key of keys) values.set(key, await read(key))
    const filled = text.replace(/\$\{([\w.]+)\}/g, (_, path) => {
        const [key, ...fields] = path.split(".")
        let value = values.get(key)
        for (const field of fields) value = value?.[field]
        return escape(value === undefined || value === null ? "" : String(value))
    })
    return filled
}

module.exports = { fill, shellQuote, appleScriptString }
