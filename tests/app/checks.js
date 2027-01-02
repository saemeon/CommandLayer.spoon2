// What only the real Mac can show, each by its name: a program's real answer, a file of macOS, a
// real search. What a fake host can show is a Node test in `tests/`.

"use strict"

const equal = (got, wanted) => {
    if (JSON.stringify(got) !== JSON.stringify(wanted)) throw new Error(`got ${JSON.stringify(got)}, wanted ${JSON.stringify(wanted)}`)
}

const fail = (text) => { throw new Error(text) }
const nameOf = (path) => path.slice(path.lastIndexOf("/") + 1)
const itemOf = (path, kind = "file") => ({ kind, id: path, path, label: nameOf(path) })
// To speak a command: the rest of what is said is only noted.
const SPEAKS = ["voice.search", "voice.matchName", "voice.matchList", "voice.matchPrefix"]
const copied = (host) => host.picked.filter(({ id }) => id === "system.copy").at(-1)?.args.text

module.exports = {
    "calculator: bc works it out, and a pick copies it": async ({ launch }) => {
        const { host, kernel, row } = launch(["workbench", "calculator"])
        kernel.enter()
        await host.type("80 + 20%")
        await row("96")
        await host.pick("96")
        equal(host.picked.map(({ id }) => id), ["calculator.copy"])
    },

    "calculator: the functions of bc": async ({ launch }) => {
        const { host, kernel, row } = launch(["workbench", "calculator"])
        kernel.enter()
        await host.type("sin(1)")
        await row("0.84147098480789650665")
        await host.type("ln(10)")
        await row("2.30258509299404568401")
    },

    "what is typed as a question gives one answer, and a pick copies it": async ({ launch, until, needs }) => {
        needs("qalc")
        const { host, kernel } = launch(["workbench", "calculator", "dates", "units", "translate", "colors", "papers"])
        const answers = () => host.view.rows.filter(({ kind }) => kind)
        for (const [text, wanted] of [["80 + 20%", /^96$/], ["today + 30 days", /\d/], ["time in tokyo", /^\d\d?:\d\d/], ["5 miles to km", /^(≈ )?8\.04\d* km/], ["20 usd to chf", /CHF/]]) {
            kernel.enter()
            await host.type(text)
            await until(`an answer to "${text}"`, () => answers().length)
            equal([text, answers().length, wanted.test(answers()[0].label)], [text, 1, true])
            const { label } = answers()[0]
            await host.pick(label)
            await until("the copy", () => host.picked.length)
            const { id, args } = host.picked.pop()
            if (!/copy$/.test(id) || !JSON.stringify(args).includes(JSON.stringify(label))) fail(`${text}: picked ${id} ${JSON.stringify(args)}`)
        }
    },

    "emoji: macOS's files are read whole": async ({ launch, until }) => {
        const { host, kernel, row } = launch(["workbench", "emoji"])
        kernel.enter({ picker: "emoji" })
        await row("grinning face")
        // Unicode has more than 1,800, without the skin tones.
        await until("1,800 emoji", () => host.view.rows.length > 1800)
        await host.type("chequered")
        await row("chequered flag")
    },

    "text search: ripgrep finds a line, also in a file with umlauts in its name": async ({ launch, until, files }) => {
        const { host, kernel, row } = launch(["workbench", "grep"], { settings: { "grep.roots": [files] }, runs: ["grep.searchIn"] })
        kernel.executeCommand("grep.searchIn")
        await until("a folder to pick", () => host.view?.rows.length)
        await host.pick(0)
        await host.type("apple")
        await row("a red apple")
        equal(host.view.rows.map(({ label, description }) => `${label} ${description}`).sort(), ["Boskoop, an apple for the winter fruit/späte Äpfel.txt:1", "a red apple fruit/apples.txt:2"])
    },

    "translate: a phrase with a language gives one row": async ({ launch, until, mac, needs }) => {
        needs("English and German, downloaded in System Settings", await mac.translation.status("en", "de") === "installed")
        const { host, kernel } = launch(["workbench", "translate"])
        kernel.enter()
        await host.type("good morning in german")
        const row = await until("the translation", () => host.view.rows.find(({ id }) => id === "translation"))
        if (!/^guten morgen/i.test(row.label)) fail(`got ${row.label}`)
        equal(host.view.rows.filter(({ kind }) => kind === "text").length, 1)
    },

    "search: a word with a typing mistake, a setting and another word for a command": async ({ launch, until }) => {
        const { host, kernel } = launch(["workbench", "apps", "system", "systemsettings"])
        kernel.enter()
        for (const [text, wanted] of [["settigns", "System Settings"], ["theme", "Toggle Dark Mode"], ["reboot", "Restart…"], ["privacy and security", "Privacy & Security"]]) {
            await host.type(text)
            await until(`${wanted} near the top for "${text}"`, () => host.labels().slice(0, 3).some((label) => label.includes(wanted)))
        }
    },

    "voice: a spoken sentence opens an app or runs a command": async ({ launch, until }) => {
        const { host, kernel } = launch(["workbench", "apps", "system", "voice"], { runs: SPEAKS })
        for (const [said, id, name] of [["Open the Calculator, please.", "apps.open", /calculator/i], ["Toggle dark mode.", "system.toggleDarkMode", /./]]) {
            host.picked = []
            kernel.executeCommand("voice.search")
            await until("the listener", () => host.listening)
            await host.say(said)
            await until(`what "${said}" runs`, () => host.picked.length)
            equal([host.picked[0].id, name.test(JSON.stringify(host.picked[0]))], [id, true])
        }
    },

    "voice: a word that fits several rows opens the search, and the number of a row runs it": async ({ launch, until }) => {
        const { host, kernel } = launch(["workbench", "apps", "system", "systemsettings", "voice"], { runs: SPEAKS })
        kernel.executeCommand("voice.search")
        await until("the listener", () => host.listening)
        await host.say("screen")
        await until("the search", () => host.visible && host.view.query === "screen" && host.view.rows.length > 2)
        await until("the listener for an answer", () => host.listening)
        const second = host.view.rows[1]
        await host.say("two")
        await until(`a pick of "${second.label}"`, () => host.picked.length)
        if (!JSON.stringify(host.picked[0]).includes(second.id)) fail(`picked ${JSON.stringify(host.picked[0])}`)
    },

    "voice: what is dictated is pasted": async ({ launch, until }) => {
        const { host, kernel } = launch(["workbench", "voice"], { runs: ["voice.dictate"], settings: { "voice.words": ["Zotero"], "voice.mute": true } })
        kernel.executeCommand("voice.dictate")
        const { words, mute } = await until("the listener", () => host.listening)
        equal([words, mute], [["Zotero"], true])
        await host.say("Two words. And a second sentence.")
        equal(host.picked, [{ id: "system.paste", args: { text: "Two words. And a second sentence." } }])
    },

    "toggles: On or Off as macOS has it": async ({ launch, until, mac }) => {
        const { host, kernel } = launch(["workbench", "context", "system"])
        const set = async (domain, key) => /^(1|true|yes|dark)$/i.test((await mac.exec("/usr/bin/defaults", ["read", domain, key])).stdout.trim())
        kernel.enter()
        for (const [title, domain, key] of [["Toggle Dark Mode", "-g", "AppleInterfaceStyle"], ["Toggle Hidden Files", "com.apple.finder", "AppleShowAllFiles"], ["Toggle Stage Manager", "com.apple.WindowManager", "GloballyEnabled"]]) {
            const wanted = await set(domain, key) ? "On" : "Off"
            await host.type(`>${title}`)
            await until(`${wanted} beside ${title}`, () => host.view.rows.find(({ label }) => label.includes(title))?.description?.includes(wanted))
        }
    },

    "ports: lists a program that listens, and Quit ends it": async ({ launch, until, mac, root }) => {
        const port = await until("the program of the runner", () => mac.fs.read(`${root}/port.json`))
        const { host, kernel } = launch(["workbench", "processes"], { runs: ["processes.quit"] })
        kernel.enter({ picker: "processes.ports" })
        const { id, label, description } = await until(`port ${port}`, () => host.view?.rows.find((row) => row.label === `node on port ${port}`))
        equal(description.startsWith("Only from this Mac"), true)
        await kernel.executeCommand("processes.quit", { process: [{ kind: "process", id, label, pid: Number(id.split(":")[0]) }] })
        // lsof ends with 1 when nothing listens there.
        const end = Date.now() + 3000
        while ((await mac.exec("/usr/sbin/lsof", ["-nP", `-iTCP:${port}`, "-sTCP:LISTEN"])).code === 0) if (Date.now() > end) fail("it still listens")
    },

    "docker: the same containers as docker itself": async ({ launch, until, mac, needs }) => {
        needs("docker")
        const { code, stdout } = await mac.exec("docker", ["ps", "--all", "--quiet"])
        const { host, kernel } = launch(["workbench", "docker"])
        kernel.enter({ picker: "docker" })
        if (code) { await until("a row that says so", () => host.labels().includes("Docker is not running")); return }
        const count = stdout.split("\n").filter(Boolean).length
        await until(`${count} containers`, () => host.view?.rows.filter(({ kind }) => kind === "container").length === count)
    },

    "uv: the same tools as uv itself": async ({ launch, until, mac, needs }) => {
        needs("uv")
        const { stdout } = await mac.exec("uv", ["tool", "list"])
        const count = stdout.split("\n").filter((line) => /^[\w.-]+ v\d/.test(line)).length
        const { host, kernel } = launch(["workbench", "uv"])
        kernel.enter({ picker: "uv" })
        await until(`${count} tools`, () => host.view?.rows.filter(({ kind }) => kind === "uvTool").length === count)
    },

    "zotero: an item is found by its title, and its reference is copied": async ({ launch, until, mac, needs }) => {
        needs("Zotero, running", (await mac.exec("/usr/bin/curl", ["--silent", "--fail", "--max-time", "2", "http://127.0.0.1:23119/api/"])).code === 0)
        const { host, kernel } = launch(["workbench", "zotero"], { runs: ["zotero.copyReference"] })
        kernel.enter({ picker: "zotero" })
        const items = () => (host.view?.rows ?? []).filter(({ kind }) => kind === "zoteroItem")
        const wanted = await until("an item that is more than a file", () => items().find(({ label, description }) => description && label.split(" ").length > 2))
        await host.type(wanted.label)
        // The titles stay out of the message: they are the person's own.
        await until("the item by its title", () => items().length < 10 && items().some(({ id }) => id === wanted.id))
        await kernel.executeCommand("zotero.copyReference", { item: wanted })
        if (!(copied(host)?.length > 20)) fail("no reference was copied")
    },

    "obsidian: the note changed last is first, and a pick opens it in Obsidian": async ({ launch, until, mac, needs }) => {
        needs("Obsidian", mac.fs.exists("/Applications/Obsidian.app"))
        const { host, kernel } = launch(["workbench", "obsidian"], { runs: ["obsidian.open"] })
        kernel.enter({ picker: "obsidian" })
        const notes = await until("the notes", () => host.view?.rows.length > 1 && host.view.rows)
        const changed = notes.slice(0, 20).map(({ id }) => Math.floor(mac.fs.modified(id) / 1000))
        if (changed.some((each, index) => index && each > changed[index - 1])) fail("the notes are not in the order of their changes")
        const { id } = notes[0]
        await host.pick(0)
        await until("the link", () => host.picked.length)
        equal(host.picked[0].args.target === `obsidian://open?path=${encodeURIComponent(id)}`, true)
    },

    "find spoons: the list from the network, with the loaded ones marked": async ({ launch, until }) => {
        const { host, kernel } = launch(["workbench", "findspoons"])
        kernel.enter({ picker: "findspoons" })
        await until("the Spoons", () => host.view?.rows.filter(({ kind }) => kind === "communitySpoon").length > 10, 15)
        const row = await until("CommandLayer", () => host.view.rows.find(({ label }) => label === "CommandLayer"))
        if (!/loaded/i.test(row.description)) fail(`got ${row.description}`)
    },

    "papers: doi.org gives the reference and the BibTeX": async ({ launch }) => {
        const { host, kernel } = launch(["workbench", "papers", "zotero"], { runs: ["papers.copyReference", "papers.copyBibtex"] })
        const item = { kind: "text", text: "10.1038/nature12373" }
        await kernel.executeCommand("papers.copyReference", { item })
        if (!/Kucsko.*2013.*thermometry/.test(copied(host))) fail(`got ${copied(host)}, ${host.alerts}`)
        await kernel.executeCommand("papers.copyBibtex", { item })
        if (!/^@article\{[^]*Kucsko/.test(copied(host))) fail(`got ${copied(host)}, ${host.alerts}`)
    },

    "calendar: a typed event is read with its day and time": async ({ launch, until }) => {
        const { host, kernel } = launch(["workbench", "calendar"])
        kernel.enter({ picker: "newEvent" })
        await host.type("Lunch with Anna tomorrow 12:30")
        await until("the event", () => host.labels()[0] === "Lunch with Anna")
        await host.pick(0)
        await until("the pick", () => host.picked.length)
        const day = new Date()
        day.setDate(day.getDate() + 1)
        day.setHours(12, 30, 0, 0)
        equal(new Date(host.picked[0].args.start).getTime(), day.getTime())
    },

    "files: a folder by its path, a line in a file, and a folder by its name": async ({ launch, until, files }) => {
        const { host, kernel } = launch(["workbench", "files"])
        kernel.enter({ picker: "files" })
        await host.type(`${files}/`)
        await until("the folder's files", () => ["fruit", "stones.txt"].every((name) => host.labels().includes(name)))
        await host.type(`${files}/stones.txt:12`)
        await until("the line", () => host.view.rows[0]?.description.endsWith("/stones.txt:12"))
        await host.escape()
        kernel.enter({ picker: "files.folders" })
        // Every home folder has it, and macOS does not guard it as it does Downloads.
        await host.type("public")
        await until("the folder Public first", () => host.labels()[0] === "Public")
    },

    "downloads: lists what is in the folder": async ({ launch, until, mac, needs }) => {
        needs("access to the Downloads folder, in System Settings, Privacy & Security, Files and Folders", (await mac.exec("/bin/ls", [`${mac.home}/Downloads`])).code === 0)
        const { host, kernel } = launch(["workbench", "files"])
        kernel.enter({ picker: "files.downloads" })
        await until("a file", () => host.view?.rows.some(({ kind }) => kind))
    },

    "files: a folder that macOS guards says so": async ({ launch, until, mac, needs }) => {
        // Nobody allows this one but with Full Disk Access, and macOS does not ask for it.
        needs("a Mac on which Hammerspoon has no Full Disk Access", (await mac.exec("/bin/ls", [`${mac.home}/Library/Safari`])).code !== 0)
        const { host, kernel } = launch(["workbench", "files"])
        kernel.enter({ picker: "files" })
        await host.type("~/Library/Safari/")
        await until("the row", () => host.labels()[0] === "macOS does not let Hammerspoon read Safari")
        await host.pick(0)
        await until("the pick", () => host.picked.length)
        equal(host.picked, [{ id: "files.allowAccess", args: { id: "fullDiskAccess" } }])
    },

    "own list: the lines of a command are rows, and a pick copies one": async ({ launch, until, files }) => {
        const { host, kernel, row } = launch(["workbench", "shell"], { settings: { "shell.lists": [{ title: "Stones", cmd: "cat stones.txt; echo marble", cwd: files, prefix: "stones " }] }, runs: ["shell.pickFromList"] })
        kernel.enter()
        await host.type("stones ")
        await row("granite")
        await host.pick("marble")
        await until("the copy", () => copied(host))
        equal(copied(host), "marble")
    },

    "text: a password, a hash and the address of this Mac": async ({ launch, until }) => {
        const { host, kernel } = launch(["workbench", "text", "myip"], { runs: ["text.generatePassword", "text.copyHash", "myip.copyLocal"] })
        await kernel.executeCommand("text.generatePassword")
        const paste = await until("the password", () => host.picked.find(({ id }) => id === "system.paste" || id === "system.copy"))
        equal(paste.args.text.length, 20)
        await kernel.executeCommand("text.copyHash", { item: { kind: "text", text: "abc" }, form: "SHA-256" })
        // The example of the standard, FIPS 180-2.
        equal(copied(host), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad")
        await kernel.executeCommand("myip.copyLocal")
        if (!/^\d+\.\d+\.\d+\.\d+$/.test(copied(host))) fail("no address")
    },

    "duckdb: describes a table": async ({ launch, needs, files }) => {
        needs("duckdb")
        const { host, kernel } = launch(["workbench", "duckdb"], { runs: ["duckdb.describe"] })
        await kernel.executeCommand("duckdb.describe", { file: itemOf(`${files}/data.csv`) })
        const page = host.picked.find(({ id }) => id === "webview.open")?.args.html ?? ""
        for (const part of ["2 rows, 2 columns", "height", "170", "Anna"]) if (!page.includes(part)) fail(`${part} is not on the page`)
    },

    "pdf: pages, text and a smaller file": async ({ launch, mac, needs, files }) => {
        needs("qpdf")
        needs("pdftotext")
        const { host, kernel } = launch(["workbench", "pdf"], { runs: ["pdf.splitPages", "pdf.extractText", "pdf.makeSmaller"] })
        const pdf = [itemOf(`${files}/two pages.pdf`)]
        for (const id of ["splitPages", "extractText", "makeSmaller"]) await kernel.executeCommand(`pdf.${id}`, { pdf })
        equal(mac.fs.list(`${files}/two pages pages`).sort(), ["two pages 1.pdf", "two pages 2.pdf"])
        equal(mac.fs.read(`${files}/two pages.txt`).match(/\w+ page/g), ["first page", "second page"])
        if (!/^Made two pages small\.pdf: \d/.test(host.alerts.at(-1))) fail(host.alerts.at(-1))
    },

    "sips: a picture resized, converted and turned": async ({ launch, mac, needs, files }) => {
        needs("ffmpeg")
        const { kernel } = launch(["workbench", "sips"], { runs: ["sips.resize", "sips.convert", "sips.rotate"] })
        const picture = [itemOf(`${files}/picture.png`)]
        await kernel.executeCommand("sips.resize", { picture, size: 320 })
        await kernel.executeCommand("sips.convert", { picture, format: "JPEG" })
        await kernel.executeCommand("sips.rotate", { picture, degrees: 90 })
        const about = async (name) => (await mac.exec("/usr/bin/sips", ["-g", "format", "-g", "pixelWidth", "-g", "pixelHeight", `${files}/${name}`])).stdout.match(/: \w+/g)?.map((each) => each.slice(2))
        equal([await about("picture 320px.png"), await about("picture.jpg"), await about("picture rotated.png")], [["png", "320", "180"], ["jpeg", "640", "360"], ["png", "360", "640"]])
    },

    "video: a GIF and a smaller film": async ({ launch, mac, needs, files }) => {
        needs("ffmpeg")
        const { kernel, host } = launch(["workbench", "video"], { runs: ["video.makeGif", "video.makeSmaller"] })
        const video = [itemOf(`${files}/film.mp4`)]
        await kernel.executeCommand("video.makeGif", { video, size: 320 })
        await kernel.executeCommand("video.makeSmaller", { video, size: "Same Size" })
        equal([mac.fs.exists(`${files}/film.gif`), mac.fs.exists(`${files}/film small.mp4`), host.alerts.length], [true, true, 4])
    },

    "files: renamed, packed and moved, and a new folder and file": async ({ launch, mac, files }) => {
        const names = ["rename", "compress", "moveTo", "newFolder", "newFile"]
        const { host, kernel } = launch(["workbench", "files"], { runs: names.map((name) => `files.${name}`) })
        const run = (name, args) => kernel.executeCommand(`files.${name}`, args)
        const here = itemOf(files, "folder")
        await run("newFolder", { folder: here, name: "über Nacht" })
        const folder = itemOf(`${files}/über Nacht`, "folder")
        await run("newFile", { folder, name: "Makefile" })
        await run("rename", { target: itemOf(`${folder.path}/Makefile`), name: "notes.txt" })
        await run("compress", { target: [itemOf(`${folder.path}/notes.txt`)] })
        await run("moveTo", { target: [itemOf(`${folder.path}/notes.txt.zip`)], folder: here })
        equal([mac.fs.list(folder.path), mac.fs.exists(`${files}/notes.txt.zip`), host.picked.at(-1)?.id], [["notes.txt"], true, "open"])
    },

    "git: merges a branch that is only on the remote, and asks before it pushes": async ({ launch, mac, files }) => {
        const { host, kernel, row } = launch(["workbench", "git"], { runs: ["git.merge", "git.sync", "git.publish"] })
        const repository = itemOf(`${files}/repository`, "folder")
        const merge = kernel.executeCommand("git.merge", { repository })
        await row("feature")
        await host.pick("feature")
        await merge
        equal(mac.fs.read(`${repository.path}/feature.txt`), "from the remote\n")
        for (const id of ["git.sync", "git.publish"]) {
            kernel.executeCommand(id, { repository })
            await row("Yes")
            equal(host.picked, [])
            await host.escape()
        }
    },
}
