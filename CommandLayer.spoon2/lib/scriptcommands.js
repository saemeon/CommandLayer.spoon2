// Raycast's script commands: script files that say in comments at their top what they are. The names are those of
// https://github.com/raycast/script-commands.

"use strict"

// Raycast reads them from the first lines.
const HEADER_LINES = 40
const SYMBOL = { symbol: "chevron.left.forwardslash.chevron.right" }

/**
 * Reads what a script says about itself: `@raycast.title Hello` in a `#`, `//` or `--` comment.
 * @param {string | null} text The script, null when it cannot be read
 * @returns {Record<string, string> | null} The fields by name, null without a title
 */
function headerOf(text) {
    /** @type {Record<string, string>} */
    const header = {}
    for (const line of (text ?? "").split("\n", HEADER_LINES)) {
        const found = /@raycast\.(\w+)\s+(.*\S)/.exec(line)
        if (found) header[found[1]] ??= found[2]
    }
    return header.title ? header : null
}

/** A path that a script names, which can begin at its folder. */
const pathFrom = (host, folder, named) => /^[/~]/.test(named) ? host.expand(named) : `${host.expand(folder)}/${named}`

// A picture from the web is not fetched.
function iconOf(host, folder, icon) {
    if (!icon || /^https?:/i.test(icon)) return SYMBOL
    if (!/[/.]/.test(icon)) return { font: "Apple Color Emoji", glyph: icon }
    const path = pathFrom(host, folder, icon)
    return host.fs.exists(path) ? { path } : SYMBOL
}

/**
 * A reader of the scripts in a folder. It reads a file again only when that file changed.
 * @param {any} host
 */
function scriptReader(host) {
    const files = new Map()
    /** @param {string} path */
    function header(path) {
        const modified = Number(host.fs.modified(path))
        if (files.get(path)?.modified !== modified) files.set(path, { modified, header: headerOf(host.fs.read(path)) })
        return files.get(path).header
    }
    /**
     * @param {string} folder
     * @returns {{ path: string, file: string, title: string, packageName: string, icon: object }[]} Not the templates, which
     *   somebody has to fill in first
     */
    return (folder) => host.fs.list(folder).filter((file) => !file.startsWith(".") && !file.includes(".template.")).sort().flatMap((file) => {
        const path = `${folder.replace(/\/$/, "")}/${file}`
        const found = header(path)
        return found ? [{ path, file, title: found.title, packageName: found.packageName ?? "", icon: iconOf(host, folder, found.icon) }] : []
    })
}

module.exports = { headerOf, pathFrom, scriptReader }
