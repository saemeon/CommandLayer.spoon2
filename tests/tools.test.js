"use strict"

// The plugins over small command line tools and parts of macOS: uv, tldr, DuckDB, qalc, claude, say,
// fortune, the QR code, Bluetooth and translation.

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { execFileSync } = require("node:child_process")
const { setup, tick } = require("./fakehost.js")
const { prefixed: plugin } = require("./prefixed.js")
const { table, page } = require("../CommandLayer.spoon2/lib/html.js")

const wait = async (times = 8) => { for (let i = 0; i < times; i++) await tick() }

function launcher(name, answers, { context = {}, settings, exists = () => true, rows = [], services = {}, more = [] } = {}) {
    const calls = []
    const record = (id) => ({ id, run: (args) => { calls.push([id, args]) } })
    const targets = Object.entries({ terminal: ["run"], webview: ["open"], system: ["open", "copy", "paste"], browser: ["open"], calculator: ["copy"] })
        .map(([target, ids]) => () => ({ name: target, commands: ids.map((id) => record(`${target}.${id}`)) }))
    const others = () => ({
        name: "others", context,
        sources: { others: { mode: "list", pickers: ["root"], kinds: [...new Set(rows.map((row) => row.kind))], rows: () => rows } },
    })
    const made = setup([plugin("workbench"), ...targets, others, ...more, plugin(name)], {
        settings: JSON.stringify({ [`${name}.enabled`]: true, ...settings }),
        services: { home: "/me", expand: (path) => path.replace(/^~/, "/me"), fs: { exists, read: () => null, modified: () => 0 }, hasProgram: () => true, ...services },
    })
    const alerts = []
    made.host.alert = (text) => alerts.push(text)
    made.host.answers = (command, args) => answers(args, command) ?? { code: 1, stderr: "not expected" }
    const open = async (query = "") => { made.kernel.hide(); made.kernel.enter({ query }); await wait(); return made.host.view.rows }
    const pick = async (label) => { await made.host.pick(label); await wait() }
    const actions = async (label) => { await open(); made.host.highlight(label); made.kernel.press("cmd+k"); await wait(); return made.host.labels() }
    return Object.assign(made, { calls, alerts, open, pick, actions, ran: () => made.host.execs.map((call) => [call.command, ...call.args]) })
}

describe("a page of text", () => {
    it("shows every text as text", () => {
        assert.match(page(table([{ "<b>": "a & \"b\"", n: null, list: [1] }])), /<th>&lt;b&gt;<\/th><th>n<\/th><th>list<\/th><\/tr><tr><td>a &amp; &quot;b&quot;<\/td><td class="soft">null<\/td><td>\[1\]<\/td>/)
        assert.equal(table([]), "")
    })
})

describe("uv", () => {
    // As uv 0.14 writes them.
    const LIST = "docling v2.150.1\n- docling\n- docling-tools\nroadmaps v0.1.0\n- roadmaps\n"
    const OUTDATED = "docling v2.150.1 [latest: 2.159.2]\n- docling\n- docling-tools\n"
    const PYTHONS = [["cpython-3.15.3", "3.15.3", "/opt/homebrew/bin/python3.15"], ["cpython-3.15.3", "3.15.3", "/opt/homebrew/bin/python3"], ["cpython-3.14.7", "3.14.7", "/me/.local/share/uv/python/cpython-3.14/bin/python3.14"]]
        .map(([key, version, path]) => ({ key, version, path }))
    const uv = (args) => args[0] === "pip" ? { stdout: '[{"name":"numpy","version":"2.4.0"}]' } : args[0] === "python" ? { stdout: JSON.stringify(PYTHONS) } : { stdout: args.includes("--outdated") ? OUTDATED : LIST }

    it("lists tools, with the newer version once it is known, and each Python once", async () => {
        const made = launcher("uv", uv)
        assert.deepEqual(made.problems, [])
        await made.open("uv ")
        assert.deepEqual(made.host.view.rows.map((row) => [row.label, row.description]).sort(), [
            ["Python 3.14.7", PYTHONS[2].path], ["Python 3.15.3", PYTHONS[0].path],
            ["docling", "Tool 2.150.1 · 2.159.2 is out · docling, docling-tools"], ["roadmaps", "Tool 0.1.0 · roadmaps"],
        ])
        assert.equal(made.ran().filter((call) => call.includes("--outdated")).length, 1)
    })

    it("upgrades a tool in the terminal, and removes one only after a question", async () => {
        const made = launcher("uv", uv)
        await made.open("uv ")
        await made.pick("docling")
        assert.deepEqual(made.calls, [["terminal.run", { cmd: ["uv", "tool", "upgrade", "docling"], title: "uv: Upgrade" }]])
        made.kernel.executeCommand("uv.uninstallTool", { tool: { kind: "uvTool", id: "docling", label: "docling" } })
        await wait()
        assert.equal(made.calls.length, 1)
        await made.pick("Yes")
        assert.deepEqual(made.calls[1][1].cmd, ["uv", "tool", "uninstall", "docling"])
    })

    it("shows the packages of a project's environment, and says when there is none", async () => {
        const project = { kind: "project", id: "/p", label: "p", path: "/p" }
        const made = launcher("uv", uv)
        made.kernel.executeCommand("uv.showPackages", { place: project })
        await wait()
        assert.ok(made.ran().some((call) => call.includes("/p/.venv/bin/python")))
        await made.pick("numpy")
        assert.deepEqual(made.calls, [["system.open", { target: "https://pypi.org/project/numpy/" }]])
        const none = launcher("uv", uv, { exists: () => false })
        none.kernel.executeCommand("uv.showPackages", { place: project })
        await wait()
        assert.deepEqual(none.ran(), [])
    })
})

describe("tldr", () => {
    // From the page of tar.
    const TAR = "# tar\n\n> Archiving utility.\n> More information: <https://www.gnu.org/software/tar>.\n\n- [c]reate an archive and write it to a [f]ile:\n\n`tar cf {{path/to/target.tar}} {{path/to/file1 path/to/file2 ...}}`\n\n- From a directory:\n\n`tar czf {{path/to/target.tar.gz}} {{[-C|--directory]}} {{path/to/directory}} .`\n"

    it("reads a page", () => {
        assert.deepEqual(plugin("tldr").parsePage(TAR), { about: "Archiving utility.", examples: [
            { says: "[c]reate an archive and write it to a [f]ile", line: "tar cf path/to/target.tar path/to/file1 path/to/file2 ..." },
            { says: "From a directory", line: "tar czf path/to/target.tar.gz --directory path/to/directory ." },
        ] })
    })

    it("lists the commands, then the examples of one, and copies the one picked", async () => {
        const made = launcher("tldr", (args) => ({ stdout: args[0] === "--list" ? "tar\ngit-commit\n" : TAR }))
        await made.open("tldr ")
        assert.deepEqual(made.host.labels().sort(), ["git-commit", "tar"])
        await made.pick("tar")
        assert.deepEqual(made.ran().at(-1), ["tldr", "--raw", "--", "tar"])
        await made.pick("tar czf path/to/target.tar.gz --directory path/to/directory .")
        assert.deepEqual(made.calls, [["system.copy", { text: "tar czf path/to/target.tar.gz --directory path/to/directory ." }]])
    })

    it("offers the download when there are no pages yet", async () => {
        const made = launcher("tldr", (args) => args[0] === "--update" ? { stdout: "" } : { code: 1, stderr: "Page cache not found." })
        await made.open("tldr ")
        await made.pick("Download the Pages")
        assert.deepEqual(made.ran().at(-1), ["tldr", "--update"])
        assert.equal(made.alerts.at(-1), "The tldr pages are up to date")
    })
})

describe("duckdb", () => {
    const COLUMNS = [{ column_name: "price", column_type: "DOUBLE", min: "1.5", max: "9", approx_unique: 3, avg: "4.123456789", std: "1", q25: "2", q50: "3", q75: "4", count: 1200, null_percentage: 0.5 }]

    it("is offered on data files only", async () => {
        const made = launcher("duckdb", () => ({}), { rows: [{ kind: "file", id: "a", label: "a.csv", path: "/d/a.csv" }, { kind: "file", id: "b", label: "b.txt", path: "/d/b.txt" }] })
        assert.deepEqual(made.problems, [])
        assert.ok((await made.actions("a.csv")).includes("Describe Data…"))
        assert.ok(!(await made.actions("b.txt")).includes("Describe Data…"))
    })

    it("shows the columns and the first rows, and names one file whatever is in its name", async () => {
        const made = launcher("duckdb", (args) => ({ stdout: JSON.stringify(args.at(-1).startsWith("SUMMARIZE") ? COLUMNS : [{ price: 1.5, "<i>": "x" }]) }))
        await made.kernel.executeCommand("duckdb.describe", { file: { kind: "file", path: "/d/it's [1]*.csv" } })
        assert.deepEqual(made.ran().map((call) => call.at(-1)), ["SUMMARIZE SELECT * FROM '/d/it''s [[]1][*].csv'", "SELECT * FROM '/d/it''s [[]1][*].csv' LIMIT 50"])
        const [[, { title, html }]] = made.calls
        assert.equal(title, "it's [1]*.csv")
        for (const part of ["1,200 rows, 1 columns", "<td>4.12346</td>", "<th>&lt;i&gt;</th>", "First 50 rows"]) assert.ok(html.includes(part), part)
    })

    it("says what is wrong", async () => {
        const made = launcher("duckdb", () => ({ code: 1, stderr: "Invalid Input Error: broken\nmore" }))
        await made.kernel.executeCommand("duckdb.describe", { file: "/d/a.csv" })
        assert.match(made.alerts.join(), /: Invalid Input Error: broken$/)
        assert.deepEqual(made.calls, [])
    })
})

describe("units", () => {
    const { parseConversion } = plugin("units")

    for (const [text, asked] of [["5 miles to km", "5 miles to km"], ["20 usd to chf", "20 USD to CHF"], ["$20 to eur", "20 $ to EUR"], ["100 km/h in m/s", "100 km/h to m/s"], ["3m2 to ft2", "3 m2 to ft2"], ["-4 °C to °F", "-4 °C to °F"]]) {
        it(`reads "${text}"`, () => assert.equal(parseConversion(text), asked))
    }

    it("lets nothing else reach qalc, which can run programs", () => {
        for (const text of ["5 command(\"ls\") to km", "5 m to command ls", "command ls", "5 m; 3 to km", "5 miles", "go to km", "5 a b to c", "5 m to `x`", "5 m to km\nquit"]) assert.equal(parseConversion(text), null, text)
    })

    it("shows the answer beside the text, and none for what qalc does not know", async () => {
        const made = launcher("units", ([, , , text]) => ({ stdout: text.includes("miles") ? "8.04672 km\n" : "5 foo\n warning" }))
        await made.open()
        await made.host.type("5 miles to km")
        await wait()
        await made.pick("8.04672 km")
        assert.deepEqual(made.calls[0], ["system.copy", { text: "8.04672 km" }])
        // Where the Mac's region writes the currency first.
        made.host.answers = () => ({ stdout: "CHF 16.6356\n" })
        await made.open()
        await made.host.type("20 usd to chf")
        await wait()
        assert.ok(made.host.labels().includes("CHF 16.6356"))
        made.host.answers = () => ({ stdout: "5 foo\n warning" })
        await made.open()
        await made.host.type("5 foo to bar")
        await wait()
        assert.ok(!made.host.labels().some((label) => label.startsWith("5 foo\n")))
    })
})

describe("ai", () => {
    const text = { kind: "text", id: "t", label: "Selected text", text: "a & b" }
    const PROMPT = "Explain this\n\n<text>\na & b\n</text>"
    function world(settings, { names = ["claude", "gemini"] } = {}) {
        const asked = []
        const more = names.map((name) => () => ({ name, commands: [{ id: `${name}.ask`, run: ({ query }) => { asked.push([name, query]) } }] }))
        const made = launcher("ai", () => ({}), { context: { wholeSelectedText: () => text }, settings, more })
        return Object.assign(made, { asked })
    }

    it("sends a typed question, and one about the selected text, to the service of the setting", async () => {
        for (const [settings, service] of [[undefined, "claude"], [{ "ai.service": "gemini" }, "gemini"]]) {
            const made = world(settings)
            assert.deepEqual(made.problems, [])
            await made.open("ask why & how?")
            await made.pick("AI: Ask why & how?")
            made.kernel.executeCommand("ai.askAboutText")
            await wait()
            await made.pick("Explain this")
            assert.deepEqual(made.asked, [[service, "why & how?"], [service, PROMPT]])
        }
    })

    it("asks a question of one's own about the text", async () => {
        const made = world({ "ai.prompts": ["Shorter"] })
        made.kernel.executeCommand("ai.askAboutText")
        await wait()
        assert.deepEqual(made.host.labels(), ["Shorter", "Other question…"])
        await made.pick("Other question…")
        await made.host.type("Who wrote this?")
        await made.pick("Who wrote this?")
        assert.deepEqual(made.asked, [["claude", "Who wrote this?\n\n<text>\na & b\n</text>"]])
    })

    it("lets a key name another service, also one of the person's own", async () => {
        const made = world(undefined, { names: ["claude", "mine"] })
        await made.kernel.executeCommand("ai.ask", { query: "why", service: "mine" })
        await made.kernel.executeCommand("ai.askAboutText", { item: text, prompt: "Explain this", service: "mine" })
        assert.deepEqual(made.asked, [["mine", "why"], ["mine", PROMPT]])
    })

    it("says so when the service is not there or no text is selected, and asks nothing", async () => {
        const made = world({ "ai.service": "perplexity" })
        await made.kernel.executeCommand("ai.ask", { query: "why" })
        await made.kernel.executeCommand("ai.askAboutText", { item: "  ", prompt: "Explain this" })
        assert.deepEqual([made.asked, made.alerts], [[], ["Perplexity cannot be asked: its plugin is switched off or not there", "No text selected"]])
    })
})

describe("claude", () => {
    const question = "Explain this\n\n<text>\na & b\nc\n</text>"
    const about = async (options) => {
        const made = launcher("claude", () => ({}), options)
        assert.deepEqual(made.problems, [])
        await made.kernel.executeCommand("claude.ask", { query: question })
        return made
    }

    it("opens a question in the app, for the person to send", async () => {
        const { calls: [[id, { target }]], host } = await about({ exists: (path) => path === "/Applications/Claude.app" })
        assert.equal(id, "system.open")
        assert.ok(target.startsWith("claude://claude.ai/new?q="))
        assert.equal(new URL(target).searchParams.get("q"), "Explain this\n\n<text>\na & b\nc\n</text>")
        assert.deepEqual(host.execs, [])
    })

    it("starts Claude Code without tools in a terminal, by the setting or when there is no app", async () => {
        const expected = ["claude", "--tools", "", "--", "Explain this\n\n<text>\na & b\nc\n</text>"]
        for (const options of [{ exists: () => true, settings: { "claude.openIn": "terminal" } }, { exists: () => false }]) {
            const { calls: [[id, { cmd }]] } = await about(options)
            assert.deepEqual([id, cmd], ["terminal.run", expected])
        }
    })

    it("does not send half of a text that is too long for a link", async () => {
        const made = launcher("claude", () => ({}), { exists: () => true })
        await made.kernel.executeCommand("claude.ask", { query: "x".repeat(14001) })
        assert.deepEqual(made.calls, [])
        assert.match(made.alerts.join(), /too long/)
    })
})

describe("qrcode", () => {
    it("shows a text or the page in front, and refuses what does not fit", async () => {
        const made = launcher("qrcode", () => ({ stdout: "aGk=\n" }), { context: { selectedText: () => undefined, activeTab: () => ({ kind: "tab", url: "https://example.org/<a>" }) } })
        assert.deepEqual(made.problems, [])
        await made.kernel.executeCommand("qrcode.show")
        assert.equal(made.ran()[0].at(-1), "https://example.org/<a>")
        assert.match(made.calls[0][1].html, /base64,aGk=".*https:\/\/example\.org\/&lt;a&gt;/)
        await made.kernel.executeCommand("qrcode.show", { item: "ä".repeat(1200) })
        assert.equal(made.calls.length, 1)
        assert.match(made.alerts[0], /too long/)
    })

    it("is drawn by macOS as a code that reads back", { skip: process.platform !== "darwin" && "needs macOS" }, async () => {
        const made = launcher("qrcode", (args, command) => ({ stdout: execFileSync(command, args, { encoding: "utf8" }) }))
        const text = "https://example.org/ä?a='1'&b=\"2\""
        await made.kernel.executeCommand("qrcode.show", { item: text })
        const image = /base64,([\w+/=]+)/.exec(made.calls[0][1].html)[1]
        const read = `ObjC.import("CoreImage"); function run([data]) { const image = $.CIImage.imageWithData($.NSData.alloc.initWithBase64EncodedStringOptions(data, 0)); return $.CIDetector.detectorOfTypeContextOptions("CIDetectorTypeQRCode", $(), $()).featuresInImage(image).objectAtIndex(0).messageString.js }`
        assert.equal(execFileSync("/usr/bin/osascript", ["-l", "JavaScript", "-e", read, image], { encoding: "utf8" }).trim(), text)
    })
})

describe("say and fortune", () => {
    it("reads the selected text from the input, with the voice of the setting", async () => {
        const made = launcher("say", () => ({}), { settings: { "say.voice": "Samantha" }, context: { wholeSelectedText: () => ({ kind: "text", id: "t", label: "t", text: "-v hello" }) } })
        await made.kernel.executeCommand("say.text")
        assert.deepEqual(made.ran(), [["/usr/bin/say", "-v", "Samantha", "-f", "-"]])
        assert.equal(made.host.execs[0].options.input, "-v hello")
    })

    it("stops, and offers that only while it reads", async () => {
        const made = launcher("say", () => new Promise(() => {}))
        made.kernel.executeCommand("say.text", { item: "long" })
        await wait()
        await made.open(">")
        assert.ok(made.host.labels().includes("Read Aloud: Stop Reading"), made.host.labels().join())
        await made.kernel.executeCommand("say.stop")
        assert.equal(made.host.execs[0].options.signal.aborted, true)
        await made.open(">")
        assert.ok(!made.host.labels().includes("Read Aloud: Stop Reading"))
    })

    it("shows a saying, or how to get the program", async () => {
        const made = launcher("fortune", () => ({ stdout: "Be brief.\n\t-- Me\n" }))
        await made.kernel.executeCommand("fortune.show")
        const none = launcher("fortune", () => ({ code: 127 }))
        await none.kernel.executeCommand("fortune.show")
        assert.deepEqual([made.alerts, none.alerts], [["Be brief.\n -- Me"], ["fortune is not installed (brew install fortune)"]])
    })
})

describe("bluetooth", () => {
    const DEVICES = [
        { name: "Mouse", address: "aa", connected: false, battery: null, type: 5 }, { name: "Pods", address: "bb", connected: true, battery: 80, type: 4 },
        { name: "Amp", address: "cc", connected: false, battery: null, type: 4 },
    ]
    function devices(more = {}) {
        const asked = []
        const bluetooth = { powered: () => true, list: () => DEVICES.map((each) => ({ ...each })), connect: async (address) => { asked.push(["connect", address]) }, disconnect: async (address) => { asked.push(["disconnect", address]) }, ...more }
        return Object.assign(launcher("bluetooth", () => ({}), { services: { bluetooth } }), { asked })
    }

    it("lists the connected ones first, and a pick connects or disconnects", async () => {
        const made = devices()
        assert.deepEqual(made.problems, [])
        await made.open("bluetooth ")
        assert.deepEqual(made.host.view.rows.map((row) => [row.label, row.description]), [["Pods", "Connected · 80 %"], ["Amp", "Not connected"], ["Mouse", "Not connected"]])
        await made.pick("Pods")
        await made.open("bluetooth ")
        await made.pick("Amp")
        assert.deepEqual(made.asked, [["disconnect", "bb"], ["connect", "cc"]])
        assert.deepEqual(made.alerts, ["Pods is disconnected", "Connecting Amp…", "Amp is connected"])
    })

    it("offers only what fits the device, and works from a key by its address", async () => {
        const made = devices()
        await made.open("bluetooth ")
        made.host.highlight("Pods")
        made.kernel.press("cmd+k")
        await wait()
        assert.deepEqual(made.host.labels(), ["Connect or Disconnect…", "Disconnect…", "Run without History"])
        await made.kernel.executeCommand("bluetooth.toggle", { device: "bb" })
        assert.deepEqual(made.asked, [["disconnect", "bb"]])
    })

    it("can have a key, which the settings window writes", async () => {
        const files = {}
        const asked = []
        let handler = null
        const made = setup([plugin("workbench"), plugin("settingswindow"), plugin("bluetooth")], { services: {
            after: (seconds, fn) => fn(), userDir: () => "/u", readUserFile: () => null, writeUserFile: (name, text) => { files[name] = text; return true }, entryKeys: () => [],
            settingsWindow: { connect: (fn) => { handler = fn }, disconnect() {}, open: () => true },
            bluetooth: { powered: () => true, list: () => DEVICES, connect: async (address) => { asked.push(address) }, disconnect: async () => {} },
        } })
        made.kernel.start({})
        made.kernel.enter({ query: "bluetooth " })
        await wait()
        made.host.highlight("Amp")
        made.kernel.press("cmd+k")
        await wait()
        await made.host.pick("Set Keybinding…")
        const { open: what } = JSON.parse(handler(JSON.stringify({ do: "state" })).state)
        handler(JSON.stringify({ do: "addKey", ...what, key: "ctrl+alt+b", global: true }))
        const again = setup([plugin("workbench"), plugin("bluetooth")], { keybindings: files["keybindings.json"], services: { bluetooth: { powered: () => true, list: () => DEVICES, connect: async (address) => { asked.push(address) }, disconnect: async () => {} } } })
        assert.deepEqual(again.problems, [])
        const entry = JSON.parse(files["keybindings.json"].replace(/^\s*\/\/.*$/gm, "")).at(-1)
        await again.kernel.executeCommand(entry.command, entry.args)
        assert.deepEqual(asked, ["cc"])
    })

    it("says why a device did not connect, and that Bluetooth is off", async () => {
        const made = devices({ connect: async () => { throw new Error("timed out") } })
        await made.kernel.executeCommand("bluetooth.connect", { device: { kind: "bluetoothDevice", id: "cc", label: "Amp" } })
        assert.equal(made.alerts.at(-1), "Amp: timed out")
        const off = devices({ powered: () => false, list: () => { throw new Error("off") } })
        await off.open("bluetooth ")
        assert.deepEqual(off.host.view.rows.map((row) => [row.label, row.enabled]), [["Bluetooth is off", false]])
    })
})

describe("translate", () => {
    const { likeliest } = plugin("translate")
    const world = (guesses, status = "installed", result = "a result") => {
        const asked = []
        const translation = { status: async (from, to) => { asked.push([from, to]); return status }, translate: async (text) => `${result}: ${text}` }
        return Object.assign(launcher("translate", () => ({ stdout: JSON.stringify(guesses) }), { services: { translation } }), { asked })
    }

    it("takes a short text for one of the person's languages, and a clear one for what it is", () => {
        assert.equal(likeliest({ tr: 0.53, en: 0.29 }, ["en", "de"]), "en")
        assert.equal(likeliest({ fr: 0.94, en: 0.01 }, ["en-GB", "de"]), "fr")
        assert.equal(likeliest({}, ["en"]), "")
    })

    it("translates into the first language, and from it into the next", async () => {
        for (const [guess, pair] of [["fr", ["fr", "en"]], ["en", ["en", "de"]], ["de", ["de", "en"]]]) {
            const made = world({ [guess]: 1 })
            await made.kernel.executeCommand("translate.text", { item: "some text" })
            assert.deepEqual(made.asked, [pair])
            assert.deepEqual(made.calls, [["system.copy", { text: "a result: some text" }]])
            assert.equal(made.alerts[0], "a result: some text\n(copied)")
        }
    })

    it("shows a long result in a window, as text", async () => {
        const made = world({ fr: 1 }, "installed", "<b>".repeat(100))
        await made.kernel.executeCommand("translate.text", { item: "x" })
        assert.equal(made.calls[1][0], "webview.open")
        assert.ok(!made.calls[1][1].html.includes("<b><b>"))
    })

    it("says what to download, and leaves a text that is in the language already", async () => {
        const made = world({ fr: 1 }, "supported")
        await made.kernel.executeCommand("translate.text", { item: "x" })
        assert.match(made.alerts[0], /^Download French and English first: System Settings/)
        await made.kernel.executeCommand("translate.into", { item: "x", language: "fr" })
        assert.equal(made.alerts[1], "The text is in French already")
        assert.deepEqual(made.calls, [])
    })

    it("recognises languages with macOS", { skip: process.platform !== "darwin" && "needs macOS" }, async () => {
        const made = world({})
        made.host.answers = (command, args, options) => ({ stdout: execFileSync(command, args, { encoding: "utf8", input: options.input }) })
        for (const text of ["The cat sat on the mat", "Où est la bibliothèque ?"]) await made.kernel.executeCommand("translate.text", { item: text })
        assert.deepEqual(made.asked, [["en", "de"], ["fr", "en"]])
    })

    describe("as you type", () => {
        const { parsePhrase } = plugin("translate")
        // `pause()` lets the time pass that the typing has to pause for.
        const typing = async ({ guesses = { en: 0.9 }, status = "installed", languages = ["en", "de"] } = {}) => {
            const made = { asked: [], translated: [], timers: [] }
            const services = {
                translation: { status: async (from, to) => { made.asked.push([from, to]); return status }, translate: async (text) => { made.translated.push(text); return `<${text}>` } },
                after: (seconds, run) => { made.timers.push({ seconds, run }) },
            }
            Object.assign(made, launcher("translate", () => ({ stdout: JSON.stringify(guesses) }), { services, settings: { "translate.languages": languages } }))
            const pause = async () => { for (const { run } of made.timers.splice(0)) run(); for (let i = 0; i < 12; i++) await tick() }
            made.kernel.enter()
            await tick()
            await pause()
            return Object.assign(made, { pause, rows: () => made.host.view.rows.filter((row) => row.id === "translation") })
        }

        it("reads a text with a language behind it, by any of the language's names", () => {
            const own = ["en", "de-CH"]
            assert.deepEqual(parsePhrase("good morning in german", own), { text: "good morning", to: "de-CH" })
            assert.deepEqual(parsePhrase(" Good morning into  French ", own), { text: "Good morning", to: "fr" })
            assert.deepEqual(parsePhrase("Guten Morgen auf Englisch", own), { text: "Guten Morgen", to: "en" })
            assert.deepEqual(parsePhrase("see you in an hour in español", own), { text: "see you in an hour", to: "es" })
        })

        it("leaves times, dates, units and every other text alone", async () => {
            const taken = { dates: ["time in tokyo", "9am new york in zurich", "15:30 in new york"], units: ["20 km in miles", "20 usd in chf", "$20 in eur"] }
            for (const text of taken.dates) assert.ok(plugin("dates").readQuestion(text, Date.UTC(2027, 0, 1)), text)
            for (const text of taken.units) assert.ok(plugin("units").parseConversion(text), text)
            const made = await typing()
            for (const text of [...taken.dates, ...taken.units, "20 km in german", "in german", "german", "good morning in germany", "good morning in german class", "a in german", "built in", "?! in german"]) {
                assert.equal(parsePhrase(text, ["en", "de"]), null, text)
                await made.host.type(text)
            }
            assert.deepEqual([made.timers, made.asked], [[], []])
        })

        it("asks once the typing pauses, and only for the last text", async () => {
            const made = await typing()
            for (const text of ["good morning in german", "good mornings in german"]) await made.host.type(text)
            assert.deepEqual([made.timers.map(({ seconds }) => seconds), made.asked], [[0.6, 0.6], []])
            await made.pause()
            assert.deepEqual([made.asked, made.translated], [[["en", "de"]], ["good mornings"]])
            assert.equal(made.host.execs.filter(({ command }) => command === "/usr/bin/osascript").length, 1)
            assert.deepEqual(made.rows().map(({ label, description }) => [label, description]), [["<good mornings>", "good mornings · English to German"]])
        })

        it("copies the translation that is picked, and keeps it out of the history", async () => {
            const made = await typing()
            await made.host.type("good morning in german")
            await made.pause()
            await made.host.pick("<good morning>")
            await made.pause()
            assert.deepEqual(made.calls, [["system.copy", { text: "<good morning>" }]])
            assert.ok(made.host.saved)
            assert.ok(!JSON.stringify(made.host.saved).includes("<good morning>"))
        })

        it("never takes the text for one in the language that was asked for", async () => {
            const made = await typing({ guesses: { de: 0.9, fr: 0.01 } })
            await made.host.type("menu in german")
            await made.pause()
            const none = await typing({ guesses: {} })
            await none.host.type("xy in english")
            await none.pause()
            assert.deepEqual([made.asked, none.asked], [[["fr", "de"]], [["de", "en"]]])
        })

        it("says what to download, and nothing about a pair that macOS does not have", async () => {
            const made = await typing({ status: "supported" })
            await made.host.type("good morning in german")
            await made.pause()
            assert.deepEqual(made.rows().map(({ label, enabled }) => [label, enabled]), [["Download English and German to translate this", false]])
            const none = await typing({ status: "unsupported" })
            await none.host.type("good morning in german")
            await none.pause()
            assert.deepEqual([none.rows(), none.translated], [[], []])
        })
    })
})

describe("the sessions of Claude Code", () => {
    // As `claude agents --json` and ps write them.
    const SESSIONS = [
        { pid: 30, cwd: "/me/Git/a", kind: "interactive", startedAt: 1, sessionId: "s1", name: "Works", status: "busy" },
        { pid: 40, cwd: "/me/Git/b", kind: "interactive", startedAt: 2, sessionId: "s2", name: "In a terminal", status: "idle" },
        { pid: 50, cwd: "/d", kind: "background", startedAt: 3, sessionId: "s3", status: "idle" },
        { pid: 31, cwd: "/me/Git/c d", kind: "interactive", startedAt: 0, sessionId: "s4", name: "Asks", status: "waiting" },
    ]
    const PS = "    1     0 /sbin/launchd\n   10     1 /Applications/Claude.app/Contents/MacOS/Claude\n   20    10 /Applications/Claude.app/Contents/Helpers/disclaimer\n   30    20 /me/x/claude.app/Contents/MacOS/claude\n   31    20 claude\n   12     1 /Applications/My Term.app/Contents/MacOS/term\n   13    12 -zsh\n   40    13 claude\n   50     1 claude\n"
    const answers = (args, command) => ({ stdout: command === "/bin/ps" ? PS : JSON.stringify(SESSIONS) })

    it("finds the app that each runs in", () => {
        assert.deepEqual([...plugin("claude").appsOf(PS, [30, 31, 40, 50, 99])], [[30, "/Applications/Claude.app"], [31, "/Applications/Claude.app"], [40, "/Applications/My Term.app"]])
    })

    it("lists those that wait first, and goes to one where it runs", async () => {
        const made = launcher("claude", answers)
        await made.open("sessions ")
        assert.deepEqual(made.host.view.rows.map((row) => [row.label, row.description]), [
            ["Asks", "Waiting for you · ~/Git/c d · Claude"], ["/d", "Ready · /d"], ["In a terminal", "Ready · ~/Git/b · My Term"], ["Works", "Working · ~/Git/a · Claude"],
        ])
        for (const label of ["Asks", "In a terminal", "/d"]) { await made.open("sessions "); await made.pick(label) }
        assert.deepEqual(made.calls.map(([id, args]) => [id, args.target]), [["system.open", "claude://resume?session=s4&cwd=%2Fme%2FGit%2Fc%20d"], ["system.open", "/Applications/My Term.app"], ["terminal.run", "/d"]])
    })

    it("starts one in a project, and is empty without Claude Code", async () => {
        const made = launcher("claude", () => ({ code: 127 }))
        await made.kernel.executeCommand("claude.newSession", { place: { kind: "project", path: "/me/a b" } })
        assert.equal(made.calls[0][1].target, "claude://code/new?folder=%2Fme%2Fa%20b")
        await made.open("sessions ")
        assert.deepEqual(made.host.view.rows.filter((row) => row.kind), [])
        assert.deepEqual(made.host.logs, [])
    })
})

describe("imdb", () => {
    it("searches for a typed title by its prefix", async () => {
        const calls = []
        const browser = () => ({ name: "browser", commands: [{ id: "browser.open", run: ({ page: { url } }) => { calls.push(url) } }] })
        const { kernel, host, problems } = setup([plugin("workbench"), browser, plugin("imdb")], { settings: JSON.stringify({ "imdb.enabled": true }) })
        kernel.enter()
        await wait()
        await host.type("imdb the wire")
        await host.pick("IMDb: Search for the wire")
        await wait()
        assert.deepEqual([calls, problems], [["https://www.imdb.com/find/?q=the%20wire"], []])
    })
})

const asking = (name) => {
    const made = launcher(name, () => ({}))
    return Object.assign(made, { opened: () => made.calls.filter(([id]) => id === "browser.open").map(([, { page: { url } }]) => url) })
}

describe("chatgpt", () => {
    const world = () => asking("chatgpt")

    it("opens a typed question in the browser", async () => {
        const made = world()
        await made.open("chatgpt why & how?")
        await made.pick("ChatGPT: Ask why & how?")
        assert.deepEqual(made.problems, [])
        assert.deepEqual(made.opened().map((url) => [url.split("?")[0], new URL(url).searchParams.get("q")]), [["https://chatgpt.com/", "why & how?"]])
    })

    it("copies a question that is too long for a link, and says so", async () => {
        const made = world()
        const long = "ü".repeat(2000)
        await made.kernel.executeCommand("chatgpt.ask", { query: long })
        assert.deepEqual([made.opened(), made.calls[0]], [["https://chatgpt.com/"], ["system.copy", { text: long }]])
        assert.match(made.alerts.join(), /too long.*copied/)
    })
})

describe("perplexity", () => {
    it("opens a typed question in the browser", async () => {
        const made = asking("perplexity")
        await made.open("perplexity why & how?")
        await made.pick("Perplexity: Ask why & how?")
        assert.deepEqual(made.problems, [])
        assert.deepEqual(made.opened(), ["https://www.perplexity.ai/search?q=why%20%26%20how%3F"])
    })
})

describe("gemini", () => {
    it("copies the question, says so and opens the page", async () => {
        const made = asking("gemini")
        await made.open("gemini why & how?")
        await made.pick("Gemini: Ask why & how?")
        assert.deepEqual(made.problems, [])
        assert.deepEqual([made.calls[0], made.opened()], [["system.copy", { text: "why & how?" }], ["https://gemini.google.com/app"]])
        assert.deepEqual(made.alerts, ["The question is copied. Paste it into Gemini"])
    })
})

describe("text", () => {
    const { CASES } = plugin("text")
    const selected = (text) => ({ wholeSelectedText: () => text === undefined ? undefined : { kind: "text", id: "selectedText", label: "Selected text", text } })
    const world = (text, clipboard, answers = () => ({})) => launcher("text", answers, { context: { ...selected(text), clipboard: () => clipboard } })

    it("changes the case of names, by their words", () => {
        const forms = (text) => ["camelCase", "PascalCase", "snake_case", "kebab-case", "CONSTANT_CASE"].map((name) => CASES[name](text))
        assert.deepEqual(forms("parseHTTPUrl v2"), ["parseHttpUrlV2", "ParseHttpUrlV2", "parse_http_url_v2", "parse-http-url-v2", "PARSE_HTTP_URL_V2"])
        assert.deepEqual(forms("grösse-über"), ["grösseÜber", "GrösseÜber", "grösse_über", "grösse-über", "GRÖSSE_ÜBER"])
        assert.equal(CASES.snake_case("  firstName\n\n  lastName\n"), "  first_name\n\n  last_name\n")
    })

    it("changes the case of sentences, and keeps all else", () => {
        assert.equal(CASES["Title Case"]("don't STOP (me now)\nwell-known"), "Don't Stop (Me Now)\nWell-Known")
        assert.equal(CASES["Sentence case"]("HELLO THERE. it is 5.30! ok\nnew LINE"), "Hello there. It is 5.30! Ok\nNew line")
    })

    it("shows what each form gives, and puts the picked one in place of the selection", async () => {
        const made = world("first name", "other")
        assert.deepEqual(made.problems, [])
        made.kernel.executeCommand("text.changeCase")
        await wait()
        assert.deepEqual(made.host.view.rows.filter(({ label }) => /^(camelCase|UPPER)/.test(label)).map(({ label, description }) => [label, description]), [["UPPER CASE", "FIRST NAME"], ["camelCase", "firstName"]])
        await made.pick("camelCase")
        assert.deepEqual(made.calls, [["system.paste", { text: "firstName" }]])
    })

    it("takes the copied text without a selection, and only copies the result", async () => {
        const made = world(undefined, "copied text")
        await made.kernel.executeCommand("text.changeCase", { form: "UPPER CASE" })
        assert.deepEqual([made.calls, made.alerts], [[["system.copy", { text: "COPIED TEXT" }]], ["Copied"]])
        // A text from elsewhere, and a launcher without the plugin that reads the clipboard.
        const given = launcher("text", () => ({}))
        await given.kernel.executeCommand("text.changeCase", { item: { kind: "text", id: "x", text: "a" }, form: "UPPER CASE" })
        await given.kernel.executeCommand("text.changeCase", { form: "UPPER CASE" })
        assert.deepEqual([given.calls, given.alerts], [[["system.copy", { text: "A" }]], ["Copied", "No text selected or copied"]])
        const long = launcher("text", () => undefined, { context: { wholeSelectedText: () => undefined, selectionTooLong: () => true, clipboard: () => "copied" } })
        await long.kernel.executeCommand("text.changeCase", { form: "UPPER CASE" })
        assert.deepEqual([long.calls, long.alerts], [[], ["The selected text is too long"]])
        const empty = world(undefined, undefined)
        await empty.kernel.executeCommand("text.changeCase", { form: "UPPER CASE" })
        assert.deepEqual([empty.calls, empty.alerts], [[], ["No text selected or copied"]])
    })

    const hasJq = (() => { try { execFileSync("jq", ["--version"]); return true } catch { return false } })()
    it("formats JSON with jq, long numbers as they are, and says what is wrong", { skip: !hasJq && "needs jq" }, async () => {
        const jq = (args, command, options) => {
            if (command !== "jq") return {}
            try { return { stdout: execFileSync("jq", args, { input: options, stdio: ["pipe", "pipe", "pipe"], encoding: "utf8" }) } } catch (error) { return { code: 2, stderr: error.stderr } }
        }
        const run = async (id, text) => {
            const made = world(text, "")
            const exec = made.host.answers
            made.host.answers = (command, args, options) => command === "jq" ? jq(args, command, options?.input ?? options) : exec(command, args)
            await made.kernel.executeCommand(id)
            await wait()
            return made
        }
        assert.deepEqual((await run("text.formatJson", '{"b":12345678901234567890,"a":[1]}')).calls, [["system.paste", { text: '{\n  "b": 12345678901234567890,\n  "a": [\n    1\n  ]\n}' }]])
        assert.deepEqual((await run("text.minifyJson", '{ "a": 1 }')).calls, [["system.paste", { text: '{"a":1}' }]])
        const wrong = await run("text.formatJson", "{a:1}")
        assert.deepEqual(wrong.calls, [])
        assert.match(wrong.alerts.join(), /^This is not JSON: /)
    })
})

describe("docker", () => {
    // As docker prints them with --format json: one object a line, the newest first.
    const container = (ID, Names, State, Status, Ports = "") => JSON.stringify({ ID, Names, Image: `${Names}:1`, State, Status, Ports, Command: "\"run\"", Labels: "", Networks: "bridge" })
    const PS = [
        container("a1", "old", "exited", "Exited (0) 2 days ago"),
        container("b2", "web", "running", "Up 3 hours", "0.0.0.0:8080->80/tcp, [::]:8080->80/tcp, 9000/tcp"),
        container("c3", "db", "paused", "Up 3 hours (Paused)", "127.0.0.1:5432->5432/tcp"),
        "",
    ].join("\n")
    const world = (answer = () => ({})) => launcher("docker", (args) => args[0] === "ps" ? { stdout: PS } : answer(args))
    const onRow = async (made, label) => { await made.open("docker "); await made.pick(label); return made.host.labels() }

    it("reads the ports that answer on this Mac", () => {
        const { parseAddresses } = plugin("docker")
        assert.deepEqual(parseAddresses("0.0.0.0:8080->80/tcp, [::]:8080->80/tcp, 9000/tcp"), ["localhost:8080"])
        assert.deepEqual(parseAddresses("0.0.0.0:3000-3002->3000-3002/tcp, 192.168.0.2:81->80/tcp, 0.0.0.0:53->53/udp"), ["localhost:3000", "localhost:3001", "localhost:3002", "192.168.0.2:81"])
        assert.deepEqual(parseAddresses(""), [])
    })

    it("lists the running ones first, with image, state and ports", async () => {
        const made = world()
        assert.deepEqual(made.problems, [])
        await made.open("docker ")
        assert.deepEqual(made.host.view.rows.map((row) => [row.label, row.description]), [
            ["web", "Up 3 hours · web:1 · localhost:8080"], ["old", "Exited (0) 2 days ago · old:1"], ["db", "Up 3 hours (Paused) · db:1 · localhost:5432"],
        ])
        assert.deepEqual(made.ran(), [["docker", "ps", "--all", "--format", "json"]])
    })

    it("offers what fits the state of the container", async () => {
        const made = world()
        assert.deepEqual(await onRow(made, "web"), ["Open in Browser", "Show Logs", "Open a Shell", "Restart", "Stop", "Copy ID"])
        assert.deepEqual(await onRow(made, "db"), ["Show Logs", "Restart", "Stop", "Copy ID"])
        assert.deepEqual(await onRow(made, "old"), ["Start", "Show Logs", "Copy ID", "Remove…"])
    })

    it("opens the page, the logs and a shell of the one picked, and copies its id", async () => {
        const made = world()
        for (const action of ["Open in Browser", "Show Logs", "Open a Shell", "Copy ID"]) { await onRow(made, "web"); await made.pick(action) }
        assert.deepEqual(made.calls.map(([id, args]) => [id, args.page?.url ?? args.cmd ?? args.text]), [
            ["browser.open", "http://localhost:8080"],
            ["terminal.run", ["docker", "logs", "--follow", "--tail", "1000", "b2"]],
            ["terminal.run", ["docker", "exec", "-it", "b2", "sh", "-c", "exec $(command -v bash || command -v sh)"]],
            ["system.copy", "b2"],
        ])
    })

    it("asks which of several ports to open", async () => {
        const made = world()
        made.kernel.executeCommand("docker.openInBrowser", { container: { id: "x", label: "x", addresses: ["localhost:1", "localhost:2"] } })
        await wait()
        assert.deepEqual(made.calls, [])
        await made.pick("localhost:2")
        assert.equal(made.calls[0][1].page.url, "http://localhost:2")
    })

    it("stops and starts one, and removes one only after a question", async () => {
        const made = world()
        const changes = () => made.ran().filter((call) => call[1] !== "ps").map((call) => call.slice(1))
        await onRow(made, "web")
        await made.pick("Stop")
        await onRow(made, "old")
        await made.pick("Start")
        await onRow(made, "old")
        await made.pick("Remove…")
        assert.deepEqual(changes(), [["stop", "b2"], ["start", "a1"]])
        await made.pick("Yes")
        assert.deepEqual(changes().at(-1), ["rm", "a1"])
        assert.deepEqual(made.alerts, ["web is stopped", "old is started", "old is removed"])
    })

    it("says what is wrong: with a change, without docker, and while Docker is not running", async () => {
        const refused = world(() => ({ code: 1, stderr: "Error response from daemon: no\n" }))
        await onRow(refused, "web")
        await refused.pick("Stop")
        assert.deepEqual(refused.alerts, ["Docker: Error response from daemon: no"])
        for (const [answer, label] of [
            [{ code: 127, stderr: "env: docker: No such file or directory" }, "docker is not installed"],
            [{ code: 1, stderr: "failed to connect to the docker API at unix:///var/run/docker.sock; check if the path is correct and if the daemon is running" }, "Docker is not running"],
            [{ code: 1, stderr: "Cannot connect to the Docker daemon at unix:///var/run/docker.sock. Is the docker daemon running?" }, "Docker is not running"],
            [{ code: 1, stderr: "something else" }, "Docker could not be read"],
        ]) {
            const made = launcher("docker", () => answer)
            await made.open("docker ")
            assert.deepEqual(made.host.labels(), [label])
        }
    })
})

describe("obsidian", () => {
    const VAULTS = JSON.stringify({ vaults: { aa11: { path: "/v/Work", ts: 5 }, bb22: { path: "/v/My Notes", ts: 3, open: true }, cc33: { path: "/v/Old", ts: 9 } } })
    // As stat prints them for find, which keeps the slash after the vault.
    const FOUND = { "/v/Work/": "100 /v/Work//Plan.md\n", "/v/My Notes/": "300 /v/My Notes//Ideas/2026/A & B.md\n200 /v/My Notes//v1.2.md\n", "/v/Old/": "" }
    const world = (options = {}) => {
        const read = (path) => path === "/me/Library/Application Support/obsidian/obsidian.json" ? VAULTS : null
        return launcher("obsidian", ([folder]) => ({ stdout: FOUND[folder] }), { services: { fs: { exists: () => true, read, isDirectory: () => false, modified: () => 0 } }, ...options })
    }
    const opened = (made) => made.calls.map(([, { target }]) => target)

    it("reads the vaults, the open one first, then the one opened last", () => {
        const { parseVaults } = plugin("obsidian")
        assert.deepEqual(parseVaults(VAULTS).map(({ id, name }) => [id, name]), [["bb22", "My Notes"], ["cc33", "Old"], ["aa11", "Work"]])
        assert.deepEqual([parseVaults(null), parseVaults("{}")], [[], []])
    })

    it("lists the notes of every vault, the one changed last first, and opens the one picked", async () => {
        const made = world()
        assert.deepEqual(made.problems, [])
        await made.open("obsidian ")
        assert.deepEqual(made.host.view.rows.map((row) => [row.label, row.description]), [["A & B", "My Notes/Ideas/2026"], ["v1.2", "My Notes"], ["Plan", "Work"]])
        await made.pick("A & B")
        assert.deepEqual(opened(made), ["obsidian://open?path=%2Fv%2FMy%20Notes%2FIdeas%2F2026%2FA%20%26%20B.md"])
    })

    it("offers a note of a vault to Obsidian from any list, and no other file", async () => {
        const file = (path) => ({ kind: "file", id: path, label: path, path })
        const made = world({ rows: ["/v/Work/Plan.md", "/v/Work/a.pdf", "/v/Workshop/x.md"].map(file) })
        assert.ok((await made.actions("/v/Work/Plan.md")).includes("Open in Obsidian"))
        for (const other of ["/v/Work/a.pdf", "/v/Workshop/x.md"]) assert.ok(!(await made.actions(other)).includes("Open in Obsidian"), other)
    })

    it("makes a note, opens the daily note and adds to it, in the vault opened last", async () => {
        const made = world()
        await made.kernel.executeCommand("obsidian.newNote", { query: "Q&A" })
        await made.kernel.executeCommand("obsidian.openDailyNote")
        await made.open("daily call Sam + Eva")
        await made.pick("Obsidian: Append to Daily Note call Sam + Eva")
        assert.deepEqual(opened(made), ["obsidian://new?vault=bb22&name=Q%26A", "obsidian://daily?vault=bb22", "obsidian://daily?vault=bb22&append=true&content=call%20Sam%20%2B%20Eva"])
    })

    it("takes the vault of the setting, and says when there is none of that name", async () => {
        const made = world({ settings: { "obsidian.vault": "Work" } })
        await made.kernel.executeCommand("obsidian.openDailyNote")
        assert.deepEqual(opened(made), ["obsidian://daily?vault=aa11"])
        const wrong = world({ settings: { "obsidian.vault": "Wrok" } })
        await wrong.kernel.executeCommand("obsidian.openDailyNote")
        assert.deepEqual([opened(wrong), wrong.alerts], [[], ['Obsidian has no vault "Wrok"']])
    })
})

describe("zotero", () => {
    // In the form of Zotero's local API, version 3.
    const attachment = (key, attachmentType) => ({ attachment: { href: `http://localhost:23119/api/users/1/items/${key}`, type: "application/json", attachmentType } })
    const ITEMS = [
        { key: "AAAA1111", links: attachment("PDFA1111", "application/pdf"), meta: { creatorSummary: "Doe and Roe", parsedDate: "2020-05-01" }, data: { itemType: "journalArticle", title: "On Made-up Things", publicationTitle: "Journal of Examples", citationKey: "doe_2020_made", DOI: "10.1000/x1", url: "https://example.org/x1" } },
        { key: "BBBB2222", links: attachment("EPUB2222", "application/epub+zip"), meta: { creatorSummary: "Poe" }, data: { itemType: "book", title: "A Book", DOI: "10.1000/b2", extra: "Note: x\nCitation Key: poeBook" } },
        { key: "CCCC3333", links: {}, meta: {}, data: { itemType: "attachment", title: "Scan", contentType: "application/pdf" } },
    ]
    const world = (answer = () => ({ stdout: JSON.stringify(ITEMS) }), options = {}) => launcher("zotero", (args, command) => answer(args, command), options)
    const onRow = async (made, label) => { await made.open("zotero "); made.host.highlight(label); made.kernel.press("cmd+k"); await wait(); return made.host.labels() }
    const asked = (args) => args.filter((_, at) => args[at - 1] === "--data-urlencode")

    it("shows the latest items, then what Zotero finds for the text", async () => {
        const made = world()
        assert.deepEqual(made.problems, [])
        await made.open("zotero ")
        assert.deepEqual(made.host.view.rows.map((row) => [row.label, row.description]), [
            ["On Made-up Things", "Doe and Roe · 2020 · Journal of Examples · doe_2020_made"], ["A Book", "Poe · poeBook"], ["Scan", ""],
        ])
        await made.host.type("zotero doe & roe 2020")
        await wait()
        const [first, last] = [made.ran()[0], made.ran().at(-1)]
        assert.deepEqual([first[0], first.at(-1)], ["/usr/bin/curl", "http://localhost:23119/api/users/0/items/top"])
        assert.deepEqual(asked(first), ["itemType=-note", "limit=50", "sort=dateAdded", "direction=desc"])
        assert.deepEqual(asked(last).slice(-2), ["q=doe & roe 2020", "qmode=titleCreatorYear"])
        // Without one of these curl would write to the library.
        assert.ok(made.ran().every((call) => call.includes("--get")))
    })

    it("offers what the item has", async () => {
        const made = world()
        const always = "Run without History"
        assert.deepEqual((await onRow(made, "On Made-up Things")).filter((label) => label !== always), ["Show in Zotero", "Open PDF", "Copy Citation Key", "Copy Reference", "Copy DOI", "Copy Link"])
        assert.deepEqual((await onRow(made, "A Book")).filter((label) => label !== always), ["Show in Zotero", "Copy Citation Key", "Copy Reference", "Copy DOI", "Copy Link"])
        assert.deepEqual((await onRow(made, "Scan")).filter((label) => label !== always), ["Show in Zotero", "Open PDF"])
    })

    it("shows the item in Zotero, opens its PDF and copies its key and address", async () => {
        const made = world()
        await made.open("zotero ")
        await made.pick("On Made-up Things")
        for (const action of ["Open PDF", "Copy Citation Key", "Copy DOI", "Copy Link"]) { await onRow(made, "On Made-up Things"); await made.pick(action) }
        await onRow(made, "A Book")
        await made.pick("Copy Link")
        await onRow(made, "Scan")
        await made.pick("Open PDF")
        assert.deepEqual(made.calls.map(([, args]) => args.target ?? args.text), [
            "zotero://select/library/items/AAAA1111", "zotero://open-pdf/library/items/PDFA1111", "doe_2020_made", "10.1000/x1", "https://example.org/x1",
            "https://doi.org/10.1000/b2", "zotero://open-pdf/library/items/CCCC3333",
        ])
    })

    it("copies the reference in the style of the setting, as text on one line", async () => {
        const made = world((args, command) => command === "/usr/bin/textutil" ? { stdout: "[1]\nJ. Doe, “Things,”\nJ. Ex., 2020.\n" } : { stdout: "<div>made up</div>" }, { settings: { "zotero.style": "ieee" } })
        await made.kernel.executeCommand("zotero.copyReference", { item: { kind: "zoteroItem", id: "AAAA1111" } })
        const [curl, textutil] = made.host.execs
        assert.deepEqual([curl.args.at(-1), asked(curl.args)], ["http://localhost:23119/api/users/0/items/AAAA1111", ["format=bib", "style=ieee"]])
        assert.equal(textutil.options.input, "<div>made up</div>")
        assert.deepEqual(made.calls, [["system.copy", { text: "J. Doe, “Things,” J. Ex., 2020." }]])
    })

    it("says what is wrong", async () => {
        const failed = (code, stderr) => () => ({ code, stderr })
        for (const [answer, label] of [
            [failed(7, "curl: (7) Failed to connect to localhost port 23119"), "Zotero is not running"],
            [failed(22, "curl: (22) The requested URL returned error: 403"), "Zotero does not let other programs read the library"],
            [failed(28, "curl: (28) Operation timed out"), "Zotero could not be read"],
        ]) {
            const made = world(answer)
            await made.open("zotero ")
            assert.deepEqual(made.host.labels(), [label])
        }
        const made = world(failed(22, "curl: (22) The requested URL returned error: 400"), { settings: { "zotero.style": "nope" } })
        await made.kernel.executeCommand("zotero.copyReference", { item: { kind: "zoteroItem", id: "AAAA1111" } })
        assert.deepEqual([made.alerts, made.calls], [['Zotero has no style "nope"'], []])
    })
})

describe("counting words", () => {
    const { countsOf } = plugin("text")
    const said = async (selected, copied) => {
        const made = launcher("text", () => undefined, { context: { wholeSelectedText: () => selected && { kind: "text", id: "selectedText", label: "Selected text", text: selected }, clipboard: () => copied } })
        await made.kernel.executeCommand("text.count")
        assert.deepEqual(made.calls, [])
        return made.alerts
    }

    it("counts as a word processor does", () => {
        assert.deepEqual(countsOf("Don't stop – it's well-known.\r\n\r\nÜber 3.5 👍"), { words: 6, characters: 39, withoutSpaces: 33, lines: 2 })
        assert.deepEqual(countsOf(""), { words: 0, characters: 0, withoutSpaces: 0, lines: 0 })
    })

    it("says which text it was, and takes the copied one without a selection", async () => {
        assert.deepEqual(await said("one", "two words"), ["1 word\n3 characters, 3 without spaces\n1 line with text"])
        assert.deepEqual(await said(undefined, "two words"), ["Copied text: 2 words\n9 characters, 8 without spaces\n1 line with text"])
        assert.deepEqual(await said(undefined, undefined), ["No text selected or copied"])
    })
})

describe("passwords", () => {
    const { passwordFrom } = plugin("text")
    const generate = async (settings, answer) => {
        const made = launcher("text", (args) => answer ?? ({ stdout: require("node:crypto").randomBytes(Number(args[2])).toString("hex") + "\n" }), { settings })
        await made.kernel.executeCommand("text.generatePassword")
        return made
    }

    it("takes each character from a byte, leaves out bytes that are not fair, and a password without each set", () => {
        // Five characters: 255 is above the last whole multiple of 5, and "aba" has no digit.
        assert.equal(passwordFrom([255, 0, 1, 0, 2, 5, 4], 3, ["ab", "123"]), "1a3")
        assert.equal(passwordFrom([0, 1, 0], 3, ["ab", "123"]), null)
        assert.equal(passwordFrom([], 3, ["ab"]), null)
    })

    it("copies it as private and never shows it", async () => {
        const made = await generate({})
        const [[id, { text, isPrivate }]] = made.calls
        assert.deepEqual([made.calls.length, id, isPrivate, text.length], [1, "system.copy", true, 20])
        for (const set of [/[a-z]/, /[A-Z]/, /[2-9]/, /[-_.!?@#%+=*:]/]) assert.match(text, set)
        assert.deepEqual(made.alerts, ["Copied a password of 20 characters"])
        assert.ok(!JSON.stringify([made.host.logs, made.host.saved]).includes(text))
        const [{ command, args }] = made.host.execs
        assert.deepEqual([command, args], ["/usr/bin/openssl", ["rand", "-hex", "320"]])
    })

    it("has the length and the characters of the settings", async () => {
        const made = await generate({ "text.passwordLength": 64, "text.passwordSigns": false })
        assert.match(made.calls[0][1].text, /^[A-Za-z2-9]{64}$/)
    })

    it("copies nothing when there are no random numbers", async () => {
        for (const answer of [{ code: 1, stdout: require("node:crypto").randomBytes(320).toString("hex") }, { stdout: "" }]) {
            const made = await generate({}, answer)
            assert.deepEqual([made.calls, made.alerts], [[], ["No password could be made"]])
        }
    })

    it("is made with macOS's openssl", { skip: process.platform !== "darwin" && "needs macOS" }, async () => {
        const passwords = []
        for (let i = 0; i < 2; i++) passwords.push((await generate({}, { stdout: execFileSync("/usr/bin/openssl", ["rand", "-hex", "320"], { encoding: "utf8" }) })).calls[0][1].text)
        assert.notEqual(passwords[0], passwords[1])
    })
})

describe("text in other codes, hashes and pasting", () => {
    // The real programs of macOS, as they are on every Mac.
    const real = (args, command, input) => {
        try { return { stdout: execFileSync(command, args, { input, encoding: "utf8" }) } } catch (error) { return { code: error.status ?? 1, stderr: String(error.stderr ?? "") } }
    }
    function world({ selected, copied, html = null, file } = {}) {
        const made = launcher("text", () => undefined, {
            context: {
                wholeSelectedText: () => selected && { kind: "text", id: "selectedText", label: "Selected text", text: selected },
                clipboard: () => copied, finderSelection: () => file && { kind: "file", id: file, path: file, label: file.split("/").pop() },
            },
            services: { clipboard: { readHTML: () => html } },
        })
        made.host.answers = async (command, args, options) => command === "pandoc" ? { stdout: `md of ${options.input}\n` } : real(args, command, options?.input)
        return made
    }
    const run = async (made, id) => { made.kernel.hide(); made.kernel.executeCommand(id); await wait(30) }

    it("shows what each code gives, and puts the picked one in place of the selection", async () => {
        const made = world({ selected: "grüße & co" })
        assert.deepEqual(made.problems, [])
        await run(made, "text.encode")
        await new Promise((resolve) => setTimeout(resolve, 100))
        assert.deepEqual(made.host.view.rows.map((row) => [row.label, row.description]), [["Encode as Base64", "Z3LDvMOfZSAmIGNv"], ["Encode for a URL", "gr%C3%BC%C3%9Fe%20%26%20co"]])
        await made.pick("Encode for a URL")
        assert.deepEqual(made.calls, [["system.paste", { text: "gr%C3%BC%C3%9Fe%20%26%20co" }]])
    })

    it("decodes, and says when a text is in no such code", async () => {
        const made = world({ copied: "Z3LDvMOf\nZQ==" })
        await made.kernel.executeCommand("text.encode", { form: "Decode from Base64" })
        await new Promise((resolve) => setTimeout(resolve, 60))
        assert.deepEqual(made.calls, [["system.copy", { text: "grüße" }]])
        const wrong = world({ copied: "100%" })
        await wrong.kernel.executeCommand("text.encode", { form: "Decode from a URL" })
        await wait()
        assert.deepEqual([wrong.calls, wrong.alerts], [[], ["The text is not in that form"]])
    })

    // The hash of "abc" is a known value in each form.
    async function hashOfAbc(form) {
        const made = world({ selected: "abc", file: __filename })
        await made.kernel.executeCommand("text.copyHash", { form })
        await new Promise((resolve) => setTimeout(resolve, 80))
        return made.calls[0]?.[1].text
    }

    it("copies an MD5 hash", { skip: process.platform !== "darwin" && "needs macOS's md5" }, async () => {
        assert.equal(await hashOfAbc("MD5"), "900150983cd24fb0d6963f7d28e17f72")
    })

    it("copies the hash of a text, and of the file selected in Finder", async () => {
        assert.equal(await hashOfAbc("SHA-256"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad")
        const file = world({ file: __filename, copied: "other" })
        await file.kernel.executeCommand("text.copyHash", { form: "SHA-1" })
        await new Promise((resolve) => setTimeout(resolve, 80))
        assert.equal(file.calls[0][1].text, require("node:crypto").createHash("sha1").update(require("node:fs").readFileSync(__filename)).digest("hex"))
    })

    it("pastes a new UUID", async () => {
        const made = world()
        await made.kernel.executeCommand("text.pasteUuid")
        await new Promise((resolve) => setTimeout(resolve, 60))
        assert.match(made.calls[0][1].text, /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/)
    })

    it("pastes a copy as plain text or as Markdown, and reads nothing of a private one", async () => {
        const made = world({ copied: "Hi", html: "<b>Hi</b>" })
        for (const id of ["text.pastePlain", "text.pasteMarkdown"]) await run(made, id)
        assert.deepEqual(made.calls, [["system.paste", { text: "Hi" }], ["system.paste", { text: "md of <b>Hi</b>" }]])
        const hidden = world({ html: "<b>secret</b>" })
        await run(hidden, "text.pasteMarkdown")
        assert.deepEqual([hidden.calls, hidden.alerts], [[], ["No text is copied"]])
    })
})

describe("Large Type", () => {
    const { fit } = require("../CommandLayer.spoon2/lib/fit.js")
    const sizes = { smallest: 10, largest: 100 }
    // Each letter is half as wide as it is high.
    const widthOf = (text) => text.length / 2

    it("takes the largest letters that fit, and breaks between words", () => {
        assert.deepEqual(fit("hi", { w: 1000, h: 1000 }, widthOf, sizes), { size: 100, lines: ["hi"], height: 125 })
        // Ten letters of 100 points need 500; at 80 points "one" and "two" are below each other in 200.
        assert.deepEqual(fit("one two", { w: 130, h: 200 }, widthOf, sizes), { size: 80, lines: ["one", "two"], height: 200 })
        assert.deepEqual(fit("a\n\nb", { w: 500, h: 500 }, widthOf, sizes).lines, ["a", "", "b"])
        assert.equal(fit("x".repeat(20), { w: 300, h: 500 }, widthOf, sizes).size, 30)
    })

    it("shows the selected or typed text, and says when there is none", async () => {
        const shown = []
        const made = launcher("largetype", () => undefined, { context: { wholeSelectedText: () => ({ kind: "text", id: "selectedText", label: "x", text: " 4711 " }) }, services: { largeType: { show: (text) => shown.push(text), hide() {} } } })
        assert.deepEqual(made.problems, [])
        await made.kernel.executeCommand("largetype.show")
        await wait()
        await made.kernel.executeCommand("largetype.showTyped", { query: "y".repeat(600) })
        await made.kernel.executeCommand("largetype.show", { item: { kind: "text", text: " " } })
        assert.deepEqual([shown[0], shown[1].length, shown.length, made.alerts], ["4711", 501, 2, ["No text selected"]])
    })
})

describe("yt-dlp", () => {
    const page = { kind: "url", id: "https://example.com/watch?v=1&list=2", url: "https://example.com/watch?v=1&list=2", label: "A film" }

    it("downloads the video of a page in the terminal, one and no list", async () => {
        const made = launcher("ytdlp", () => undefined)
        assert.deepEqual(made.problems, [])
        await made.kernel.executeCommand("ytdlp.downloadVideo", { page })
        assert.deepEqual(made.calls, [["terminal.run", { cmd: ["yt-dlp", "--no-playlist", "--trim-filenames", "120", "--preset-alias", "mp4", "--paths", "/me/Downloads", "--", page.url], title: "Download Video" }]])
    })

    it("takes only the sound, in the format and folder that are set", async () => {
        const made = launcher("ytdlp", () => undefined, { settings: { "ytdlp.audioFormat": "mp3", "ytdlp.folder": "~/Music" } })
        await made.kernel.executeCommand("ytdlp.downloadAudio", { page })
        assert.deepEqual(made.calls[0][1].cmd.slice(4), ["--format", "ba/b", "--extract-audio", "--audio-format", "mp3", "--paths", "/me/Music", "--", page.url])
    })

    it("does nothing for a page that is not on the web", async () => {
        const made = launcher("ytdlp", () => undefined)
        await made.kernel.executeCommand("ytdlp.downloadVideo", { page: { ...page, url: "about:blank" } })
        assert.deepEqual([made.calls, made.alerts], [[], ["This is no web page"]])
    })
})
