"use strict"

// The plugins over small command line tools and parts of macOS: uv, tldr, DuckDB, qalc, claude, say,
// fortune, the QR code, Bluetooth and translation.

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { execFileSync } = require("node:child_process")
const { setup, tick, plugin } = require("./fakehost.js")
const { table, page } = require("../CommandLayer.spoon2/lib/html.js")

const wait = async (times = 8) => { for (let i = 0; i < times; i++) await tick() }

function launcher(name, answers, { context = {}, settings, exists = () => true, rows = [], services = {} } = {}) {
    const calls = []
    const record = (id) => ({ id, run: (args) => { calls.push([id, args]) } })
    const targets = Object.entries({ terminal: ["run"], webview: ["open"], system: ["open", "copy", "paste"], calculator: ["copy"] })
        .map(([target, ids]) => () => ({ name: target, commands: ids.map((id) => record(`${target}.${id}`)) }))
    const others = () => ({
        name: "others", context,
        sources: { others: { mode: "list", pickers: ["root"], kinds: [...new Set(rows.map((row) => row.kind))], rows: () => rows } },
    })
    const made = setup([plugin("workbench"), ...targets, others, plugin(name)], {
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
        await assert.rejects(made.kernel.executeCommand("duckdb.describe", { file: "/d/a.csv" }), { message: "Invalid Input Error: broken" })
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
        assert.equal(made.calls[0][0], "calculator.copy")
        await made.open()
        await made.host.type("5 foo to bar")
        await wait()
        assert.ok(!made.host.labels().some((label) => label.startsWith("5 foo\n")))
    })
})

describe("claude", () => {
    const text = { kind: "text", id: "t", label: "Selected text", text: "a & b\nc" }
    const about = async (options) => {
        const made = launcher("claude", () => ({}), { context: { wholeSelectedText: () => text }, ...options })
        assert.deepEqual(made.problems, [])
        made.kernel.executeCommand("claude.askAboutText")
        await wait()
        assert.ok(made.host.labels().includes("Other question…"))
        await made.pick("Explain this")
        return made
    }

    it("opens a question about the selected text in the app, for the person to send", async () => {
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
        assert.ok(made.host.labels().includes("Say: Stop Reading"), made.host.labels().join())
        await made.kernel.executeCommand("say.stop")
        assert.equal(made.host.execs[0].options.signal.aborted, true)
        await made.open(">")
        assert.ok(!made.host.labels().includes("Say: Stop Reading"))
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

describe("radarr, sonarr and imdb", () => {
    const { imdbTitle } = require("../CommandLayer.spoon2/lib/arr.js")
    const tab = (label, url = "https://www.imdb.com/title/tt1375666/?ref_=x") => ({ kind: "tab", id: url, label, url })
    const addresses = { "radarr.address": "http://localhost:7878/", "sonarr.address": "https://media.example/sonarr" }
    const browsing = (settings, page) => {
        const calls = []
        const browser = () => ({ name: "browser", commands: [{ id: "browser.open", run: ({ page: { url } }) => { calls.push(url) } }], context: { activeTab: () => page }, sources: { "browser.tabs": { mode: "list", kinds: ["tab"], pickers: ["root"], rows: () => page ? [page] : [] } } })
        const made = setup([plugin("workbench"), browser, plugin("radarr"), plugin("sonarr"), plugin("imdb")], { settings: JSON.stringify({ "radarr.enabled": true, "sonarr.enabled": true, "imdb.enabled": true, ...settings }) })
        const alerts = []
        made.host.alert = (text) => alerts.push(text)
        return Object.assign(made, { calls, alerts })
    }

    it("tells a film from a series by the page's title, and offers both when it does not say", () => {
        assert.deepEqual(imdbTitle(tab("Inception (2010) - IMDb")), { id: "tt1375666", finds: ["film"] })
        for (const title of ["Dark (TV Series 2017–2020) - IMDb", "Chernobyl (TV Mini Series 2019) - IMDb"]) assert.deepEqual(imdbTitle(tab(title))?.finds, ["series"])
        assert.deepEqual(imdbTitle(tab("IMDb", "https://m.imdb.com/de/title/tt5753856/")), { id: "tt5753856", finds: ["film", "series"] })
        for (const url of ["https://www.imdb.com/name/nm0000138/", "https://example.org/imdb.com/title/tt1375666/", undefined]) assert.equal(imdbTitle({ url }), null)
    })

    it("offers the page's film on the tab, and opens Radarr's search with its id", async () => {
        const made = browsing(addresses, tab("Inception (2010) - IMDb"))
        assert.deepEqual(made.problems, [])
        made.kernel.enter()
        await wait()
        made.host.highlight("Inception (2010) - IMDb")
        made.kernel.press("cmd+k")
        await wait()
        assert.deepEqual(made.host.labels().filter((label) => label.startsWith("Find")), ["Find This IMDb Page in Radarr"])
        await made.host.pick("Find This IMDb Page in Radarr")
        await wait()
        assert.deepEqual(made.calls, ["http://localhost:7878/add/new?term=imdb%3Att1375666"])
    })

    it("searches for a typed title by its prefix", async () => {
        const made = browsing(addresses)
        made.kernel.enter()
        await wait()
        await made.host.type("sonarr the wire")
        assert.deepEqual(made.host.labels(), ["Sonarr: Search for the wire"])
        await made.host.pick("Sonarr: Search for the wire")
        await wait()
        made.kernel.enter()
        await wait()
        await made.host.type("imdb the wire")
        await made.host.pick("IMDb: Search for the wire")
        await wait()
        assert.deepEqual(made.calls, ["https://media.example/sonarr/add/new?term=the%20wire", "https://www.imdb.com/find/?q=the%20wire"])
    })

    it("offers nothing without an address, and says what is missing", async () => {
        const made = browsing({ "radarr.address": "http://localhost:7878" }, tab("IMDb"))
        made.kernel.enter()
        await wait()
        made.host.highlight("IMDb")
        made.kernel.press("cmd+k")
        await wait()
        assert.deepEqual(made.host.labels().filter((label) => label.startsWith("Find")), ["Find This IMDb Page in Radarr"])
        await made.kernel.executeCommand("sonarr.search", { query: "x" })
        await made.kernel.executeCommand("radarr.searchPage", { page: "https://example.org" })
        assert.deepEqual(made.calls, [])
        assert.match(made.alerts.join(), /Set the address of Sonarr.*No page of a film/)
    })
})

describe("qbittorrent", () => {
    const { describe: line } = plugin("qbittorrent")
    const { curlConfig } = require("../CommandLayer.spoon2/lib/curl.js")
    const TORRENTS = [
        { hash: "a1", name: "Debian", state: "downloading", progress: 0.4399, dlspeed: 5_120_000, eta: 720 },
        { hash: "b2", name: "Ubuntu", state: "stoppedDL", progress: 0.999, dlspeed: 0, eta: 8640000 },
    ]
    const settings = { "qbittorrent.address": "http://box.test:8080/" }
    // As curl answers with its write-out, and security with a key or without one.
    const server = (state) => (args, command) => {
        if (command === "/usr/bin/security") return state.key ? { stdout: `${state.key}\n` } : { code: 44 }
        return state.down ? { code: 7 } : { stdout: `${state.body ?? JSON.stringify(TORRENTS)}\n${state.status ?? 200}` }
    }
    const shown = async (state, options = { settings }) => {
        const made = launcher("qbittorrent", server(state), options)
        assert.deepEqual(made.problems, [])
        await made.open("qbittorrent ")
        await wait()
        return Object.assign(made, { rows: () => made.host.view.rows.map((row) => [row.label, row.description]), curls: () => made.host.execs.filter((call) => call.command === "/usr/bin/curl") })
    }

    it("describes a download", () => {
        assert.equal(line(TORRENTS[0]), "43 % · 5.1 MB/s · 12 min left")
        assert.equal(line(TORRENTS[1]), "99 % · Paused")
        assert.equal(line({ progress: 0.5, state: "forcedDL", dlspeed: 900, eta: 7500 }), "50 % · 900 B/s · 2 h 5 min left")
        assert.equal(line({ progress: 0, state: "stalledDL", eta: 8640000 }), "0 % · Waiting for peers")
    })

    it("lists the downloads, and a pick pauses one or resumes it", async () => {
        const made = await shown({})
        assert.deepEqual(made.rows(), [["Downloading", "1 · 5.1 MB/s"], ["Debian", "43 % · 5.1 MB/s · 12 min left"], ["Ubuntu", "99 % · Paused"]])
        await made.host.pick("Debian")
        await wait()
        assert.deepEqual(made.rows()[1], ["Debian", "43 % · Paused"])
        await made.host.pick("Ubuntu")
        await wait()
        const sent = made.curls().map((call) => call.options.input).filter((input) => input.includes("data = "))
        assert.match(sent[0], /torrents\/stop"[^]*data = "hashes=a1"/)
        assert.match(sent[1], /torrents\/start"[^]*data = "hashes=b2"/)
    })

    it("sends the key from the Keychain for this address, and never in curl's arguments", async () => {
        const made = await shown({ key: "qbt_secret" })
        const [call] = made.curls()
        assert.match(call.options.input, /header = "Authorization: Bearer qbt_secret"/)
        assert.ok(!call.args.join(" ").includes("secret"))
        const asked = made.host.execs.find(({ command }) => command === "/usr/bin/security")
        assert.equal(asked.args[asked.args.indexOf("-a") + 1], "http://box.test:8080")
    })

    it("says what is wrong", async () => {
        for (const [state, text] of [
            [{ down: true }, "No answer from http://box.test:8080"], [{ status: 403, body: "Forbidden" }, "qBittorrent asks for an API key"],
            [{ status: 401, key: "old" }, "qBittorrent refused the API key"], [{ status: 500 }, "qBittorrent answered with the error 500"],
            [{ body: "<html>" }, "http://box.test:8080 is not qBittorrent"],
        ]) assert.deepEqual((await shown(state)).rows(), [["Not connected", text]])
        const unset = await shown({}, {})
        assert.deepEqual(unset.rows(), [["Not connected", "Set the address of qBittorrent in the settings first"]])
        assert.deepEqual(unset.host.execs, [])
    })

    it("asks for the key in the terminal, by the Keychain's own question", async () => {
        const made = await shown({})
        await made.kernel.executeCommand("qbittorrent.setApiKey")
        const [, { cmd }] = made.calls.at(-1)
        assert.equal(cmd.at(-1), "-w")
        assert.equal(cmd[cmd.indexOf("-a") + 1], "http://box.test:8080")
    })

    it("lets no value end an option of curl", () => {
        assert.equal(curlConfig([["url", 'http://a"\nheader = "x\\']]), 'url = "http://a\\"header = \\"x\\\\"')
    })
})
