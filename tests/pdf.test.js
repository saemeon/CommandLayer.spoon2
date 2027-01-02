"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const os = require("node:os")
const path = require("node:path")
const { execFile } = require("node:child_process")
const { setup, tick, plugin } = require("./fakehost.js")

const BREW = "/opt/homebrew/bin"
const wait = async (times = 30) => { for (let i = 0; i < times; i++) await tick() }
const file = (...paths) => ({ kind: "file", id: paths[0], path: paths[0], label: paths[0].split("/").pop(), ...(paths.length > 1 ? { paths } : {}) })

// Files as names with a size. `packed` and `reduced` are the sizes that qpdf and the filter reach.
function launcher({ files = {}, pages = 3, text = "Hello\f", packed = 900, reduced = 0, refuse = {}, selection, programs = ["qpdf", "pdftotext"] } = {}) {
    const there = new Map(Object.entries(files))
    const others = () => ({
        name: "others", context: { finderSelection: () => selection },
        sources: { others: { mode: "list", kinds: ["file"], rows: () => Object.keys(files).map((each) => file(each)) } },
    })
    const made = setup([plugin("workbench"), others, plugin("pdf")], { services: {
        home: "/me", expand: (each) => each.replace(/^~/, "/me"), fs: { exists: (each) => there.has(each) }, hasProgram: (name) => programs.includes(name),
    } })
    made.host.answers = (command, args, options) => {
        const program = command.split("/").pop()
        const from = args.find((each) => each in refuse)
        if (from && ["qpdf", "pdftotext"].includes(program)) return refuse[from]
        if (program === "mktemp") return { stdout: "/tmp/t\n" }
        if (program === "mkdir") there.set(args[0], 0)
        if (program === "qpdf" && args[0] === "--show-npages") return { stdout: `${pages}\n` }
        if (program === "qpdf" && !options?.cwd) there.set(args.at(-1), packed)
        if (program === "pdftotext") { if (args[1] === "-") return { stdout: text }; there.set(args[1], 5) }
        if (program === "osascript" && reduced) there.set(args.at(-2), reduced)
        if (program === "stat") return { code: reduced ? 0 : 1, stdout: args.slice(3).filter((each) => there.has(each)).map((each) => `${there.get(each)} ${each}\n`).join("") }
        if (program === "mv") { there.set(args[2], there.get(args[1])); there.delete(args[1]) }
        return null
    }
    const run = async (id, args) => { made.kernel.executeCommand(id, args); await wait() }
    const ran = (program) => made.host.execs.filter((call) => call.command.split("/").pop() === program)
    return Object.assign(made, { run, ran, there })
}

describe("pdf", () => {
    it("splits the PDF selected in Finder into a new folder", async () => {
        const made = launcher({ files: { "/p/a%d.PDF": 1, "/p/a%d pages": 1 }, selection: file("/p/a%d.PDF") })
        assert.deepEqual(made.problems, [])
        await made.run("pdf.splitPages")
        assert.deepEqual(made.ran("mkdir").map((call) => call.args), [["/p/a%d pages 2"]])
        const { args, options } = made.ran("qpdf").at(-1)
        assert.deepEqual([args, options.cwd], [["--split-pages", "/p/a%d.PDF", "./ad %d.pdf"], "/p/a%d pages 2"])
        assert.deepEqual(made.host.alerts, ["Made 3 pages in a%d pages 2"])
    })

    it("splits no PDF with one page, and makes no folder for it", async () => {
        const made = launcher({ files: { "/p/a.pdf": 1 }, pages: 1 })
        await made.run("pdf.splitPages", { pdf: file("/p/a.pdf") })
        assert.equal(made.ran("mkdir").length, 0)
        assert.deepEqual(made.host.alerts, ["a.pdf: it has only one page"])
    })

    it("writes the text beside the PDF and over no file", async () => {
        const made = launcher({ files: { "/p/a.pdf": 1, "/p/a.txt": 1 } })
        await made.run("pdf.extractText", { pdf: file("/p/a.pdf") })
        assert.deepEqual(made.ran("pdftotext").at(-1).args, ["/p/a.pdf", "/p/a 2.txt"])
        assert.deepEqual(made.host.alerts, ["Made a 2.txt"])
    })

    it("says that a scan has no text, and writes no empty file", async () => {
        const made = launcher({ files: { "/p/a.pdf": 1 }, text: "\f\f" })
        await made.run("pdf.extractText", { pdf: file("/p/a.pdf") })
        assert.equal(made.there.has("/p/a.txt"), false)
        assert.match(made.host.alerts[0], /^a\.pdf: it has no text/)
    })

    it("keeps what qpdf made while lower pictures save less than a tenth more", async () => {
        const made = launcher({ files: { "/p/a.pdf": 1000 }, packed: 900, reduced: 820 })
        await made.run("pdf.makeSmaller", { pdf: file("/p/a.pdf") })
        assert.deepEqual(made.ran("mv").map((call) => call.args), [["-n", "/tmp/t/packed.pdf", "/p/a small.pdf"]])
        assert.deepEqual(made.ran("rm").map((call) => call.args), [["-r", "/tmp/t"]])
    })

    it("takes the filter's file when that is much smaller", async () => {
        const made = launcher({ files: { "/p/a.pdf": 5e6, "/p/a small.pdf": 1 }, packed: 4.9e6, reduced: 4e5 })
        await made.run("pdf.makeSmaller", { pdf: file("/p/a.pdf") })
        assert.deepEqual(made.ran("mv").map((call) => call.args), [["-n", "/tmp/t/reduced.pdf", "/p/a small 2.pdf"]])
        assert.deepEqual(made.host.alerts, ["Made a small 2.pdf: 400 KB, was 5.0 MB"])
    })

    it("replaces no file that came while it worked, and does not say that it made one", async () => {
        const made = launcher({ files: { "/p/a.pdf": 5e6 }, packed: 1e6 })
        const answers = made.host.answers
        made.host.answers = (command, args, options) => command === "/bin/mv" ? (made.there.set(args[2], 7), null) : answers(command, args, options)
        await made.run("pdf.makeSmaller", { pdf: file("/p/a.pdf") })
        assert.deepEqual([made.there.get("/p/a small.pdf"), made.host.alerts], [7, ["a.pdf: a small.pdf is there already"]])
    })

    it("makes nothing when nothing is smaller, and when the filter made no file", async () => {
        for (const reduced of [3000, 0]) {
            const made = launcher({ files: { "/p/a.pdf": 1000 }, packed: 1000, reduced })
            await made.run("pdf.makeSmaller", { pdf: file("/p/a.pdf") })
            assert.equal(made.ran("mv").length, 0)
            assert.equal(made.ran("rm").length, 1)
            assert.deepEqual(made.host.alerts, ["a.pdf: it cannot be made smaller"])
        }
    })

    it("does each PDF of a selection, and says which one failed and why", async () => {
        const made = launcher({ files: { "/p/a.pdf": 1, "/p/b.pdf": 1 }, refuse: { "/p/a.pdf": { code: 2, stderr: "qpdf: /p/a.pdf: invalid password\n" } } })
        await made.run("pdf.splitPages", { pdf: file("/p/a.pdf", "/p/note.txt", "/p/b.pdf") })
        assert.deepEqual(made.host.alerts, ["a.pdf: it is locked with a password\nMade 3 pages in b pages"])
    })

    it("is offered on a PDF only, and names the program that is missing", async () => {
        const made = launcher({ files: { "/p/a.pdf": 1, "/p/b.txt": 1 } })
        await made.run("pdf.splitPages")
        assert.deepEqual(made.host.labels(), ["a.pdf"])
        const without = launcher({ files: { "/p/a.pdf": 1 }, programs: ["qpdf"] })
        await without.run("pdf.extractText", { pdf: file("/p/a.pdf") })
        assert.equal(without.ran("pdftotext").length, 0)
        assert.match(without.host.alerts.join(), /brew install poppler/)
    })

    const missing = ["qpdf", "pdftotext", "gs"].find((name) => !fs.existsSync(`${BREW}/${name}`))
    it("works with the real programs", { skip: missing ? `${missing} is not in ${BREW}` : false }, async () => {
        const folder = fs.mkdtempSync(path.join(os.tmpdir(), "commandlayer-pdf-"))
        try {
            const exec = (command, args, { cwd } = {}) => new Promise((resolve) => {
                const program = command.includes("/") ? command : `${BREW}/${command}`
                execFile(program, args, { cwd }, (error, stdout, stderr) => resolve({ code: error ? Number(error.code) || 1 : 0, stdout, stderr }))
            })
            const at = (name) => path.join(folder, name)
            // Two pages of text, and a page of noise in 600 dots per inch that is stored as it is.
            fs.writeFileSync(at("a.ps"), "%!PS\n/Helvetica findfont 12 scalefont setfont 72 700 moveto (First words) show showpage\n72 700 moveto (More) show showpage\n")
            fs.writeFileSync(at("scan.ps"), "%!PS\n/s 1200 string def 144 144 scale 1200 1200 8 [1200 0 0 1200 0 0] { 0 1 1199 { s exch rand 255 and put } for s } image showpage\n")
            for (const name of ["a", "scan"]) await exec("gs", ["-q", "-sDEVICE=pdfwrite", "-dDownsampleGrayImages=false", "-dAutoFilterGrayImages=false", "-dGrayImageFilter=/FlateEncode", "-dBATCH", "-dNOPAUSE", "-o", at(`${name}.pdf`), at(`${name}.ps`)])
            const before = fs.readFileSync(at("scan.pdf"))
            const { kernel, host } = setup([plugin("workbench"), plugin("pdf")], { services: { expand: (each) => each, fs: { exists: fs.existsSync }, exec } })
            await kernel.executeCommand("pdf.splitPages", { pdf: file(at("a.pdf")) })
            await kernel.executeCommand("pdf.extractText", { pdf: file(at("a.pdf"), at("scan.pdf")) })
            await kernel.executeCommand("pdf.makeSmaller", { pdf: file(at("scan.pdf")) })
            assert.deepEqual(fs.readdirSync(at("a pages")).sort(), ["a 1.pdf", "a 2.pdf"])
            assert.match(fs.readFileSync(at("a.txt"), "utf8"), /First words[\s\S]*More/)
            assert.equal(fs.existsSync(at("scan.txt")), false)
            assert.ok(fs.statSync(at("scan small.pdf")).size < before.length / 2, host.alerts.join("\n"))
            assert.deepEqual(fs.readFileSync(at("scan.pdf")), before)
        } finally {
            fs.rmSync(folder, { recursive: true })
        }
    })
})
