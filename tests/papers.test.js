"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick } = require("./fakehost.js")
const { prefixed: plugin } = require("./prefixed.js")
const { readPaper, papersIn, paperOf } = require("../CommandLayer.spoon2/lib/papers.js")
const { plain } = plugin("papers")

const wait = async (times = 12) => { for (let i = 0; i < times; i++) await tick() }
const NOW = new Date(2027, 0, 15).getTime()

describe("a typed DOI or arXiv number", () => {
    const label = (text) => readPaper(text, NOW)?.label ?? null

    it("is read in each of its forms", () => {
        for (const [text, expected] of [
            ["10.1257/aer.20181169", "10.1257/aer.20181169"], [" doi:10.1257/aer.20181169 ", "10.1257/aer.20181169"], ["DOI: 10.1257/aer.20181169", "10.1257/aer.20181169"],
            ["https://doi.org/10.1257/aer.20181169", "10.1257/aer.20181169"], ["http://dx.doi.org/10.1257%2Faer.20181169?x=1", "10.1257/aer.20181169"], ["doi.org/10.1257/aer.20181169.", "10.1257/aer.20181169"],
            ["10.2307/1912934", "10.2307/1912934"], ["10.1016/0304-4076(86)90063-1", "10.1016/0304-4076(86)90063-1"], ["(10.1257/aer.20181169)", null],
            ["10.1002/(SICI)1097-0258(19980815/30)17:15/16<1661::AID-SIM968>3.0.CO;2-2", "10.1002/(SICI)1097-0258(19980815/30)17:15/16<1661::AID-SIM968>3.0.CO;2-2"],
            ["2301.01234", "arXiv:2301.01234"], ["arXiv:2301.01234v2", "arXiv:2301.01234v2"], ["arxiv 1012.5000", "arXiv:1012.5000"], ["math/0301234", "arXiv:math/0301234"],
            ["math.GT/0309136v1", "arXiv:math/0309136v1"], ["hep-th/9901001", "arXiv:hep-th/9901001"], ["https://arxiv.org/abs/2301.01234v1", "arXiv:2301.01234v1"],
            ["https://arxiv.org/pdf/2301.01234.pdf", "arXiv:2301.01234"], ["arxiv.org/abs/math/0301234", "arXiv:math/0301234"], ["10.48550/arXiv.2301.01234", "arXiv:2301.01234"],
        ]) assert.equal(label(text), expected, text)
    })

    it("is no number, version, sum, path or other text", () => {
        for (const text of [
            "", "doi", "doi:", "arxiv", "10.1234", "10.5", "3.14159", "1234.56789", "2313.01234", "2300.01234", "2301.00000", "2301.1234", "2301.012345", "1012.5000", "1012.50001", "0612.1234", "9901.12345",
            // From a month that is still to come.
            "2702.01234", "10.5000/2", "10.1234/5+3", "10.1234/100000*3", "10.0.0.1/24", "10.0.26200/x", "1.2.3", "v2301.01234", "2301.01234 + 1", "10.1257/aer 2018",
            "foo/0301234", "math/0313234", "math/9912", "math/0704123", "src/1234567", "10.1234/../../etc", "10.1234/a//b", "10.1234/a\"b", `10.1234/${"a".repeat(400)}`,
            "https://example.org/10.1257/aer.20181169", "https://onlinelibrary.wiley.com/doi/10.3982/ECTA12345", "https://doi.org/", "https://arxiv.org/list/econ/recent",
        ]) assert.equal(label(text), null, text)
    })

    it("has the addresses of the paper, with the version and the signs of an old DOI in them", () => {
        assert.deepEqual(readPaper("2301.01234v2", NOW), { doi: "10.48550/arXiv.2301.01234", label: "arXiv:2301.01234v2", arxiv: "2301.01234", url: "https://arxiv.org/abs/2301.01234v2", pdf: "https://arxiv.org/pdf/2301.01234v2" })
        assert.equal(readPaper("10.1002/(SICI)1<16::A-S9>3.0.CO;2-2", NOW)?.url, "https://doi.org/10.1002/(SICI)1%3C16%3A%3AA-S9%3E3.0.CO%3B2-2")
    })
})

describe("the papers in a text", () => {
    const labels = (text) => papersIn(text).map((paper) => paper.label)

    it("are read from the address of a publisher that has the DOI in it", () => {
        for (const [address, doi] of [
            ["https://www.aeaweb.org/articles?id=10.1257/aer.20181169&from=f", "10.1257/aer.20181169"],
            ["https://journals.plos.org/plosone/article?id=10.1371%2Fjournal.pone.0123456", "10.1371/journal.pone.0123456"],
            ["https://onlinelibrary.wiley.com/doi/full/10.3982/ECTA12345", "10.3982/ECTA12345"], ["https://onlinelibrary.wiley.com/doi/10.1111/joes.12345/abstract#x", "10.1111/joes.12345"],
            ["https://www.journals.uchicago.edu/doi/10.1086/701234?mobileUi=0", "10.1086/701234"], ["https://link.springer.com/content/pdf/10.1007/s00148-020-00001-1.pdf", "10.1007/s00148-020-00001-1"],
            ["https://link.springer.com/chapter/10.1007/978-3-030-12345-6_3", "10.1007/978-3-030-12345-6_3"], ["https://www.frontiersin.org/articles/10.3389/fpsyg.2020.01234/full", "10.3389/fpsyg.2020.01234"],
            ["https://academic.oup.com/qje/article/doi/10.1093/qje/qjac022/6612345", "10.1093/qje/qjac022"], ["https://www.biorxiv.org/content/10.1101/2020.01.02.123456v2.full.pdf", "10.1101/2020.01.02.123456"],
        ]) assert.deepEqual(labels(address), [doi], address)
        for (const address of ["https://academic.oup.com/qje/article/135/2/557/5714769", "https://www.nature.com/articles/s41586-020-1234-5", "https://example.org/files/10.1234/x", "https://example.org/?id=10"]) assert.deepEqual(labels(address), [], address)
    })

    it("are found in a reference, in BibTeX and in a sentence, each once", () => {
        assert.deepEqual(labels("American Economic Review, 110(9), 2964–2996. https://doi.org/10.1257/aer.20181169."), ["10.1257/aer.20181169"])
        assert.deepEqual(labels("url={http://dx.doi.org/10.1257/aer.20181169}, DOI={10.1257/AER.20181169}, number={9}"), ["10.1257/aer.20181169"])
        assert.deepEqual(labels("as shown (doi: 10.1016/0304-4076(86)90063-1), and"), ["10.1016/0304-4076(86)90063-1"])
        assert.deepEqual(labels("arXiv:2301.01234v1 [cs.RO] 3 Jan 2023"), ["arXiv:2301.01234v1"])
        assert.deepEqual(labels("see 10.1257/aer.20181169 and arXiv: math/0301234"), ["arXiv:math/0301234", "10.1257/aer.20181169"])
    })

    it("are not the numbers in it", () => {
        for (const text of ["it costs 2301.01234 in all", "a share of 10.5000/2 each", "version 10.1234 of it", "see ./10.1234/file.txt", null, undefined, 7]) assert.deepEqual(papersIn(text), [], String(text))
    })

    it("give an item its paper only when it names one", () => {
        assert.equal(paperOf({ kind: "tab", url: "https://arxiv.org/abs/2301.01234", title: "10.1257/aer.20181169" })?.label, "arXiv:2301.01234")
        assert.equal(paperOf({ kind: "text", text: "10.1257/aer.20181169 10.2307/1912934" }), null)
        assert.equal(paperOf(undefined), null)
    })
})

describe("papers", () => {
    // As doi.org answered on 2027-01-01, with the line that curl adds.
    const CROSSREF = " @article{de_Chaisemartin_2020, title={Two-Way Fixed Effects Estimators with Heterogeneous Treatment Effects}, volume={110}, ISSN={0002-8282}, url={http://dx.doi.org/10.1257/aer.20181169}, DOI={10.1257/aer.20181169}, number={9}, journal={American Economic Review}, publisher={American Economic Association}, author={de Chaisemartin, Clément and D’Haultfœuille, Xavier}, year={2020}, month=Sept, pages={2964–2996} }\n\n200 application/x-bibtex"
    const DATACITE = "@misc{https://doi.org/10.48550/arxiv.2301.01234,\n  doi = {10.48550/ARXIV.2301.01234},\n  year = {2023}\n}\n\n200 application/x-bibtex; charset=utf-8"
    const APA = "Humeniuk, D., Khomh, F., &amp; Antoniol, G. (2023). <i>AmbieGen: A Search-based Framework for Autonomous Systems Testing</i> (Version 1). arXiv. https://doi.org/10.48550/ARXIV.2301.01234\n200 text/x-bibliography; charset=utf-8"
    const NO_STYLE = '{"code":"style-not-found","message":"Style [nope] does not exist","doi":"10.1257\\/aer.20181169"}\n406 text/x-bibliography'
    const NO_DOI = "<!DOCTYPE html>\n<html lang=\"en-us\">\n<title>Error: DOI Not Found</title>\n</html>\n404 text/html;charset=utf-8"
    const NOT_SERVED = '{\n\t"result" : {\n\t\t"code" : "406"\n\t}\n}\n406 application/vnd.citationstyles.csl+json;charset=UTF-8'

    // In the form of Zotero's local API, version 3.
    const item = (key, data) => ({ key, links: {}, meta: { creatorSummary: "Doe" }, data: { itemType: "journalArticle", title: `Title ${key}`, ...data } })
    const LIBRARY = [item("CITES", { DOI: "10.1000/other" }), item("DOI", { DOI: "10.1257/AER.20181169" }), item("EXTRA", { extra: "Citation Key: x\narXiv:2301.01234 [cs]" })]

    function launcher({ web = () => ({}), library = () => ({ stdout: JSON.stringify(LIBRARY) }), context = {}, settings = {}, hasZotero = true } = {}) {
        const calls = []
        const record = (id) => ({ id, run: (args) => { calls.push([id, args.target ?? args.text]) } })
        const made = setup([
            plugin("workbench"), () => ({ name: "system", commands: ["open", "copy"].map((id) => record(`system.${id}`)) }),
            () => ({ name: "others", kinds: { tab: "url" }, context, sources: { others: { mode: "list", pickers: ["root"], kinds: ["text", "tab"], rows: () => [
                { kind: "text", id: "ref", label: "A reference", text: "AER 110(9). https://doi.org/10.1257/aer.20181169" }, { kind: "text", id: "words", label: "Some words", text: "no paper, 2301.01234" },
                { kind: "tab", id: "tab", label: "A page", url: "https://arxiv.org/abs/2301.01234v2" },
            ] } } }),
            plugin("papers"), plugin("zotero"),
        ], { settings: JSON.stringify(settings), services: { now: () => NOW, fs: { exists: () => hasZotero, read: () => null, modified: () => 0 } } })
        const alerts = []
        made.host.alert = (text) => alerts.push(text)
        made.host.answers = (command, args) => args.at(-1).startsWith("http://localhost:23119/") ? library(args) : web(args)
        const open = async (query = "") => { made.kernel.hide(); made.kernel.enter({ query }); await wait(); return made.host.view.rows }
        const actions = async (query, label) => { await open(query); made.host.highlight(label); made.kernel.press("cmd+k"); await wait(); return made.host.labels() }
        const run = async (id, text) => { await made.kernel.executeCommand(`papers.${id}`, text === undefined ? {} : { item: { kind: "text", text } }); await wait() }
        const asked = () => made.host.execs.filter((call) => !call.args.at(-1).startsWith("http://localhost"))
        return Object.assign(made, { calls, alerts, open, actions, run, asked })
    }
    const answer = (stdout, code = 0) => () => ({ code, stdout })
    const DOI = "10.1257/aer.20181169"

    it("adds a row to the first list for a DOI, with what Zotero has, and asks nobody else", async () => {
        const made = launcher()
        assert.deepEqual(made.problems, [])
        const rows = await made.open(DOI)
        assert.deepEqual(rows.map((row) => [row.label, row.description]), [[DOI, "Open the page of this paper"], ["Title DOI", "In your Zotero library · Doe"]])
        await made.host.pick(DOI)
        await wait()
        assert.deepEqual([made.calls, made.asked()], [[["system.open", `https://doi.org/${DOI}`]], []])
        assert.ok(made.host.execs.every((call) => call.args.includes("--get")))
    })

    it("adds none for a number, and none of Zotero's for a paper it does not have or while it is closed", async () => {
        const made = launcher({ library: answer("[]") })
        for (const text of ["10.5000/2", "3.14159", "fixed effects"]) assert.ok((await made.open(text)).every((row) => row.kind !== "paper"), text)
        assert.deepEqual(made.host.execs, [])
        await made.open(DOI)
        assert.deepEqual(made.host.labels(), [DOI])
        const closed = launcher({ library: answer("", 7) })
        await closed.open(DOI)
        assert.deepEqual([closed.host.labels(), closed.alerts], [[DOI], []])
        const without = launcher({ hasZotero: false })
        await without.open(DOI)
        assert.deepEqual(without.host.execs, [])
    })

    it("lists the paper that is selected, in the page in front or copied, in this order", async () => {
        const selectedText = () => ({ kind: "text", text: `see ${DOI}` })
        const activeTab = async () => ({ kind: "tab", url: "https://arxiv.org/abs/2301.01234" })
        const clipboard = () => "10.2307/1912934"
        for (const [context, label, from] of [
            [{ selectedText, activeTab, clipboard }, DOI, "Selected"], [{ activeTab, clipboard }, "arXiv:2301.01234", "Page in front"], [{ selectedText: () => ({ kind: "text", text: "words" }), clipboard }, "10.2307/1912934", "Copied"],
        ]) {
            const [row] = await launcher({ context }).open("doi ")
            assert.deepEqual([row.label, row.description], [label, `${from} · Open the page of this paper`])
        }
        // Two papers in the selection: both are listed, and a command asks. The copied one is not meant.
        const two = launcher({ context: { selectedText: () => ({ kind: "text", text: `${DOI} 10.2307/1234567` }), clipboard } })
        await two.open("doi ")
        assert.deepEqual([two.host.labels(), two.host.execs], [[DOI, "10.2307/1234567"], []])
        two.kernel.hide()
        two.kernel.executeCommand("papers.openPage")
        await wait()
        await two.host.pick("10.2307/1234567")
        await wait()
        assert.deepEqual(two.calls, [["system.open", "https://doi.org/10.2307/1234567"]])
    })

    it("says in its own list whether Zotero has the paper", async () => {
        const labels = async (options, query) => { const made = launcher(options); await made.open(query); return made.host.labels() }
        assert.deepEqual(await labels({}, "doi 2301.01234"), ["arXiv:2301.01234", "Title EXTRA"])
        assert.deepEqual(await labels({}, "doi 10.2307/1912934"), ["10.2307/1912934", "Not in your Zotero library"])
        assert.deepEqual(await labels({ library: answer("", 7) }, `doi ${DOI}`), [DOI, "Zotero is not running"])
        assert.deepEqual(await labels({ hasZotero: false }, `doi ${DOI}`), [DOI])
    })

    it("offers its actions on a text and a page that name a paper, and the PDF only for arXiv", async () => {
        const made = launcher()
        const ours = (labels) => labels.filter((label) => !/History|Zotero Library/.test(label))
        assert.deepEqual(ours(await made.actions(DOI, DOI)), ["Open Page", "Copy BibTeX", "Copy Reference", "Find in Zotero"])
        assert.deepEqual(ours(await made.actions("", "A reference")), ["Open Page", "Copy BibTeX", "Copy Reference", "Find in Zotero"])
        assert.deepEqual(ours(await made.actions("", "A page")), ["Open Page", "Open PDF on arXiv", "Copy BibTeX", "Copy Reference", "Find in Zotero"])
        await made.host.pick("Open PDF on arXiv")
        await wait()
        assert.deepEqual(made.calls, [["system.open", "https://arxiv.org/pdf/2301.01234v2"]])
        assert.deepEqual(ours(await made.actions("", "Some words")), ["No commands for this row"])
    })

    it("asks for what is missing when nothing names a paper", async () => {
        const made = launcher()
        made.kernel.executeCommand("papers.openPage")
        await wait()
        await made.host.type("math/0301234")
        await wait()
        await made.host.pick("arXiv:math/0301234")
        await wait()
        assert.deepEqual(made.calls, [["system.open", "https://arxiv.org/abs/math/0301234"]])
    })

    it("copies the BibTeX, and sends the DOI and nothing else, over https only", async () => {
        const made = launcher({ web: answer(CROSSREF), context: { selectedText: () => ({ kind: "text", text: DOI }) } })
        await made.run("copyBibtex")
        assert.deepEqual(made.calls, [["system.copy", CROSSREF.split("\n")[0].trim()]])
        assert.deepEqual(made.alerts, [`Copied the BibTeX of ${DOI}`])
        assert.deepEqual(made.asked().map(({ command, args }) => [command, ...args]), [[
            "/usr/bin/curl", "--disable", "--silent", "--location", "--max-redirs", "5", "--max-time", "15", "--max-filesize", "1000000", "--proto", "=https", "--proto-redir", "=https",
            "--header", "Accept: application/x-bibtex", "--write-out", "\n%{http_code} %{content_type}", "--", `https://doi.org/${DOI}`,
        ]])
        const arxiv = launcher({ web: answer(DATACITE) })
        await arxiv.run("copyBibtex", "arXiv:2301.01234v2")
        assert.equal(arxiv.asked()[0].args.at(-1), "https://doi.org/10.48550/arXiv.2301.01234")
        assert.equal(arxiv.calls[0][1], "@misc{https://doi.org/10.48550/arxiv.2301.01234,\n  doi = {10.48550/ARXIV.2301.01234},\n  year = {2023}\n}")
    })

    it("leaves no control characters in what it copies", async () => {
        const made = launcher({ web: answer("@article{a,\r\n\ttitle={\u001b[201~x\u0007}}\n200 application/x-bibtex") })
        await made.run("copyBibtex", DOI)
        assert.deepEqual(made.calls, [["system.copy", "@article{a,\n\ttitle={[201~x}}"]])
    })

    it("copies the reference in the style of Zotero's setting, as text on one line", async () => {
        const made = launcher({ web: answer(APA), settings: { "zotero.style": "chicago-author-date" } })
        await made.run("copyReference", "2301.01234")
        const text = "Humeniuk, D., Khomh, F., & Antoniol, G. (2023). AmbieGen: A Search-based Framework for Autonomous Systems Testing (Version 1). arXiv. https://doi.org/10.48550/ARXIV.2301.01234"
        assert.deepEqual([made.calls, made.alerts], [[["system.copy", text]], [`${text}\n(copied)`]])
        assert.ok(made.asked()[0].args.includes("Accept: text/x-bibliography; style=chicago-author-date"))
        assert.equal(plain("[1]C. de Chaisemartin, “Two-Way,” doi: 10.1257/aer.20181169."), "C. de Chaisemartin, “Two-Way,” doi: 10.1257/aer.20181169.")
        assert.equal(plain("1.de Chaisemartin, C. &#38; X. &lt;b&gt; 10.1002/(sici)1<1661::aid>3.0.co;2-2"), "de Chaisemartin, C. & X. <b> 10.1002/(sici)1<1661::aid>3.0.co;2-2")
    })

    it("says what is wrong, and copies nothing", async () => {
        for (const [id, web, said, settings] of [
            ["copyBibtex", answer(NO_DOI), `doi.org does not know ${DOI}`], ["copyBibtex", answer(NOT_SERVED), `There is no BibTeX for ${DOI}`], ["copyReference", answer(NOT_SERVED), `There is no reference for ${DOI}`],
            ["copyBibtex", answer("\n204 "), `There is no BibTeX for ${DOI}`], ["copyReference", answer("<html>A page</html>\n200 text/html"), `There is no reference for ${DOI}`],
            ["copyBibtex", answer("sorry\n200 application/x-bibtex"), `There is no BibTeX for ${DOI}`], ["copyReference", answer(NO_STYLE), 'There is no style "nope". Change zotero.style', { "zotero.style": "nope" }],
            ["copyBibtex", answer("\n503 text/html"), `The BibTeX of ${DOI} could not be read (error 503)`], ["copyBibtex", answer("\n000 ", 6), "doi.org could not be reached. Is this Mac online?"],
            ["copyBibtex", answer("\n000 ", 28), "doi.org gave no answer within 15 seconds"], ["copyBibtex", answer("@article{a", 63), `The answer for ${DOI} was broken off or too large`],
            ["copyBibtex", answer("\n302 ", 1), `The BibTeX of ${DOI} could not be read (curl 1)`],
        ]) {
            const made = launcher({ web, settings })
            await made.run(id, DOI)
            assert.deepEqual([made.alerts, made.calls], [[said], []])
        }
        const header = launcher({ settings: { "zotero.style": "apa\r\nX: y" } })
        await header.run("copyReference", DOI)
        assert.deepEqual([header.asked(), header.calls, header.alerts.length], [[], [], 1])
    })

    it("shows a paper in Zotero, or says that it is not there", async () => {
        const made = launcher()
        await made.run("findInZotero", DOI)
        assert.deepEqual(made.calls, [["system.open", "zotero://select/library/items/DOI"]])
        await made.run("findInZotero", "10.2307/1912934")
        assert.deepEqual(made.alerts, ["10.2307/1912934 is not in your Zotero library"])
        const [first] = made.host.execs
        assert.deepEqual(first.args.filter((_, at) => first.args[at - 1] === "--data-urlencode"), ["itemType=-note", "limit=100", `q=${DOI}`, "qmode=everything"])
    })
})
