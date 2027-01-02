/**
 * Commands of your own for a web page, offered while that page is in front. They are in files `sites/*.jsonc`, beside `settings.json`:
 *
 * ```jsonc
 * {
 *   "name": "Player",
 *   "match": "player\\.example/watch",
 *   "commands": [
 *     { "title": "Mute", "keys": "m" },
 *     { "title": "Go to Top", "js": "scrollTo(0, 0)" }
 *   ]
 * }
 * ```
 *
 * - `match` is a regular expression on the address of the page.
 * - `keys` presses a key of the site, and `js` runs JavaScript in the page.
 * - `js` works in Chromium browsers only. Switch on View, Developer, Allow JavaScript from Apple Events there first.
 *
 * ```launcher
 * # A page that is open in the browser has commands of its own
 * type player
 * ```
 *
 * ## Changelog
 *
 * - 0.1.2 (2027-01-02): When macOS does not allow it, the launcher offers to open the right page of System Settings.
 * - 0.1.1 (2027-01-02): The code that makes an id from a name is shared with Tasks; nothing changes for you.
 *
 * ## For keys and plugins of your own
 *
 * - A command per entry of `sites/*.jsonc`, `sites.<site>.<title>`, offered while `url` matches; it presses the site's keys or runs its JavaScript.
 */

// Commands for one web page: the site's own keys, or JavaScript run in the page. They are
// data in the person's folder, `sites/*.jsonc`: a file holds one site or a list of them.
//
//   { "name": "Player", "match": "player\\.example/watch",
//     "commands": [{ "title": "Mute", "keys": "m" }, { "title": "Go to Top", "js": "scrollTo(0, 0)" }] }

"use strict"

const { sayRefused, NOT_ALLOWED } = require("../lib/access.js")
const jsonc = require("../lib/jsonc.js")
const { slug, clausePattern } = require("../lib/slug.js")
const { appleScriptString } = require("../lib/fill.js")

const FOLDER = "sites"
const SITE_FIELDS = ["name", "match", "commands"]
const COMMAND_FIELDS = ["title", "keys", "js"]

const AUTOMATION = "macOS does not let Hammerspoon 2 control the browser"
const ALLOW_JAVASCRIPT = "Allow JavaScript in the browser: View > Developer > Allow JavaScript from Apple Events"

const MODIFIERS = { cmd: "cmd", command: "cmd", meta: "cmd", ctrl: "ctrl", control: "ctrl", alt: "alt", option: "alt", opt: "alt", shift: "shift" }
// The spellings of keybindings.json, as Hammerspoon names the keys.
const KEY_ALIASES = { enter: "return", esc: "escape", backspace: "delete" }
const NAMED_KEYS = new Set(["return", "escape", "delete", "forwarddelete", "space", "tab", "left", "right", "up", "down", "home", "end", "pageup", "pagedown", "help",
    "minus", "equal", "leftbracket", "rightbracket", "backslash", "semicolon", "quote", "comma", "period", "slash", "grave", "padenter", "padclear"])

// The JavaScript is an argument of the script, so nothing in it is read as AppleScript.
const javascriptScript = (bundle) => `on run argv
  tell application id ${appleScriptString(bundle)} to execute (active tab of front window) javascript (item 1 of argv)
end run`

const isObject = (value) => typeof value === "object" && value !== null && !Array.isArray(value)

/**
 * Reads a chord such as `shift+n`.
 * @param {any} text
 * @returns {{ modifiers: string[], key: string } | null} Null when it does not read as a key
 */
function parseKeys(text) {
    if (typeof text !== "string") return null
    const chord = text.trim().toLowerCase()
    // A `+` key is written last: `cmd++`.
    const parts = chord === "+" ? ["+"] : chord.endsWith("++") ? [...chord.slice(0, -2).split("+"), "+"] : chord.split("+").map((part) => part.trim())
    const last = parts.pop() ?? ""
    const key = KEY_ALIASES[last] ?? last
    if ([...key].length !== 1 && !NAMED_KEYS.has(key) && !/^(f([1-9]|1\d|20)|pad\d)$/.test(key)) return null
    if (!parts.every((part) => Object.hasOwn(MODIFIERS, part))) return null
    return { modifiers: [...new Set(parts.map((part) => MODIFIERS[part]))], key }
}

/**
 * Says why a text is not a regular expression.
 * @param {string} match
 * @returns {string | null}
 */
function patternError(match) {
    try {
        new RegExp(match)
        return null
    } catch (error) {
        return error.message
    }
}

// Named as a person finds it in the file: `site 2 "Player"`.
const place = (what, name) => typeof name === "string" ? `${what} ${JSON.stringify(name)}` : what

function unknownFields(value, known, say) {
    for (const field of Object.keys(value)) if (!known.includes(field)) say(`there is no field "${field}"`)
}

/**
 * Checks one command of a site.
 * @param {any} command
 * @param {(message: string) => void} say Takes each mistake
 * @returns {{ title: string, keys?: { modifiers: string[], key: string }, js?: string } | null}
 */
function checkCommand(command, say) {
    if (!isObject(command)) { say("must be an object"); return null }
    unknownFields(command, COMMAND_FIELDS, say)
    const { title, keys, js } = command
    if (!slug(title)) { say('"title" must be a text with a letter or a digit'); return null }
    if ((keys === undefined) === (js === undefined)) { say('needs either "keys" or "js"'); return null }
    if (js !== undefined) {
        if (typeof js !== "string" || js.trim() === "") { say('"js" must be a text'); return null }
        return { title, js }
    }
    const parsed = parseKeys(keys)
    if (!parsed) { say(`"keys": ${JSON.stringify(keys)} is not a key`); return null }
    return { title, keys: parsed }
}

/**
 * Reads the text of one file. A mistake leaves out the site or the command it is in; an
 * unknown field leaves out nothing.
 * @param {string} text
 * @param {(message: string) => void} say Takes each mistake, with the site and the command
 * @returns {{ name: string, match: string, commands: any[] }[]}
 */
function parseSites(text, say) {
    const { value, error } = jsonc.parse(text)
    if (error) { say(error); return [] }
    if (value === undefined) return []
    if (!isObject(value) && !Array.isArray(value)) { say("must hold a site or a list of sites"); return [] }
    const sites = []
    for (const [index, site] of (Array.isArray(value) ? value : [value]).entries()) {
        const where = place(`site ${index + 1}`, site?.name)
        const saySite = (message) => say(`${where}: ${message}`)
        if (!isObject(site)) { saySite("must be an object"); continue }
        unknownFields(site, SITE_FIELDS, saySite)
        if (!slug(site.name)) { saySite('"name" must be a text with a letter or a digit'); continue }
        if (typeof site.match !== "string" || site.match === "") { saySite('"match" must be a text'); continue }
        const wrong = patternError(site.match)
        if (wrong) { saySite(`"match": ${wrong}`); continue }
        if (!Array.isArray(site.commands)) { saySite('"commands" must be a list'); continue }
        const commands = []
        for (const [at, entry] of site.commands.entries()) {
            const whereCommand = place(`command ${at + 1}`, entry?.title)
            const sayCommand = (message) => say(`${where}, ${whereCommand}: ${message}`)
            const command = checkCommand(entry, sayCommand)
            if (command) commands.push({ ...command, say: sayCommand })
        }
        sites.push({ name: site.name, match: site.match, commands })
    }
    return sites
}

function plugin(cl) {
    // A key reaches the app that had focus only after the launcher has closed. Secure Input drops
    // it without a sound, so the host is asked at that moment, as in `plugins/system.js`.
    const press = ({ modifiers, key }, title, ctx) => cl.host.after(0.1, () => {
        const held = "secureInput" in ctx ? cl.host.secureInput() : null
        if (held) cl.alert(`${title} was not pressed: Secure Input is on${held.app ? ` in ${held.app}` : ""}`)
        else cl.host.keyStroke(modifiers, key)
    })

    async function runJavaScript(js, title, bundle) {
        // After `--` a script that starts with a dash is not taken for an option.
        const result = await cl.exec("/usr/bin/osascript", ["-e", javascriptScript(bundle), "--", js])
        if (result.code === 0) return
        // -1743 and -1744: macOS did not let the app control the browser.
        if (NOT_ALLOWED.test(result.stderr)) sayRefused(cl, "automation", AUTOMATION)
        else if (/JavaScript through AppleScript/i.test(result.stderr)) cl.alert(ALLOW_JAVASCRIPT)
        else cl.alert(`Failed: ${title}`)
        cl.log("error", `${title}: ${result.stderr}`)
    }

    function commandOf(site, { title, keys, js }, id) {
        const pattern = new RegExp(site.match)
        return {
            id, title, category: site.name, icon: { symbol: "globe" }, when: `url =~ /${clausePattern(site.match)}/`,
            // A key or a call by id runs it on any page, so the page is looked at again.
            run: async (values, ctx) => {
                const url = await cl.contextValue(ctx, "url")
                if (typeof url !== "string" || !pattern.test(url)) { cl.alert(`${site.name} is not the page in front`); return }
                if (keys) press(keys, `${site.name}: ${title}`, ctx)
                else await runJavaScript(js, `${site.name}: ${title}`, ctx.frontmostAppID)
            },
        }
    }

    function readCommands() {
        const commands = new Map()
        // It reads while it loads, and a test may load it on a host without files.
        if (!cl.host.fs) return []
        const folder = `${cl.host.userDir()}/${FOLDER}`
        for (const file of cl.host.fs.list(folder).filter((name) => /^[^.].*\.jsonc?$/.test(name)).sort()) {
            const text = cl.host.fs.read(`${folder}/${file}`)
            if (text === null) continue
            for (const site of parseSites(text, (message) => cl.problem(`${FOLDER}/${file}, ${message}`))) {
                for (const command of site.commands) {
                    const id = `sites.${slug(site.name)}.${slug(command.title)}`
                    if (commands.has(id)) command.say(`the id "${id}" is used twice`)
                    else commands.set(id, commandOf(site, command, id))
                }
            }
        }
        return [...commands.values()]
    }

    return {
        name: "sites", displayName: "Site Commands", version: "0.1.2",
        description: "Adds commands for one web page: a key of the page, or a script to run in it, for which the browser has to be a Chromium one. You write them in files in the folder sites, beside settings.json.",
        categories: ["Web", "Your Own Entries"],
        permissions: { "Control of Other Apps": "to press a key of the page", Automation: "of the browser, to run a script in the page" },
        commands: readCommands(),
    }
}

module.exports = Object.assign(plugin, { parseKeys, parseSites })
