// Recent files and file search through Spotlight, and what can be done with a file, a
// folder or a project.

"use strict"

// One path a line: every item selected in Finder, or the front window's folder when nothing is.
// Each item is made an alias by itself, as Finder often refuses to make an `alias list` of them.
const SELECTION_SCRIPT = `tell application "Finder"
  set picked to (get selection)
  if (count of picked) is 0 then
    if not (exists window 1) then return ""
    return POSIX path of (target of front window as alias)
  end if
  set paths to {}
  repeat with f in picked
    set end of paths to POSIX path of (f as alias)
  end repeat
  set AppleScript's text item delimiters to linefeed
  return paths as text
end tell`

/**
 * Writes Spotlight's query for names that hold every word. A backslash escapes a quote, a
 * backslash and the wildcard.
 * @param {string[]} words
 * @returns {string}
 */
const namePredicate = (words) => words
    .map((word) => `kMDItemFSName == "*${word.replace(/[\\"*]/g, "\\$&")}*"cd`).join(" && ")

/**
 * The arguments mdfind takes to find names with every typed word under a folder.
 * @param {string} query
 * @param {string} root
 * @returns {string[] | null} null when nothing is typed
 */
function searchArgs(query, root) {
    const words = query.split(/\s+/).filter(Boolean)
    if (words.length === 0) return null
    return words.length === 1 ? ["-onlyin", root, "-name", words[0]] : ["-onlyin", root, namePredicate(words)]
}

/**
 * Reads what `mdfind -attr` prints for a date, newest first.
 * @param {string} stdout
 * @param {string} [date] The attribute
 * @returns {string[]} Paths
 */
function parseRecent(stdout, date = "kMDItemLastUsedDate") {
    const mark = `   ${date} = `
    const files = []
    for (const line of stdout.split("\n")) {
        const at = line.lastIndexOf(mark)
        if (at > 0) files.push({ path: line.slice(0, at), used: line.slice(at + mark.length) })
    }
    return files.filter((file) => file.used !== "(null)")
        .sort((a, b) => a.used < b.used ? 1 : a.used > b.used ? -1 : 0).map((file) => file.path)
}

/**
 * Splits `file.py:12` into the name and the line. A text without a line is the name alone.
 * @param {string} text
 * @returns {{ name: string, line?: number }}
 */
function parseLine(text) {
    const [, name, line] = /^(.*[^:\s]):(\d*)$/.exec(text.trim()) ?? [null, text.trim(), ""]
    return Number(line) >= 1 ? { name, line: Number(line) } : { name }
}

// What a browser has not finished yet.
const UNFINISHED = /\.(crdownload|download|part|partial)$/i
const DOWNLOADED_DAYS = 365

const withoutSlash = (path) => path.length > 1 ? path.replace(/\/$/, "") : path
const nameOf = (path) => withoutSlash(path).slice(withoutSlash(path).lastIndexOf("/") + 1)
const parentOf = (path) => withoutSlash(path).slice(0, withoutSlash(path).lastIndexOf("/")) || "/"

// What macOS draws as a picture; a PDF as its first page.
const PICTURE = /\.(png|jpe?g|gif|heic|webp|tiff?|bmp|icns|svg|pdf)$/i
const PREVIEW_BYTES = 8000
const PREVIEW_LINES = 60

function plugin(cl) {
    /** @type {string[] | null} */
    let recent = null
    let reading = null

    const short = (path) => path.startsWith(`${cl.host.home}/`) ? `~${path.slice(cl.host.home.length)}` : path

    const row = (path, kind) => ({
        kind, id: path, path, label: nameOf(path), description: short(path), icon: { file: path }, command: "files.open",
    })

    // A file found with a line opens in the editor there; a folder has no lines.
    const rowAt = (path, line) => {
        if (cl.host.fs.isDirectory(path)) return row(path, "folder")
        return line ? { ...row(path, "file"), line, description: `${short(path)}:${line}`, command: "files.openInEditor" } : row(path, "file")
    }

    // The list of the last open is shown at once and read again behind it.
    function readRecent() {
        reading ??= (async () => {
            const query = `kMDItemLastUsedDate >= $time.today(-${cl.setting("recentDays")}) && kMDItemContentType != "public.folder"`
            const result = await cl.exec("/usr/bin/mdfind", ["-onlyin", cl.host.home, "-attr", "kMDItemLastUsedDate", query])
            reading = null
            if (result.code !== 0) {
                cl.log("error", `mdfind: ${result.stderr}`)
                return recent ?? []
            }
            const paths = parseRecent(result.stdout).slice(0, cl.setting("recentLimit"))
            const changed = recent !== null && paths.join("\n") !== recent.join("\n")
            recent = paths
            if (changed) cl.invalidate("files.recent")
            return paths
        })()
        return reading
    }

    function recentRows() {
        const build = (paths) => paths.map((path) => row(path, "file"))
        if (recent === null) return readRecent().then(build)
        readRecent()
        return build(recent)
    }

    // By the date a file came into the folder: its own dates can be those of the server or an archive.
    async function downloads(signal) {
        const folder = withoutSlash(cl.host.expand(cl.setting("downloadsFolder")))
        const { code, stdout, stderr } = await cl.exec("/usr/bin/mdfind", ["-onlyin", folder, "-attr", "kMDItemDateAdded", `kMDItemDateAdded >= $time.today(-${DOWNLOADED_DAYS})`], { signal })
        if (signal?.aborted) return []
        if (code !== 0) { cl.log("error", `mdfind: ${stderr}`); return [] }
        return parseRecent(stdout, "kMDItemDateAdded").filter((path) => parentOf(path) === folder && !UNFINISHED.test(path)).slice(0, cl.setting("recentLimit"))
    }
    const kindOf = (path) => cl.host.fs.isDirectory(path) ? "folder" : "file"

    async function openLatestDownload() {
        const [path] = await downloads()
        if (!path) { cl.alert("No download found"); return undefined }
        return cl.executeCommand("system.open", { target: [path] })
    }

    async function moveTo({ target: item, folder }) {
        const into = withoutSlash(folder.path)
        for (const path of pathsOf(item).map(withoutSlash)) {
            const to = `${into}/${nameOf(path)}`
            if (cl.host.fs.exists(to)) { cl.alert(`${nameOf(into)} has ${nameOf(path)} already`); return }
            const { code, stderr } = await cl.exec("/bin/mv", ["-n", path, `${into}/`])
            if (code !== 0) { cl.alert(`Could not move ${nameOf(path)}: ${stderr.trim().split("\n")[0]}`); return }
        }
        cl.alert(`Moved to ${short(into)}`)
    }

    async function searchRows(query, ctx, signal) {
        const { name, line } = parseLine(query)
        if (name.length < 2 || isPath(name)) return []
        const args = searchArgs(name, cl.host.expand(cl.setting("searchRoot")))
        const result = await cl.exec("/usr/bin/mdfind", args, { signal })
        if (signal?.aborted || result.code !== 0) return []
        return result.stdout.split("\n").filter(Boolean).slice(0, cl.setting("searchLimit"))
            .map((path) => rowAt(path, line))
    }

    // A path typed as `/…` or `~/…`: what it names, then what is in its folder and starts the same.
    const isPath = (text) => /^(~?\/|~$)/.test(text)
    function pathRows(query) {
        if (!isPath(query.trim())) return []
        const { name, line } = parseLine(query)
        const typed = cl.host.expand(name === "~" ? "~/" : name)
        const folder = typed.slice(0, typed.lastIndexOf("/") + 1)
        const start = typed.slice(folder.length)
        const names = cl.host.fs.list(folder)
            .filter((each) => each.toLowerCase().startsWith(start.toLowerCase()) && (start.startsWith(".") || !each.startsWith(".")))
            .sort((a, b) => Number(b === start) - Number(a === start) || a.localeCompare(b))
        return names.slice(0, cl.setting("searchLimit")).map((each) => rowAt(folder + each, line))
    }

    async function finderSelection() {
        const result = await cl.exec("/usr/bin/osascript", ["-e", SELECTION_SCRIPT])
        // A failed read is no selection: an old path would aim a command at the wrong thing.
        const paths = result.code === 0 ? result.stdout.split("\n").filter(Boolean) : []
        if (paths.length === 0) return undefined
        const path = withoutSlash(paths[0])
        const item = { kind: cl.host.fs.isDirectory(path) ? "folder" : "file", id: path, path, label: nameOf(path) }
        return paths.length > 1 ? { ...item, paths: paths.map(withoutSlash) } : item
    }

    // What is in a file or a folder, to be shown beside the list.
    async function preview({ path }) {
        const icon = { file: path }
        if (cl.host.fs.isDirectory(path)) {
            const names = cl.host.fs.list(path).filter((name) => !name.startsWith(".")).sort((a, b) => a.localeCompare(b))
            return names.length ? { text: names.slice(0, PREVIEW_LINES).join("\n") } : { icon }
        }
        // A file that is only in the cloud would be downloaded, and a pipe never ends.
        const { code, stdout: about } = await cl.exec("/usr/bin/stat", ["-L", "-f", "%HT %Sf", path])
        if (code !== 0 || !about.startsWith("Regular File") || about.includes("dataless")) return { icon }
        if (PICTURE.test(path)) return { image: path }
        const { stdout } = await cl.exec("/usr/bin/head", ["-c", String(PREVIEW_BYTES), path])
        // A program or an archive is no text.
        const text = stdout.trim() === "" || /[\0\ufffd]/.test(stdout) ? "" : stdout.split("\n").slice(0, PREVIEW_LINES).join("\n").replace(/\t/g, "    ")
        return text ? { text } : { icon }
    }

    // Every path an item stands for: Finder's whole selection, or its one path.
    const pathsOf = (item) => item.paths?.length ? item.paths : [item.path]

    const target = {
        kind: ["file", "folder", "project"], pick: "files", current: "finderSelection", preferCurrent: true,
        placeholder: "Search files by name",
    }
    const SYMBOLS = { open: "doc", openInEditor: "chevron.left.forwardslash.chevron.right", openInTerminal: "terminal", revealInFinder: "folder", copyPath: "doc.on.doc", copy: "doc.on.clipboard" }
    const command = (id, title, run) => ({ id: `files.${id}`, title, category: "File", icon: { symbol: SYMBOLS[id] ?? "doc" }, args: { target }, run: ({ target: item }) => run(item) })

    return {
        name: "files", displayName: "Files",
        description: "Lists recent files and finds files by name, with Spotlight. Opens them, also in the editor or terminal, shows them in Finder, and copies or moves them. A second list has your downloads, the latest first.",
        links: { Spotlight: "https://support.apple.com/guide/mac-help/mchlp1008/mac" },
        configuration: {
            recentDays: { type: "integer", minimum: 1, default: 7, description: "How many days back a file counts as recently used." },
            recentLimit: { type: "integer", minimum: 1, default: 25, description: "At most this many recent files, before anything is typed." },
            searchLimit: { type: "integer", minimum: 1, default: 200, description: "At most this many files found by typing." },
            searchRoot: { type: "string", default: "~", description: "The folder file search looks in." },
            downloadsFolder: { type: "string", default: "~/Downloads", description: "The folder of your downloads. Spotlight must know it." },
        },
        commands: [
            command("open", "Open", (item) => cl.executeCommand("system.open", { target: pathsOf(item) })),
            command("openInEditor", "Open in Editor", async (item) => {
                for (const path of pathsOf(item)) await cl.executeCommand("editor.open", item.line ? { target: path, line: item.line } : { target: path })
            }),
            // A terminal opens in one folder: the first, or the folder a file is in.
            command("openInTerminal", "Open in Terminal", (item) =>
                cl.executeCommand("terminal.open", { target: item.kind === "file" ? parentOf(item.path) : item.path })),
            command("revealInFinder", "Reveal in Finder", (item) => cl.executeCommand("system.reveal", { target: pathsOf(item) })),
            command("copy", "Copy", (item) => { if (!cl.host.clipboard.writeFiles(pathsOf(item))) cl.alert(`Could not copy ${item.label ?? nameOf(item.path)}`) }),
            command("copyPath", "Copy Path", (item) => cl.executeCommand("system.copy", { text: pathsOf(item).join("\n") })),
            {
                id: "files.moveTo", title: "Move to…", category: "File", icon: { symbol: "folder.badge.plus" },
                args: { target, folder: { kind: "folder", pick: "files", placeholder: "Type the name or path of a folder" } }, run: moveTo,
            },
            { id: "files.openLatestDownload", title: "Open Latest Download", category: "File", icon: { symbol: "arrow.down.circle" }, run: openLatestDownload },
        ],
        sources: {
            "files.recent": { mode: "list", kinds: ["file"], pickers: ["files"], rows: recentRows },
            "files.downloads": { mode: "list", kinds: ["file", "folder"], pickers: ["files.downloads"], rows: async (query, ctx, signal) => (await downloads(signal)).map((path) => row(path, kindOf(path))) },
            "files.path": { mode: "search", kinds: ["file", "folder"], pickers: ["files", "root"], rows: pathRows },
            "files.search": { mode: "search", kinds: ["file", "folder"], pickers: ["files"], rows: searchRows },
        },
        previews: { file: preview, folder: preview, project: preview },
        pickers: [
            { name: "files", description: "Files you used lately, and any file by its name once you type.", title: "Files", prefix: "files ", placeholder: "Search files by name", empty: "No files" },
            { name: "files.downloads", description: "What came into your Downloads folder, the latest first.", title: "Downloads", prefix: "downloads ", placeholder: "The latest downloads", empty: "No downloads", order: "given" },
        ],
        keybindings: [{ key: "cmd+p", command: "quickOpen", args: { query: "files " } }],
        context: {
            // What is selected in Finder, or its front folder; only while Finder is in front.
            finderSelection: { when: "frontmostAppID == 'com.apple.finder'", get: finderSelection },
        },
    }
}

module.exports = Object.assign(plugin, { namePredicate, searchArgs, parseRecent, parseLine })
