// A paper by its DOI or its arXiv number: its page, its PDF, its BibTeX and its reference. doi.org passes
// the question for the last two on to who registered the DOI, and only when the person picks the command.

"use strict"

const { readPaper, papersIn, paperOf } = require("../lib/papers.js")

const MOST_SECONDS = "15"
const MOST_BYTES = "1000000"
const LONGEST_ALERT = 300

// What curl ends with.
const NO_NETWORK = [5, 6, 7]
const TOO_SLOW = 28
const TOO_LARGE = [56, 63]

const BIBTEX = "application/x-bibtex"
const REFERENCE = "text/x-bibliography"

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " }

/**
 * A reference as text on one line, without the number that some styles begin with.
 * @param {string} answer Crossref gives text, DataCite HTML
 * @returns {string}
 */
function plain(answer) {
    return answer
        // Only these, as an old DOI can have < and > in it.
        .replace(/<\/?(?:i|b|em|strong|u|sub|sup|span|div|p|br|scp)(?:\s[^<>]*)?\/?>/gi, "")
        .replace(/&(?:#(\d{1,6})|#x([\da-f]{1,5})|(amp|lt|gt|quot|apos|nbsp));/gi, (whole, decimal, hex, name) => {
            const code = decimal ? Number(decimal) : parseInt(hex, 16)
            return name ? ENTITIES[name.toLowerCase()] : code <= 0x10FFFF ? String.fromCodePoint(code) : whole
        })
        .replace(/[\s\p{Cc}]+/gu, " ").trim()
        .replace(/^(?:\[1\]|\(1\)|1\.)\s*/, "")
}

// A line break and a tab belong to it. Any other control character could do something where it is pasted.
const bibtexOf = (answer) => answer.replace(/\r\n?/g, "\n").replace(/[^\P{Cc}\n\t]/gu, "").trim()

function plugin(cl) {
    const rowOf = (paper, from) => ({
        kind: "paper", id: paper.label, ...paper, description: from ? `${from} · Open the page of this paper` : "Open the page of this paper",
        icon: { symbol: "doc.text.magnifyingglass" }, command: "papers.openPage",
    })

    // Those of the selection, else of the page in front, else of the copied text.
    async function currentRows(ctx) {
        for (const [key, from] of [["selectedText", "Selected"], ["activeTab", "Page in front"], ["clipboard", "Copied"]]) {
            const value = await cl.contextValue(ctx, key)
            const papers = papersIn(value?.url ?? value?.text ?? value)
            if (papers.length) return papers.map((paper) => rowOf(paper, from))
        }
        return []
    }

    // Of several nobody knows which one is meant, so a command asks.
    async function currentPaper(ctx) {
        const rows = await currentRows(ctx)
        return rows.length === 1 ? rows[0] : undefined
    }

    const listRows = (query, ctx) => query.trim() ? papersIn(query).map((paper) => rowOf(paper)) : currentRows(ctx)

    function typedRows(query) {
        const paper = readPaper(query, cl.host.now())
        return paper ? [rowOf(paper)] : []
    }

    /**
     * Asks doi.org for a paper in another form. The request has the DOI and nothing about the person.
     * @param {any} paper
     * @param {string} type
     * @param {string} what What a person calls it
     * @param {string} [style]
     * @returns {Promise<string | undefined>} Nothing when there is none, and the person was told why
     */
    async function ask({ doi, label }, type, what, style) {
        const { code, stdout } = await cl.exec("/usr/bin/curl", [
            "--disable", "--silent", "--location", "--max-redirs", "5", "--max-time", MOST_SECONDS, "--max-filesize", MOST_BYTES,
            "--proto", "=https", "--proto-redir", "=https", "--header", `Accept: ${type}${style ? `; style=${style}` : ""}`,
            "--write-out", "\n%{http_code} %{content_type}", "--", `https://doi.org/${doi.split("/").map(encodeURIComponent).join("/")}`,
        ])
        const say = (text) => { cl.alert(text); return undefined }
        if (NO_NETWORK.includes(code)) return say("doi.org could not be reached. Is this Mac online?")
        if (code === TOO_SLOW) return say(`doi.org gave no answer within ${MOST_SECONDS} seconds`)
        if (TOO_LARGE.includes(code)) return say(`The answer for ${label} was broken off or too large`)
        if (code !== 0) return say(`The ${what} of ${label} could not be read (curl ${code})`)
        const end = stdout.lastIndexOf("\n")
        const [status, given = ""] = stdout.slice(end + 1).split(" ")
        const answer = stdout.slice(0, end).trim()
        if (status === "404") return say(`doi.org does not know ${label}`)
        if (status === "406" && style && answer.includes("style-not-found")) return say(`There is no style "${style}". Change zotero.style`)
        // Some who register DOIs answer with a web page, whatever they are asked for.
        if (["204", "406"].includes(status) || (status === "200" && (!answer || !given.toLowerCase().startsWith(type)))) return say(`There is no ${what} for ${label}`)
        if (status !== "200") return say(`The ${what} of ${label} could not be read (error ${status})`)
        return answer
    }

    async function copyBibtex(paper) {
        const answer = await ask(paper, BIBTEX, "BibTeX")
        if (answer === undefined) return undefined
        const text = bibtexOf(answer)
        if (!/^@\w+\s*\{/.test(text)) { cl.alert(`There is no BibTeX for ${paper.label}`); return undefined }
        await cl.executeCommand("system.copy", { text })
        cl.alert(`Copied the BibTeX of ${paper.label}`)
        return text
    }

    async function copyReference(paper) {
        const style = cl.setting("zotero.style")
        // It becomes a part of the request's header.
        if (!/^[\w.-]+$/.test(style)) { cl.alert(`"${style}" is no style. Change zotero.style`); return undefined }
        const answer = await ask(paper, REFERENCE, "reference", style)
        if (answer === undefined) return undefined
        const text = plain(answer)
        if (!text) { cl.alert(`There is no reference for ${paper.label}`); return undefined }
        await cl.executeCommand("system.copy", { text })
        cl.alert(`${text.length > LONGEST_ALERT ? `${text.slice(0, LONGEST_ALERT)}…` : text}\n(copied)`)
        return text
    }

    function openPdf(paper) {
        if (paper.pdf) return cl.executeCommand("system.open", { target: paper.pdf, title: "the PDF" })
        cl.alert("Only a paper of arXiv has a PDF that can be opened")
        return undefined
    }

    const command = (id, title, symbol, keywords, run, { when = "isPaper", shown = undefined } = {}) => ({
        id: `papers.${id}`, title, category: "Paper", keywords: ["doi", "arxiv", ...keywords], icon: { symbol }, ...(shown ? { when: shown } : {}),
        args: { item: { kind: ["paper", "text", "url", "tab"], when, current: "currentPaper", preferCurrent: true, pick: "papers.list", placeholder: "A DOI or an arXiv number", empty: "No DOI and no arXiv number" } },
        run: ({ item }) => {
            const paper = paperOf(item)
            if (!paper) { cl.alert("This names no DOI and no arXiv number, or several"); return undefined }
            return run(paper)
        },
    })

    return {
        name: "papers", displayName: "Papers",
        description: "Opens the page or the arXiv PDF of a paper by its DOI or arXiv number, which you type, select or copy. Copies its BibTeX or its reference, which doi.org gets from the service that has the paper, such as Crossref or DataCite.",
        categories: ["Notes and Papers"],
        privacy: "The DOI or arXiv number goes to doi.org or arXiv, and doi.org asks the service that has the paper.",
        links: { "doi.org": "https://www.doi.org", arXiv: "https://arxiv.org", Crossref: "https://www.crossref.org", DataCite: "https://datacite.org" },
        commands: [
            command("openPage", "Open Page", "doc.text.magnifyingglass", ["publisher"], ({ url }) => cl.executeCommand("system.open", { target: url, title: "the page" })),
            command("openPdf", "Open PDF on arXiv", "doc.richtext", [], openPdf, { when: "isArxivPaper" }),
            command("copyBibtex", "Copy BibTeX", "curlybraces", ["latex", "citation"], copyBibtex),
            command("copyReference", "Copy Reference", "text.quote", ["citation", "cite", "bibliography"], copyReference),
            command("findInZotero", "Find in Zotero", "books.vertical", ["library"], (paper) => cl.executeCommand("zotero.showPaper", { paper }), { shown: "zoteroInstalled" }),
        ],
        sources: {
            "papers.typed": { mode: "search", kinds: ["paper"], pickers: ["root"], rows: typedRows },
            "papers.list": { mode: "search", pickers: ["papers"], rows: listRows },
        },
        pickers: [{
            name: "papers", title: "Papers", keywords: ["doi", "arxiv"], description: "The paper behind a DOI or an arXiv number. With nothing typed, the one that is selected, in the page in front or copied.",
            placeholder: "A DOI, an arXiv number or the address of a paper", empty: "No DOI and no arXiv number",
        }],
        context: {
            currentPaper,
            isPaper: { item: true, get: (ctx, item) => paperOf(item) !== null },
            isArxivPaper: { item: true, get: (ctx, item) => Boolean(paperOf(item)?.pdf) },
        },
    }
}

module.exports = Object.assign(plugin, { plain })
