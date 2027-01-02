/**
 * **Zotero Library** shows the latest items of your library. Type a title, an author, a year or a citation key to search all of it. `return` shows the item in Zotero. `cmd+k` opens its PDF, or copies its citation key, DOI, link or reference. `zotero.style` sets the style of the reference, `apa` by default.
 *
 * ```launcher
 * # An item of the library is found by its author
 * type zotero
 * press return
 * type brown
 * ```
 *
 * Zotero has to run, and has to allow it: Settings, Advanced, "Allow other applications on this computer to communicate with Zotero". The launcher only reads your library. Group libraries are not searched.
 *
 * ## For keys and plugins of your own
 *
 * - Kinds of rows: `zoteroItem` (with `itemType`, `citationKey`, `doi`, `link`, `pdf`).
 * - `zotero.showItem`, `zotero.openPdf`, `zotero.copyCitationKey`, `zotero.copyReference`, `zotero.copyDoi`, `zotero.copyLink` with `{ item }`; on a row only. `zotero.showPaper` with `{ paper }` shows a paper of `lib/papers.js`. The sources `zotero.typedPaper` (in the root) and `zotero.paper` (in the picker `papers`) give the item of a DOI or an arXiv number.
 *
 * ## Changelog
 *
 * - 0.1.1 (2027-01-02): No change for you: shared code.
 */

// The items of your Zotero library, through the local API of the running app. It only reads.

"use strict"

const { readPaper, papersIn, isSame } = require("../lib/papers.js")
const { firstLine } = require("../lib/failed.js")

const TITLE = "Zotero"
const APP = "/Applications/Zotero.app"
const LIBRARY = "http://localhost:23119/api/users/0/items"
const SECONDS = "10"
const MOST_CITING = "100"

// What curl ends with: nobody listens, and an answer that is an error.
const NO_CONNECTION = 7
const HTTP_ERROR = 22

const SYMBOLS = { book: "book", bookSection: "book", webpage: "globe", blogPost: "globe", attachment: "doc.richtext" }

/**
 * Reads an item of Zotero's API.
 * @param {any} item
 * @returns {{ id: string, title: string, itemType: string, about: string, citationKey?: string, doi?: string, link?: string, pdf?: string }}
 *   `pdf` is the key of the file
 */
function parseItem({ key, meta = {}, links = {}, data }) {
    const { itemType, title, publicationTitle, bookTitle, contentType, DOI, url, extra = "" } = data
    const attached = links.attachment?.attachmentType === "application/pdf" ? links.attachment.href.split("/").pop() : undefined
    // Better BibTeX wrote its key into Extra before Zotero had a field for it.
    const citationKey = data.citationKey || /^Citation Key:\s*(\S+)/im.exec(extra)?.[1]
    return {
        id: key, title: title || data.caseName || data.nameOfAct || data.subject || "No title", itemType,
        about: [meta.creatorSummary, meta.parsedDate?.slice(0, 4), publicationTitle || bookTitle, citationKey].filter(Boolean).join(" · "),
        citationKey, doi: DOI || undefined, link: url || (DOI ? `https://doi.org/${DOI}` : undefined),
        pdf: itemType === "attachment" && contentType === "application/pdf" ? key : attached,
    }
}

/**
 * Whether an item of Zotero's API is this paper, by its DOI or its arXiv number. Zotero also finds the
 * items whose PDF only cites it.
 * @param {any} data
 * @param {import("../lib/papers.js").Paper} paper
 */
const isPaper = ({ DOI, url, archiveID, extra = "" }, paper) => [DOI, url, archiveID, ...extra.split("\n")].some((text) => papersIn(text).some((each) => isSame(each, paper)))

function plugin(cl) {
    const read = (path, parameters, signal) => cl.exec("/usr/bin/curl", [
        "--silent", "--show-error", "--fail", "--max-time", SECONDS, "--get", ...Object.entries(parameters).flatMap(([name, value]) => ["--data-urlencode", `${name}=${value}`]), `${LIBRARY}${path}`,
    ], { signal })

    function problemOf({ code, stderr }) {
        if (code === NO_CONNECTION) return { label: "Zotero is not running", description: "Open Zotero to search your library" }
        if (code === HTTP_ERROR && / 403/.test(stderr)) return { label: "Zotero does not let other programs read the library", description: "Allow it in Zotero: Settings > Advanced" }
        return { label: "Zotero could not be read", description: firstLine(stderr) || `curl ended with ${code}` }
    }

    // Zotero searches, so that what it finds is the same as in its own window.
    async function rows(query, ctx, signal) {
        const text = query.trim()
        const result = await read("/top", { itemType: "-note", limit: cl.setting("limit"), sort: "dateAdded", direction: "desc", ...(text ? { q: text, qmode: "titleCreatorYear" } : {}) }, signal)
        if (signal?.aborted) return []
        if (result.code !== 0) return [{ ...problemOf(result), enabled: false }]
        return JSON.parse(result.stdout).map(rowOf)
    }

    function rowOf(item) {
        const { id, title, about, ...more } = parseItem(item)
        return { kind: "zoteroItem", id, label: title, description: about, ...more, icon: { symbol: SYMBOLS[more.itemType] ?? "doc.text" }, command: "zotero.showItem" }
    }

    /** The items that are this paper, or what went wrong. */
    async function find(paper, signal) {
        const result = await read("/top", { itemType: "-note", limit: MOST_CITING, q: paper.arxiv ?? paper.doi, qmode: "everything" }, signal)
        if (result.code !== 0) return { rows: [], problem: problemOf(result) }
        return { rows: JSON.parse(result.stdout).filter(({ data }) => isPaper(data, paper)).map(rowOf) }
    }

    const inLibrary = (rows) => rows.map((row) => ({ ...row, description: ["In your Zotero library", row.description].filter(Boolean).join(" · ") }))

    // In the first list only a paper that is there, as nobody asked for Zotero.
    async function typedPaper(paper, signal) {
        const { rows: found } = await find(paper, signal)
        return inLibrary(found)
    }

    async function listedPaper(query, ctx, signal) {
        if (!cl.host.fs.exists(APP)) return []
        const papers = query.trim() ? papersIn(query) : [await cl.contextValue(ctx, "currentPaper")].filter(Boolean)
        if (papers.length !== 1) return []
        const { rows: found, problem } = await find(papers[0], signal)
        if (signal?.aborted) return []
        return found.length ? inLibrary(found) : [{ ...(problem ?? { label: "Not in your Zotero library" }), enabled: false }]
    }

    async function showPaper({ paper }) {
        const { rows: [found], problem } = await find(paper)
        if (found) return open("select", found.id, TITLE)
        cl.alert(problem ? problem.label : `${paper.label} is not in your Zotero library`)
        return undefined
    }

    const open = (action, key, title) => cl.executeCommand("system.open", { target: `zotero://${action}/library/items/${key}`, title })

    async function copyReference({ item }) {
        const { code, stdout, stderr } = await read(`/${item.id}`, { format: "bib", style: cl.setting("style") })
        if (code !== 0) {
            // What it answers to a style that it does not have.
            const wrong = code === HTTP_ERROR && / 400/.test(stderr)
            cl.alert(wrong ? `Zotero has no style "${cl.setting("style")}"` : problemOf({ code, stderr }).label)
            return undefined
        }
        const text = await cl.exec("/usr/bin/textutil", ["-convert", "txt", "-format", "html", "-inputencoding", "UTF-8", "-encoding", "UTF-8", "-stdin", "-stdout"], { input: stdout })
        // A numbered style begins with a line for the number.
        const reference = text.stdout.trim().replace(/^(\[\d+\]|\d+\.)\s*\n/, "").replace(/\s+/g, " ").trim()
        if (!reference) { cl.alert("Zotero gave no reference"); return undefined }
        return cl.executeCommand("system.copy", { text: reference })
    }

    const command = (id, title, symbol, condition, run) => ({
        id: `zotero.${id}`, title, category: TITLE, icon: { symbol }, palette: false,
        args: { item: { when: ["viewItem == 'zoteroItem'", condition].filter(Boolean).join(" && "), pick: "zotero", placeholder: "Which item" } }, run,
    })
    const copy = (field) => ({ item }) => cl.executeCommand("system.copy", { text: item[field] })

    return {
        name: "zotero", displayName: TITLE, version: "0.1.1",
        description: "Finds items in your Zotero library by title, author, year or citation key. Shows one in Zotero, opens its PDF, and copies its citation key, DOI or reference. Zotero has to run and to allow other programs: Settings > Advanced.",
        categories: ["Notes and Papers"],
        links: { Zotero: "https://www.zotero.org" },
        requires: ["zoteroInstalled"],
        configuration: {
            limit: { type: "integer", minimum: 1, maximum: 100, default: 50, description: "At most this many items in the list." },
            style: { type: "string", default: "apa", description: "The style of a copied reference, by its id in Zotero's style repository, such as apa or chicago-author-date. Zotero must have it. Papers uses it too." },
        },
        commands: [
            command("showItem", "Show in Zotero", "books.vertical", "", ({ item }) => open("select", item.id, TITLE)),
            command("openPdf", "Open PDF", "doc.richtext", "pdf", ({ item }) => open("open-pdf", item.pdf, "the PDF")),
            command("copyCitationKey", "Copy Citation Key", "key", "citationKey", copy("citationKey")),
            command("copyReference", "Copy Reference", "text.quote", "itemType != 'attachment'", copyReference),
            command("copyDoi", "Copy DOI", "doc.on.doc", "doi", copy("doi")),
            command("copyLink", "Copy Link", "link", "link", copy("link")),
            { id: "zotero.showPaper", run: showPaper },
        ],
        sources: {
            zotero: { mode: "search", kinds: ["zoteroItem"], pickers: ["zotero"], rows },
            "zotero.typedPaper": {
                mode: "search", pickers: ["root"],
                // Any other text is answered at once: a promise would show "Searching…".
                rows: (query, ctx, signal) => {
                    const paper = readPaper(query, cl.host.now())
                    return paper && cl.host.fs.exists(APP) ? typedPaper(paper, signal) : []
                },
            },
            "zotero.paper": { mode: "search", pickers: ["papers"], rows: listedPaper },
        },
        pickers: [{ name: "zotero", title: "Zotero Library", description: "The items of your Zotero library, the latest first, found by title, author, year or citation key.", placeholder: "Title, author, year or citation key", empty: "No items" }],
        context: {
            zoteroInstalled: { title: TITLE, instant: true, get: () => cl.host.fs.exists(APP), hint: "brew install --cask zotero" },
        },
    }
}

module.exports = Object.assign(plugin, { parseItem })
