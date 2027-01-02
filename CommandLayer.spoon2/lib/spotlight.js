// Reads what Spotlight's program `mdfind` prints.

"use strict"

/**
 * Reads what `mdfind -attr` prints for a date, newest first.
 * @param {string} stdout
 * @param {string} [date] The attribute
 * @returns {string[]} Paths
 */
function parseRecent(stdout, date = "kMDItemLastUsedDate") {
    const mark = `   ${date} = `
    const files = []
    for (const line of stdout.split("\n")) {
        const at = line.lastIndexOf(mark)
        if (at > 0) files.push({ path: line.slice(0, at), used: line.slice(at + mark.length) })
    }
    return files.filter((file) => file.used !== "(null)")
        .sort((a, b) => a.used < b.used ? 1 : a.used > b.used ? -1 : 0).map((file) => file.path)
}

module.exports = { parseRecent }
