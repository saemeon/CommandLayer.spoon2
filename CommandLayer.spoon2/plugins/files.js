// Recent files and file search through Spotlight, and what can be done with a file, a
// folder or a project.

"use strict"

const { fillWhole } = require("../lib/fill.js")
const { pathsOf } = require("../lib/paths.js")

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
 * Orders folders found by a name: the very name first, then those that start with it, and the nearer one before
 * one deep down, where apps keep theirs.
 * @param {string[]} paths
 * @param {string} name
 * @returns {string[]}
 */
function nearestFirst(paths, name) {
    const wanted = name.toLowerCase()
    return paths.map((path) => {
        const own = path.slice(path.lastIndexOf("/") + 1).toLowerCase()
        return { path, fit: own === wanted ? 0 : own.startsWith(wanted) ? 1 : 2, depth: path.split("/").length }
    }).sort((a, b) => a.fit - b.fit || a.depth - b.depth).map(({ path }) => path)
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

// macOS marks each screenshot for Spotlight, so its name can be in any language. A recording has the mark too.
const SCREENSHOT = 'kMDItemIsScreenCapture == 1 && kMDItemContentTypeTree != "public.movie"'

const withoutSlash = (path) => path.length > 1 ? path.replace(/\/$/, "") : path
const nameOf = (path) => withoutSlash(path).slice(withoutSlash(path).lastIndexOf("/") + 1)
const parentOf = (path) => withoutSlash(path).slice(0, withoutSlash(path).lastIndexOf("/")) || "/"

// What macOS draws as a picture; a PDF as its first page.
const PICTURE = /\.(png|jpe?g|gif|heic|webp|tiff?|bmp|icns|svg|pdf)$/i
const PREVIEW_BYTES = 8000
// The longer side of the small picture of a screenshot, in pixels: twice the size of a tile.
const SMALL = 256
const PREVIEW_LINES = 60

// The shell writes its input to `$1` and replaces no file. Of a template, `$2`, it takes over that it can be run.
const WRITE_NEW = 'set -C; cat > "$1" || exit; [ ! -x "${2:-}" ] || chmod +x "$1"'
// `Letter 01.01.2027` has no ending.
const hasEnding = (name) => /[^.]\.[a-z][^./\s]*$/i.test(name)

// Stands for the start of a placeholder that is none of the launcher's, while the others are filled in.
const NOT_OURS = "\ue000"

/**
 * Marks the placeholders of a text that name no context key: `${HOME}` in a script is the script's own.
 * @param {string} text
 * @param {string[]} known The context keys
 * @returns {string}
 */
const withoutForeign = (text, known) => text.replace(/\$\{(?=(\w+)[\w.]*(?::\/[A-Za-z]+)*\})/g, (start, key) => key === "date" || known.includes(key) ? start : NOT_OURS)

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

    // Where macOS saves them: its setting `location`, or the desktop while there is none.
    async function screenshotFolder() {
        const { code, stdout } = await cl.exec("/usr/bin/defaults", ["read", "com.apple.screencapture", "location"])
        return withoutSlash(cl.host.expand(code === 0 && stdout.trim() || "~/Desktop"))
    }

    async function screenshots(signal) {
        const folder = await screenshotFolder()
        const { code, stdout, stderr } = await cl.exec("/usr/bin/mdfind", ["-onlyin", folder, "-attr", "kMDItemFSCreationDate", SCREENSHOT], { signal })
        if (signal?.aborted) return []
        if (code !== 0) { cl.log("error", `mdfind: ${stderr}`); return [] }
        return parseRecent(stdout, "kMDItemFSCreationDate").filter((path) => parentOf(path) === folder).slice(0, cl.setting("recentLimit"))
    }

    // The small pictures of screenshots, by path. They are in a temporary folder that macOS empties.
    const small = new Map()
    let smallFolder = ""

    // macOS's own program draws them, as the pictures themselves are too large to keep 25 of them.
    async function drawSmall(paths) {
        smallFolder ||= (await cl.exec("/usr/bin/mktemp", ["-d", "-t", "commandlayer-screenshots"])).stdout.trim()
        if (!smallFolder) return
        for (const path of paths) small.set(path, null)
        await cl.exec("/usr/bin/qlmanage", ["-t", "-s", String(SMALL), "-o", smallFolder, ...paths])
        for (const path of paths) small.set(path, `${smallFolder}/${nameOf(path)}.png`)
        cl.invalidate("files.screenshots")
    }

    async function screenshotRows(query, ctx, signal) {
        const paths = await screenshots(signal)
        const missing = paths.filter((path) => !small.has(path))
        if (missing.length) drawSmall(missing)
        return paths.map((path) => ({ ...row(path, "file"), ...(small.get(path) ? { icon: { path: small.get(path), fallback: { file: path } } } : {}) }))
    }

    async function pasteLatestScreenshot() {
        const [path] = await screenshots()
        if (!path) { cl.alert(`No screenshot found in ${short(await screenshotFolder())}`); return undefined }
        return cl.executeCommand("system.paste", { paths: [path] })
    }

    const kindOf = (path) => cl.host.fs.isDirectory(path) ? "folder" : "file"

    async function openLatestDownload() {
        const [path] = await downloads()
        if (!path) { cl.alert("No download found"); return undefined }
        return cl.executeCommand("system.open", { target: [path] })
    }

    async function moveTo({ target: items, folder }) {
        const into = withoutSlash(folder.path)
        for (const path of pathsOf(items).map(withoutSlash)) {
            const to = `${into}/${nameOf(path)}`
            if (cl.host.fs.exists(to)) { cl.alert(`${nameOf(into)} has ${nameOf(path)} already`); return }
            const { code, stderr } = await cl.exec("/bin/mv", ["-n", path, `${into}/`])
            if (code !== 0) { cl.alert(`Could not move ${nameOf(path)}: ${stderr.trim().split("\n")[0]}`); return }
        }
        cl.alert(`Moved to ${short(into)}`)
    }

    /** @type {AbortController | null} The panel of Quick Look on the screen */
    let quickLook = null
    // macOS's own panel. The program ends when the person closes it, so nothing waits for it.
    function showQuickLook(items) {
        quickLook?.abort()
        const mine = quickLook = new AbortController()
        cl.exec("/usr/bin/qlmanage", ["-p", ...pathsOf(items)], { signal: mine.signal }).then(() => { if (quickLook === mine) quickLook = null })
    }

    /** What is wrong with a name in this folder; nothing when it can be used. */
    const mistakeInName = (name, folder) => !name || /^\.{1,2}$/.test(name) || name.includes("/") ? `"${name}" is no name for a file` : cl.host.fs.exists(`${folder}/${name}`) ? `${nameOf(folder)} has ${name} already` : undefined
    const failed = (what, { stderr }) => { cl.alert(`Could not ${what}: ${stderr.trim().split("\n")[0]}`) }

    async function rename({ target: item, name: typed }) {
        if (item.paths?.length > 1) { cl.alert("Rename takes one file at a time"); return }
        const path = withoutSlash(item.path)
        const [folder, old] = [parentOf(path), nameOf(path)]
        const extension = cl.host.fs.isDirectory(path) ? "" : /[^.](\.[^./\s]+)$/.exec(old)?.[1] ?? ""
        const given = typed.trim()
        const name = extension && /[^.]/.test(given) && !/\.[^./\s]+$/.test(given) ? given + extension : given
        // macOS finds a file under its name in other capital letters too, and may still rename it so.
        const isSame = name !== old && name.toLowerCase() === old.toLowerCase()
        const mistake = isSame ? undefined : mistakeInName(name, folder)
        if (mistake) { cl.alert(mistake); return }
        const result = await cl.exec("/bin/mv", [...(isSame ? [] : ["-n"]), path, `${folder}/${name}`])
        if (result.code !== 0) failed(`rename ${old}`, result)
        else cl.alert(`Renamed to ${name}`)
    }

    // A file "a.txt" gives "a.txt.zip", and several give "Archive.zip", as in Finder.
    async function compress(items) {
        const paths = pathsOf(items).map(withoutSlash)
        const folder = parentOf(paths[0])
        if (paths.some((path) => parentOf(path) !== folder)) { cl.alert("Compress takes files of one folder"); return { code: 1 } }
        const start = `${folder}/${paths.length > 1 ? "Archive" : nameOf(paths[0])}`
        let to = `${start}.zip`
        for (let number = 2; cl.host.fs.exists(to); number++) to = `${start} ${number}.zip`
        const result = await cl.exec("/usr/bin/zip", ["-q", "-r", "-y", to, ...paths.map((path) => `./${nameOf(path)}`), "-x", "*.DS_Store"], { cwd: folder })
        if (result.code !== 0) { failed("compress", { stderr: result.stderr || result.stdout }); return result }
        cl.alert(`Made ${nameOf(to)}`)
        return { kind: "file", id: to, path: to, label: nameOf(to) }
    }

    async function newFolder({ folder, name: typed }) {
        const parent = withoutSlash(folder.path)
        const name = typed.trim()
        const mistake = mistakeInName(name, parent)
        if (mistake) { cl.alert(mistake); return undefined }
        const result = await cl.exec("/bin/mkdir", [`${parent}/${name}`])
        if (result.code !== 0) { failed(`make ${name}`, result); return undefined }
        return cl.executeCommand("system.reveal", { target: `${parent}/${name}` })
    }

    async function showNew(path) {
        const how = cl.setting("afterNew")
        if (how === "reveal") return cl.executeCommand("system.reveal", { target: path })
        if (how === "edit") return cl.executeCommand("editor.open", { target: path })
        if (hasEnding(nameOf(path)) || cl.host.fs.isDirectory(path)) return cl.executeCommand("system.open", { target: path })
        // No app is the default for a file without an ending.
        const { code } = await cl.host.open(path, { text: true })
        if (code !== 0) cl.alert(`Could not open ${nameOf(path)}`)
        return undefined
    }

    /** Makes a file with `make`, which gets its path, unless the name cannot be used. */
    async function makeNew(folder, name, make) {
        const parent = withoutSlash(folder.path ?? folder)
        const mistake = mistakeInName(name, parent)
        if (mistake) { cl.alert(mistake); return undefined }
        const path = `${parent}/${name}`
        const result = await make(path)
        if (!result) return undefined
        if (result.code !== 0) { failed(`make ${name}`, result); return undefined }
        return showNew(path)
    }

    const write = (path, text, template = "") => cl.exec("/bin/sh", ["-c", WRITE_NEW, "sh", path, template], { input: text })
    const newFile = ({ folder, name }) => makeNew(folder, name.trim(), (path) => write(path, ""))

    const templatesFolder = () => withoutSlash(cl.host.expand(cl.setting("templatesFolder") || `${cl.host.userDir()}/templates`))
    const templateRows = () => cl.host.fs.list(templatesFolder()).filter((name) => !name.startsWith(".")).sort((a, b) => a.localeCompare(b)).map((name) => {
        const path = `${templatesFolder()}/${name}`
        return { kind: "template", id: path, path, label: name, description: "Template", icon: { file: path }, command: "files.newFileFromTemplate" }
    })

    async function openTemplates() {
        const result = await cl.exec("/bin/mkdir", ["-p", templatesFolder()])
        if (result.code !== 0) { failed(`make ${short(templatesFolder())}`, result); return undefined }
        return cl.executeCommand("system.open", { target: templatesFolder() })
    }

    // The text of a template that has something to fill in. grep takes a file with a zero byte for no text.
    async function fillable(path) {
        const { code } = await cl.exec("/usr/bin/grep", ["-qIF", "${", path])
        const text = code === 0 ? cl.host.fs.read(path) : null
        return text && !/[\0\ufffd]/.test(text) ? text : null
    }

    async function newFromTemplate({ template, folder, name: typed }, ctx) {
        const from = template.path ?? `${templatesFolder()}/${template}`
        if (!cl.host.fs.exists(from)) { cl.alert(`There is no template ${nameOf(from)} in ${short(parentOf(from))}`); return undefined }
        const given = typed.trim()
        const ending = /[^.](\.[^./\s]+)$/.exec(nameOf(from))?.[1] ?? ""
        return makeNew(folder, given && !hasEnding(given) ? given + ending : given, async (path) => {
            const text = cl.host.fs.isDirectory(from) ? null : await fillable(from)
            // A template that is a link is copied as what it leads to.
            if (text === null) return cl.exec("/bin/cp", ["-RLn", from, path])
            const filled = await fillWhole(cl, ctx, withoutForeign(text, cl.getContextKeys()), { what: "template", title: nameOf(from) })
            return filled === undefined ? undefined : write(path, filled.replaceAll(NOT_OURS, "${"), from)
        })
    }

    // The folder of Finder's front window, or the desktop.
    async function finderFolder() {
        const { code, stdout } = await cl.exec("/usr/bin/osascript", ["-e", 'tell application "Finder" to get POSIX path of (insertion location as alias)'])
        const path = code === 0 ? withoutSlash(stdout.trim()) : ""
        return path ? { kind: "folder", id: path, path, label: nameOf(path) } : undefined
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

    async function folderRows(query, ctx, signal) {
        const name = query.trim()
        if (isPath(name)) return pathRows(name, { order: cl.setting("folderOrder"), onlyFolders: true, signal })
        if (name.length < 2) return []
        const predicate = `kMDItemContentType == "public.folder" && ${namePredicate(name.split(/\s+/))}`
        const result = await cl.exec("/usr/bin/mdfind", ["-onlyin", cl.host.expand(cl.setting("searchRoot")), predicate], { signal })
        if (signal?.aborted || result.code !== 0) return []
        return nearestFirst(result.stdout.split("\n").filter(Boolean), name).slice(0, cl.setting("searchLimit")).map((path) => row(path, "folder"))
    }

    // What is in a folder, the one changed last first. One call of ls is quick with thousands of files, where
    // asking for the date of each is not. It marks a folder with a slash, also behind a link.
    async function listed(folder, signal) {
        // It ends with 1 for a link that leads nowhere, and still lists the others.
        const { stdout } = await cl.exec("/bin/ls", ["-1AtpL", folder], { signal })
        return signal?.aborted ? [] : stdout.split("\n").filter(Boolean).map((name) => ({ name: withoutSlash(name), kind: name.endsWith("/") ? "folder" : "file" }))
    }

    // A path typed as `/…` or `~/…`: what it names, then what is in its folder and starts the same.
    const isPath = (text) => /^(~?\/|~$)/.test(text)
    function pathRows(query, { order, onlyFolders = false, signal }) {
        if (!isPath(query.trim())) return []
        const { name, line } = parseLine(query)
        const typed = cl.host.expand(name === "~" ? "~/" : name)
        const folder = typed.slice(0, typed.lastIndexOf("/") + 1)
        const start = typed.slice(folder.length)
        const fits = (each) => each.toLowerCase().startsWith(start.toLowerCase()) && (start.startsWith(".") || !each.startsWith("."))
        const exactFirst = (a, b) => Number(b === start) - Number(a === start)
        const limit = cl.setting("searchLimit")
        if (order === "name" && !onlyFolders) {
            return cl.host.fs.list(folder).filter(fits).sort((a, b) => exactFirst(a, b) || a.localeCompare(b)).slice(0, limit).map((each) => rowAt(folder + each, line))
        }
        return listed(folder, signal).then((entries) => entries.filter((each) => fits(each.name) && (!onlyFolders || each.kind === "folder"))
            .sort((a, b) => exactFirst(a.name, b.name) || (order === "name" ? a.name.localeCompare(b.name) : 0))
            .slice(0, limit).map((each) => each.kind === "folder" ? row(folder + each.name, "folder") : rowAt(folder + each.name, line)))
    }

    function showNewest({ folder }) {
        const path = withoutSlash(folder.path ?? cl.host.expand(folder))
        return cl.executeCommand("quickOpen", { picker: "files.newest", query: path === "/" ? path : `${short(path)}/` })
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

    function openDocument() {
        const path = cl.host.openDocument()
        return path ? { kind: "file", id: path, path, label: nameOf(path), description: short(path) } : undefined
    }

    // In Finder only what is selected there, as its windows are no documents.
    const currentFile = async (ctx) => await cl.contextValue(ctx, "finderSelection") ?? cl.contextValue(ctx, "openDocument")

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

    const target = {
        kind: ["file", "folder", "project"], pick: "files", current: "finderSelection", preferCurrent: true,
        placeholder: "Search files by name",
    }
    const targets = { ...target, canPickMany: true }
    // For what leaves the file as it is. A command that moves or changes one never takes the open document unasked.
    const readTarget = { ...target, current: "currentFile" }
    const readTargets = { ...targets, current: "currentFile" }
    const inFolder = { kind: "folder", pick: "files", current: "finderFolder", preferCurrent: true, placeholder: "In which folder" }
    const SYMBOLS = { open: "doc", openInEditor: "chevron.left.forwardslash.chevron.right", openInTerminal: "terminal", revealInFinder: "folder", copyPath: "doc.on.doc", copy: "doc.on.clipboard", quickLook: "eye", rename: "pencil", compress: "doc.zipper" }
    const command = (id, title, run, takes = targets) => ({ id: `files.${id}`, title, category: "File", icon: { symbol: SYMBOLS[id] ?? "doc" }, args: { target: takes }, run: ({ target: items }) => run(items) })

    return {
        name: "files", displayName: "Files",
        description: "Lists recent files, downloads and screenshots. Finds files and folders by name with Spotlight. Opens them, also in Quick Look, editor or terminal, and copies, moves, renames or compresses them. Makes new folders and files, also from templates. Pastes the latest screenshot.",
        links: { Spotlight: "https://support.apple.com/guide/mac-help/mchlp1008/mac" },
        configuration: {
            recentDays: { type: "integer", minimum: 1, default: 7, description: "How many days back a file counts as recently used." },
            recentLimit: { type: "integer", minimum: 1, default: 25, description: "At most this many recent files before anything is typed, downloads and screenshots." },
            searchLimit: { type: "integer", minimum: 1, default: 200, description: "At most this many files found by typing." },
            searchRoot: { type: "string", default: "~", description: "The folder file search looks in." },
            folderOrder: { type: "string", default: "name", enum: ["name", "date"], enumDescriptions: ["By name.", "What was changed last comes first."], description: "The order of what is in a folder, when you type its path." },
            downloadsFolder: { type: "string", default: "~/Downloads", description: "The folder of your downloads. Spotlight must know it." },
            templatesFolder: { type: "string", default: "", description: "The folder of your templates for new files. Empty for templates in the launcher's own folder." },
            afterNew: { type: "string", default: "open", enum: ["open", "edit", "reveal"], enumDescriptions: ["Open it in its default app.", "Open it in your code editor.", "Show it in Finder."], description: "What happens with a new file." },
        },
        commands: [
            command("open", "Open", (items) => cl.executeCommand("system.open", { target: pathsOf(items) })),
            command("openInEditor", "Open in Editor", async (items) => {
                for (const item of items) for (const path of pathsOf(item)) await cl.executeCommand("editor.open", item.line ? { target: path, line: item.line } : { target: path })
            }, readTargets),
            // A terminal opens in one folder: the first, or the folder a file is in.
            {
                ...command("openInTerminal", "Open in Terminal", undefined), args: { target: readTarget },
                run: ({ target: item }) => cl.executeCommand("terminal.open", { target: item.kind === "file" ? parentOf(item.path) : item.path }),
            },
            command("revealInFinder", "Reveal in Finder", (items) => cl.executeCommand("system.reveal", { target: pathsOf(items) }), readTargets),
            command("copy", "Copy", (items) => { if (!cl.host.clipboard.writeFiles(pathsOf(items))) cl.alert(`Could not copy ${pathsOf(items).map(nameOf).join(", ")}`) }, readTargets),
            { ...command("quickLook", "Quick Look", showQuickLook, readTargets), keywords: ["preview", "show"] },
            {
                ...command("rename", "Rename…", undefined), run: rename,
                args: { target, name: { text: true, placeholder: "New name. Without an ending it keeps its own" } },
            },
            { ...command("compress", "Compress", compress), keywords: ["zip", "archive"] },
            {
                id: "files.showNewest", title: "Show Newest in Folder", category: "File", keywords: ["latest", "recent", "date", "sort"], icon: { symbol: "clock" },
                args: { folder: { ...inFolder, kind: ["folder", "project"], pick: "files.folders", placeholder: "Which folder" } },
                run: showNewest,
            },
            {
                id: "files.newFolder", title: "New Folder…", category: "File", keywords: ["directory", "make"], icon: { symbol: "folder.badge.plus" },
                args: { folder: inFolder, name: { text: true, placeholder: "Name of the folder" } },
                run: newFolder,
            },
            {
                id: "files.newFile", title: "New File…", category: "File", keywords: ["create", "make", "empty"], icon: { symbol: "doc.badge.plus" },
                args: { folder: inFolder, name: { text: true, placeholder: "Name with its ending, such as notes.txt" } },
                run: newFile,
            },
            {
                id: "files.newFileFromTemplate", title: "New File from Template…", category: "File", keywords: ["create", "make"], icon: { symbol: "doc.badge.plus" },
                args: {
                    template: { kind: "template", pick: "files.templates", placeholder: "Which template", empty: "No templates. \"Open Templates Folder\" shows where to put a file" },
                    folder: inFolder, name: { text: true, placeholder: "Name. Without an ending it gets that of the template" },
                },
                run: newFromTemplate,
            },
            { id: "files.openTemplates", title: "Open Templates Folder", category: "File", keywords: ["new"], icon: { symbol: "folder" }, run: openTemplates },
            command("copyPath", "Copy Path", (items) => cl.executeCommand("system.copy", { text: pathsOf(items).join("\n") }), readTargets),
            {
                id: "files.moveTo", title: "Move to…", category: "File", icon: { symbol: "folder.badge.plus" },
                args: { target: targets, folder: { kind: "folder", pick: "files", placeholder: "Type the name or path of a folder" } }, run: moveTo,
            },
            { id: "files.openLatestDownload", title: "Open Latest Download", category: "File", icon: { symbol: "arrow.down.circle" }, run: openLatestDownload },
            {
                id: "files.pasteLatestScreenshot", title: "Paste Latest Screenshot", category: "Screenshot", keywords: ["insert", "picture", "capture"], icon: { symbol: "photo" },
                run: pasteLatestScreenshot,
            },
        ],
        sources: {
            "files.recent": { mode: "list", kinds: ["file"], pickers: ["files"], rows: recentRows },
            "files.downloads": { mode: "list", kinds: ["file", "folder"], pickers: ["files.downloads"], rows: async (query, ctx, signal) => (await downloads(signal)).map((path) => row(path, kindOf(path))) },
            "files.screenshots": { mode: "list", kinds: ["file"], pickers: ["files.screenshots"], rows: screenshotRows },
            "files.templates": { mode: "list", kinds: ["template"], pickers: ["new"], rows: templateRows },
            "files.path": { mode: "search", kinds: ["file", "folder"], pickers: ["files", "root"], rows: (query, ctx, signal) => pathRows(query, { order: cl.setting("folderOrder"), signal }) },
            "files.newest": { mode: "search", kinds: ["file", "folder"], pickers: ["files.newest"], rows: (query, ctx, signal) => pathRows(query, { order: "date", signal }) },
            "files.folders": { mode: "search", kinds: ["folder"], pickers: ["files.folders"], rows: folderRows },
            "files.search": { mode: "search", kinds: ["file", "folder"], pickers: ["files"], rows: searchRows },
        },
        previews: { file: preview, folder: preview, project: preview },
        pickers: [
            { name: "files", description: "Files you used lately, and any file by its name once you type.", title: "Files", prefix: "files ", placeholder: "Search files by name", empty: "No files" },
            { name: "files.folders", description: "Any folder by its name, and no files.", title: "Folders", prefix: "folders ", placeholder: "Search folders by name", empty: "No folders" },
            { name: "files.newest", description: "What is in a folder, the one changed last first. Show Newest in Folder opens it.", title: "Newest in Folder", placeholder: "Path of a folder", empty: "Nothing in this folder" },
            { name: "files.downloads", description: "What came into your Downloads folder, the latest first.", title: "Downloads", prefix: "downloads ", placeholder: "The latest downloads", empty: "No downloads", order: "given" },
            { name: "files.screenshots", description: "The screenshots in the folder where macOS saves them, the latest first.", title: "Screenshots", prefix: "screenshots ", presenter: "grid", placeholder: "The latest screenshots", empty: "No screenshots", order: "given" },
        ],
        keybindings: [{ key: "cmd+p", command: "quickOpen", args: { query: "files " } }],
        context: {
            // What is selected in Finder, or its front folder; only while Finder is in front.
            finderSelection: { when: "frontmostAppID == 'com.apple.finder'", get: finderSelection },
            // The file in the window in front. Finder's windows give their folder.
            openDocument: { when: "frontmostAppID != 'com.apple.finder'", get: openDocument },
            currentFile,
            finderFolder: { when: "frontmostAppID == 'com.apple.finder'", get: finderFolder },
        },
    }
}

module.exports = Object.assign(plugin, { namePredicate, searchArgs, nearestFirst, parseRecent, parseLine, withoutForeign })
