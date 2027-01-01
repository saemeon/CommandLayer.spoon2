// Finds the DOI or the arXiv number of a paper in a text, an address or an item. It asks nobody.

"use strict"

const LONGEST = 300
// A whole book that was copied is not searched.
const LONGEST_TEXT = 50000
const DOI = /^10\.\d{4,9}(?:\.\d+)*\/[^\s"\\{}|^`\p{Cc}]+$/u
const SCHEME = /^(doi|arxiv)(?:\s*:\s*|\s+)/i

// Before April 2007 a number had the name of its archive before it.
const ARCHIVES = "acc-phys|adap-org|alg-geom|ao-sci|astro-ph|atom-ph|bayes-an|chao-dyn|chem-ph|cmp-lg|comp-gas|cond-mat|cs|dg-ga|funct-an|gr-qc|hep-ex|hep-lat|hep-ph|hep-th|math|math-ph|mtrl-th|nlin|nucl-ex|nucl-th|patt-sol|physics|plasm-ph|q-alg|q-bio|quant-ph|solv-int|supr-con"
const OLD = new RegExp(`^(${ARCHIVES})(?:\\.[a-z]{2})?/(\\d{2})(\\d{2})(\\d{3})(v[1-9]\\d?)?$`, "i")
const NEW = /^(\d{2})(\d{2})\.(\d{4,5})(v[1-9]\d?)?$/i
const ARXIV_DOI = /^10\.48550\/arxiv\./i

const ADDRESS = /^(?:https?:\/\/)?([\w.-]+)(?::\d+)?\/([^?#]*)(?:\?([^#]*))?/i
// The words that publishers have before a DOI in an address, and the views that they put behind it.
const BEFORE = /(?:^|\/)(?:doi|articles?|chapter|book|referenceworkentry|content)\/(?:[a-z]+\/)?(10\.\d{4,9}(?:\.\d+)*\/.+)$/i
const VIEWS = /(?:\/(?:full|abstract|pdf|epdf|epub|html|xml|meta|references|summary|fulltext|fulltext\.html)|\.pdf)+\/?$/i

/**
 * @typedef {{ doi: string, label: string, url: string, arxiv?: string, pdf?: string }} Paper
 *   `arxiv` is the number without the version, which the two addresses have
 */

const encoded = (path) => path.split("/").map(encodeURIComponent).join("/")
const decoded = (text) => { try { return decodeURIComponent(text) } catch { return text } }
const count = (text, sign) => text.split(sign).length - 1

/** Takes off what a sentence has behind a DOI. A bracket stays when the DOI opened it. */
function trimmed(text) {
    let rest = text.replace(/<\/.*$/, "")
    for (;;) {
        const last = rest.at(-1) ?? ""
        const opening = { ")": "(", "]": "[", ">": "<" }[last]
        if (!/[.,;:!?'’”»]/.test(last) && !(opening && count(rest, last) > count(rest, opening))) return rest
        rest = rest.slice(0, -1)
    }
}

/** @returns {Paper | null} */
function fromArxiv(text) {
    const old = OLD.exec(text)
    const [year, month, number, version = ""] = old?.slice(2) ?? NEW.exec(text)?.slice(1) ?? []
    if (!year || Number(month) < 1 || Number(month) > 12 || Number(number) === 0) return null
    const at = Number(year + month)
    if (old ? at > 703 && at < 9107 : at < 704 || number.length !== (at < 1501 ? 4 : 5)) return null
    const arxiv = old ? `${old[1].toLowerCase()}/${year}${month}${number}` : `${year}${month}.${number}`
    const full = arxiv + version.toLowerCase()
    return { doi: `10.48550/arXiv.${arxiv}`, label: `arXiv:${full}`, arxiv, url: `https://arxiv.org/abs/${full}`, pdf: `https://arxiv.org/pdf/${full}` }
}

/** @returns {Paper | null} */
function fromDoi(text) {
    const doi = trimmed(text)
    // curl and a browser would take the dots out of the address.
    if (doi.length > LONGEST || !DOI.test(doi) || /\/\.{0,2}(?:\/|$)/.test(doi)) return null
    return ARXIV_DOI.test(doi) ? fromArxiv(doi.replace(ARXIV_DOI, "")) : { doi, label: doi, url: `https://doi.org/${encoded(doi)}` }
}

/**
 * Reads the address of a paper.
 * @param {string} text
 * @param {boolean} [own] Only an address of doi.org or arxiv.org
 * @returns {Paper | null}
 */
function fromAddress(text, own = false) {
    const [, host = "", path = "", query = ""] = ADDRESS.exec(text) ?? []
    const site = host.toLowerCase().replace(/^(?:www|dx|export)\./, "")
    if (site === "doi.org") return fromDoi(decoded(path))
    if (site === "arxiv.org") return fromArxiv(trimmed(decoded(path)).replace(/^(?:abs|pdf|html|format|ps|src)\//, "").replace(/\.pdf$/i, ""))
    if (own || !/^https?:/i.test(text)) return null
    const field = /(?:^|&)(?:id|doi)=([^&]+)/i.exec(query)?.[1]
    if (field && DOI.test(decoded(field))) return fromDoi(decoded(field))
    const found = BEFORE.exec(decoded(path))?.[1].replace(VIEWS, "")
    if (!found) return null
    // These two have a number of their own behind the DOI.
    if (site === "academic.oup.com") return fromDoi(found.replace(/\/\d+$/, ""))
    return fromDoi(/^(?:bio|med)rxiv\.org$/.test(site) ? found.replace(/v\d+(?:\.[a-z-]+)*$/i, "") : found)
}

// "10.5000/2" is a sum, but "10.1016/0304-4076(94)90063" and "10.2307/1912934" are papers.
function isSum(doi) {
    const suffix = doi.slice(doi.indexOf("/"))
    return !/\p{L}/u.test(suffix) && (/[+*%=]/.test(suffix) || (suffix.match(/\d/g) ?? []).length < 6)
}

/**
 * Reads a text that is clearly a paper and nothing else, for a list where anything is typed.
 * @param {string} text
 * @param {number} now Milliseconds since the epoch: a number from a later month is no paper
 * @returns {Paper | null}
 */
function readPaper(text, now) {
    const query = text.trim()
    const bare = query.replace(SCHEME, "")
    if (/\s/.test(bare)) return null
    const paper = fromAddress(bare, true) ?? fromDoi(bare) ?? fromArxiv(bare)
    if (!paper || bare !== query) return paper
    if (DOI.test(bare)) return isSum(bare) ? null : paper
    const number = NEW.exec(bare)
    if (!number) return paper
    const today = new Date(now)
    // "1210.5000" is more often a number, so without a version only the longer form counts.
    return (number[3].length === 5 || number[4]) && Number(number[1] + number[2]) <= (today.getFullYear() % 100) * 100 + today.getMonth() + 1 ? paper : null
}

/**
 * Finds the papers that a text names: the whole text is one, or they are in it with a sign of what they are.
 * @param {any} text
 * @returns {Paper[]} Each once
 */
function papersIn(text) {
    if (typeof text !== "string" || text.length > LONGEST_TEXT) return []
    const whole = text.trim().replace(SCHEME, "")
    const one = /\s/.test(whole) ? null : fromAddress(whole) ?? fromDoi(whole) ?? fromArxiv(whole)
    if (one) return [one]
    /** @type {Map<string, Paper>} */
    const found = new Map()
    const add = (/** @type {Paper | null} */ paper) => { if (paper) found.set(paper.doi.toLowerCase(), found.get(paper.doi.toLowerCase()) ?? paper) }
    const rest = text
        .replace(/https?:\/\/[^\s"{}]+/gi, (address) => { add(fromAddress(trimmed(address))); return " " })
        .replace(/\barxiv:\s*([\w.-]+(?:\/\d+(?:v\d+)?)?)/gi, (_, number) => { add(fromArxiv(trimmed(number))); return " " })
    for (const [, sign, doi] of rest.matchAll(/(?<![\w./])(doi(?:\.org\/|\s*[:=]?\s*[{"]?))?(10\.\d{4,9}(?:\.\d+)*\/[^\s"{}]+)/gi)) if (sign || !isSum(trimmed(doi))) add(fromDoi(doi))
    return [...found.values()]
}

/**
 * The paper of an item or a text, if it names exactly one.
 * @param {any} item
 * @returns {Paper | null}
 */
function paperOf(item) {
    if (item?.kind === "paper") return item
    const papers = papersIn(typeof item === "string" ? item : item?.url ?? item?.text)
    return papers.length === 1 ? papers[0] : null
}

/** @param {Paper | null} one @param {Paper | null} other */
const isSame = (one, other) => Boolean(one && other) && one?.doi.toLowerCase() === other?.doi.toLowerCase()

module.exports = { readPaper, papersIn, paperOf, isSame }
