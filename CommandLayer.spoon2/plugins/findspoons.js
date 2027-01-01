// The Spoons of the community list https://github.com/hugoh/awesome-hs2, to find one and read its
// page. Nothing is installed: a Spoon can do all that Hammerspoon can, so the person reads it first.

"use strict"

const LIST = "https://raw.githubusercontent.com/hugoh/awesome-hs2/main/README.md"
const MOST_SECONDS = "10"
const MOST_BYTES = "1000000"
const KEPT = 24 * 60 * 60 * 1000

const HEADING = /^## (.+)$/
const ENTRY = /^- \[((?:[^\]\\]|\\.)+)\]\((\S+)\)(?: - (.*))?$/
// No name or password before the host, which could make an address look like another one.
const PAGE = /^https:\/\/[a-z\d.-]+(?:\/[^\s"'<>\\]*)?$/i
// What hs.spoons.use() finds in a repository: the Spoon itself, or a folder at the top or in Spoons/.
const REPOSITORY = /^https:\/\/github\.com\/([\w.-]+\/[\w.-]+?)(?:\/tree\/HEAD\/(?:Spoons\/)?([\w.-]+))?\/?$/

const SIGNS = { lt: "<", gt: ">", amp: "&", quot: '"', "#39": "'" }

/** The text that a reader of the Markdown sees. */
const plain = (text) => text.replace(/<!--.*?-->/g, "").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/\\([^\w\s])|`/g, "$1")
    .replace(/&(lt|gt|amp|quot|#39);/g, (_, sign) => SIGNS[sign]).replace(/\p{Cc}/gu, " ").trim()

/**
 * The line for init.js that installs and loads a Spoon. The list gives no such line, so there is one
 * only where the folder or the repository is named after the Spoon, and nothing has to be guessed.
 * @param {string} name
 * @param {string} url
 * @returns {string | undefined}
 */
function lineFor(name, url) {
    const [, source, folder] = REPOSITORY.exec(url) ?? []
    if (!source || !/^[\w.-]+$/.test(name) || (folder ?? source.split("/")[1]) !== `${name}.spoon2`) return undefined
    return `hs.spoons.use("${name}", { source: "${source}" })`
}

/**
 * Reads the list. All of it is text by others: it is shown, and only https links are taken.
 * @param {string} markdown
 * @returns {{ name: string, url: string, about: string, category: string, source?: string, line?: string }[]}
 */
function readList(markdown) {
    let category = ""
    return markdown.split(/\r?\n/).flatMap((each) => {
        category = HEADING.exec(each)?.[1] ?? category
        const [, label, url, text = ""] = ENTRY.exec(each) ?? []
        if (!label || !PAGE.test(url)) return []
        // Two Spoons of one name have their owner before it: "cmsj/Caffeine".
        const name = plain(label)
        const line = lineFor(name.split("/").at(-1) ?? "", url)
        return [{ name, url, about: plain(text.replace(/ From `[^`]+`\.$/, "")), category: plain(category), source: REPOSITORY.exec(url)?.[1], line }]
    })
}

function plugin(cl) {
    /** @type {{ at: number, entries: ReturnType<typeof readList> } | null} */
    let kept = null
    /** @type {Promise<void> | null} */
    let reading = null

    async function read() {
        // Without the person's own .curlrc, and with nothing in the request but the request.
        const { code, stdout } = await cl.exec("/usr/bin/curl", ["--disable", "--silent", "--fail", "--max-time", MOST_SECONDS, "--max-filesize", MOST_BYTES, "--proto", "=https", "--", LIST])
        const entries = code === 0 ? readList(stdout) : []
        if (entries.length) kept = { at: cl.host.now(), entries }
        else cl.log("error", code === 0 ? "the list of Spoons has no entry that can be read" : `the list of Spoons: curl ended with ${code}`)
    }

    function shown() {
        // An old list is better than none.
        if (!kept) return [{ key: "findspoons:none", label: "The list of Spoons could not be read", description: "Are you online?", icon: { symbol: "wifi.exclamationmark" }, enabled: false, alwaysShow: true }]
        const loaded = new Set(cl.host.spoons.list().map(({ name }) => name))
        return kept.entries.map(({ name, url, about, category, source, line }) => {
            const isLoaded = loaded.has(name.split("/").at(-1) ?? "")
            return {
                kind: "communitySpoon", id: url, label: name, section: category, url, line, keywords: [category, about],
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
        name: "findspoons", displayName: "Find Spoons",
        description: "Lists the Spoons of the community list awesome-hs2, and marks those you have loaded. Opens the page of one, or copies the line that loads it. It installs nothing. The list is fetched from GitHub when you open it.",
        links: { "awesome-hs2": "https://github.com/hugoh/awesome-hs2" },
        commands: [
            { id: "findspoons.openPage", title: "Open Page", category, icon: { symbol: "safari" }, palette: false, args: { spoon: { kind: "communitySpoon" } }, run: ({ spoon }) => cl.executeCommand("system.open", { target: spoon.url, title: spoon.label }) },
            { id: "findspoons.copyLine", title: "Copy Line for init.js", category, icon: { symbol: "doc.on.doc" }, palette: false, args: { spoon: { when: "viewItem == 'communitySpoon' && line" } }, run: copyLine },
        ],
        sources: { "findspoons.list": { mode: "list", pickers: ["findspoons"], rows } },
        pickers: [{
            name: "findspoons", title: "Find Spoons", description: "The Spoons that others have made, from the list awesome-hs2. A pick opens the page of one.", prefix: "find spoons ",
            placeholder: "Search the Spoons of the community", order: "given", empty: "No such Spoon",
        }],
    }
}

module.exports = Object.assign(plugin, { readList, lineFor })
