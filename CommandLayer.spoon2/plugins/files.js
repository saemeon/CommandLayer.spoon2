/**
 * `cmd+p` finds files by name. `notes.md:12` opens the file in your editor at line 12. A path that starts with `/` or `~/` shows what is in that folder, in the first list too. `tab` completes the path.
 *
 * ```launcher
 * # Files are found by name
 * type files
 * press return
 * type report
 * press down
 * ```
 *
 * These keys are those of Finder:
 *
 * | Key | On a row |
 * |---|---|
 * | `cmd+down` | Lists what is in the folder |
 * | `cmd+up` | Goes one folder up. On a file that you found by its name, lists the folder that it is in |
 * | `cmd+y` | `Quick Look` |
 *
 * They work in every list with files or folders, such as Recent. What is in the folder is then shown in **Files**.
 *
 * Files and folders that you opened with the launcher come first among those found, in the order of `ranking.usage`: by default, the one you used last. The others follow in Spotlight's order. `"files.usedFirst": false` switches this off.
 *
 * For this, the launcher keeps the path of what you pick in `state.json`, as it does for every row. The file stays on your Mac and has the last 3000 uses at most. `Reset Ranking`, with `cmd+k` on a file, forgets it, and `Run without History` does not keep it. Files that you open in Finder or another app do not count.
 *
 * **Folders** finds folders only, by name or by a path. A folder with exactly the name that you typed comes first. Of the others, those near your home folder come first.
 *
 * `Show Newest in Folder` lists what is in a folder by date: what was changed last comes first. It takes the folder in front in Finder, and it is under `cmd+k` on any folder. To see every typed path in this order, set `"files.folderOrder": "date"`.
 *
 * ```launcher
 * # Two files are selected, for one command on both
 * type files
 * press return
 * type report
 * press cmd+shift+s
 * press return
 * press down
 * press return
 * press cmd+k
 * ```
 *
 * These work on the files selected in Finder, and with `cmd+k` on any file:
 * - `Quick Look` shows a file without opening it.
 * - `Rename…` takes the new name. A name without an ending keeps the old ending. It never replaces another file.
 * - `Compress` makes a zip file beside the files. Several files become `Archive.zip`, and have to be in the same folder.
 *
 * ## New files and folders
 *
 * **New** lists all that makes something new: a file, a folder, a note, a task, a reminder, a browser tab, and what your other plugins have. `new folder` finds one from the first list too.
 *
 * - `New Folder…` makes a folder where Finder's front window is, or in a folder that you pick, and shows it.
 * - `New File…` makes an empty file there and opens it. The ending that you type decides its kind: `notes.txt`, `page.html`. A file without an ending opens as text. An empty file is no Word or Pages document: use a template for those.
 * - `New File from Template…` copies a file that you prepared, such as a letter. Each template is also a row of **New**. If you type no ending, the file gets that of the template.
 *
 * None of them replaces a file that is there.
 *
 * For your first template, run `Open Templates Folder` and put a file into the folder that opens. Any kind of file works. In a text, [placeholders](#settings-for-new-files) such as `${date}` and `${input:Name of the client}` are filled in. A Word document is copied as it is.
 *
 * ## Downloads
 *
 * **Downloads** lists what came into your Downloads folder, the latest first, 25 at most (`files.recentLimit`). `Open Latest Download` opens the first of them. With `cmd+k` on any file, `Copy` puts the file itself on the clipboard, and `Move to…` moves it into a folder that you pick.
 *
 * ## Settings for new files
 *
 * Each file in `templates/`, in [the launcher's folder](../configure/settings.md#files), is a template. So is a document that macOS keeps as a folder. This takes the templates from another folder, and opens a new file in your code editor:
 *
 * ```json
 * "files.templatesFolder": "~/Documents/Templates",
 * "files.afterNew": "edit"
 * ```
 *
 * - `files.afterNew` says what happens with a new file, also an empty one: `open` (default) opens it in its default app, `edit` in your code editor, and `reveal` shows it in Finder.
 * - In a text, the [placeholders](../configure/entries.md#placeholders) are filled in. One that the launcher does not know stays, such as `${HOME}` in a script. One that it knows is always filled in, such as `${url}`. If it has no value, such as `${selectedText}` with nothing selected, a message says so and no file is made.
 * - A key can make a file from one template: `"command": "files.newFileFromTemplate", "args": { "template": "Letter.docx" }`. It asks for the rest.
 *
 * ## When macOS guards a folder
 *
 * macOS guards some folders, such as Downloads, Documents and Desktop, and gives each app its own permission. Without it, a list says that macOS does not let Hammerspoon read the folder. Pick that row to open **Files & Folders** in System Settings. Switch the folder on under Hammerspoon 2, then quit Hammerspoon 2 and open it again.
 *
 * ## Changelog
 *
 * - 0.4.2 (2027-01-02): Quick Look opens in front of the other windows, and not behind them.
 * - 0.4.1 (2027-01-02): Two archives that are made at the same time get a name each. The disk itself has a name in a list, and your home folder is `~`.
 * - 0.4.0 (2027-01-02): `cmd+down` goes into a folder, `cmd+up` out of it, and `cmd+y` is Quick Look. An empty folder says so.
 * - 0.3.0 (2027-01-02): Files that you opened with the launcher come first in the search.
 * - 0.2.5 (2027-01-02): `cmd+return` shows a file, a folder or a project in Finder.
 * - 0.2.4 (2027-01-02): Also takes rows of other plugins that count as a folder.
 * - 0.2.3 (2027-01-02): Copying says "Copied".
 * - 0.2.2 (2027-01-02): When Spotlight cannot search, a row says why.
 * - 0.2.1 (2027-01-02): Rename replaces no other file whose name differs in its capitals only.
 * - 0.2.0 (2027-01-02): `tab` completes a path.
 * - 0.1.2 (2027-01-02): The row for a folder that macOS guards runs `system.allowAccess`.
 * - 0.1.1 (2027-01-02): A folder that macOS does not let Hammerspoon read says so and opens the setting. It looked empty before.
 *
 * ## For keys and plugins of your own
 *
 * - Kinds of rows: `file`, `folder` (with `path`; `paths` when several), `template`.
 * - Context keys: `finderSelection`, `finderFolder` (Finder's front window), `openDocument` (the file in the window in front, not in Finder), `currentFile` (the first of `finderSelection` and `openDocument`, for a command that leaves the file as it is).
 * - With `{ target }`, a file or a folder: `files.open`, `files.quickLook`, `files.revealInFinder`, `files.copy`, `files.copyPath`, `files.compress`, `files.goIntoFolder`, `files.goUp`.
 * - `files.rename` with `{ target, name }`, `files.moveTo` with `{ target, folder }`, `files.newFolder` and `files.newFile` with `{ folder, name }`.
 * - `files.newFileFromTemplate` with `{ template, folder, name }`, where `template` is an item or the name of a file in the folder of templates.
 * - `files.showNewest` with `{ folder }` opens the list `files.newest`. `files.openTemplates` and `files.openLatestDownload` take nothing.
 */

// Recent files and file search through Spotlight, and what can be done with a file, a
// folder or a project.

"use strict"

const { fillWhole } = require("../lib/fill.js")
const { nameOf, parentOf, pathsOf, shortPath, withoutSlash } = require("../lib/paths.js")
const { parseRecent } = require("../lib/spotlight.js")
const { failedRow, firstLine } = require("../lib/failed.js")
const { withFreePath } = require("../lib/freepath.js")

const IS_FILE = "viewItem == 'file' || viewItem == 'folder' || viewItem == 'project'"

// The folders that macOS has a switch for, by app. What else it guards needs Full Disk Access.
const ASKED_FOR = ["~/Desktop", "~/Documents", "~/Downloads", "~/Library/Mobile Documents", "~/Library/CloudStorage", "/Volumes"]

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
        const own = nameOf(path).toLowerCase()
        return { path, fit: own === wanted ? 0 : own.startsWith(wanted) ? 1 : 2, depth: path.split("/").length }
    }).sort((a, b) => a.fit - b.fit || a.depth - b.depth).map(({ path }) => path)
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

// What macOS draws as a picture; a PDF as its first page.
const PICTURE = /\.(png|jpe?g|gif|heic|webp|tiff?|bmp|icns|svg|pdf)$/i
const PREVIEW_BYTES = 8000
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

    const short = (path) => shortPath(path, cl.host.home)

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

    /**
     * A row for a folder that macOS does not let Hammerspoon read, as it looks like an empty one: the
     * launcher asks for it when a folder gave nothing. For any other folder there is none.
     * @param {string} folder
     * @param {AbortSignal} [signal]
     */
    async function refusedRows(folder, signal) {
        if (!cl.host.fs.isDirectory(folder)) return []
        const { stderr } = await cl.exec("/bin/ls", ["-1", folder], { signal, env: { LC_ALL: "C" } })
        // A folder of another user says "Permission denied": no setting of macOS changes that.
        if (signal?.aborted || !/Operation not permitted/.test(stderr)) return []
        const id = ASKED_FOR.some((each) => `${folder}/`.startsWith(`${cl.host.expand(each)}/`)) ? "filesAndFolders" : "fullDiskAccess"
        return [{
            key: "files:refused", label: `macOS does not let Hammerspoon read ${nameOf(folder)}`, icon: { symbol: "lock" }, alwaysShow: true,
            description: id === "filesAndFolders" ? "Open Files & Folders in System Settings. Allow it there, then restart Hammerspoon 2" : "It needs Full Disk Access, which opens far more than this folder. Open it in System Settings",
            command: "system.allowAccess", args: { id },
        }]
    }

    // By the date a file came into the folder: its own dates can be those of the server or an archive.
    const downloadsFolder = () => withoutSlash(cl.host.expand(cl.setting("downloadsFolder")))
    async function downloads(signal) {
        const folder = downloadsFolder()
        const { code, stdout, stderr } = await cl.exec("/usr/bin/mdfind", ["-onlyin", folder, "-attr", "kMDItemDateAdded", `kMDItemDateAdded >= $time.today(-${DOWNLOADED_DAYS})`], { signal })
        if (signal?.aborted) return []
        if (code !== 0) { cl.log("error", `mdfind: ${stderr}`); return [] }
        return parseRecent(stdout, "kMDItemDateAdded").filter((path) => parentOf(path) === folder && !UNFINISHED.test(path)).slice(0, cl.setting("recentLimit"))
    }

    async function downloadRows(query, ctx, signal) {
        const paths = await downloads(signal)
        return paths.length || signal?.aborted ? paths.map((path) => row(path, kindOf(path))) : refusedRows(downloadsFolder(), signal)
    }

    const kindOf = (path) => cl.host.fs.isDirectory(path) ? "folder" : "file"

    async function openLatestDownload() {
        const [path] = await downloads()
        if (!path) { cl.alert((await refusedRows(downloadsFolder()))[0]?.label ?? "No download found"); return undefined }
        return cl.executeCommand("system.open", { target: [path] })
    }

    async function moveTo({ target: items, folder }) {
        const into = withoutSlash(folder.path)
        for (const path of pathsOf(items).map(withoutSlash)) {
            const to = `${into}/${nameOf(path)}`
            if (cl.host.fs.exists(to)) { cl.alert(`${nameOf(into)} has ${nameOf(path)} already`); return }
            const { code, stderr } = await cl.exec("/bin/mv", ["-n", path, `${into}/`])
            if (code !== 0) { cl.alert(`Could not move ${nameOf(path)}: ${firstLine(stderr)}`); return }
        }
        cl.alert(`Moved to ${short(into)}`)
    }

    /** @type {AbortController | null} The panel of Quick Look on the screen */
    let quickLook = null
    // macOS's own panel. The program ends when the person closes it, so nothing waits for it.
    // It opens behind the window in front, so it is brought forward as soon as it runs.
    function showQuickLook(items) {
        quickLook?.abort()
        const mine = quickLook = new AbortController()
        cl.exec("/usr/bin/qlmanage", ["-p", ...pathsOf(items)], { signal: mine.signal }).then(() => { if (quickLook === mine) quickLook = null })
        const bring = (tries) => cl.host.after(0.1, () => {
            if (quickLook === mine && !cl.host.applications.bringToFront("qlmanage") && tries > 1) bring(tries - 1)
        })
        bring(50)
    }

    /** What is wrong with a name in this folder; nothing when it can be used. */
    const mistakeInName = (name, folder) => !name || /^\.{1,2}$/.test(name) || name.includes("/") ? `"${name}" is no name for a file` : cl.host.fs.exists(`${folder}/${name}`) ? `${nameOf(folder)} has ${name} already` : undefined
    const failed = (what, { stderr }) => { cl.alert(`Could not ${what}: ${firstLine(stderr)}`) }

    async function rename({ target: item, name: typed }) {
        if (item.paths?.length > 1) { cl.alert("Rename takes one file at a time"); return }
        const path = withoutSlash(item.path)
        const [folder, old] = [parentOf(path), nameOf(path)]
        const extension = cl.host.fs.isDirectory(path) ? "" : /[^.](\.[^./\s]+)$/.exec(old)?.[1] ?? ""
        const given = typed.trim()
        const name = extension && /[^.]/.test(given) && !/\.[^./\s]+$/.test(given) ? given + extension : given
        // macOS finds a file under its name in other capital letters too, and may still rename it so.
        // A disk that tells capitals apart can have both, and then the other one is not this file.
        const isThere = cl.host.fs.list(folder).some((each) => each.normalize("NFC") === name.normalize("NFC"))
        const isSame = name !== old && !isThere && name.toLowerCase() === old.toLowerCase()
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
        return withFreePath(cl, start, ".zip", async (to) => {
            const result = await cl.exec("/usr/bin/zip", ["-q", "-r", "-y", to, ...paths.map((path) => `./${nameOf(path)}`), "-x", "*.DS_Store"], { cwd: folder })
            if (result.code !== 0) { failed("compress", { stderr: result.stderr || result.stdout }); return result }
            cl.alert(`Made ${nameOf(to)}`)
            return { kind: "file", id: to, path: to, label: nameOf(to) }
        })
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

    // Spotlight finds more than is shown, so what was used is taken out of all of it.
    async function usedFirst(paths) {
        if (!cl.setting("usedFirst") || !cl.getCommands().some(({ id }) => id === "ranking.getUsed")) return paths
        const found = new Set(paths)
        const used = await cl.executeCommand("ranking.getUsed", { kinds: ["file", "folder"] }) ?? []
        return [...new Set([...used.filter((path) => found.has(path)), ...paths])]
    }

    async function searchRows(query, ctx, signal) {
        const { name, line } = parseLine(query)
        if (name.length < 2 || isPath(name)) return []
        const args = searchArgs(name, cl.host.expand(cl.setting("searchRoot")))
        const result = await cl.exec("/usr/bin/mdfind", args, { signal })
        if (signal?.aborted) return []
        if (result.code !== 0) return [failedRow("The files could not be searched", result)]
        return (await usedFirst(result.stdout.split("\n").filter(Boolean))).slice(0, cl.setting("searchLimit"))
            .map((path) => rowAt(path, line))
    }

    async function folderRows(query, ctx, signal) {
        const name = query.trim()
        if (isPath(name)) return pathRows(name, { order: cl.setting("folderOrder"), onlyFolders: true, signal })
        if (name.length < 2) return []
        const predicate = `kMDItemContentType == "public.folder" && ${namePredicate(name.split(/\s+/))}`
        const result = await cl.exec("/usr/bin/mdfind", ["-onlyin", cl.host.expand(cl.setting("searchRoot")), predicate], { signal })
        if (signal?.aborted) return []
        if (result.code !== 0) return [failedRow("The folders could not be searched", result)]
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
        // The path as it was typed, so that ~ stays. A folder ends in a slash, as what is in it comes next.
        // `inFolder` says that a row stands for a place in this folder, for the way up.
        const completed = (found) => ({ ...withCompletion(found), inFolder: withoutSlash(folder) })
        const withCompletion = (found) => start ? { ...found, completion: `${name.slice(0, name.length - start.length)}${nameOf(found.path)}${found.kind === "folder" ? "/" : ""}` } : found
        const limit = cl.setting("searchLimit")
        // An empty folder is a row too, so that the keys work from there.
        const orEmpty = (rows) => rows.length || start || !cl.host.fs.isDirectory(withoutSlash(folder)) ? rows : [completed({ ...row(withoutSlash(folder), "folder"), description: "Nothing in this folder" })]
        if (order === "name" && !onlyFolders) {
            const names = cl.host.fs.list(folder)
            if (!names.length) return refusedRows(withoutSlash(folder), signal).then(orEmpty)
            return orEmpty(names.filter(fits).sort((a, b) => exactFirst(a, b) || a.localeCompare(b)).slice(0, limit).map((each) => completed(rowAt(folder + each, line))))
        }
        return listed(folder, signal).then((entries) => !entries.length && !signal?.aborted ? refusedRows(withoutSlash(folder), signal).then(orEmpty) : orEmpty(entries.filter((each) => fits(each.name) && (!onlyFolders || each.kind === "folder"))
            .sort((a, b) => exactFirst(a.name, b.name) || (order === "name" ? a.name.localeCompare(b.name) : 0))
            .slice(0, limit).map((each) => completed(each.kind === "folder" ? row(folder + each.name, "folder") : rowAt(folder + each.name, line)))))
    }

    const showFolder = (path, picker = "files") => cl.executeCommand("quickOpen", { picker, query: path === "/" ? path : short(`${path}/`) })

    function showNewest({ folder }) {
        return showFolder(withoutSlash(folder.path ?? cl.host.expand(folder)), "files.newest")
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
        kind: ["file", "folder"], pick: "files", current: "finderSelection", preferCurrent: true,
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
        name: "files", displayName: "Files", version: "0.4.2",
        description: "Finds files and folders by name with Spotlight, and lists recent files and downloads. Opens, copies, moves, renames or compresses one. Makes new folders and files, also from templates.",
        categories: ["Files and Folders"],
        permissions: { Automation: "of Finder, for the files selected there" },
        links: { Spotlight: "https://support.apple.com/guide/mac-help/mchlp1008/mac" },
        configuration: {
            recentDays: { type: "integer", minimum: 1, default: 7, description: "How many days back a file counts as recently used." },
            recentLimit: { type: "integer", minimum: 1, default: 25, description: "How many recent files and downloads are listed before you type." },
            searchLimit: { type: "integer", minimum: 1, default: 200, description: "At most this many files found by typing." },
            usedFirst: { type: "boolean", default: true, description: "Files and folders that you opened with the launcher come first among those found by name." },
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
            command("copy", "Copy", (items) => cl.executeCommand("system.copy", { paths: pathsOf(items) }), readTargets),
            { ...command("quickLook", "Quick Look", showQuickLook, readTargets), keywords: ["preview", "show"] },
            {
                ...command("rename", "Rename…", undefined), run: rename,
                args: { target, name: { text: true, placeholder: "New name. Without an ending it keeps its own" } },
            },
            { ...command("compress", "Compress", compress), keywords: ["zip", "archive"] },
            {
                id: "files.showNewest", title: "Show Newest in Folder", category: "File", keywords: ["latest", "recent", "date", "sort"], icon: { symbol: "clock" },
                args: { folder: { ...inFolder, pick: "files.folders", placeholder: "Which folder" } },
                run: showNewest,
            },
            {
                id: "files.goIntoFolder", title: "Go into Folder", category: "File", icon: { symbol: "arrow.down" }, palette: false,
                args: { target: { kind: ["folder", "project"], pick: "files.folders", placeholder: "Which folder" } }, run: ({ target: item }) => showFolder(withoutSlash(item.path)),
            },
            {
                id: "files.goUp", title: "Go to Enclosing Folder", category: "File", icon: { symbol: "arrow.up" }, palette: false,
                args: { target: { kind: ["file", "folder", "project"], pick: "files", placeholder: "The folder of what" } }, run: ({ target: item }) => showFolder(parentOf(item.inFolder ?? item.path)),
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
        ],
        sources: {
            "files.recent": { mode: "list", kinds: ["file"], pickers: ["files"], rows: recentRows },
            "files.downloads": { mode: "list", kinds: ["file", "folder"], pickers: ["files.downloads"], rows: downloadRows },
            "files.templates": { mode: "list", kinds: ["template"], pickers: ["new"], rows: templateRows },
            "files.path": { mode: "search", kinds: ["file", "folder"], pickers: ["files", "root"], rows: (query, ctx, signal) => pathRows(query, { order: cl.setting("folderOrder"), signal }) },
            "files.newest": { mode: "search", kinds: ["file", "folder"], pickers: ["files.newest"], rows: (query, ctx, signal) => pathRows(query, { order: "date", signal }) },
            "files.folders": { mode: "search", kinds: ["folder"], pickers: ["files.folders"], rows: folderRows },
            "files.search": { mode: "search", kinds: ["file", "folder"], pickers: ["files"], rows: searchRows },
        },
        previews: { file: preview, folder: preview, project: preview },
        pickers: [
            { name: "files", description: "Files you used lately, and any file by its name once you type.", title: "Files", placeholder: "Search files by name", empty: "No files" },
            { name: "files.folders", description: "Any folder by its name, and no files.", title: "Folders", placeholder: "Search folders by name", empty: "No folders" },
            { name: "files.newest", palette: false, description: "What is in a folder, the one changed last first. Show Newest in Folder opens it.", title: "Newest in Folder", placeholder: "Path of a folder", empty: "Nothing in this folder" },
            { name: "files.downloads", description: "What came into your Downloads folder, the latest first.", title: "Downloads", placeholder: "The latest downloads", empty: "No downloads", order: "given" },
        ],
        keybindings: [
            { key: "cmd+p", command: "quickOpen", args: { picker: "files", query: "" } },
            { key: "cmd+enter", command: "files.revealInFinder", when: "viewItem == 'file' || viewItem == 'folder' || viewItem == 'project'" },
            { key: "cmd+down", command: "files.goIntoFolder", when: "viewItem == 'folder' || viewItem == 'project'" },
            { key: "cmd+up", command: "files.goUp", when: IS_FILE },
            { key: "cmd+y", command: "files.quickLook", when: IS_FILE },
        ],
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

module.exports = Object.assign(plugin, { namePredicate, searchArgs, nearestFirst, parseLine, withoutForeign })
