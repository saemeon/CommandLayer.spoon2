/**
 * **Find Spoons** lists the Spoons for Hammerspoon 2 that are on GitHub, with what each one does. It marks those that you have loaded. `return` opens the page of a Spoon. `Copy Line for init.js`, under `cmd+k`, copies the line that loads it, such as `hs.spoons.use("ColorPicker", { source: "treyg/hs2-spoons" })`.
 *
 * The list has the Spoons with the topic [hammerspoon2-spoon](https://github.com/topics/hammerspoon2-spoon). The project [awesome-hs2](https://github.com/hugoh/awesome-hs2) collects them twice a month. The mark goes by the name, so another Spoon of the same name has it too.
 *
 * ```launcher
 * # The Spoons of the community, found by what they do
 * type find spoons
 * press return
 * type menu bar
 * ```
 *
 * - **Read the code of a Spoon before you load it.** A Spoon can do all that Hammerspoon can: read your screen, press keys, run programs. Nobody has reviewed these Spoons.
 * - The rows are everything that was found, also examples and Spoons that awesome-hs2 has not accepted for its own page. Archived ones and those that cannot be installed are left out.
 * - The launcher installs nothing and does not change your `init.js`. You paste the line there yourself. The page of the Spoon says whether it also needs hotkeys, settings or `start: true`.
 * - A Spoon has no such line when its name and its folder on GitHub do not match. Its page says how to install it.
 * - The list is fetched from GitHub when you open it, and kept for a day or until Hammerspoon reloads.
 *
 * ## For keys and plugins of your own
 *
 * - Kinds of rows: `communitySpoon` (with `url`, and `line` where the folder has the Spoon's name).
 * - `findspoons.openPage`, `findspoons.copyLine` with `{ spoon }` (an item); the source `findspoons.list`, read from `data/catalog.json` of awesome-hs2 when its picker opens. It installs nothing.
 */

// The Spoons that awesome-hs2 (https://github.com/hugoh/awesome-hs2) finds by the GitHub topic
// hammerspoon2-spoon, to find one and read its page. Nothing is installed: a Spoon can do all that
// Hammerspoon can, so the person reads it first.

"use strict"

// The data behind that list, and not the list itself: what people there accepted is in a file of its own, in YAML.
const CATALOG = "https://raw.githubusercontent.com/hugoh/awesome-hs2/main/data/catalog.json"
const MOST_SECONDS = "10"
const MOST_BYTES = "1000000"
const KEPT = 24 * 60 * 60 * 1000

const REPOSITORY = /^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)$/
const UNREADABLE = "The list of Spoons has a form that is not known here"

const isText = (value) => typeof value === "string"
/** A text by others on one line. */
const plain = (text) => text.replace(/[\p{Cc}\s]+/gu, " ").trim()

/**
 * The line for init.js that installs and loads a Spoon. There is one only where the folder or the
 * repository is named after the Spoon, as hs.spoons.use() finds it by that name.
 * @param {string} name
 * @param {string} source `owner/repository`
 * @param {string} path The Spoon's folder there, empty for the repository itself
 * @returns {string | undefined}
 */
function lineFor(name, source, path) {
    if (!/^[\w.-]+$/.test(name) || (path || source).split("/").at(-1) !== `${name}.spoon2`) return undefined
    return `hs.spoons.use("${name}", { source: "${source}" })`
}

/**
 * Reads the catalogue, without the Spoons that are archived or cannot be installed. All of it is text
 * by others: it is shown, and only pages on GitHub are taken.
 * @param {string} json
 * @returns {{ name: string, url: string, about: string, source: string, line?: string }[]} In the order of
 *   their names; empty when nothing in it has the known form
 */
function readCatalog(json) {
    let catalog
    try { catalog = JSON.parse(json) } catch { return [] }
    return Object.values(catalog ?? {}).flatMap((repository) => {
        const [, source] = REPOSITORY.exec(repository?.url) ?? []
        if (!source || repository.archived !== false || !Array.isArray(repository.spoons)) return []
        return repository.spoons
            // `broken` is a Spoon that worked once.
            .filter((spoon) => [spoon?.name, spoon?.description, spoon?.path].every(isText) && spoon.name && Array.isArray(spoon.problems) && !spoon.problems.length && !spoon.broken)
            .map(({ name, description, path }) => ({
                name: plain(name), about: plain(description), source, line: lineFor(name, source, path),
                url: repository.url + (path ? `/tree/HEAD/${path.split("/").map(encodeURIComponent).join("/")}` : ""),
            }))
    }).sort((a, b) => a.name.localeCompare(b.name) || a.source.localeCompare(b.source))
}

function plugin(cl) {
    /** @type {{ at: number, entries: ReturnType<typeof readCatalog> } | null} */
    let kept = null
    /** @type {Promise<void> | null} */
    let reading = null

    let mistake = ""

    async function read() {
        // Without the person's own .curlrc, and with nothing in the request but the request.
        const { code, stdout } = await cl.exec("/usr/bin/curl", ["--disable", "--silent", "--fail", "--max-time", MOST_SECONDS, "--max-filesize", MOST_BYTES, "--proto", "=https", "--", CATALOG])
        const entries = code === 0 ? readCatalog(stdout) : []
        if (entries.length) { kept = { at: cl.host.now(), entries }; return }
        mistake = code === 0 ? UNREADABLE : "The list of Spoons could not be fetched"
        cl.log("error", code === 0 ? mistake : `${mistake}: curl ended with ${code}`)
    }

    function shown() {
        // An old list is better than none.
        if (!kept) return [{ key: "findspoons:none", label: mistake, description: mistake === UNREADABLE ? "See github.com/hugoh/awesome-hs2, or look for a newer version of the launcher" : "Are you online?", icon: { symbol: "exclamationmark.triangle" }, enabled: false, alwaysShow: true }]
        const loaded = new Set(cl.host.spoons.list().map(({ name }) => name))
        return kept.entries.map(({ name, url, about, source, line }) => {
            const isLoaded = loaded.has(name)
            return {
                kind: "communitySpoon", id: url, label: name, url, line, keywords: [about],
                description: [isLoaded && "Loaded", about, source].filter(Boolean).join(" · "),
                icon: { symbol: isLoaded ? "checkmark.circle" : "shippingbox" }, command: "findspoons.openPage",
            }
        })
    }

    function rows() {
        if (kept && cl.host.now() - kept.at < KEPT) return shown()
        reading ??= read().finally(() => { reading = null })
        return reading.then(shown)
    }

    async function copyLine({ spoon }) {
        await cl.executeCommand("system.copy", { text: spoon.line })
        cl.alert("Copied. Read the code of the Spoon before you load it")
    }

    const category = "Find Spoons"
    return {
        name: "findspoons", displayName: "Find Spoons", version: "0.1.0",
        description: "Lists the Spoons for Hammerspoon 2 that are on GitHub, and marks the ones you have loaded. Opens the page of one, or copies the line that loads it. Installs nothing. The list is that of awesome-hs2, by the topic hammerspoon2-spoon.",
        categories: ["The Launcher"],
        privacy: "The list is fetched from GitHub when you open it. Nothing about you is sent with the request.",
        links: { "awesome-hs2": "https://github.com/hugoh/awesome-hs2", "hammerspoon2-spoon": "https://github.com/topics/hammerspoon2-spoon" },
        commands: [
            { id: "findspoons.openPage", title: "Open Page", category, icon: { symbol: "safari" }, palette: false, args: { spoon: { kind: "communitySpoon" } }, run: ({ spoon }) => cl.executeCommand("system.open", { target: spoon.url, title: spoon.label }) },
            { id: "findspoons.copyLine", title: "Copy Line for init.js", description: "Copies the line that installs and loads the Spoon.", category, icon: { symbol: "doc.on.doc" }, palette: false, args: { spoon: { when: "viewItem == 'communitySpoon' && line" } }, run: copyLine },
        ],
        sources: { "findspoons.list": { mode: "list", pickers: ["findspoons"], rows } },
        pickers: [{
            name: "findspoons", title: "Find Spoons", description: "The Spoons on GitHub with the topic hammerspoon2-spoon, as awesome-hs2 found them. A pick opens the page of one.",
            placeholder: "Search the Spoons of the community", order: "given", empty: "No such Spoon",
        }],
    }
}

module.exports = Object.assign(plugin, { readCatalog, lineFor })
