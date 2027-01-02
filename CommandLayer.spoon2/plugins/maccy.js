/**
 * **Clipboard** lists what the app [Maccy](https://maccy.app) keeps of your clipboard: texts, links, files and pictures, the latest first. Pinned copies say so. Type words of a text to find it. The words of a picture are found too, if Maccy recognised them.
 *
 * ```launcher
 * # The latest copies, and one found by a word
 * type clipboard
 * press return
 * type report
 * ```
 *
 * - `return` pastes the copy into the app in front, a text with its formatting. The copy is then on the clipboard.
 * - `cmd+k` has `Copy`, and what fits a link, a file or a text, such as `Open in Browser` or `Translate`. A text of more than 10,000 characters has only Paste and Copy.
 * - `Clipboard History` opens Maccy's own window, where you pin and delete copies.
 *
 * It lists the 200 latest copies and all pinned ones. `maccy.limit` changes the number. The first 2,000 characters of a text are searched.
 *
 * **What is private.** Maccy does the keeping, and the launcher only reads. It writes nothing to Maccy's history and remembers nothing of it: not what you picked, not what you typed to find it. Only if you close it without a pick, your text is there again for 90 seconds, as in every list. What Maccy is told to ignore is not in its history, so it is not in this list either. Maccy leaves out what password managers mark as private. A password that you copied from elsewhere is in both, until you delete it in Maccy.
 *
 * The copies are not in the first list. `maccy.showInFirstList` puts the ones that match there, once you typed three letters. An old password can then appear while you look for something else.
 *
 * **The permission.** Maccy's history is in a folder that macOS protects. macOS can ask whether Hammerspoon 2 may access data from other apps. Without your yes the list offers Maccy's own window, which needs no permission. When macOS does not ask, only Full Disk Access is known to allow it, and that gives Hammerspoon far more than this list needs.
 *
 * ## Changelog
 *
 * - 0.1.4 (2027-01-02): Copying says "Copied".
 * - 0.1.3 (2027-01-02): When macOS does not allow it, the list offers Maccy's own window and the page Full Disk Access.
 * - 0.1.2 (2027-01-02): When macOS does not allow it, the row in the list restarts Hammerspoon 2, so that macOS asks again.
 * - 0.1.1 (2027-01-02): When macOS does not allow it, the row in the list opens System Settings.
 *
 * ## For keys and plugins of your own
 *
 * - Kinds of rows: `maccyCopy`; its `text`, `url`, `file` and `folder` rows have the copy's number in `maccyCopy`.
 * - Context keys: `maccyInstalled`.
 * - `maccy.open`; the list **Clipboard**, read from Maccy's database. Its sources are searches, so `cl.getRows` and questions do not reach them, and its rows leave nothing behind (see [Row](../write/reference.md#row)).
 */

// Maccy's clipboard history: as rows here, read from Maccy's database, and in Maccy's own window.
// Maccy watches the clipboard and keeps what was copied. Nothing is written to its data.

"use strict"

const { refusedRow } = require("../lib/access.js")

const MACCY = "/Applications/Maccy.app"
const STORE = "~/Library/Containers/org.p0deje.Maccy/Data/Library/Application Support/Maccy/Storage.sqlite"

const TEXT = "public.utf8-plain-text"
const FORMATTED = ["public.html", "public.rtf"]
const FILE = "public.file-url"
const PICTURES = ["public.png", "public.tiff", "public.jpeg", "public.heic"]

// How much of a text is read into its row, and how much of it is searched. A longer text is pasted
// whole all the same: a pick reads the copy itself.
const TEXT_LENGTH = 10_000
const SEARCHED = 2_000
const LABEL_LENGTH = 120
// In the first list only once so much is typed, and only so many.
const FIRST_LIST = { typed: 3, rows: 5 }
// The seconds from 1970 to 2001, where Core Data begins to count.
const CORE_DATA_EPOCH = 978_307_200

// A pick through it reaches no ranker, no list of typed texts and no plugin that keeps picks.
const WITHOUT_HISTORY = "quickOpen.acceptWithoutHistory"

// Runs the query $3 on the database $1, whose address is $2. Exit code 3: there is none.
// While Maccy runs, its latest copies are in the file `-wal`. `readonly_shm` reads them without a
// write to the files beside the database, which `mode=ro` alone does. Without that file nobody has the
// database open, and `immutable` keeps sqlite3 from making one.
const READ = `why=$(LC_ALL=C /usr/bin/stat "$1" 2>&1 >/dev/null) || { case "$why" in *"No such file"*) exit 3;; esac; echo "$why" >&2; exit 1; }
if [ -e "$1-wal" ]; then how="mode=ro&readonly_shm=1"; else how="immutable=1"; fi
exec /usr/bin/sqlite3 -readonly -json -cmd ".timeout 1000" "file:$2?$how" "$3"`

const contentOf = (what, types) => `(select ${what} from ZHISTORYITEMCONTENT c where c.ZITEM = i.Z_PK and c.ZTYPE in (${types.map((type) => `'${type}'`).join()}) limit 1)`

// The pinned copies, however old, and the latest.
const listQuery = (limit) => `select i.Z_PK as id, substr(coalesce(i.ZTITLE, ''), 1, 1000) as title, i.ZPIN is not null as pinned, i.ZLASTCOPIEDAT as copied,
${contentOf(`substr(cast(c.ZVALUE as text), 1, ${TEXT_LENGTH + 1})`, [TEXT])} as text,
${contentOf("length(c.ZVALUE)", PICTURES)} as picture,
(select json_group_array(cast(c.ZVALUE as text)) from ZHISTORYITEMCONTENT c where c.ZITEM = i.Z_PK and c.ZTYPE = '${FILE}' and c.ZVALUE is not null) as files
from ZHISTORYITEM i where i.ZPIN is not null or i.Z_PK in (select Z_PK from ZHISTORYITEM order by ZLASTCOPIEDAT desc limit ${limit}) order by i.ZLASTCOPIEDAT desc`
const formsQuery = (id) => `select ZTYPE as type, cast(ZVALUE as text) as value from ZHISTORYITEMCONTENT where ZITEM = ${id} and ZTYPE in (${[TEXT, ...FORMATTED].map((type) => `'${type}'`).join()})`
const pictureQuery = (id) => `select ZTYPE as type, base64(ZVALUE) as value from ZHISTORYITEMCONTENT where ZITEM = ${id} and ZTYPE in (${PICTURES.map((type) => `'${type}'`).join()}) limit 1`

const INSTALL = "brew install --cask maccy"
const WRONG = {
    none: ["Maccy has no history yet", "Open Maccy and copy something"],
    refused: ["macOS does not let Hammerspoon 2 read Maccy's history", "It needs Full Disk Access, which opens far more than this. Open it in System Settings"],
    unknown: ["This version of Maccy keeps its history in another form", "Use Clipboard History, which opens Maccy's own window"],
    failed: ["Maccy's history could not be read", "Use Clipboard History, which opens Maccy's own window"],
    missing: ["Maccy is not installed", INSTALL],
}

// What sqlite3 says is not shown or logged, but for which of the cases it is.
function whatWentWrong({ code, stderr }) {
    if (code === 3) return "none"
    if (/no such (table|column)/.test(stderr)) return "unknown"
    return /not permitted|permission denied|authorization denied|unable to open/i.test(stderr) ? "refused" : "failed"
}

/**
 * Reads what sqlite3 printed as JSON; it prints nothing for no rows.
 * @param {string} stdout
 * @returns {any[] | null} Null when it is not JSON. The error is dropped, since its message quotes the text
 */
function parse(stdout) {
    if (stdout.trim() === "") return []
    try {
        return JSON.parse(stdout)
    } catch {
        return null
    }
}

const plain = (text) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()

function short(text) {
    const line = text.slice(0, LABEL_LENGTH * 4).trim().replace(/\s+/g, " ")
    return line.length > LABEL_LENGTH ? `${line.slice(0, LABEL_LENGTH)}…` : line
}

function pathOf(address) {
    try {
        return decodeURIComponent(address.replace(/^file:\/\/[^/]*/, "")).replace(/(.)\/$/, "$1")
    } catch {
        return null
    }
}

/**
 * The paths of the files of a copy. Finder can name a file by its number, as `/.file/id=…`. Maccy looked that
 * up when it was copied, and has the addresses in its title, one a line.
 * @param {string[]} addresses
 * @param {string} title
 * @returns {string[] | null} Null when it is not known which files they are
 */
function pathsOf(addresses, title) {
    const paths = addresses.map(pathOf)
    const isPath = (path) => path?.startsWith("/") && !path.startsWith("/.file/")
    if (paths.every(isPath)) return paths
    // The title has its addresses decoded already.
    const named = title.split(/\n|⏎/).map((line) => line.replace(/^file:\/\/[^/]*/, "").replace(/(.)\/$/, "$1"))
    return title.length < 1000 && named.length === paths.length && named.every(isPath) ? named : null
}

const isLink = (text) => text.length <= 2048 && /^https?:\/\/[^\s/]+\S*$/i.test(text.trim())

function sizeOf(bytes) {
    return bytes < 1_000_000 ? `${Math.max(1, Math.round(bytes / 1000))} KB` : `${(bytes / 1_000_000).toFixed(1)} MB`
}

function plugin(cl) {
    const installed = () => cl.host.fs.exists(MACCY)

    // For one opening of the launcher only, and gone with it.
    /** @type {WeakMap<object, { rows: any[], wrong?: string } | Promise<{ rows: any[], wrong?: string }>>} */
    const read = new WeakMap()
    // One at a time: while macOS asks for the permission, sqlite3 waits for the answer.
    let reading = null

    async function query(sql) {
        const file = cl.host.expand(STORE)
        const address = file.split("/").map(encodeURIComponent).join("/")
        const result = await cl.exec("/bin/sh", ["-c", READ, "sh", file, address, sql])
        if (result.code !== 0) return { wrong: whatWentWrong(result) }
        const found = parse(result.stdout)
        return found ? { found } : { wrong: "failed" }
    }

    function whenOf(copied, now) {
        const at = new Date((copied + CORE_DATA_EPOCH) * 1000)
        return at.toDateString() === new Date(now).toDateString()
            ? at.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })
            : at.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })
    }

    // The kind decides which other commands the row has. `maccyCopy` is the copy's number for the commands here.
    /** @returns {any} */
    function itemOf({ id, title, text, picture, files }) {
        const addresses = JSON.parse(files)
        const own = { kind: "maccyCopy", id: `maccy:${id}`, maccyCopy: id }
        if (addresses.length && !text?.trim()) {
            const paths = pathsOf(addresses, title)
            if (!paths) return { ...own, label: "File", what: "File", icon: { symbol: "doc" }, files: [] }
            const names = paths.map((path) => path.split("/").pop() || path)
            return {
                ...own, kind: cl.host.fs.isDirectory(paths[0]) ? "folder" : "file", path: paths[0], ...(paths.length > 1 ? { paths } : {}), files: paths,
                label: short(names.join(", ")), what: paths.length > 1 ? `${paths.length} files` : short(paths[0].split("/").slice(0, -1).join("/") || "/"), icon: { file: paths[0] },
            }
        }
        if (text?.trim()) {
            if (isLink(text)) return { ...own, kind: "url", url: text.trim(), label: short(text), what: "Link", icon: { symbol: "link" } }
            const isWhole = text.length <= TEXT_LENGTH
            return { ...own, ...(isWhole ? { kind: "text", text } : {}), label: short(text), what: isWhole ? "Text" : "Long text", icon: { symbol: "text.quote" } }
        }
        // Maccy's title of a picture is the text that it recognised in it.
        if (picture) return { ...own, label: short(title) || "Picture", what: `Picture, ${sizeOf(picture)}`, icon: { symbol: "photo" } }
        return { ...own, label: short(title) || "Something else", what: "Text", icon: { symbol: "text.quote" } }
    }

    function rowOf(entry, now) {
        const { what, files, ...item } = itemOf(entry)
        // Without a text: what is run must not say what was copied.
        const args = { copy: files ? { id: entry.id, files } : { id: entry.id, isPicture: Boolean(entry.picture) && !entry.text?.trim() } }
        const run = (command) => ({ command: WITHOUT_HISTORY, args: { row: { kind: "maccyCopy", id: item.id, label: "A copy from Maccy", command, args }, text: "" } })
        return {
            ...item, description: [entry.pinned ? "Pinned" : "", what, whenOf(entry.copied, now)].filter(Boolean).join(" · "),
            searched: plain([item.label, (entry.text ?? "").slice(0, SEARCHED), entry.title.slice(0, SEARCHED), ...(files ?? [])].join("\n")),
            ...run("maccy.paste"), actions: [["Paste", "doc.on.clipboard", "maccy.paste"], ["Copy", "doc.on.doc", "maccy.copy"]].map(([label, symbol, command]) => ({
                key: `action:${command}`, label, icon: { symbol }, ...run(command),
            })),
        }
    }

    async function readRows() {
        const { found, wrong } = await query(listQuery(cl.setting("limit")))
        if (!found) return { rows: [], wrong }
        const now = cl.host.now()
        return { rows: found.map((entry) => rowOf(entry, now)) }
    }

    /** The copies of this opening, or a promise of them. */
    function copies(ctx) {
        if (!installed()) return { rows: [], wrong: "missing" }
        const known = read.get(ctx)
        if (known) return known
        reading ??= readRows().finally(() => { reading = null })
        const pending = reading.then((answer) => { read.set(ctx, answer); return answer })
        read.set(ctx, pending)
        return pending
    }

    const withCopies = (ctx, fn) => {
        const answer = copies(ctx)
        return answer instanceof Promise ? answer.then(fn) : fn(answer)
    }

    // Every word has to be there as it is typed. The latest copy stays first.
    function matching(rows, text) {
        const words = plain(text).split(/\s+/).filter(Boolean)
        return rows.filter((row) => words.every((word) => row.searched.includes(word)))
    }

    const history = (text, ctx) => withCopies(ctx, ({ rows, wrong }) => {
        if (!wrong) return matching(rows, text)
        const [label, description] = WRONG[wrong]
        if (wrong === "refused") return [
            { key: "maccy:window", label: "Open Maccy's Own Window", description: "Shows the history without any permission", icon: { symbol: "doc.on.clipboard" }, alwaysShow: true, command: "maccy.open" },
            refusedRow("fullDiskAccess", label, description),
        ]
        return [{ key: "maccy:wrong", label, description, enabled: false, icon: { symbol: "exclamationmark.triangle" } }]
    })

    const firstList = (text, ctx) => cl.setting("showInFirstList") && text.trim().length >= FIRST_LIST.typed
        ? withCopies(ctx, ({ rows }) => matching(rows, text).slice(0, FIRST_LIST.rows)) : []

    /**
     * Puts a copy on the clipboard, a text with its formatting.
     * @returns {Promise<boolean>} False when it could not, which the person was told
     */
    async function put({ id, files, isPicture }) {
        const fail = (text) => { cl.alert(text); return false }
        if (!Number.isInteger(id)) return fail("This needs a row of Maccy's history")
        if (files) {
            if (!files.length) return fail("It is not known which file this was. Maccy's own window can paste it")
            if (!files.every((path) => cl.host.fs.exists(path))) return fail(files.length > 1 ? "A file of this copy is no longer there" : "The file is no longer there")
            return cl.host.clipboard.writeFiles(files) || fail("Could not copy the file")
        }
        const { found, wrong } = await query(isPicture ? pictureQuery(id) : formsQuery(id))
        if (!found) return fail(WRONG[wrong][0])
        if (!found.length) return fail("This copy is no longer in Maccy's history")
        if (isPicture) return cl.host.clipboard.writeData(found[0].value.replace(/\s/g, ""), found[0].type) || fail("Could not copy the picture")
        // A form that is in another encoding than UTF-8 is left out.
        const forms = found.filter(({ type, value }) => value && (type === TEXT || !value.includes("\ufffd")))
        return cl.host.clipboard.writeForms(Object.fromEntries(forms.map(({ type, value }) => [type, value]))) || fail("Could not copy the text")
    }

    async function open() {
        // Maccy is a menu bar app, which `cl.host.applications.running` leaves out.
        const running = (await cl.exec("/usr/bin/pgrep", ["-x", "Maccy"])).code === 0
        // Maccy shows its window when it is opened while it runs. In the background (-g), so
        // the app in front stays active and gets what Maccy pastes.
        const result = await cl.exec("/usr/bin/open", ["-g", MACCY])
        if (result.code !== 0) cl.alert("Could not open Maccy")
        else if (!running) cl.alert("Maccy was not running and starts now; run Clipboard History again")
    }

    return {
        name: "maccy", displayName: "Maccy", version: "0.1.4",
        description: "Lists what you copied before, and pastes it again. The app Maccy keeps the copies, and the launcher only reads them: macOS asks whether Hammerspoon may read Maccy's data. Opens Maccy's own window too.",
        categories: ["Text"],
        permissions: { "Control of Other Apps": "to paste", "Data from Other Apps": "to read what Maccy keeps" },
        privacy: "Nothing.",
        links: { Maccy: "https://maccy.app" },
        requires: ["maccyInstalled"],
        configuration: {
            limit: { type: "integer", minimum: 1, maximum: 1000, default: 200, description: "How many of the latest copies are listed. Pinned ones are always there." },
            showInFirstList: { type: "boolean", default: false, description: `Whether copies that match are in the first list too, once you typed ${FIRST_LIST.typed} letters. An old password can then appear while you look for something else.` },
        },
        commands: [
            {
                id: "maccy.open", title: "Clipboard History", category: "Maccy", keywords: ["paste", "copied"], icon: { symbol: "doc.on.clipboard" },
                when: "maccyInstalled",
                // Maccy closes its window when that loses the focus, which moves once more just
                // after the launcher has closed.
                run: () => { cl.host.after(0.1, open) },
            },
            { id: "maccy.paste", run: async ({ copy }) => { if (await put(copy ?? {})) await cl.executeCommand("system.paste", { copied: true }) } },
            { id: "maccy.copy", run: async ({ copy }) => { if (await put(copy ?? {})) await cl.executeCommand("system.copy", { copied: true }) } },
        ],
        // Searches, not lists: `cl.getRows` and the questions of other commands do not get at their rows.
        sources: {
            "maccy.history": { mode: "search", rows: history },
            "maccy.firstList": { mode: "search", pickers: ["root"], rows: firstList },
            "maccy.actions": { mode: "actions", kinds: ["maccyCopy", "text", "url", "file", "folder"], rows: (query, ctx, signal, { item }) => item.maccyCopy ? item.actions : [] },
        },
        pickers: [{
            name: "maccy.history", title: "Clipboard", description: "What you copied before, from the app Maccy, the latest first.",
            placeholder: "Paste what you copied before", empty: "No such copy in Maccy's history", sources: ["maccy.history"], order: "given",
        }],
        context: { maccyInstalled: { title: "Maccy", instant: true, get: installed, hint: INSTALL } },
    }
}

module.exports = Object.assign(plugin, { pathsOf })
