// The items of your Zotero library, through the local API of the running app. It only reads.

"use strict"

const TITLE = "Zotero"
const APP = "/Applications/Zotero.app"
const LIBRARY = "http://localhost:23119/api/users/0/items"
const SECONDS = "10"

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

function plugin(cl) {
    const read = (path, parameters, signal) => cl.exec("/usr/bin/curl", [
        "--silent", "--show-error", "--fail", "--max-time", SECONDS, "--get", ...Object.entries(parameters).flatMap(([name, value]) => ["--data-urlencode", `${name}=${value}`]), `${LIBRARY}${path}`,
    ], { signal })

    function problemOf({ code, stderr }) {
        if (code === NO_CONNECTION) return { label: "Zotero is not running", description: "Open Zotero to search your library" }
        if (code === HTTP_ERROR && / 403/.test(stderr)) return { label: "Zotero does not let other programs read the library", description: "Allow it in Zotero: Settings > Advanced" }
        return { label: "Zotero could not be read", description: stderr.trim().split("\n")[0] || `curl ended with ${code}` }
    }

    // Zotero searches, so that what it finds is the same as in its own window.
    async function rows(query, ctx, signal) {
        const text = query.trim()
        const result = await read("/top", { itemType: "-note", limit: cl.setting("limit"), sort: "dateAdded", direction: "desc", ...(text ? { q: text, qmode: "titleCreatorYear" } : {}) }, signal)
        if (signal?.aborted) return []
        if (result.code !== 0) return [{ ...problemOf(result), enabled: false }]
        return JSON.parse(result.stdout).map(parseItem).map(({ id, title, about, ...more }) => ({
            kind: "zoteroItem", id, label: title, description: about, ...more, icon: { symbol: SYMBOLS[more.itemType] ?? "doc.text" }, command: "zotero.showItem",
        }))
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
        name: "zotero", displayName: TITLE,
        description: "Finds items in your Zotero library by title, author, year or citation key. Shows one in Zotero, opens its PDF, and copies its citation key, DOI or reference. Zotero does the search, so it has to run. The library is only read.",
        links: { Zotero: "https://www.zotero.org" },
        requires: ["zoteroInstalled"],
        configuration: {
            limit: { type: "integer", minimum: 1, maximum: 100, default: 50, description: "At most this many items in the list." },
            style: { type: "string", default: "apa", description: "The style of a copied reference, by its id in Zotero's style repository, such as apa or chicago-author-date. Zotero must have it." },
        },
        commands: [
            command("showItem", "Show in Zotero", "books.vertical", "", ({ item }) => open("select", item.id, TITLE)),
            command("openPdf", "Open PDF", "doc.richtext", "pdf", ({ item }) => open("open-pdf", item.pdf, "the PDF")),
            command("copyCitationKey", "Copy Citation Key", "key", "citationKey", copy("citationKey")),
            command("copyReference", "Copy Reference", "text.quote", "itemType != 'attachment'", copyReference),
            command("copyDoi", "Copy DOI", "doc.on.doc", "doi", copy("doi")),
            command("copyLink", "Copy Link", "link", "link", copy("link")),
        ],
        sources: { zotero: { mode: "search", kinds: ["zoteroItem"], pickers: ["zotero"], rows } },
        pickers: [{ name: "zotero", title: "Zotero Library", description: "The items of your Zotero library, the latest first, found by title, author, year or citation key.", prefix: "zotero ", placeholder: "Title, author, year or citation key", empty: "No items" }],
        context: {
            zoteroInstalled: { title: TITLE, instant: true, get: () => cl.host.fs.exists(APP), hint: "brew install --cask zotero" },
        },
    }
}

module.exports = Object.assign(plugin, { parseItem })
