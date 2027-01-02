"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick } = require("./fakehost.js")
const { prefixed: plugin } = require("./prefixed.js")
const { parseRecent } = require("../CommandLayer.spoon2/lib/spotlight.js")

const RECENT = [
    "/Users/me/old.txt   kMDItemLastUsedDate = 2026-12-20 10:00:00 +0000",
    "/Users/me/Documents/new report.pdf   kMDItemLastUsedDate = 2026-12-28 08:00:00 +0000",
    "/Users/me/never.txt   kMDItemLastUsedDate = (null)",
    "/Users/me/mid.md   kMDItemLastUsedDate = 2026-12-25 09:30:00 +0000",
    "",
].join("\n")

// Loads the plugin with stand-ins for the commands of other plugins, which record their calls.
function withCommands(options) {
    const calls = []
    const others = ["system", "editor", "terminal"].map((name) => () => ({
        name,
        commands: { system: ["open", "reveal", "copy"], editor: ["open"], terminal: ["open"] }[name]
            .map((id) => ({ id: `${name}.${id}`, run: (args) => { calls.push([`${name}.${id}`, args]) } })),
    }))
    const made = setup([plugin("workbench"), plugin("apps"), plugin("files"), ...others], {
        settings: options?.settings,
        services: {
            home: "/Users/me",
            expand: (path) => path.replace(/^~/, "/Users/me"),
            fs: { isDirectory: (path) => !/\.\w+$/.test(path), list: (path) => options?.folders?.[path] ?? [] },
            applications: { running: () => [], frontmost: () => ({ id: options?.frontmost ?? "com.apple.finder", name: "Front" }) },
        },
    })
    made.host.answers = (command, args) => {
        if (command === "/usr/bin/osascript") return { stdout: options?.selection ?? "" }
        if (args.includes("-attr") && args.includes("kMDItemLastUsedDate")) return { stdout: RECENT }
        if (command === "/bin/ls") return options?.listing?.[args.at(-1)] ?? { code: 1 }
        if (args.at(-1).includes("public.folder\" && kMDItemFSName")) return { stdout: options?.foldersFound ?? "" }
        if (args.includes("-name")) return { stdout: "/Users/me/Git/wiki\n/Users/me/wiki.md\n/tmp/wiki.txt\n" }
        return null
    }
    return Object.assign(made, { calls })
}

describe("files", () => {
    it("loads without problems", () => {
        assert.deepEqual(withCommands().problems, [])
    })

    it("escapes a quote, a backslash and a star in Spotlight's query", () => {
        const { namePredicate } = plugin("files")
        assert.equal(namePredicate(["a\"b", "c*d\\"]), 'kMDItemFSName == "*a\\"b*"cd && kMDItemFSName == "*c\\*d\\\\*"cd')
    })

    it("asks mdfind by name for one word and by predicate for several", () => {
        const { searchArgs } = plugin("files")
        assert.deepEqual(searchArgs(" report ", "/Users/me"), ["-onlyin", "/Users/me", "-name", "report"])
        assert.deepEqual(searchArgs("tax 2026", "/r"), ["-onlyin", "/r", 'kMDItemFSName == "*tax*"cd && kMDItemFSName == "*2026*"cd'])
        assert.equal(searchArgs("  ", "/r"), null)
    })

    it("orders recent files newest first and drops the never used", () => {
        assert.deepEqual(parseRecent(RECENT),
            ["/Users/me/Documents/new report.pdf", "/Users/me/mid.md", "/Users/me/old.txt"])
    })

    it("shows recent files behind the prefix, at most files.recentLimit", async () => {
        const { kernel, host } = withCommands({ settings: '{ "files.recentLimit": 2, "files.recentDays": 3 }' })
        kernel.enter({ query: "files " })
        await tick()
        await tick()
        assert.deepEqual(host.labels(), ["new report.pdf", "mid.md"])
        assert.equal(host.view.rows[0].description, "~/Documents/new report.pdf")
        assert.deepEqual(host.view.rows[0].icon, { file: "/Users/me/Documents/new report.pdf" })
        assert.match(host.execs.find((call) => call.args.includes("-attr")).args.at(-1), /\$time\.today\(-3\)/)
    })

    it("switches to the files picker on cmd+p and to the palette on cmd+o, as the Lua launcher did", async () => {
        const { kernel, host, problems } = withCommands()
        assert.deepEqual(problems, [])
        kernel.enter()
        await tick()
        kernel.press("cmd+p")
        await tick()
        assert.equal(host.view.placeholder, "Search files by name")
        kernel.press("cmd+o")
        await tick()
        assert.equal(host.view.query, ">")
        assert.ok(!kernel.chords().global.includes("cmd+p"))
    })

    it("does not list files in the root picker", async () => {
        const { kernel, host } = withCommands()
        kernel.enter()
        await tick()
        await host.type("mid")
        await tick()
        assert.equal(host.labels().includes("mid.md"), false)
    })

    it("puts files that were opened before first, also one beyond the limit, and keeps the order of the others", async () => {
        const search = async (settings, more = [plugin("ranking")]) => {
            const made = setup([plugin("workbench"), plugin("files"), ...more, () => ({ name: "system", commands: [{ id: "system.open", run() {} }] })], {
                settings: JSON.stringify({ "files.searchLimit": 3, ...settings }),
                services: { home: "/me", expand: (path) => path, fs: { isDirectory: (path) => path === "/me/d1", list: () => [] } },
            })
            let found = "/me/a1\n/me/b1\n/me/c1\n/me/d1\n/me/e1\n"
            made.host.answers = (command, args) => ({ stdout: args.includes("-name") ? found : "" })
            const wait = async () => { for (let i = 0; i < 6; i++) await tick() }
            const type = async () => { made.kernel.enter({ query: "files " }); await made.host.type("files 1x"); await wait(); return made.host.labels() }
            const before = await type()
            // Two are opened, the later one a folder.
            for (const name of ["e1", "d1"]) { made.kernel.hide(); found = `/me/${name}\n`; await type(); await made.host.pick(name); await wait() }
            found = "/me/a1\n/me/b1\n/me/c1\n/me/d1\n/me/e1\n"
            return [before, await type()]
        }
        assert.deepEqual(await search({}), [["a1", "b1", "c1"], ["d1", "e1", "a1"]])
        for (const settings of [{ "files.usedFirst": false }, { "ranking.whenTyped": "ignore" }, { "quickOpen.ranker": "" }]) assert.deepEqual((await search(settings))[1], ["a1", "b1", "c1"], JSON.stringify(settings))
        assert.deepEqual((await search({}, []))[1], ["a1", "b1", "c1"])
    })

    it("goes into a folder and up again with keys, also from an empty one and from a file that was found", async () => {
        const inside = { "/Users/me": ["Documents", "a.txt"], "/Users/me/Documents": ["Work"], "/Users/me/Documents/Work": [], "/": ["Users"] }
        const { kernel, host } = withCommands({ folders: Object.fromEntries(Object.entries(inside).flatMap(([path, names]) => [[path, names], [`${path}/`, names]])) })
        const wait = async () => { for (let i = 0; i < 6; i++) await tick() }
        const press = async (key) => { const isTaken = kernel.press(key); await wait(); return [isTaken, host.view.query, host.labels()] }
        kernel.enter({ picker: "files", query: "~/Doc" })
        await wait()
        assert.deepEqual(await press("cmd+down"), [true, "~/Documents/", ["Work"]])
        assert.deepEqual(await press("cmd+down"), [true, "~/Documents/Work/", ["Work"]])
        assert.equal(host.view.rows[0].description, "Nothing in this folder")
        assert.deepEqual(await press("cmd+up"), [true, "~/Documents/", ["Work"]])
        assert.deepEqual(await press("cmd+up"), [true, "~/", ["a.txt", "Documents"]])
        // A file has nothing in it.
        assert.equal(kernel.press("cmd+down"), false)
        for (const query of ["/Users/", "/"]) assert.deepEqual((await press("cmd+up")).slice(1, 2), [query])
        assert.deepEqual((await press("cmd+up"))[1], "/")
        await host.type("wiki")
        await wait()
        assert.deepEqual((await press("cmd+up"))[1], "~/Git/")
    })

    it("shows Quick Look of the highlighted file with cmd+y", async () => {
        const { kernel, host } = withCommands()
        kernel.enter({ picker: "files" })
        for (let i = 0; i < 6; i++) await tick()
        assert.equal(kernel.press("cmd+y"), true)
        for (let i = 0; i < 6; i++) await tick()
        assert.deepEqual(host.execs.at(-1).args, ["-p", "/Users/me/Documents/new report.pdf"])
    })

    it("searches by name from two characters on, at most files.searchLimit", async () => {
        const { kernel, host } = withCommands({ settings: '{ "files.searchLimit": 2, "files.searchRoot": "~/Git" }' })
        kernel.enter({ query: "files " })
        await tick()
        await host.type("files w")
        await tick()
        assert.equal(host.execs.some((call) => call.args.includes("-name")), false)
        await host.type("files wiki")
        await tick()
        assert.deepEqual(host.execs.at(-1).args, ["-onlyin", "/Users/me/Git", "-name", "wiki"])
        assert.deepEqual(host.labels(), ["wiki", "wiki.md"])
        assert.equal(host.view.rows[0].description, "~/Git/wiki")
    })

    it("reads a line after a name", () => {
        const { parseLine } = plugin("files")
        assert.deepEqual(parseLine("run me.py:12"), { name: "run me.py", line: 12 })
        assert.deepEqual(parseLine("run.py:"), { name: "run.py" })
        assert.deepEqual(parseLine("run.py:0"), { name: "run.py" })
        assert.deepEqual(parseLine("a:b"), { name: "a:b" })
    })

    it("opens name:12 in the editor at that line, and a folder as before", async () => {
        const { kernel, host, calls } = withCommands()
        kernel.enter({ query: "files wiki:12" })
        await tick()
        await tick()
        assert.deepEqual(host.execs.at(-1).args.slice(-2), ["-name", "wiki"])
        assert.deepEqual(host.view.rows.map((row) => row.description), ["~/Git/wiki", "~/wiki.md:12", "/tmp/wiki.txt:12"])
        await host.pick("wiki.md")
        assert.deepEqual(calls, [["editor.open", { target: "/Users/me/wiki.md", line: 12 }]])
    })

    // What `ls -1AtpL` prints: newest first, a slash after a folder; it ends with 1 for a link that leads nowhere.
    const LISTING = { "/Users/me/Downloads/": { code: 1, stdout: "new.zip\nPapers/\n.DS_Store\na report.pdf\nold/\n" } }

    it("lists a typed folder newest first with files.folderOrder", async () => {
        const { kernel, host, problems, calls } = withCommands({ settings: '{ "files.folderOrder": "date" }', listing: LISTING })
        assert.deepEqual(problems, [])
        kernel.enter({ query: "files ~/Downloads/" })
        await tick()
        await tick()
        assert.deepEqual(host.labels(), ["new.zip", "Papers", "a report.pdf", "old"])
        assert.deepEqual(host.view.rows.map((row) => row.kind), ["file", "folder", "file", "folder"])
        await host.type("files ~/Downloads/a")
        await tick()
        assert.deepEqual(host.labels(), ["a report.pdf"])
        kernel.press("tab")
        await tick()
        await tick()
        assert.equal(host.view.query, "files ~/Downloads/a report.pdf")
        await host.type("files ~/Downloads/pa")
        await tick()
        kernel.press("tab")
        await tick()
        await tick()
        assert.equal(host.view.query, "files ~/Downloads/Papers/")
        await host.type("files ~/Downloads/a")
        await tick()
        await host.pick("a report.pdf")
        assert.deepEqual(calls, [["system.open", { target: ["/Users/me/Downloads/a report.pdf"] }]])
        kernel.enter({ query: "files ~/Downloads/" })
        await tick()
        await tick()
        kernel.press("tab")
        await tick()
        assert.equal(host.view.query, "files ~/Downloads/", "nothing is begun, so there is nothing to complete")
    })

    it("shows the newest of one folder, whatever the setting says", async () => {
        const { kernel, host } = withCommands({ listing: LISTING, selection: "/Users/me/Downloads/\n" })
        kernel.executeCommand("files.showNewest")
        for (let i = 0; i < 8; i++) await tick()
        assert.equal(host.view.query, "~/Downloads/")
        assert.deepEqual(host.labels(), ["new.zip", "Papers", "a report.pdf", "old"])
        await host.type("~/Downloads/ol")
        await tick()
        assert.deepEqual(host.labels(), ["old"])
    })

    it("finds folders only, the nearest of that name first", async () => {
        const { kernel, host } = withCommands({
            listing: LISTING, settings: '{ "files.searchLimit": 3 }',
            foldersFound: "/Users/me/Library/x/git\n/Users/me/a/legit\n/Users/me/Git\n/Users/me/a/b/github\n",
        })
        kernel.enter({ query: "folders " })
        await tick()
        assert.deepEqual(host.labels(), ["No folders"])
        await host.type("folders git")
        await tick()
        assert.deepEqual(host.execs.at(-1).args, ["-onlyin", "/Users/me", 'kMDItemContentType == "public.folder" && kMDItemFSName == "*git*"cd'])
        assert.deepEqual(host.view.rows.map((row) => row.description), ["~/Git", "~/Library/x/git", "~/a/b/github"])
        await host.type("folders ~/Downloads/")
        await tick()
        assert.deepEqual(host.labels(), ["old", "Papers"])
    })

    it("lists a real folder with thousands of files by date", { skip: require("node:fs").existsSync("/bin/ls") ? false : "there is no /bin/ls" }, async () => {
        const fs = require("node:fs")
        const folder = `${fs.mkdtempSync(require("node:path").join(require("node:os").tmpdir(), "commandlayer-files-"))}/`
        try {
            for (let i = 0; i < 3000; i++) fs.writeFileSync(`${folder}file ${i}`, "")
            fs.mkdirSync(`${folder}-a "folder"`)
            fs.symlinkSync("nowhere", `${folder}broken`)
            fs.symlinkSync('-a "folder"', `${folder}link`)
            fs.utimesSync(`${folder}file 7`, 4e9, 4e9)
            fs.utimesSync(`${folder}-a "folder"`, 3.9e9, 3.9e9)
            const { kernel, host } = setup([plugin("workbench"), plugin("files")], { settings: '{ "files.folderOrder": "date", "files.searchLimit": 5 }', services: {
                home: "/me", expand: (path) => path, fs: { isDirectory: (path) => fs.statSync(path).isDirectory() },
                exec: (command, args) => new Promise((resolve) => { require("node:child_process").execFile(command, args, { maxBuffer: 1e8 }, (error, stdout, stderr) => resolve({ code: error ? 1 : 0, stdout, stderr })) }),
            } })
            kernel.enter({ query: `files ${folder}` })
            for (let i = 0; i < 400 && host.labels()[0] === "Searching…"; i++) await new Promise((resolve) => { setTimeout(resolve, 5) })
            assert.equal(host.labels()[0], "file 7")
            assert.deepEqual(host.view.rows.filter((row) => row.kind === "folder").map((row) => row.label).sort(), ['-a "folder"', "link"])
            assert.equal(host.labels().length, 5)
        } finally {
            fs.rmSync(folder, { recursive: true })
        }
    })

    it("finds a typed path in the root and in Files, without a search by name", async () => {
        const { kernel, host, calls } = withCommands({ folders: { "/Users/me/": ["Git", "gin.txt", ".git", "Music"], "/Users/me/Git/": ["b.md", "a.md"] } })
        const found = async (text) => { await host.type(text); await tick(); return host.view.rows.filter((row) => row.description?.startsWith("~/")).map((row) => row.label) }
        kernel.enter()
        await tick()
        assert.deepEqual(await found("~"), ["gin.txt", "Git", "Music"])
        assert.deepEqual(await found("~/Git"), ["Git"])
        assert.deepEqual(await found("~/gi"), ["gin.txt", "Git"])
        assert.deepEqual(await found("~/.g"), [".git"])
        assert.deepEqual(await found("/Users/me/Git/"), ["a.md", "b.md"])
        assert.deepEqual(await found("~/none/"), [])
        assert.deepEqual(await found("files ~/Git/b.md:3"), ["b.md"])
        assert.equal(host.execs.some((call) => call.args.includes("-name")), false)
        await host.pick("b.md")
        assert.deepEqual(calls, [["editor.open", { target: "/Users/me/Git/b.md", line: 3 }]])
    })

    it("opens a picked file with the system", async () => {
        const { kernel, host, calls } = withCommands()
        kernel.enter({ query: "files " })
        await tick()
        await tick()
        await host.pick("mid.md")
        assert.deepEqual(calls, [["system.open", { target: ["/Users/me/mid.md"] }]])
    })

    it("offers the path commands on a found folder and opens a terminal in it", async () => {
        const { kernel, host, calls } = withCommands()
        kernel.enter({ query: "files wiki" })
        await tick()
        await tick()
        host.highlight("wiki")
        kernel.press("cmd+k")
        await tick()
        assert.deepEqual(host.labels().sort(), ["Compress", "Copy", "Copy Path", "Go into Folder", "Go to Enclosing Folder", "Move to…", "New File from Template…", "New File…", "New Folder…", "Open", "Open in Editor", "Open in Terminal", "Quick Look", "Rename…", "Reveal in Finder", "Run without History", "Select Several", "Show Newest in Folder"])
        await host.pick("Open in Terminal")
        assert.deepEqual(calls, [["terminal.open", { target: "/Users/me/Git/wiki" }]])
    })

    it("opens a terminal in the folder a file is in", async () => {
        const { kernel, calls } = withCommands()
        await kernel.executeCommand("files.openInTerminal", { target: { kind: "file", path: "/Users/me/Git/wiki/index.md" } })
        assert.deepEqual(calls, [["terminal.open", { target: "/Users/me/Git/wiki" }]])
    })

    it("acts on everything selected in Finder", async () => {
        const { kernel, host, calls } = withCommands({ selection: "/Users/me/a.txt\n/Users/me/Folder/\n" })
        await kernel.executeCommand("files.copyPath")
        await kernel.executeCommand("files.revealInFinder")
        await kernel.executeCommand("files.openInEditor")
        assert.deepEqual(calls, [
            ["system.copy", { text: "/Users/me/a.txt\n/Users/me/Folder" }],
            ["system.reveal", { target: ["/Users/me/a.txt", "/Users/me/Folder"] }],
            ["editor.open", { target: "/Users/me/a.txt" }],
            ["editor.open", { target: "/Users/me/Folder" }],
        ])
        const script = host.execs.find((call) => call.command === "/usr/bin/osascript").args[1]
        assert.match(script, /POSIX path of \(f as alias\)/)
        assert.doesNotMatch(script, /alias list/)
    })

    it("takes Finder's front folder as a folder when nothing is selected", async () => {
        const { kernel, calls } = withCommands({ selection: "/Users/me/Downloads/\n" })
        await kernel.executeCommand("files.openInTerminal")
        assert.deepEqual(calls, [["terminal.open", { target: "/Users/me/Downloads" }]])
    })

    it("does not ask Finder while another app is in front, and asks which file", async () => {
        const { kernel, host, calls } = withCommands({ frontmost: "com.brave.Browser", selection: "/Users/me/a.txt\n" })
        kernel.executeCommand("files.copyPath")
        await tick()
        await tick()
        assert.equal(host.execs.some((call) => call.command === "/usr/bin/osascript"), false)
        assert.equal(host.visible, true)
        await host.pick("mid.md", ["cmd"])
        assert.deepEqual(calls, [["system.copy", { text: "/Users/me/mid.md" }]])
    })

    it("previews a folder, a picture and a text, and no file that is only in the cloud or is a program", async () => {
        const lists = { "/d": ["b", ".hidden", "a"], "/empty": [] }
        const about = { "/a.md": "Regular File -", "/p.PNG": "Regular File -", "/cloud.md": "Regular File compressed,dataless", "/app.bin": "Regular File -", "/pipe.x": "Fifo File -" }
        const { kernel, host } = setup([plugin("workbench"), plugin("apps"), plugin("files")], {
            settings: '{ "quickOpen.preview": true }',
            services: { home: "/me", expand: (path) => path, fs: { isDirectory: (path) => path in lists, list: (path) => lists[path] }, applications: { running: () => [], frontmost: () => ({ id: "x", name: "X" }) } },
        })
        host.answers = (command, args) => {
            const path = args.at(-1)
            if (command === "/usr/bin/stat") return { stdout: about[path] }
            if (command === "/usr/bin/head") return { stdout: path === "/a.md" ? "one\n\ttwo\n" : "" }
            return { stdout: [...Object.keys(lists), ...Object.keys(about)].join("\n") }
        }
        const drawn = []
        Object.assign(host.presenter, { preview: (content) => { drawn.push(content) } })
        kernel.enter({ query: "files " })
        await tick()
        await host.type("files xx")
        for (let i = 0; i < 5; i++) await tick()
        for (const path of [...Object.keys(lists), ...Object.keys(about)]) {
            const index = host.view.rows.findIndex((row) => row.id === path)
            assert.ok(index >= 0, path)
            host.presenter.onHighlight(index)
            for (let i = 0; i < 6; i++) await tick()
        }
        const icon = (path) => ({ icon: { file: path } })
        assert.deepEqual(drawn, [{ text: "a\nb" }, icon("/empty"), { text: "one\n    two\n" }, { image: "/p.PNG" }, icon("/cloud.md"), icon("/app.bin"), icon("/pipe.x")])
        assert.ok(!host.execs.some((call) => call.command === "/usr/bin/head" && /cloud|pipe/.test(call.args.at(-1))))
    })

    describe("downloads", () => {
        const line = (path, day) => `/Users/me/Downloads/${path}   kMDItemDateAdded = 2026-12-${day} 10:00:00 +0000`
        const ADDED = [line("old.pdf", 10), line("new file.zip", 30), line("half.zip.crdownload", 31), line("archive/inside.txt", 31), line("folder", 20)].join("\n")
        const made = (stdout = ADDED) => {
            const world = withCommands()
            world.host.answers = (command, args) => args.includes("kMDItemDateAdded") ? { stdout } : { stdout: "" }
            return world
        }

        it("lists what came into the folder, the latest first, without what is not finished or inside a folder", async () => {
            const { kernel, host } = made()
            kernel.enter({ query: "downloads " })
            await tick()
            await tick()
            assert.deepEqual(host.view.rows.map(({ label, kind }) => [label, kind]), [["new file.zip", "file"], ["folder", "folder"], ["old.pdf", "file"]])
            assert.deepEqual(host.execs.at(-1).args.slice(0, 2), ["-onlyin", "/Users/me/Downloads"])
        })

        it("opens the latest one, and says so when there is none", async () => {
            const { kernel, calls } = made()
            await kernel.executeCommand("files.openLatestDownload")
            assert.deepEqual(calls, [["system.open", { target: ["/Users/me/Downloads/new file.zip"] }]])
            const empty = made("")
            await empty.kernel.executeCommand("files.openLatestDownload")
            assert.deepEqual([empty.calls, empty.host.alerts], [[], ["No download found"]])
        })
    })

    describe("a folder that macOS guards", () => {
        const refused = (error = "Operation not permitted") => {
            const asked = []
            const made = setup([plugin("workbench"), plugin("apps"), plugin("files"), plugin("system")], { services: {
                home: "/Users/me", expand: (path) => path.replace(/^~/, "/Users/me"), fs: { isDirectory: () => true, list: () => [] },
                applications: { running: () => [], frontmost: () => ({ id: "x", name: "X" }) }, permissions: { request: async (id) => { asked.push(id) } },
            } })
            made.host.answers = (command, args) => command === "/bin/ls" ? { code: error ? 1 : 0, stderr: error && `ls: ${args.at(-1)}: ${error}\n` } : { stdout: "" }
            const open = async (query) => { made.kernel.enter({ query }); for (let i = 0; i < 6; i++) await tick(); return made.host.labels() }
            return { ...made, asked, open }
        }

        it("says so in Downloads and under its path, and a pick opens the setting", async () => {
            for (const query of ["downloads ", "files ~/Downloads/", "folders ~/Downloads/"]) {
                const { host, open, asked } = refused()
                assert.deepEqual(await open(query), ["macOS does not let Hammerspoon read Downloads"], query)
                await host.pick(0)
                assert.deepEqual(asked, ["filesAndFolders"])
            }
        })

        it("names Full Disk Access where no other switch helps", async () => {
            const { host, open, asked } = refused()
            await open("files ~/Library/Safari/")
            assert.match(host.view.rows[0].description, /^It needs Full Disk Access/)
            await host.pick(0)
            assert.deepEqual(asked, ["fullDiskAccess"])
        })

        it("says nothing of an empty folder and one of another user", async () => {
            for (const error of ["", "Permission denied"]) {
                const { host, open } = refused(error)
                await open("downloads ")
                assert.ok(!host.view.rows.some(({ enabled }) => enabled), error)
            }
        })

        it("is the reason when there is no latest download", async () => {
            const { kernel, host } = refused()
            await kernel.executeCommand("files.openLatestDownload")
            assert.deepEqual(host.alerts, ["macOS does not let Hammerspoon read Downloads"])
        })
    })

    it("moves the files into a folder, and never over one that is there", async () => {
        const there = new Set(["/t/b.txt"])
        const moves = []
        const { kernel, host } = setup([plugin("workbench"), plugin("apps"), plugin("files")], { services: {
            home: "/me", expand: (path) => path, fs: { isDirectory: (path) => path === "/t", list: () => [], exists: (path) => there.has(path) }, applications: { running: () => [], frontmost: () => ({ id: "x", name: "X" }) },
        } })
        host.answers = (command, args) => { if (command === "/bin/mv") moves.push(args); return { stdout: "" } }
        const move = (...paths) => kernel.executeCommand("files.moveTo", { target: { kind: "file", path: paths[0], paths }, folder: { kind: "folder", path: "/t/" } })
        await move("/s/a.txt", "/s/c.txt")
        await move("/s/b.txt")
        assert.deepEqual(moves.splice(0), [["-n", "/s/a.txt", "/t/"], ["-n", "/s/c.txt", "/t/"]])
        await kernel.executeCommand("files.moveTo", { target: [{ kind: "file", path: "/s/d.txt" }, { kind: "folder", path: "/s/e/" }], folder: { kind: "folder", path: "/t/" } })
        assert.deepEqual(moves, [["-n", "/s/d.txt", "/t/"], ["-n", "/s/e", "/t/"]])
        host.alerts.pop()
        assert.deepEqual(host.alerts, ["Moved to /t", "t has b.txt already"])
    })

    it("copies the files themselves", async () => {
        const copied = []
        const { kernel, host } = setup([plugin("workbench"), plugin("apps"), plugin("files"), plugin("system")], { services: {
            home: "/me", expand: (path) => path, clipboard: { writeFiles: (paths) => { copied.push(paths); return true } }, applications: { running: () => [], frontmost: () => ({ id: "x", name: "X" }) },
        } })
        await kernel.executeCommand("files.copy", { target: { kind: "file", path: "/a", paths: ["/a", "/b"] } })
        // Rows that were selected in the launcher, one of them a selection in Finder.
        await kernel.executeCommand("files.copy", { target: [{ kind: "file", path: "/c" }, { kind: "file", path: "/a", paths: ["/a", "/b"] }] })
        assert.deepEqual([copied, host.alerts], [[["/a", "/b"], ["/c", "/a", "/b"]], ["Copied", "Copied"]])
    })
})
