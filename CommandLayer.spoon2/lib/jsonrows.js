// Rows that a program prints as JSON, with the names of Alfred's script filters. What a row does is
// never read from it, since the program can pass on what comes from the web.

"use strict"

const isObject = (value) => typeof value === "object" && value !== null && !Array.isArray(value)
const isText = (value) => typeof value === "string" && value.trim() !== ""

function parsed(text) {
    try { return JSON.parse(text) } catch { return undefined }
}

/**
 * The rows in what a program printed: an object with `items`, or one object on each line.
 * @param {string} printed
 * @returns {Record<string, any>[] | null} Null when it is no such JSON. Each row has a `title`, and its value as `text`
 */
function jsonRows(printed) {
    if (!printed.trimStart().startsWith("{")) return null
    const whole = parsed(printed)
    const rows = Array.isArray(whole?.items) ? whole.items.filter((item) => isText(item?.title)) : printed.split("\n").filter((line) => line.trim()).map(parsed)
    if (!rows.every((row) => isObject(row) && isText(row.title))) return null
    return rows.map((row) => ({ ...row, text: [row.arg ?? row.title].flat().join(" ") }))
}

module.exports = { jsonRows }
