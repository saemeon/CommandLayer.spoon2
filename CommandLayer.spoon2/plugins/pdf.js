/**
 * These work on the PDFs selected in Finder, and with `cmd+k` on a PDF. The result is new and beside the original, which stays as it is. No file is ever replaced.
 *
 * ```launcher
 * # The commands on a PDF make new files of it
 * type report
 * press cmd+k
 * type pdf
 * ```
 *
 * - `Split into Pages` makes a folder, such as `report pages`, with a PDF for each page.
 * - `Extract Text` makes a text file, `report.txt`. A scan is only a picture and has no text, and then no file is made.
 * - `Make Smaller` makes `report small.pdf` and says both sizes.
 *
 * What to expect of Make Smaller:
 * - It helps most with scans and photos in a high resolution. In tests, an A4-size scan page with 300 dots per inch became a quarter of its size, and one with 600 a twentieth. macOS's filter Reduce File Size draws the pictures anew with 144 dots per inch. That is good on a screen and soft on paper, so keep the original for printing.
 * - A PDF of text gets a little smaller, about a tenth, and looks the same. Only qpdf packs it anew.
 * - Pictures with a low resolution do not get smaller. When nothing helps, it says so and makes no file.
 * - A protected PDF keeps its protection, so its pictures stay as they are. One that needs a password to open cannot be read.
 *
 * Split and Make Smaller need [qpdf](https://qpdf.readthedocs.io): `brew install qpdf`. Extract Text needs pdftotext: `brew install poppler`.
 *
 * ## For keys and plugins of your own
 *
 * - Context keys: item key `isPdf`, `qpdfInstalled`, `pdftotextInstalled`.
 * - `pdf.splitPages`, `pdf.extractText`, `pdf.makeSmaller` with `{ pdf }` (an item or a path).
 */

// Splits a PDF into its pages, takes its text out and makes it smaller. qpdf, poppler's pdftotext
// and a Quartz filter of macOS do the work. The result is always new and beside the original.

"use strict"

const { pathsOf } = require("../lib/paths.js")

const PDF = /\.pdf$/i
// Below this share of what qpdf makes, the pictures are worth drawing anew in a lower resolution.
const WORTH_IT = 0.9
const FILTER = "/System/Library/Filters/Reduce File Size.qfilter"

// qpdf ends with 3 when it did the work and has a warning about the file.
const isDone = ({ code }) => code === 0 || code === 3

// A file that is protected, also one that opens without a password, would lose its protection.
const REDUCE = `ObjC.import("Quartz")
function run([from, to, filter]) {
  const pdf = $.PDFDocument.alloc.initWithURL($.NSURL.fileURLWithPath(from))
  if (pdf.isNil() || pdf.isEncrypted) return "no"
  const options = $.NSMutableDictionary.alloc.init
  options.setObjectForKey($.QuartzFilter.quartzFilterWithURL($.NSURL.fileURLWithPath(filter)), "QuartzFilter")
  return pdf.writeToFileWithOptions(to, options) ? "yes" : "no"
}`

const nameOf = (path) => path.slice(path.lastIndexOf("/") + 1)
const size = (bytes) => bytes >= 1e6 ? `${(bytes / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1000))} KB`

function plugin(cl) {
    // The names that are being written, since a file is there only once its program is done.
    const writing = new Set()

    /** Keeps a path beside the PDF that nothing has, "a small.pdf" or "a small 2.pdf", until `work` is done. */
    async function withFreePath(path, addition, work) {
        const start = path.replace(PDF, "")
        const [, name, ending] = /^(.*?)(\.\w+)?$/.exec(addition) ?? []
        let free = `${start}${addition}`
        for (let number = 2; writing.has(free.toLowerCase()) || cl.host.fs.exists(free); number++) free = `${start}${name} ${number}${ending ?? ""}`
        writing.add(free.toLowerCase())
        try { return await work(free) } finally { writing.delete(free.toLowerCase()) }
    }

    const reasonOf = ({ stderr }) => /password/i.test(stderr) ? "it is locked with a password"
        : /damaged|trailer|not a PDF|Syntax Error/i.test(stderr) ? "it is damaged or no PDF" : stderr.trim().split("\n")[0] || "it could not be read"
    const failure = (result) => { throw new Error(reasonOf(result)) }

    const ownPaths = (items) => pathsOf(items).map((path) => cl.host.expand(path)).filter((path) => PDF.test(path))

    // One after the other. `work` says what it made, or throws the reason why it made nothing.
    const onEach = (work) => async ({ pdf }) => {
        const paths = ownPaths(pdf)
        if (!paths.length) { cl.alert("No PDF selected"); return }
        const said = []
        for (const path of paths) {
            try { said.push(await work(path)) } catch (error) { said.push(`${nameOf(path)}: ${error.message}`) }
        }
        cl.alert(said.join("\n"))
    }

    async function split(path) {
        const count = await cl.exec("qpdf", ["--show-npages", path])
        if (!isDone(count)) failure(count)
        const pages = Number(count.stdout.trim())
        if (pages < 2) throw new Error("it has only one page")
        return withFreePath(path, " pages", async (folder) => {
            const made = await cl.exec("/bin/mkdir", [folder])
            if (made.code !== 0) failure(made)
            // qpdf puts the number in place of the first %d, with zeros so that the names sort.
            const name = nameOf(path).replace(PDF, "").replaceAll("%d", "d")
            const result = await cl.exec("qpdf", ["--split-pages", path, `./${name} %d.pdf`], { cwd: folder })
            if (!isDone(result)) {
                // Only an empty folder goes; pages that were made stay.
                await cl.exec("/bin/rmdir", [folder])
                failure(result)
            }
            return `Made ${pages} pages in ${nameOf(folder)}`
        })
    }

    async function extractText(path) {
        const read = await cl.exec("pdftotext", [path, "-"])
        if (read.code !== 0) failure(read)
        // Each page ends with a form feed, also one without text.
        if (!read.stdout.trim()) throw new Error("it has no text, only pictures, as a scan has")
        return withFreePath(path, ".txt", async (to) => {
            const result = await cl.exec("pdftotext", [path, to])
            if (result.code !== 0) failure(result)
            return `Made ${nameOf(to)}`
        })
    }

    async function makeSmaller(path) {
        const folder = (await cl.exec("/usr/bin/mktemp", ["-d", "-t", "commandlayer-pdf"])).stdout.trim()
        if (!folder) throw new Error("there is no place for a temporary file")
        try {
            const [packed, reduced] = [`${folder}/packed.pdf`, `${folder}/reduced.pdf`]
            const result = await cl.exec("qpdf", ["--object-streams=generate", "--recompress-flate", "--compression-level=9", path, packed])
            if (!isDone(result)) failure(result)
            await cl.exec("/usr/bin/osascript", ["-l", "JavaScript", "-e", REDUCE, path, reduced, FILTER])
            // stat leaves out a file that was not made, and says the sizes of the others.
            const { stdout } = await cl.exec("/usr/bin/stat", ["-L", "-f", "%z %N", path, packed, reduced])
            const sizes = Object.fromEntries(stdout.split("\n").filter(Boolean).map((line) => [line.slice(line.indexOf(" ") + 1), Number(line.slice(0, line.indexOf(" ")))]))
            const best = sizes[reduced] > 0 && sizes[reduced] < sizes[packed] * WORTH_IT ? reduced : packed
            if (!(sizes[best] < sizes[path])) throw new Error("it cannot be made smaller")
            return await withFreePath(path, " small.pdf", async (to) => {
                const moved = await cl.exec("/bin/mv", ["-n", best, to])
                if (moved.code !== 0) failure(moved)
                return `Made ${nameOf(to)}: ${size(sizes[best])}, was ${size(sizes[path])}`
            })
        } finally {
            await cl.exec("/bin/rm", ["-r", folder])
        }
    }

    const pdf = { kind: "file", when: "isPdf", current: "finderSelection", preferCurrent: true, canPickMany: true, placeholder: "Which PDF" }
    const command = (id, title, symbol, needed, keywords, work) => ({ id: `pdf.${id}`, title, category: "PDF", keywords, icon: { symbol }, requires: [needed], args: { pdf }, run: onEach(work) })

    return {
        name: "pdf", displayName: "PDF", version: "0.1.0",
        description: "Splits a PDF into its pages, takes its text out or makes it smaller. Select PDFs in Finder first, or pick one in the launcher. The result is a new file beside the original, which stays as it is.",
        categories: ["Files and Folders", "Notes and Papers"],
        links: { qpdf: "https://qpdf.readthedocs.io", pdftotext: "https://poppler.freedesktop.org" },
        commands: [
            command("splitPages", "Split into Pages", "rectangle.split.2x1", "qpdfInstalled", ["separate", "extract"], split),
            command("extractText", "Extract Text", "doc.plaintext", "pdftotextInstalled", ["txt", "convert"], extractText),
            command("makeSmaller", "Make Smaller", "arrow.down.right.and.arrow.up.left", "qpdfInstalled", ["compress", "reduce", "size"], makeSmaller),
        ],
        context: {
            qpdfInstalled: { title: "qpdf", instant: true, get: () => cl.host.hasProgram("qpdf"), hint: "brew install qpdf" },
            pdftotextInstalled: { title: "pdftotext", instant: true, get: () => cl.host.hasProgram("pdftotext"), hint: "brew install poppler" },
            isPdf: { item: true, get: (ctx, item) => [...(item?.paths ?? []), item?.path].some((path) => typeof path === "string" && PDF.test(path)) },
        },
    }
}

module.exports = plugin
