// What only the real Mac can show, each by its name: a program's real answer, a file of macOS, a
// real search. What a fake host can show is a Node test in `tests/`.
/* global hs */

"use strict"

const equal = (got, wanted) => {
    if (JSON.stringify(got) !== JSON.stringify(wanted)) throw new Error(`got ${JSON.stringify(got)}, wanted ${JSON.stringify(wanted)}`)
}

const fail = (text) => { throw new Error(text) }
const nameOf = (path) => path.slice(path.lastIndexOf("/") + 1)
/** Waits until a program runs, or has ended: one that is stopped may finish something first. */
async function settles(isRunning, wanted, otherwise) {
    for (const end = Date.now() + 10_000; await isRunning() !== wanted;) if (Date.now() > end) fail(otherwise)
}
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
        const { host, kernel } = launch(["workbench", "voice"], { runs: ["voice.dictate"], settings: { "voice.words": ["Zotero"], "voice.mute": true, "voice.confirm": false } })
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
        equal(host.picked, [{ id: "system.allowAccess", args: { id: "fullDiskAccess" } }])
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

    "disks: a disk image is ejected, and the alert says why one stays": async ({ launch, until, mac, root }) => {
        const image = `${root}/stick.dmg`
        const name = "Command Layer Check"
        const disk = `/Volumes/${name}`
        const must = async (program, args) => { const { code, stderr } = await mac.exec(program, args); if (code !== 0) fail(stderr.trim()) }
        await must("/usr/bin/hdiutil", ["create", "-quiet", "-size", "5m", "-fs", "HFS+", "-volname", name, image])
        await must("/usr/bin/hdiutil", ["attach", "-quiet", "-noautoopen", image])
        try {
            const { host, kernel, row } = launch(["workbench", "system"], { runs: ["system.eject"] })
            hs.fs.write(`${disk}/open.txt`, "in use")
            // Something has the file open for five seconds, as the Mac can be busy.
            const busy = mac.exec("/bin/sh", ["-c", 'exec /bin/sleep 5 < "$1"', "sh", `${disk}/open.txt`])
            for (const wanted of [`${name} stays: `, `${name} can be removed`]) {
                kernel.executeCommand("system.eject", {})
                await row(name)
                await host.pick(name)
                await until("the answer", () => host.alerts.length, 20)
                const said = host.alerts.pop()
                if (!said.startsWith(wanted)) fail(`said "${said}", not "${wanted}…"`)
                await busy
            }
            equal(mac.fs.exists(disk), false)
        } finally {
            if (mac.fs.exists(disk)) await mac.exec("/usr/bin/hdiutil", ["detach", "-force", disk])
        }
    },

    "tasks: one for a file is offered with cmd+k on a file, and one for a text on a text": async ({ launch, until, files }) => {
        const tasks = [
            { label: "Count Lines", type: "shell", command: "wc -l ${file}", presentation: { reveal: "never" } },
            { label: "Look Up Word", type: "open", command: "https://example.com/?q=${selectedText}" },
        ]
        const { host, kernel, editor, row } = launch(["workbench", "context", "selection", "files", "tasks"], {
            runs: ["tasks.countLines"], files: { "tasks.json": JSON.stringify({ version: "2.0.0", tasks }) },
        })
        kernel.enter({ picker: "files" })
        await host.type(`${files}/stones`)
        await row("stones.txt")
        kernel.press("cmd+k")
        await until("the task first", () => host.labels()[0].includes("Count Lines"))
        equal(host.labels().some((label) => label.includes("Look Up Word")), false)
        await host.pick(0)
        await until("its last line", () => host.alerts.some((text) => text.includes("1") && text.includes("stones.txt")))
        editor.write("granite")
        kernel.enter({ picker: "context" })
        await until("the selected text", () => host.labels()[0] === "Selected text" && host.view.placeholder.startsWith("Commands"))
        await host.pick(0)
        await until("the task for a text first", () => host.labels()[0].includes("Look Up Word"))
    },

    "tasks: those of a project ask for trust once, and again when the file has changed": async ({ launch, until, mac, root }) => {
        const folder = `${root}/files/repository`
        const write = (word) => hs.fs.write(`${folder}/.vscode/tasks.json`, JSON.stringify({ version: "2.0.0", tasks: [{ label: "Write", type: "shell", command: `echo ${word} > made.txt`, presentation: { reveal: "never" } }] }))
        await mac.exec("/bin/mkdir", ["-p", `${folder}/.vscode`])
        const { host, kernel, row } = launch(["workbench", "projects", "tasks"], { runs: ["tasks.runProjectTask"] })
        const run = () => { kernel.executeCommand("tasks.runProjectTask", { project: itemOf(folder, "project"), task: "Write" }) }
        for (const [word, asks] of [["one", true], ["one", false], ["two", true]]) {
            await mac.exec("/bin/rm", ["-f", `${folder}/made.txt`])
            write(word)
            run()
            if (asks) {
                await row("Yes")
                equal([host.labels().includes(`echo ${word} > made.txt`), mac.fs.exists(`${folder}/made.txt`)], [true, false])
                await host.pick("Yes")
            }
            await until("the file", () => mac.fs.exists(`${folder}/made.txt`) && mac.fs.read(`${folder}/made.txt`) === `${word}\n`)
        }
    },

    "tasks: an address opens when the task before it is done, and not after one that failed": async ({ launch, until }) => {
        const task = (label, more) => ({ label, type: "shell", presentation: { reveal: "never" }, ...more })
        const tasks = [
            task("Good", { command: "sleep 0.3" }), task("Bad", { command: "sleep 0.3; exit 3" }),
            task("Show", { type: "open", command: "https://example.com/good", dependsOn: "Good" }), task("Hide", { type: "open", command: "https://example.com/bad", dependsOn: "Bad" }),
        ]
        const { host, kernel } = launch(["workbench", "tasks"], { runs: ["tasks.show", "tasks.hide"], files: { "tasks.json": JSON.stringify({ version: "2.0.0", tasks }) } })
        const opened = () => JSON.stringify(host.picked)
        const good = kernel.executeCommand("tasks.show")
        equal(opened(), "[]")
        await good
        await until("the address", () => opened().includes("/good"))
        await kernel.executeCommand("tasks.hide")
        equal(opened().includes("/bad"), false)
    },

    "files: a template is filled in, and one that is no text is copied as it is": async ({ launch, until, mac, files }) => {
        const { host, kernel, row } = launch(["workbench", "files"], {
            runs: ["files.newFileFromTemplate", "files.openTemplates"], files: { "templates/Letter.txt": "Dear ${input:Name}, today is ${date}.\n" },
        })
        const folder = itemOf(files, "folder")
        kernel.executeCommand("files.newFileFromTemplate", { template: "Letter.txt", folder, name: "to Anna" })
        await until("the question", () => host.view?.placeholder.includes("Name"))
        await host.type("Anna")
        await host.pick(0)
        await until("the letter", () => mac.fs.exists(`${files}/to Anna.txt`))
        equal(/^Dear Anna, today is [^$]*\d[^$]*\.\n$/.test(mac.fs.read(`${files}/to Anna.txt`)), true)
        // A Word document is a packed folder, such as this one.
        await mac.exec("/usr/bin/zip", ["-q", "-j", `${host.userPath("templates")}/Form.docx`, `${files}/stones.txt`])
        kernel.executeCommand("files.newFileFromTemplate", { folder, name: "form" })
        await row("Form.docx")
        await host.pick("Form.docx")
        await until("the document", () => mac.fs.exists(`${files}/form.docx`))
        equal((await mac.exec("/usr/bin/cmp", [`${host.userPath("templates")}/Form.docx`, `${files}/form.docx`])).code, 0)
        await kernel.executeCommand("files.openTemplates")
        equal(host.picked.at(-1).args.target, host.userPath("templates"))
    },

    "files: the newest in a folder is first, in both ways to ask": async ({ launch, until, mac, files }) => {
        for (const [name, when] of [["older.txt", "202601010000"], ["newer.txt", "202602010000"], ["a oldest.txt", "202501010000"]]) {
            await mac.exec("/bin/mkdir", ["-p", `${files}/dated`])
            await mac.exec("/usr/bin/touch", ["-t", when, `${files}/dated/${name}`])
        }
        const wanted = ["newer.txt", "older.txt", "a oldest.txt"]
        const { host, kernel } = launch(["workbench", "files"], { runs: ["files.showNewest"], settings: { "files.folderOrder": "date" } })
        kernel.enter({ picker: "files" })
        await host.type(`${files}/dated/`)
        await until("the order in Files", () => JSON.stringify(host.labels()) === JSON.stringify(wanted))
        await host.escape()
        await kernel.executeCommand("files.showNewest", { folder: itemOf(`${files}/dated`, "folder") })
        await until("the order in Newest", () => host.view.placeholder !== "Search files by name" && JSON.stringify(host.labels()) === JSON.stringify(wanted))
    },

    "richchooser: the picture for the settings has the Mac's icons, and a change takes little time": async ({ needs, mac, root }) => {
        const file = `${root}/RichChooser.spoon2/init.js`
        needs("the repository Spoons2", mac.fs.exists(file))
        const spoon = require(file)
        const draw = (theme) => spoon.svg({ theme, text: "s", appearance: "dark", realIcons: true, shadow: true })
        const first = draw("Amber")
        if (!/<image [^>]*href="data:image\/png;base64,iVBOR/.test(first) || !first.includes("feGaussianBlur")) fail(`no icons or no shadow in ${first.slice(0, 300)}`)
        const started = Date.now()
        for (let i = 0; i < 10; i++) draw(i % 2 ? "Violet" : "Graphite")
        if (Date.now() - started > 200) fail(`ten pictures took ${Date.now() - started} ms`)
    },

    "files: the preview of a text, a picture and a folder": async ({ launch, until, needs, mac, files }) => {
        needs("ffmpeg")
        const { host, kernel } = launch(["workbench", "files"], { settings: { "quickOpen.preview": true } })
        let previewed = null
        host.presenter.preview = (content) => { previewed = content }
        for (const [name, isRight] of [["stones.txt", () => previewed?.text?.includes("granite")], ["picture.png", () => previewed?.image === `${files}/picture.png`], ["fruit", () => previewed?.text?.includes("apples.txt")]]) {
            kernel.enter({ picker: "files" })
            await host.type(`${files}/${name}`)
            await until(`the row ${name}`, () => host.labels()[0] === name)
            host.presenter.onHighlight(0)
            await until(`the preview of ${name}`, isRight)
            await host.escape()
        }
        equal(mac.fs.exists(`${files}/picture.png`), true)
    },

    "colors: a typed colour gives four ways to write it, with its picture": async ({ launch, until, mac }) => {
        const { host, kernel } = launch(["workbench", "colors"])
        kernel.enter({ query: "" })
        await host.type("#ff8800")
        const rows = await until("the rows", () => { const found = host.view.rows.filter(({ kind }) => kind === "color"); return found.length > 2 && found })
        equal(rows.some(({ label }) => label === "rgb(255, 136, 0)"), true)
        equal(rows.every(({ icon }) => mac.fs.read(icon.path).includes("rgb(255,136,0)")), true)
    },

    "papers: a DOI gives its row at once, and a selected one is offered": async ({ launch, until }) => {
        const { host, kernel, editor } = launch(["workbench", "context", "selection", "papers"])
        kernel.enter({ query: "" })
        await host.type("10.1257/aer.20181169")
        equal(host.view.rows[0].kind, "paper")
        await host.escape()
        editor.write("see https://doi.org/10.1257/aer.20181169 for more")
        kernel.enter({ picker: "papers" })
        await until("the selected paper", () => host.view.rows[0]?.kind === "paper" && host.view.rows[0].description.includes("Selected"))
        await host.escape()
        kernel.enter({ picker: "context" })
        await until("the selected text", () => host.labels()[0] === "Selected text")
        await host.pick(0)
        await until("the actions of a paper", () => host.labels().some((label) => label.includes("Copy BibTeX")))
    },

    "run again: the last command and an earlier one, with the same choices": async ({ launch, until, files }) => {
        const { host, kernel, row } = launch(["workbench", "files", "rerun"], { runs: ["rerun.last", "rerun.recent"] })
        for (const name of ["stones.txt", "data.csv"]) {
            kernel.enter({ picker: "files" })
            await host.type(`${files}/${name}`)
            await row(name)
            await host.pick(name)
            await until("the pick", () => host.picked.at(-1)?.id === "files.open")
        }
        const names = () => JSON.stringify(host.picked).match(/stones\.txt"|data\.csv"/g).length
        const before = names()
        host.picked.length = 0
        await kernel.executeCommand("rerun.last")
        equal([host.picked.length, JSON.stringify(host.picked).includes("data.csv")], [1, true])
        host.picked.length = 0
        kernel.executeCommand("rerun.recent")
        await until("the two", () => host.view?.rows.length === 2)
        await host.pick(1)
        await until("the earlier one", () => JSON.stringify(host.picked).includes("stones.txt"))
        equal(before > 1, true)
    },

    "developer: the value of a context key, and the times": async ({ launch, until }) => {
        const { host, kernel, row } = launch(["workbench", "developer", "ambient", "text"], { runs: ["developer.inspectContextKeys", "developer.showPerformance"] })
        kernel.enter({ query: "dark" })
        await host.escape()
        kernel.executeCommand("developer.inspectContextKeys")
        await row("online")
        await host.pick("online")
        await until("its value", () => host.alerts.some((text) => /^online: (true|false)$/.test(text)))
        kernel.executeCommand("developer.showPerformance")
        await until("a time", () => host.view?.placeholder === "Slowest first" && host.view.rows.length)
        await host.pick(0)
        await until("the figures", () => host.alerts.some((text) => text.includes("median")))
    },

    "vpn: the same connections as macOS itself": async ({ launch, until, mac, needs }) => {
        const { stdout } = await mac.exec("/usr/sbin/scutil", ["--nc", "list"])
        const names = stdout.split("\n").slice(1).flatMap((line) => /"(.*)"/.exec(line)?.[1] ?? [])
        needs("a VPN connection", names.length > 0)
        const { host, kernel } = launch(["workbench", "vpn"])
        kernel.enter({ picker: "vpn" })
        await until("as many rows", () => host.view?.rows.length === names.length)
        equal([...host.labels()].sort(), [...names].sort())
    },

    "zellij: a session is listed, and Kill asks first": async ({ launch, until, mac, needs }) => {
        needs("zellij")
        const name = `check-${Date.now() % 100000}`
        const { host, kernel, row } = launch(["workbench", "zellij"], { runs: ["zellij.killSession"] })
        const made = await mac.exec("zellij", ["attach", "--create-background", name])
        if (made.code !== 0) fail(made.stderr.trim())
        try {
            kernel.enter({ picker: "zellij" })
            await until("the session", () => host.view?.rows.find(({ id }) => id === name)?.description.startsWith("Detached"))
            await host.escape()
            const done = kernel.executeCommand("zellij.killSession", { session: { kind: "zellijSession", id: name, label: name } })
            await row("Yes")
            equal((await mac.exec("zellij", ["list-sessions", "--short"])).stdout.includes(name), true)
            await host.pick("Yes")
            await done
            // One that lived this short leaves nothing that could be brought back.
            kernel.enter({ picker: "zellij" })
            await until("it is gone", () => host.view?.placeholder === "Go to a session" && host.view.rows.length && !host.view.rows.some(({ id }) => id === name))
        } finally {
            await mac.exec("zellij", ["delete-session", "--force", name])
        }
    },

    "screenshots: each has its small picture": async ({ launch, until, needs, mac, files }) => {
        needs("ffmpeg")
        const { host, kernel } = launch(["workbench", "screenshots"])
        // The folder of the files of this run is the one for screenshots. macOS guards the person's own.
        const { exec } = host
        host.exec = (program, args, ...more) => program.endsWith("/defaults") ? Promise.resolve({ code: 0, stdout: `${files}\n`, stderr: "" })
            : program.endsWith("/mdfind") ? Promise.resolve({ code: 0, stdout: `${files}/picture.png   kMDItemFSCreationDate = 2026-01-01 10:00:00 +0000\n`, stderr: "" })
                : exec(program, args, ...more)
        kernel.enter({ picker: "screenshots" })
        const path = await until("the small picture", () => host.view?.rows[0]?.icon?.path, 10)
        const size = await mac.exec("/usr/bin/sips", ["-g", "pixelWidth", path])
        equal([host.labels(), Number(/pixelWidth: (\d+)/.exec(size.stdout)?.[1]) < 640], [["picture.png"], true])
    },

    "spoons: a row of your own calls a method of a real Spoon": async ({ launch, until, needs }) => {
        const { host, kernel, row } = launch(["workbench", "spoons"], { runs: ["spoons.call"], settings: { "spoons.methods": [{ title: "Is the listener built", spoon: "VoiceInput", method: "isBuilt" }, { title: "Not there", spoon: "VoiceInput", method: "nothingSuch" }] } })
        needs("the Spoon VoiceInput", host.spoons.list().some(({ name }) => name === "VoiceInput"))
        let called = null
        const { call } = host.spoons
        host.spoons.call = (...given) => called = call(...given)
        for (const [title, found] of [["Is the listener built", true], ["Not there", false]]) {
            kernel.enter({ query: title })
            await row(title)
            await host.pick(title)
            await until("the call", () => called)
            equal([called.found, found ? typeof called.value : "", host.alerts.length], [found, found ? "boolean" : "", found ? 0 : 1])
            called = null
        }
    },

    "text: a formatted copy is pasted plain, and as Markdown": async ({ launch, needs }) => {
        needs("pandoc")
        const { host, kernel, editor } = launch(["workbench", "ambient", "text"], { runs: ["text.pastePlain", "text.pasteMarkdown"] })
        // What a browser gives for a part of a page. The real clipboard stays as it is.
        host.ambient = { ...host.ambient, clipboardText: () => "A bold word and a link" }
        host.clipboard = { ...host.clipboard, readHTML: () => '<meta charset="utf-8"><div>A <b>bold</b> word and <a href="https://example.com">a link</a></div>' }
        for (const [id, wanted] of [["text.pastePlain", "A bold word and a link"], ["text.pasteMarkdown", "A **bold** word and [a link](https://example.com)"]]) {
            editor.write("")
            await kernel.executeCommand(id)
            equal(editor.read(), wanted)
        }
    },

    "spoons: the action of ColorPicker is found by its name": async ({ launch, until, needs }) => {
        const { host, kernel } = launch(["workbench", "spoons"])
        needs("the Spoon ColorPicker", host.spoons.list().some(({ name }) => name === "ColorPicker"))
        kernel.enter({ query: "" })
        await host.type("color pick")
        await until("the action first", () => host.view.rows[0]?.kind === "spoonAction" && host.labels()[0].startsWith("ColorPicker"))
    },

    "files: ~/ in the first list is the home folder, and a line of a file opens the editor there": async ({ launch, until, files }) => {
        const { host, kernel, row } = launch(["workbench", "files"], { runs: ["files.open"] })
        kernel.enter({ query: "" })
        await host.type("~/")
        await row("Library")
        await host.type(`${files}/stones.txt:12`)
        await until("the line", () => host.view.rows[0]?.description?.endsWith("/stones.txt:12"))
        await host.pick(0)
        await until("the editor", () => host.picked.length)
        equal([host.picked[0].id, JSON.stringify(host.picked[0].args).includes("12")], ["files.openInEditor", true])
    },

    "voice: what is dictated can be changed in the launcher first": async ({ launch, until }) => {
        const { host, kernel } = launch(["workbench", "voice"], { runs: ["voice.dictate"] })
        kernel.executeCommand("voice.dictate")
        await until("the listener", () => host.listening)
        await host.say("Two words.")
        await until("the text in the field", () => host.view?.query === "Two words.")
        equal(host.picked, [])
        await host.type("Three words.")
        await host.pick(0)
        await until("the text in the app", () => host.picked.length)
        equal(host.picked, [{ id: "system.paste", args: { text: "Three words." } }])
    },

    "profiles: a new one like another tool is a copy, and Default stays as it was": async ({ launch, until }) => {
        const { TOOLS } = require("../../CommandLayer.spoon2/lib/liketools.js")
        const mine = { "quickOpen.smartCase": true }
        const { host, kernel, fillForm } = launch(
            ["workbench", "ranking", "richchooser", "profiles", "settingswindow", "apps", "files", "projects", "windows", "favorites", "aliases", "quicklinks", "system", "media", "snippets", "maccy"],
            { settings: mine, runs: ["profiles.newProfile", "profiles.switchProfile"] },
        )
        const own = Object.fromEntries(["Settings", "Keys"].map((part) => [part, "Its own"]))
        const shared = Object.fromEntries(["Tasks", "Snippets", "History"].map((part) => [part, "From Default"]))
        for (const [tool, { settings, keybindings }] of Object.entries(TOOLS)) {
            kernel.executeCommand("profiles.newProfile")
            await fillForm({ Name: `My ${tool}`, "Start from": "Copy of Default", Like: tool, Icon: "Home", ...own, ...shared })
            await until(`the profile for ${tool}`, () => host.profiles.current() === `My ${tool}`)
            const now = JSON.parse(host.readUserFile("settings.json"))
            equal([now["quickOpen.smartCase"], now["richchooser.layout"]], [true, settings["richchooser.layout"]])
            equal(JSON.parse(host.readUserFile("keybindings.json")).length, keybindings.length)
            equal(host.fs.list(`${host.userDir()}/profiles/My ${tool}`).sort().filter((name) => !name.includes("schema")), ["keybindings.json", "profile.json", "settings.json"])
            await kernel.executeCommand("profiles.switchProfile", { profile: "Default" })
            equal([host.profiles.current(), JSON.parse(host.readUserFile("settings.json")), kernel.getProblems()], ["", mine, []])
        }
    },

    "profiles: each has its icon in the list, and a folder that is put there is one too": async ({ launch, until }) => {
        const { host, kernel } = launch(["workbench", "profiles"], {
            runs: ["profiles.switchProfile", "profiles.changeProfileIcon"], files: { "profiles/Work/profile.json": "{ \"icon\": \"briefcase\" }" },
        })
        const icons = async (count) => {
            kernel.executeCommand("profiles.switchProfile")
            await until("the profiles", () => host.view?.rows.length === count)
            const shown = host.view.rows.map(({ label, icon }) => [label, icon.symbol])
            kernel.hide()
            return shown
        }
        equal(await icons(2), [["Default", "gearshape"], ["Work", "briefcase"]])
        await kernel.executeCommand("profiles.changeProfileIcon", { profile: "Work", icon: "heart" })
        host.writeUserFile("profiles/Travel/settings.json", "{}")
        equal(await icons(3), [["Default", "gearshape"], ["Travel", "person"], ["Work", "heart"]])
    },

    "profiles: a history of its own begins empty, and Default has its own again": async ({ launch, until }) => {
        const { host, kernel } = launch(["workbench", "ranking", "profiles"], { runs: ["profiles.switchProfile"], files: { "profiles/Work/profile.json": "{ \"ownHistory\": true }" } })
        const use = async (text) => {
            kernel.enter({ query: "" })
            await host.type(text)
            await until("a row", () => host.labels()[0]?.toLowerCase().includes(text))
            await host.pick(0)
        }
        const inputs = () => JSON.parse(host.readUserFile("state.json") ?? "{}").inputs ?? []
        await use("reload")
        await kernel.executeCommand("profiles.switchProfile", { profile: "Work" })
        equal(inputs(), [])
        await use("problems")
        equal(inputs(), ["problems"])
        await kernel.executeCommand("profiles.switchProfile", { profile: "Default" })
        equal(inputs(), ["reload"])
    },

    "profiles: one that was exported is imported after a question": async ({ launch, until, files, mac }) => {
        const { host, kernel, row, fillForm } = launch(["workbench", "profiles", "files", "snippets", "quicklinks"], {
            runs: ["profiles.exportProfile", "profiles.importProfile"],
            settings: { "quicklinks.links": [{ title: "Zürich", url: "https://example.org/?q=${query}" }] }, files: { "snippets/mine.code-snippets": "{ \"Hi\": { \"body\": \"Hello 👋\" } }" },
        })
        const running = kernel.executeCommand("profiles.exportProfile", { profile: "Default", folder: files })
        await fillForm({ Settings: "Include", Keys: "Include", Tasks: "Include", Snippets: "Include" })
        await running
        const file = `${files}/Default.commandlayer-profile`
        equal(host.picked.at(-1), { id: "system.reveal", args: { target: file } })
        const made = JSON.parse(mac.fs.read(file))
        equal([made.settings["quicklinks.links"][0].title, made.snippets["mine.code-snippets"].Hi.body], ["Zürich", "Hello 👋"])
        // Found by its name, as a person finds it.
        kernel.executeCommand("profiles.importProfile")
        await until("the question for a file", () => host.view?.placeholder.includes("commandlayer-profile"))
        await host.type(`${files}/Default`)
        await row("Default.commandlayer-profile")
        await host.pick("Default.commandlayer-profile")
        await until("the question", () => /1 setting, 1 snippet/.test(host.view.placeholder))
        await host.pick("Yes")
        await until("the profile", () => host.profiles.list().includes("Default 2"))
        equal([host.profiles.current(), JSON.parse(mac.fs.read(`${host.userDir()}/profiles/Default 2/snippets/mine.code-snippets`)).Hi.body], ["", "Hello 👋"])
        await mac.exec("/bin/rm", ["-f", file])
    },

    "snippets: those of a project are offered with cmd+k on it, and one goes where the text goes": async ({ launch, until, root, mac }) => {
        const folder = `${root}/files/repository`
        await mac.exec("/bin/mkdir", ["-p", `${folder}/.vscode`])
        hs.fs.write(`${folder}/.vscode/team.code-snippets`, "{ \"Team Greeting\": { \"body\": \"Dear team\" } }")
        const { host, kernel, row, editor } = launch(["workbench", "projects", "snippets"], { runs: ["snippets.insertOfProject"] })
        editor.write("")
        kernel.executeCommand("snippets.insertOfProject", { project: itemOf(folder, "project") })
        await row("Team Greeting")
        await host.pick("Team Greeting")
        await until("the text", () => editor.read() === "Dear team")
    },

    "secrets: the Keychain has names, and a tool that is not signed in says so": async ({ launch, until, mac }) => {
        const { host, kernel } = launch(["workbench", "secrets"], { runs: [] })
        kernel.enter({ picker: "secrets" })
        await until("the names", () => host.view.rows.some(({ kind }) => kind === "secret"), 20)
        // A tool that is signed in has rows, and one that is not has a row that leads there. Only the kinds are looked at: the names are the person's own.
        const said = host.view.rows.filter(({ kind }) => kind !== "secret").map(({ label }) => label)
        for (const label of said) if (!/^(Sign In to|Unlock|Connect|1Password|Bitwarden|Proton Pass)/.test(label)) fail(`a row that is no secret and no way to one: ${label}`)
        if (mac.hasProgram("bw") && /"unauthenticated"/.test((await mac.exec("bw", ["status", "--nointeraction"])).stdout)) equal(said.includes("Sign In to Bitwarden"), true)
    },

    "secrets: a pick copies the token as private, and no row has it": async ({ launch, until }) => {
        const { host, kernel } = launch(["workbench", "secrets"], { runs: ["secrets.copy"], settings: { "secrets.sources": ["github"] } })
        const { exec } = host
        // No real token: what the tool would print is made up.
        host.exec = async (command, ...more) => command === "gh" ? { code: 0, stdout: "made-up-token\n", stderr: "" } : exec(command, ...more)
        const written = []
        host.clipboard = { ...host.clipboard, lend: (text) => { written.push(text); return () => {} } }
        kernel.enter({ picker: "secrets" })
        await until("the token", () => host.labels().includes("GitHub Token"))
        equal(JSON.stringify(host.view).includes("made-up-token"), false)
        await host.pick("GitHub Token")
        await until("the copy", () => written.length)
        equal(written, ["made-up-token"])
    },

    "apps: Quit All but This asks with the number of apps, and leaves this one, Finder and Hammerspoon": async ({ launch, until, needs }) => {
        const { host, kernel, row } = launch(["workbench", "apps"], { runs: ["apps.quitAllButThis"] })
        const all = host.applications.running().map(({ id }) => id)
        const [kept, ...others] = all.filter((id) => !["com.apple.finder", host.hammerspoon.info().id].includes(id))
        needs("two open apps", others.length > 0)
        // No app of the person is asked to quit.
        const asked = []
        host.applications = { ...host.applications, quit: (id) => { asked.push(id); return true } }
        const quit = () => kernel.executeCommand("apps.quitAllButThis", { app: { kind: "app", id: kept, label: "This" } })
        for (const [answer, wanted] of [["No", []], ["Yes", others]]) {
            const done = quit()
            await row(answer)
            equal([JSON.stringify(host.view).includes(`(${others.length})`), asked], [true, []])
            await host.pick(answer)
            await done
            await until(`the apps after ${answer}`, () => asked.length === wanted.length)
            equal(asked.sort(), wanted.sort())
        }
    },

    "calendar: the events of today and tomorrow, as macOS has them": async ({ launch, until, mac, needs }) => {
        needs("access to Calendars", mac.permissions.granted("calendars"))
        const { host, kernel } = launch(["workbench", "calendar"])
        const [from, to] = [new Date(), new Date()]
        from.setHours(0, 0, 0, 0)
        to.setHours(48, 0, 0, 0)
        const wanted = hs.eventkit.events(from, to).filter(({ status, endDate }) => status !== "canceled" && endDate.getTime() > Date.now()).length
        kernel.enter({ picker: "calendar" })
        // Only the numbers, as the titles are the person's own.
        await until(`${wanted} events`, () => host.view?.rows.filter(({ kind }) => kind === "event").length === wanted)
    },

    "calendar: a reminder is added, listed and completed": async ({ launch, until, mac, needs }) => {
        needs("access to Reminders", mac.permissions.granted("reminders"))
        const title = `Command Layer check ${Date.now()}`
        const { host, kernel, row } = launch(["workbench", "calendar"], { runs: ["calendar.addReminder", "calendar.completeReminder"] })
        const ours = async () => (await hs.eventkit.incompleteReminders()).filter((each) => each.title === title)
        let id = ""
        try {
            await kernel.executeCommand("calendar.addReminder", { text: title })
            id = (await ours())[0]?.id ?? fail("the reminder is not there")
            kernel.executeCommand("calendar.completeReminder")
            await row(title)
            await host.pick(title)
            await until("the alert", () => host.alerts.includes(`Completed: ${title}`))
            equal([(await ours()).length, hs.eventkit.reminder(id)?.isCompleted], [0, true])
        } finally {
            if (id) hs.eventkit.reminder(id)?.remove()
        }
    },

    "notes: as many as Notes has": async ({ launch, until, mac, needs }) => {
        needs("Notes, open", mac.applications.isRunning("com.apple.Notes"))
        const { host, kernel } = launch(["workbench", "notes"])
        kernel.enter({ picker: "notes" })
        const first = await until("the notes", () => host.view?.rows.find(({ kind, icon }) => kind === "note" || icon?.symbol === "lock"), 20)
        needs("Automation of Notes", first.kind === "note")
        const { stdout } = await mac.exec("/usr/bin/osascript", ["-e", 'tell application "Notes" to count notes'])
        // The list has an end, so only as many as it shows.
        equal([host.view.rows.every(({ kind }) => kind === "note"), host.view.rows.length <= Number(stdout)], [true, true])
    },

    "screenshots: Paste Latest takes the newest one that macOS knows": async ({ launch, mac, needs }) => {
        const { host, kernel } = launch(["workbench", "screenshots"], { runs: ["screenshots.pasteLatest"] })
        await kernel.executeCommand("screenshots.pasteLatest")
        const path = host.picked.find(({ id }) => id === "system.paste")?.args.paths[0]
        needs("a screenshot", path)
        const { stdout } = await mac.exec("/usr/bin/mdfind", ["-onlyin", path.slice(0, path.lastIndexOf("/")), "-attr", "kMDItemFSCreationDate", 'kMDItemIsScreenCapture == 1 && kMDItemContentTypeTree == "public.image"'])
        const newest = stdout.trim().split("\n").map((line) => line.split(/\s+kMDItemFSCreationDate = /))
            .filter(([each]) => each.slice(0, each.lastIndexOf("/")) === path.slice(0, path.lastIndexOf("/"))).sort((a, b) => b[1].localeCompare(a[1]))[0][0]
        equal(path === newest, true)
    },

    "running: a task in the background is listed, and a pick stops it": async ({ launch, until, mac }) => {
        const tasks = [{ label: "Wait Long", type: "shell", command: "sleep 61.25", presentation: { reveal: "never" } }]
        const { host, kernel } = launch(["workbench", "tasks"], { runs: ["tasks.waitLong", "workbench.showRunning"], files: { "tasks.json": JSON.stringify({ version: "2.0.0", tasks }) } })
        const sleeps = async () => (await mac.exec("/usr/bin/pgrep", ["-f", "^sleep 61.25"])).code === 0
        kernel.executeCommand("tasks.waitLong")
        await settles(sleeps, true, "the task did not start")
        kernel.executeCommand("workbench.showRunning")
        await until("the task", () => host.view?.rows[0]?.label === "Wait Long" && host.view.rows[0].enabled !== false)
        await host.pick("Wait Long")
        await settles(sleeps, false, "the program still runs")
    },

    "running: Make GIF of a long film is stopped, and ffmpeg ends": async ({ launch, until, mac, needs, files }) => {
        needs("ffmpeg")
        const film = `${files}/long film.mp4`
        await mac.exec("ffmpeg", ["-v", "error", "-stream_loop", "400", "-i", `${files}/film.mp4`, "-c", "copy", film])
        const { host, kernel } = launch(["workbench", "video"], { runs: ["video.makeGif", "workbench.showRunning"] })
        const works = async () => (await mac.exec("/usr/bin/pgrep", ["-f", "ffmpeg.*long film.mp4"])).code === 0
        const done = kernel.executeCommand("video.makeGif", { video: [itemOf(film)], size: 320 })
        await settles(works, true, "ffmpeg did not start")
        kernel.executeCommand("workbench.showRunning")
        await until("the command", () => host.view?.rows[0]?.label === "Make GIF")
        await host.pick("Make GIF")
        await done
        await settles(works, false, "ffmpeg still runs")
        equal(mac.fs.exists(`${files}/long film.gif`), false)
    },

    "projects: the folders that VS Code keeps, also older ones": async ({ launch, until, mac, needs }) => {
        const file = `${mac.home}/.vscode-shared/sharedStorage/state.vscdb`
        needs("VS Code's list of folders", mac.fs.exists(file))
        const { stdout } = await mac.exec("/usr/bin/sqlite3", ["-readonly", file, "SELECT value FROM ItemTable WHERE key = 'history.recentlyOpenedPathsList'"])
        const folders = (JSON.parse(stdout || "{}").entries ?? []).map(({ folderUri }) => folderUri).filter((uri) => uri?.startsWith("file://"))
            .map((uri) => decodeURIComponent(uri.slice(7))).filter((path) => mac.fs.isDirectory(path))
        needs("folders in that list", folders.length > 0)
        const { host, kernel } = launch(["workbench", "projects"])
        kernel.enter({ picker: "projects" })
        const missing = () => folders.filter((path) => !host.view?.rows.some((row) => row.id === path)).length
        // Only the number, as the folders are the person's own.
        await until("all folders", () => missing() === 0).catch(() => fail(`${missing()} of ${folders.length} folders are missing`))
    },

    "script commands: an emoji, a window, three arguments and a password": async ({ launch, until, root }) => {
        const folder = `${root}/scripts`
        const script = (name, head, body) => hs.fs.write(`${folder}/${name}.sh`, `#!/bin/bash\n${["@raycast.schemaVersion 1", `@raycast.title ${name}`, ...head.map((line) => `@raycast.${line}`)].map((line) => `# ${line}\n`).join("")}\n${body}\n`)
        hs.fs.mkdir(folder)
        script("Zebra Window", ["mode fullOutput", "icon 🦓"], "echo first; echo second")
        script("Zebra Three", ["mode compact", ...[1, 2, 3].map((each) => `argument${each} { "type": "text", "placeholder": "Part ${each}" }`)], "echo \"$1-$2-$3\"")
        script("Zebra Secret", ["mode compact", 'argument1 { "type": "password", "placeholder": "Word" }'], "echo \"${#1} letters\"")
        const { host, kernel, row, fillForm } = launch(["workbench", "scriptcommands"], { runs: ["scriptcommands.run"], settings: { "scriptcommands.directories": [folder] } })
        host.secrets = { ...host.secrets, askOnce: async () => "a b$c" }
        const pick = async (name) => { kernel.enter({ query: "" }); await host.type(name); await row(name); await host.pick(name) }
        await pick("Zebra Window")
        await until("the window", () => host.picked.some(({ id, args }) => id === "webview.open" && /first\s+second/.test(args.html)))
        await pick("Zebra Three")
        await fillForm({ "Part 1": "a b", "Part 2": "$HOME", "Part 3": "c'd" })
        await until("the three", () => host.alerts.includes("Zebra Three: a b-$HOME-c'd"))
        await pick("Zebra Secret")
        await until("the password", () => host.alerts.includes("Zebra Secret: 5 letters"))
    },

    "problems: a misspelt field of a key, and a setting that has ended, are named": async ({ launch }) => {
        const wrong = (options) => { try { launch(["workbench", "shell"], options) } catch (error) { return error.message } return "" }
        const key = wrong({ files: { "keybindings.json": '[{ "key": "cmd+j", "command": "workbench.reload", "wehn": "hasQuery" }]' } })
        const ended = wrong({ settings: { "shell.commands": [{ title: "Site Size", cmd: "du -sh ." }] } })
        equal([key.includes("wehn"), /shell\.commands/.test(ended) && /task/i.test(ended)], [true, true])
    },

    "git: a folder whose repository is broken has a row with the reason": async ({ launch, until, mac, root }) => {
        const folder = `${root}/broken`
        await mac.exec("/bin/mkdir", ["-p", `${folder}/.git`])
        const { host, kernel } = launch(["workbench", "git"], { runs: ["git.checkout"] })
        kernel.executeCommand("git.checkout", { repository: itemOf(folder, "folder") })
        await until("the reason", () => host.view?.rows[0]?.enabled === false && /git|repository/i.test(JSON.stringify(host.view.rows[0])))
    },

    "open with: an address has the browsers of this Mac": async ({ launch, until, mac }) => {
        const { host, kernel } = launch(["workbench", "system"], { runs: ["system.openWith"] })
        kernel.executeCommand("system.openWith", { target: { kind: "url", id: "https://example.com", url: "https://example.com", label: "Example" } })
        await until("Safari", () => host.labels().includes("Safari"))
        equal(host.view.rows.filter(({ description }) => description === "Default").length, 1)
        await host.pick("Safari")
        await until("the pick", () => host.picked.length)
        equal([host.picked[0].id, host.picked[0].args.application.includes("Safari"), host.picked[0].args.target], ["system.open", true, "https://example.com"])
        equal(mac.fs.exists("/Applications/Safari.app"), true)
    },

    "menu items: those of a named app are in the first list, also while it is behind": async ({ launch, until }) => {
        const { host, kernel } = launch(["workbench", "apps", "appmenus"], { settings: { "appmenus.apps": [{ app: "com.apple.finder" }] } })
        kernel.enter({ query: "" })
        const row = await until("an item of Finder", () => host.view.rows.find((each) => each.kind === "menu" && JSON.stringify(each.id).includes("com.apple.finder")), 10)
        await host.pick(row.label)
        await until("the pick", () => host.picked.length)
        equal([host.picked[0].id, JSON.stringify(host.picked[0].args).includes("com.apple.finder")], ["appmenus.select", true])
    },

    "search: strasse finds Straße": async ({ launch, until }) => {
        const { host, kernel } = launch(["workbench", "quicklinks"], { settings: { "quicklinks.links": [{ title: "Lange Straße", url: "https://example.com" }] } })
        kernel.enter({ query: "" })
        await host.type("strasse")
        await until("it on top", () => host.labels()[0] === "Lange Straße")
    },

    "calendar: a reminder with a time is due then": async ({ launch, mac, needs }) => {
        needs("access to Reminders", mac.permissions.granted("reminders"))
        const title = `Command Layer check ${Date.now()}`
        const { kernel } = launch(["workbench", "calendar"], { runs: ["calendar.addReminder"] })
        await kernel.executeCommand("calendar.addReminder", { text: `${title} in 20 min` })
        const made = (await hs.eventkit.incompleteReminders()).find((each) => each.title === title) ?? fail("the reminder is not there")
        const minutes = (made.dueDate.getTime() - Date.now()) / 60000
        made.remove()
        equal(Math.abs(minutes - 20) < 1.1, true)
    },

    "calendar: an event that starts soon is on top, and return joins it": async ({ launch, until }) => {
        const { host, kernel } = launch(["workbench", "calendar"])
        const start = Date.now() + 5 * 60000
        host.permissions = { ...host.permissions, granted: () => true }
        host.calendar = { ...host.calendar, events: () => [{ id: "e", title: "Zebra Meeting", url: "https://meet.google.com/abc-defg-hij", calendar: "Work", start, end: start + 3600000, allDay: false }] }
        kernel.enter({ query: "" })
        await until("the event on top", () => host.labels()[0] === "Zebra Meeting")
        await host.pick(0)
        await until("the pick", () => host.picked.length)
        equal(host.picked[0].id, "calendar.join")
    },

    "settings: Open Settings makes the file when there is none, with the page for agents in its second line": async ({ launch, until, mac }) => {
        const { host, kernel } = launch(["workbench"], { runs: ["workbench.openSettings"] })
        await mac.exec("/bin/rm", [host.userPath("settings.json")])
        kernel.executeCommand("workbench.openSettings")
        await until("the file", () => host.picked.length)
        equal(/^\/\/ .*https:\/\/\S+\/llms\.txt$/.test(host.readUserFile("settings.json").split("\n")[1]), true)
    },

    "qr code: the picture says the text": async ({ launch, until, mac, root }) => {
        const { host, kernel } = launch(["workbench", "qrcode"], { runs: ["qrcode.show"], settings: { "qrcode.enabled": true } })
        const text = "https://example.com/?q=zebra"
        kernel.executeCommand("qrcode.show", { item: { kind: "text", text, label: text }, text })
        const html = (await until("the window", () => host.picked.find(({ id }) => id === "webview.open"))).args.html
        const data = /data:image\/png;base64,([A-Za-z0-9+/=]+)/.exec(html)?.[1] ?? fail(`no picture in the page: ${html.slice(0, 200)}`)
        hs.fs.write(`${root}/code.b64`, data)
        const read = `ObjC.import("CoreImage"); const image = $.CIImage.imageWithContentsOfURL($.NSURL.fileURLWithPath("${root}/code.png"))
const found = $.CIDetector.detectorOfTypeContextOptions("CIDetectorTypeQRCode", $(), $()).featuresInImage(image); ObjC.unwrap(found.objectAtIndex(0).messageString)`
        await mac.exec("/usr/bin/base64", ["-D", "-i", `${root}/code.b64`, "-o", `${root}/code.png`])
        equal((await mac.exec("/usr/bin/osascript", ["-l", "JavaScript", "-e", read])).stdout.trim(), text)
    },
    "files: the bytes of a file are numbers, also those of no text": async ({ mac, root }) => {
        await mac.exec("/bin/sh", ["-c", `printf 'SNSS\\003\\000\\000\\000\\377' > "$1"`, "sh", `${root}/bytes`])
        const bytes = mac.fs.readBytes(`${root}/bytes`)
        equal([bytes instanceof Uint8Array, [...bytes], new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getInt32(4, true)], [true, [83, 78, 83, 83, 3, 0, 0, 0, 255], 3])
        equal(mac.fs.readBytes(`${root}/none`), null)
    },
}
