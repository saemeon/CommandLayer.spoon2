// What a spoken text means: the commands and apps as a person says their names.

"use strict"

const synonyms = require("../core/synonyms.js")

const words = (text) => text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").match(/[\p{L}\p{N}]+/gu) ?? []
// Said before or after the name of an app, in English and German. "Oben" is what is heard for an
// "open" with a German accent.
const OPEN = new Set(["open", "oben", "launch", "start", "offne", "offnen", "starte", "starten"])

const titlesOf = (label) => [label, label.replace(/^[^:]*: /, "")]

/** The other names of a title, from groups of words that mean the same. */
function otherNames(label, groups) {
    const titles = titlesOf(label).map((title) => words(title).join(" "))
    return groups.map((group) => group.split(",")).filter((group) => group.some((name) => titles.includes(words(name).join(" ")))).flat()
}

/**
 * The one row that was clearly meant: the only one with this name, or the only one with all these
 * words. With a word such as "open", and when several fit, an app comes before a command.
 * @param {string} text What was said
 * @param {{ label: string, kind?: string, names?: string[] }[]} rows `names` are its other names
 * @returns {any} The row, or null when none or several fit
 */
function clearMatch(text, rows) {
    const only = (found) => found.length === 1 ? found[0] : null
    const named = (said, among, namesOf) => only(among.filter((row) => namesOf(row).some((name) => words(name).join(" ") === said.join(" "))))
    const same = (said, among) => named(said, among, ({ label }) => titlesOf(label)) ?? named(said, among, ({ names = [] }) => names)
    const fits = (said, among) => said.length ? only(among.filter(({ label }) => said.every((word) => words(label).includes(word)))) : null
    const said = words(text)
    if (!said.length) return null
    const name = OPEN.has(said[0]) ? said.slice(1) : OPEN.has(said[said.length - 1]) ? said.slice(0, -1) : []
    const apps = rows.filter(({ kind }) => kind === "app")
    return same(said, rows) ?? (name.length ? same(name, apps) ?? fits(name, apps) : null) ?? fits(said, rows) ?? fits(said, apps)
}

/**
 * The commands that can run now, and the apps, without those that begin with one of `without`.
 * An app has the other names that the search knows too; a command only the person's own, since a
 * word such as "close" stands for too many of them.
 * @param {any} cl
 * @param {string[]} without
 * @returns {Promise<any[]>}
 */
async function rowsToSay(cl, without) {
    const own = cl.setting("quickOpen.synonyms")
    const rows = await Promise.all(["commands", "apps"].map((source) => cl.getRows(source)))
    return rows.flat().filter((row) => row.command && !without.some((start) => row.command.startsWith(start)))
        .map((row) => ({ ...row, names: otherNames(row.label, row.kind === "app" ? [...synonyms, ...own] : own) }))
}

/** Closes the launcher, says what runs, and runs it. A command that asks first still does. */
async function run(cl, row) {
    await cl.executeCommand("quickOpen.hide")
    cl.alert(row.label)
    // The row of an app is itself what its command opens.
    return cl.executeCommand(row.command, row.kind === "app" ? { app: row } : row.args)
}

module.exports = { clearMatch, rowsToSay, run }
