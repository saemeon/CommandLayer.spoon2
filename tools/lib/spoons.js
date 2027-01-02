// The Spoons beside the launcher, as they describe themselves: nothing about one is kept here. Those of
// Spoons2 are read from a clone of it, and the others from GitHub, where awesome-hs2 lists them by topic.

"use strict"

const fs = require("node:fs")
const path = require("node:path")
const { ROOT, read } = require("./plugin-facts.js")
const { textOf } = require("./plugin-source.js")
const { analyseSource, splitOverview, addSourceToExample } = require("./extract.js")

const FOLDER = path.resolve(process.env.SPOONS2 ?? path.join(ROOT, "..", "Spoons2"))
const OWN = "saemeon/Spoons2"
// CC0. Its list is what people there have accepted, each under one topic.
const LIST = "https://raw.githubusercontent.com/hugoh/awesome-hs2/main/README.md"

/** Takes any call and does nothing, in place of Hammerspoon while a Spoon is read. */
const nothing = () => new Proxy(function () {}, {
    get: (target, key) => key === Symbol.toPrimitive ? () => 0 : key === Symbol.iterator ? [][Symbol.iterator] : key === "then" ? undefined : nothing(),
    apply: () => nothing(),
    construct: () => nothing(),
})

/** What a Spoon says for the launcher: the comment at the top of lib/commandlayer.js, or of a file in lib/commandlayer/. */
function launcherText(folder) {
    const at = path.join(folder, "lib", "commandlayer")
    const files = fs.existsSync(at) ? fs.readdirSync(at).filter((name) => name.endsWith(".js")).map((name) => path.join(at, name)) : [`${at}.js`].filter((file) => fs.existsSync(file))
    const texts = files.map((file) => textOf(fs.readFileSync(file, "utf8")))
    return { setup: texts.map(({ setup }) => setup).filter(Boolean).join("\n\n"), use: texts.map(({ use }) => use).filter(Boolean).join("\n\n") }
}

/** The line that loads a Spoon, or the first of its own examples when it has to be started and says nothing for the launcher. */
function loadOf(name, { members, header }) {
    const has = (member) => members.some((each) => each.name === member)
    const example = has("start") && !has("commandLayer") && header?.examples[0]?.split("\n\n")[0]
    return addSourceToExample(example || `hs.spoons.use("${name}")`, name, OWN)
}

/**
 * The Spoons of Spoons2 that the launcher shows something of. None without a clone of it.
 * @param {string[]} used Those that a shipped plugin needs
 * @returns {Record<string, any>}
 */
function ownSpoons(used) {
    if (!fs.existsSync(FOLDER)) return {}
    const any = nothing()
    const spoons = {}
    const { hs: before } = /** @type {any} */ (globalThis)
    Object.assign(globalThis, { hs: new Proxy({ spoons }, { get: (known, key) => known[key] ?? any[key] }) })
    try {
        const names = fs.readdirSync(FOLDER).filter((name) => name.endsWith(".spoon2")).map((name) => name.replace(/\.spoon2$/, ""))
        return Object.fromEntries(names.flatMap((name) => {
            const folder = path.join(FOLDER, `${name}.spoon2`)
            const { version, author, description } = JSON.parse(fs.readFileSync(path.join(folder, "spoon.json"), "utf8"))
            spoons[name] = require(path.join(folder, "init.js"))
            if (!spoons[name].commandLayer && !spoons[name].bindings && !used.includes(name)) return []
            const service = require("../../CommandLayer.spoon2/host/services/spoons.js")().spoons
            const { plugins } = read(service.withPlugin().filter((each) => each.name === name).map((each) => each.plugin), { spoons: service, after: () => () => {} })
            const analysis = analyseSource(fs.readFileSync(path.join(folder, "init.js"), "utf8"))
            const text = launcherText(folder)
            return [[name, {
                version, author, description, plugins, load: loadOf(name, analysis), setup: addSourceToExample(text.setup, name, OWN),
                // What it says to everyone, unless it has a text for the launcher.
                use: text.use || `## What it does\n\n${splitOverview(analysis.header?.description ?? "").summary}`,
                actions: Object.values(spoons[name].bindings ?? {}).map(({ message }) => message).filter(Boolean),
            }]]
        }))
    } finally { Object.assign(globalThis, { hs: before }) }
}

const ENTRY = /^- \[([^\]]+)\]\((https:\/\/github\.com\/([\w.-]+)\/([\w.-]+)(?:\/tree\/HEAD\/([^)\s?#]+))?)\) - (.+?)(?: From `[^`]+`\.)?$/
/**
 * The accepted Spoons of awesome-hs2, from its README. It is text by others: only pages on GitHub are taken.
 * @param {string} text
 * @returns {{ name: string, url: string, topic: string, author: string, description: string, files: string }[]}
 */
function readList(text) {
    let topic = ""
    return text.split("\n").flatMap((line) => {
        if (line.startsWith("## ")) topic = line.slice(3).trim()
        const [, name, url, author, repository, folder, description] = ENTRY.exec(line) ?? []
        if (!name) return []
        return [{ name, url, topic, author, description: description.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/`/g, ""), files: `https://raw.githubusercontent.com/${author}/${repository}/HEAD/${folder ? `${folder}/` : ""}` }]
    })
}

/**
 * What a Spoon brings into the first list of the launcher. Its code is only read, never run.
 * @param {string} source Its init.js
 * @returns {{ actions: number, hasPlugin: boolean }}
 */
function joinsWith(source) {
    try {
        const { bindings, members } = analyseSource(source)
        return { actions: bindings?.length ?? 0, hasPlugin: members.some(({ name }) => name === "commandLayer") }
    } catch { return { actions: 0, hasPlugin: false } }
}

/**
 * The Spoons of awesome-hs2, each with its version, its author and what it brings to the launcher, all from GitHub.
 * @param {(url: string) => Promise<string>} [get]
 */
async function communitySpoons(get = async (url) => {
    const answer = await fetch(url, { signal: AbortSignal.timeout(10_000) })
    if (!answer.ok) throw new Error(`${url}: ${answer.status}`)
    return answer.text()
}) {
    const all = readList(await get(LIST))
    if (!all.length) throw new Error("the list of awesome-hs2 has a form that is not known here")
    const made = []
    // Some at a time, to be kind to GitHub.
    for (let at = 0; at < all.length; at += 16) {
        made.push(...await Promise.all(all.slice(at, at + 16).map(async ({ files, ...each }) => {
            const [about, source] = await Promise.all(["spoon.json", "init.js"].map((file) => get(files + file).catch(() => "")))
            let says = {}
            try { says = JSON.parse(about) ?? {} } catch { /* It is shown without a version. */ }
            // Some put their address behind their name, and 0.0.0 stands for a version that a release fills in.
            const text = (value) => typeof value === "string" && value.length < 60 && value !== "0.0.0" ? value.replace(/\s*<[^>]*>/g, "") : ""
            return { ...each, author: text(says.author) || each.author, version: text(says.version), ...joinsWith(source) }
        })))
    }
    return made
}

module.exports = { FOLDER, ownSpoons, communitySpoons, readList, joinsWith }
