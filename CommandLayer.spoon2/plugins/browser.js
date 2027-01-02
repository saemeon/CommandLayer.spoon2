/**
 * - **Tabs** lists the open tabs of Safari and the Chromium browsers, and a pick goes to one.
 * - **Bookmarks** and **History** find the pages of Chromium browsers. Hammerspoon needs [Full Disk Access](../start/install.md#permissions) for them.
 * - A web address that you type in the first list is a row, and so is a web search for your text.
 * - `Copy URL` and `Copy as Markdown Link` take the page in front, or a tab under `cmd+k`.
 *
 * ```launcher
 * # An open tab is found by its title
 * type tabs
 * press return
 * type lisbon
 * ```
 *
 * `New Tab`, `New Window` and `New Private Window` work from any app, in Safari and in Chromium browsers. They use the browser in front. If no browser is in front, they use your default browser. In Safari, `New Private Window` is found by its English name in the menu.
 *
 * `Search Google Scholar` asks for a text and searches for it. GitHub, npm, MDN and Stack Overflow have a search too, and you can [change these links or add your own](quicklinks.md#your-own-links). A link can go to its tab when the page is open already, or open in an app that you choose.
 *
 * ## Tabs without Automation
 *
 * macOS asks whether Hammerspoon may control your browser. If you do not allow it, **Tabs** still works for Chromium browsers when Hammerspoon has Full Disk Access. The launcher then reads the file in which the browser notes its tabs. It has the tabs of the profile in `browser.profile`, a few seconds late. A pick opens the page in a new tab, as only the browser itself can go to the old one.
 *
 * With Full Disk Access, the pages also show the icon of their website.
 *
 * ## Changelog
 *
 * - 0.2.0 (2027-01-02): Pages have the icon of their website. Tabs of Chromium browsers are listed without Automation too.
 * - 0.1.4 (2027-01-02): No change for you: shared code.
 * - 0.1.3 (2027-01-02): A tab also has the commands for a link, such as Open With….
 * - 0.1.2 (2027-01-02): Copying says "Copied".
 * - 0.1.1 (2027-01-02): When macOS does not allow it, a row in Tabs, Bookmarks or History opens the right page of System Settings.
 *
 * ## For keys and plugins of your own
 *
 * - Kinds of rows: `tab`, `url` (with `url`).
 * - Context keys: `activeTab`, `url`, `pageTitle`.
 * - `browser.open` with `{ page, application, revealIfOpen }` (a bundle id in place of the browser; go to the tab that shows the page), `browser.searchWeb`; the list **History** is not in the first list, and its rows save no URL.
 */

// The tabs of Safari and Chromium browsers, the bookmarks and history of Chromium browsers,
// typed URLs and web search.

"use strict"

// A page as its row names it to its command, so that the row can be a favorite.
const pageItem = (url, label) => ({ kind: "url", id: url, url, label })

const SUPPORT = "~/Library/Application Support"
const BROWSERS = [
    { id: "com.brave.Browser", name: "Brave", data: `${SUPPORT}/BraveSoftware/Brave-Browser` },
    { id: "com.google.Chrome", name: "Chrome", data: `${SUPPORT}/Google/Chrome` },
    { id: "com.microsoft.edgemac", name: "Edge", data: `${SUPPORT}/Microsoft Edge` },
    { id: "com.vivaldi.Vivaldi", name: "Vivaldi", data: `${SUPPORT}/Vivaldi` },
    { id: "company.thebrowser.Browser", name: "Arc", data: `${SUPPORT}/Arc/User Data` },
]
// Safari has other words for its tabs, and its files are not read.
const SAFARI = { id: "com.apple.Safari", name: "Safari" }
const WITH_TABS = [...BROWSERS, SAFARI]
const { refusedRow, NOT_ALLOWED } = require("../lib/access.js")
const { appleScriptString } = require("../lib/fill.js")
const { parseSession } = require("../lib/chromiumsession.js")
const { makeTempFolder, removeTempFolder } = require("../lib/tempfolder.js")

const AUTOMATION = "macOS does not let Hammerspoon 2 control the browser. The list Tabs leads to the setting"
const MAX_URL_LENGTH = 2048

// Copies the file $1 to $2, runs the query $3 on the copy and removes it. A running browser
// locks the original. It is one process, so the copy goes even when the launcher is reloaded
// meanwhile. `-c` clones, which takes no time for a large file; `immutable` keeps sqlite3 from
// writing files of its own beside the copy.
const QUERY_SCRIPT = `umask 077
trap 'rm -f "$2"' EXIT
rm -f "$2"
/bin/cp -c "$1" "$2" && /usr/bin/sqlite3 -readonly -json "file:$2?immutable=1" "$3"`
const historyQuery = (limit) => `select id, url, title, last_visit_time as visited from urls where title <> '' order by last_visit_time desc limit ${limit}`

// Writes the icon of each website into $folder as `<its number>.png`, the latest 500, and gives the names
// of their hosts. `materialized` keeps sqlite3 from writing those beyond the limit.
const iconQuery = (folder) => `with pages as (select icon_id, substr(page_url, instr(page_url, '://') + 3) as rest from icon_mapping where page_url like 'http%'),
hosts as materialized (select substr(rest, 1, instr(rest || '/', '/') - 1) as host, max(icon_id) as icon from pages group by host order by icon desc limit 500)
select host, icon, writefile('${folder.replace(/'/g, "''")}/' || icon || '.png', (select image_data from favicon_bitmaps where icon_id = icon and length(image_data) > 0 order by abs(width - 32) limit 1)) as size from hosts`
// The browser writes its icons all the time, and a new one can wait.
const ICONS_EVERY = 60 * 60 * 1000

// One line a tab: window, tab, whether it is the window's active tab, URL, title. The URLs
// and titles of a window are asked for as two lists, which is two Apple Events a window.
// Inside the `tell`, AppleScript's own word for the character, `tab`, is the browser's tab.
const tabsScript = (bundle) => `set sep to character id 9
tell application id ${appleScriptString(bundle)}
  set out to ""
  set w to 0
  repeat with theWindow in windows
    set w to w + 1
    set current to active tab index of theWindow
    set urls to URL of tabs of theWindow
    set titles to title of tabs of theWindow
    repeat with i from 1 to count of urls
      set out to out & w & sep & i & sep & (i = current) & sep & (item i of urls) & sep & (item i of titles) & linefeed
    end repeat
  end repeat
  return out
end tell`

// The same lines for Safari. A window without tabs, such as its settings, and a tab without a
// page are left out.
const SAFARI_TABS = `set sep to character id 9
tell application id "${SAFARI.id}"
  set out to ""
  set w to 0
  repeat with theWindow in windows
    set w to w + 1
    try
      set current to index of current tab of theWindow
      set urls to URL of tabs of theWindow
      set titles to name of tabs of theWindow
      repeat with i from 1 to count of urls
        if item i of urls is not missing value then set out to out & w & sep & i & sep & (i = current) & sep & (item i of urls) & sep & (item i of titles) & linefeed
      end repeat
    end try
  end repeat
  return out
end tell`

// Finds the tab by its URL, since tabs move and close between the list and the pick, and
// does `action` with window `theWindow` and tab number `i`. Prints "gone" when it is not there.
const onTabScript = (bundle, url, action) => `tell application id ${appleScriptString(bundle)}
  repeat with theWindow in windows
    set urls to {}
    try
      set urls to URL of tabs of theWindow
    end try
    repeat with i from 1 to count of urls
      if item i of urls is ${appleScriptString(url)} then
        ${action}
        return "ok"
      end if
    end repeat
  end repeat
  return "gone"
end tell`

const GO_TO = "set active tab index of theWindow to i\n        set index of theWindow to 1\n        activate"
const GO_TO_SAFARI = "set current tab of theWindow to tab i of theWindow\n        set index of theWindow to 1\n        activate"
const CLOSE = "close tab i of theWindow"

// A tab in the front window, or a window when there is none.
const newTabScript = (bundle) => `tell application id ${appleScriptString(bundle)}
  if (count of windows) is 0 then
    make new window
  else
    tell front window to make new tab
  end if
  activate
end tell`
const newWindowScript = (bundle, isPrivate = false) => `tell application id ${appleScriptString(bundle)}
  make new window${isPrivate ? ' with properties {mode:"incognito"}' : ""}
  activate
end tell`
const NEW_SAFARI_TAB = `tell application id "${SAFARI.id}"
  if (count of windows) is 0 then
    make new document
  else
    tell front window to set current tab to (make new tab)
  end if
  activate
end tell`
const NEW_SAFARI_WINDOW = `tell application id "${SAFARI.id}"
  make new document
  activate
end tell`

const activeTabScript = (bundle) => `tell application id ${appleScriptString(bundle)}
  if (count of windows) is 0 then return ""
  return (URL of active tab of front window) & linefeed & (title of active tab of front window)
end tell`

const SAFARI_ACTIVE_TAB = `tell application id "${SAFARI.id}"
  if (count of documents) is 0 then return ""
  return (URL of front document) & linefeed & (name of front document)
end tell`

/**
 * Reads the lines of the tabs script.
 * @param {string} stdout
 * @returns {{ window: number, index: number, active: boolean, url: string, title: string }[]}
 */
function parseTabs(stdout) {
    const tabs = []
    for (const line of stdout.split("\n")) {
        const [window, index, active, url, ...title] = line.split("\t")
        if (!/^\d+$/.test(window) || !/^\d+$/.test(index ?? "") || !url) continue
        tabs.push({ window: Number(window), index: Number(index), active: active === "true", url, title: title.join("\t") })
    }
    return tabs
}

/**
 * Reads typed text as an address: a scheme, `www.`, or a host with a path.
 * @param {string} query
 * @returns {string | null} The URL to open
 */
function parseUrl(query) {
    const text = query.trim()
    if (text.length < 4 || text.length > MAX_URL_LENGTH || /\s/.test(text)) return null
    let url = null
    if (/^[a-z][\w+.-]*:\/\/[^/\s]/i.test(text) || /^file:\/\/\/./.test(text)) url = text
    else if (/^www\.[\w-]+\.[\w.-]*[a-z]/i.test(text) || /^[\w-]+\.[\w.-]*[a-z]\//i.test(text)) url = `https://${text}`
    return url ? url.replace(/\{/g, "%7B").replace(/\}/g, "%7D") : null
}

/**
 * Lists the bookmarks of a Chromium `Bookmarks` file, with the folders above each.
 * @param {string | null} text
 * @returns {{ name: string, url: string, folder: string }[]}
 */
function parseBookmarks(text) {
    let data
    try {
        data = JSON.parse(text ?? "")
    } catch {
        return []
    }
    const found = []
    const walk = (node, trail) => {
        if (!node || typeof node !== "object") return
        if (node.type === "url" && typeof node.url === "string") found.push({ name: node.name || node.url, url: node.url, folder: trail.join(" ▸ ") })
        for (const child of Array.isArray(node.children) ? node.children : []) walk(child, node.name ? [...trail, node.name] : trail)
    }
    for (const root of Object.values(data?.roots ?? {})) walk(root, [])
    return found
}

/**
 * Reads what sqlite3 printed as JSON; it prints nothing for no rows.
 * @param {string} stdout
 * @returns {any[] | null} The rows. Null when it
 *   is not JSON. The error is dropped, since its message quotes the text, which is private.
 */
function parseJson(stdout) {
    if (stdout.trim() === "") return []
    try {
        return JSON.parse(stdout)
    } catch {
        return null
    }
}

/**
 * Says whether a tab shows an address. A slash at the end does not count, and the part after `#`
 * only when the address has one.
 * @param {string} tab The URL of the tab
 * @param {string} url
 * @returns {boolean}
 */
function isSamePage(tab, url) {
    const plain = (text) => text.replace(/\/(?=$|#)/, "")
    return plain(url.includes("#") ? tab : tab.replace(/#.*$/s, "")) === plain(url)
}

const hostOf = (url) => /^[a-z][\w+.-]*:\/\/([^/?#]+)/i.exec(url)?.[1].replace(/^www\./, "") ?? url

function plugin(cl) {
    /** @type {Map<string, { window: number, index: number, active: boolean, url: string, title: string }[]>} By bundle id */
    const tabs = new Map()
    /** @type {Map<string, Promise<void>>} The read of a browser's tabs that is running, by bundle id */
    const reading = new Map()
    /** @type {Map<string, { modified: number, rows: any[] }>} Bookmark rows by file */
    const bookmarks = new Map()
    /** @type {Map<string, { modified: number, pages: any[] }>} The pages last read, newest first, by bundle id */
    const history = new Map()
    /** @type {Promise<void> | null} The read that is running */
    let readingHistory = null
    const historyFailed = new Set()
    /** The browsers whose tabs or history macOS does not let be read */
    const refusedTabs = new Set()
    const refusedHistory = new Set()
    const unknownSession = new Set()
    let warned = false
    /** @type {Map<string, { asked: number, folder: string, files: Map<string, string> }>} The icons of websites by host, by bundle id */
    const icons = new Map()

    const runningBrowsers = () => {
        const running = new Set(cl.host.applications.running().map((app) => app.id))
        return WITH_TABS.filter((browser) => running.has(browser.id))
    }

    // True when macOS did not let the app control the browser; said once.
    function refused(result) {
        if (result.code === 0 || !NOT_ALLOWED.test(result.stderr)) return false
        if (!warned) cl.alert(AUTOMATION)
        warned = true
        return true
    }

    // Reads the icons late, like the tabs. Without Full Disk Access, pages keep the icon of their browser.
    async function readIcons(browser) {
        const file = `${browser.data}/${cl.setting("profile")}/Favicons`
        const before = icons.get(browser.id)
        if (!browser.data || (before && Date.now() - before.asked < ICONS_EVERY) || !cl.host.fs.modified(file)) return
        const mine = { asked: Date.now(), folder: before?.folder ?? "", files: before?.files ?? new Map() }
        icons.set(browser.id, mine)
        mine.folder ||= await makeTempFolder(cl, "icons")
        if (!mine.folder) return
        const result = await cl.exec("/bin/sh", ["-c", QUERY_SCRIPT, "sh", cl.host.expand(file), `${mine.folder}/copy`, iconQuery(mine.folder)])
        const found = result.code === 0 ? parseJson(result.stdout) : null
        if (!found?.length) return
        mine.files = new Map(found.filter(({ size }) => size).map(({ host, icon }) => [host, `${mine.folder}/${icon}.png`]))
        for (const source of ["browser.tabs", "browser.bookmarks", "browser.history"]) cl.invalidate(source)
    }

    function iconOf(browser, url) {
        const path = icons.get(browser.id)?.files.get(/^https?:\/\/([^/]+)/.exec(url)?.[1] ?? "")
        return path ? { path, fallback: { app: browser.id } } : { app: browser.id }
    }

    // The tabs from the browser's own file, for when macOS does not let the browser be asked. Null when it cannot be read.
    function savedTabs(browser) {
        if (!browser.data) return null
        const folder = `${browser.data}/${cl.setting("profile")}/Sessions`
        const files = cl.host.fs.list(folder).filter((name) => name.startsWith("Session_")).map((name) => `${folder}/${name}`)
        const latest = files.sort((a, b) => cl.host.fs.modified(b) - cl.host.fs.modified(a))[0]
        const bytes = latest && cl.host.fs.readBytes(latest)
        if (!bytes) return null
        const { version, tabs: saved } = parseSession(bytes)
        if (!saved && !unknownSession.has(browser.id)) {
            unknownSession.add(browser.id)
            cl.log("error", `${browser.name} writes its tabs in a format that is not known here: ${version}`)
        }
        return saved
    }

    // The tabs of the last read are shown at once; a read lands late and redraws.
    function readTabs(browser) {
        if (!reading.has(browser.id)) reading.set(browser.id, askTabs(browser).finally(() => reading.delete(browser.id)))
        return reading.get(browser.id)
    }

    async function askTabs(browser) {
        const result = await cl.exec("/usr/bin/osascript", ["-e", browser === SAFARI ? SAFARI_TABS : tabsScript(browser.id)])
        const saved = result.code !== 0 && NOT_ALLOWED.test(result.stderr) ? savedTabs(browser) : null
        if (result.code !== 0 && !saved) {
            if (refused(result) && !refusedTabs.has(browser.id)) { refusedTabs.add(browser.id); cl.invalidate("browser.tabsRefused") }
            return
        }
        if (refusedTabs.delete(browser.id)) cl.invalidate("browser.tabsRefused")
        const before = JSON.stringify(tabs.get(browser.id) ?? [])
        const now = saved ?? parseTabs(result.stdout)
        tabs.set(browser.id, now)
        if (JSON.stringify(now) !== before) cl.invalidate("browser.tabs")
    }

    const tabRow = (browser, tab) => ({
        kind: "tab", id: `${browser.id}:${tab.url}`, url: tab.url, browser: browser.id, label: tab.title || tab.url,
        description: `${browser.name} · ${hostOf(tab.url)}`, keywords: [tab.url], icon: iconOf(browser, tab.url), command: "browser.goToTab",
    })

    // With a browser in front, the tab you are on goes last: the first is the one before.
    function tabRows(query, ctx) {
        const rows = []
        const last = []
        const running = runningBrowsers()
        for (const id of [...tabs.keys()]) if (!running.some((browser) => browser.id === id)) tabs.delete(id)
        for (const browser of running) {
            // Safari is asked only while it is in front, and keeps its last answer.
            if (browser !== SAFARI || ctx.frontmostAppID === SAFARI.id) readTabs(browser)
            readIcons(browser)
            for (const tab of tabs.get(browser.id) ?? []) {
                const current = browser.id === ctx.frontmostAppID && tab.window === 1 && tab.active
                ;(current ? last : rows).push(tabRow(browser, tab))
            }
        }
        return [...rows, ...last]
    }

    const unreadable = (browser, what) => refusedRow("fullDiskAccess", `macOS does not let Hammerspoon 2 read ${browser.name}'s ${what}`, "It needs Full Disk Access, which opens far more than this. Open it in System Settings")

    function bookmarkRows() {
        const rows = []
        let refusal = null
        for (const browser of BROWSERS) {
            const file = `${browser.data}/${cl.setting("profile")}/Bookmarks`
            const modified = cl.host.fs.modified(file)
            if (!modified) continue
            let hit = bookmarks.get(file)
            if (!hit || hit.modified !== modified) {
                const text = cl.host.fs.read(file)
                // macOS shows that the file is there and gives nothing of it without the permission.
                if (text === null) { refusal ??= unreadable(browser, "bookmarks"); continue }
                hit = {
                    modified,
                    rows: parseBookmarks(text).map((bookmark) => ({
                        kind: "url", id: bookmark.url, url: bookmark.url, label: bookmark.name,
                        description: [browser.name, bookmark.folder, hostOf(bookmark.url)].filter(Boolean).join(" · "),
                        keywords: [bookmark.url], command: "browser.open", args: { page: pageItem(bookmark.url, bookmark.name) },
                    })),
                }
                bookmarks.set(file, hit)
            }
            readIcons(browser)
            rows.push(...hit.rows.map((row) => ({ ...row, icon: iconOf(browser, row.url) })))
        }
        return refusal ? [...rows, refusal] : rows
    }

    // One browser after the other, since the copies share one name.
    async function readHistory(stale) {
        const folder = cl.host.env("TMPDIR")?.replace(/\/$/, "")
        const limit = cl.setting("historyLimit")
        for (const { browser, file, modified } of stale) {
            // Without the person's own temporary folder there is no private place for a copy.
            const result = folder
                ? await cl.exec("/bin/sh", ["-c", QUERY_SCRIPT, "sh", cl.host.expand(file), `${folder}/commandlayer-history`, historyQuery(limit)])
                : { code: -1, stdout: "", stderr: "" }
            const pages = result.code === 0 ? parseJson(result.stdout) : null
            if (!pages) {
                if (/not permitted/.test(result.stderr)) { refusedHistory.add(browser.id); continue }
                if (!historyFailed.has(browser.id)) cl.alert(`Could not read ${browser.name}'s history`)
                historyFailed.add(browser.id)
                continue
            }
            refusedHistory.delete(browser.id)
            const before = JSON.stringify(history.get(browser.id)?.pages ?? [])
            history.set(browser.id, { modified, pages })
            if (JSON.stringify(pages) !== before) cl.invalidate("browser.history")
        }
    }

    // The pages of every browser, the latest first, each URL once.
    function historyRows() {
        const seen = new Set()
        const refusal = BROWSERS.find((browser) => refusedHistory.has(browser.id))
        const rows = BROWSERS.flatMap((browser) => (history.get(browser.id)?.pages ?? []).map((page) => ({ browser, page })))
            .sort((a, b) => b.page.visited - a.page.visited)
            .filter(({ page }) => !seen.has(page.url) && seen.add(page.url))
            .map(({ browser, page }) => ({
                kind: "url", id: page.url, url: page.url, label: page.title, description: `${browser.name} · ${hostOf(page.url)}`,
                keywords: [page.url], icon: iconOf(browser, page.url), command: "browser.open", args: { page: pageItem(page.url, page.title) },
                // The launcher saves the key of a picked row, so the key must not hold the URL.
                key: `browser.history:${browser.id}:${page.id}`,
            }))
        return refusal ? [...rows, unreadable(refusal, "history")] : rows
    }

    // The pages of the last read are shown at once; only the first read is waited for.
    function askHistory() {
        const stale = []
        for (const browser of BROWSERS) {
            const file = `${browser.data}/${cl.setting("profile")}/History`
            const modified = cl.host.fs.modified(file)
            if (modified) readIcons(browser)
            if (!modified) history.delete(browser.id)
            else if (history.get(browser.id)?.modified !== modified) stale.push({ browser, file, modified })
        }
        if (stale.length && !readingHistory) readingHistory = readHistory(stale).finally(() => { readingHistory = null })
        return readingHistory && history.size === 0 ? readingHistory.then(historyRows) : historyRows()
    }

    function typedUrlRows(query) {
        const url = parseUrl(query)
        return url ? [{ kind: "url", id: url, url, label: url, description: "Open URL", icon: { symbol: "link" }, command: "browser.open" }] : []
    }

    const open = (url) => cl.host.open(url, cl.setting("application") ? { bundle: cl.setting("application") } : {})

    /**
     * Opens a page.
     * @param {{ page: { url: string }, application?: string, revealIfOpen?: boolean }} what `application` is a
     *   bundle id, in place of the browser; `revealIfOpen` goes to the tab that shows the page, when there is one
     */
    async function openPage({ page: { url }, application, revealIfOpen }) {
        if (revealIfOpen && await goToPage(url, application)) return
        if (application) await cl.executeCommand("system.open", { target: url, bundle: application })
        else await open(url)
    }

    // Looks in the browser that the page would open in first, and only there when the page has one of its own.
    async function goToPage(url, application) {
        const first = (application || cl.setting("application") || cl.host.defaultBrowser() || "").toLowerCase()
        const isFirst = (browser) => browser.id.toLowerCase() === first
        const browsers = runningBrowsers().filter((browser) => !application || isFirst(browser)).sort((a, b) => Number(isFirst(b)) - Number(isFirst(a)))
        for (const browser of browsers) {
            await readTabs(browser)
            const tab = (tabs.get(browser.id) ?? []).find((each) => isSamePage(each.url, url))
            if (tab && await goTo({ url: tab.url, browser: browser.id })) return true
        }
        return false
    }

    // From any app: in the browser in front, else in the one that URLs open in.
    async function openNew(what, ctx) {
        const known = (id) => WITH_TABS.find((each) => each.id.toLowerCase() === id?.toLowerCase())
        const wanted = cl.setting("application") || cl.host.defaultBrowser()
        const browser = known(ctx.frontmostAppID) ?? known(wanted)
        if (!browser) { cl.alert(`New Tab and New Window work in Safari and Chromium browsers, not in ${wanted || "your browser"}`); return }
        // Safari has no word for it, but a menu item.
        if (what === "private window" && browser === SAFARI) { await cl.executeCommand("appmenus.select", { app: SAFARI.id, path: ["File", "New Private Window"] }); return }
        // A browser that starts opens a window by itself.
        if (what !== "private window" && !cl.host.applications.running().some((app) => app.id === browser.id)) { await cl.executeCommand("system.open", { bundle: browser.id, title: browser.name }); return }
        const script = browser === SAFARI ? { tab: NEW_SAFARI_TAB, window: NEW_SAFARI_WINDOW }[what] : { tab: newTabScript, window: newWindowScript, "private window": (id) => newWindowScript(id, true) }[what](browser.id)
        const result = await cl.exec("/usr/bin/osascript", ["-e", script])
        if (result.code !== 0 && !refused(result)) cl.alert(`${browser.name} did not open a new ${what}`)
    }

    // Does something to a tab found by its URL. Returns false when the tab is gone, and nothing when macOS
    // refused, which was said.
    async function onTab(tab, action) {
        if (!tab.browser) return false
        const result = await cl.exec("/usr/bin/osascript", ["-e", onTabScript(tab.browser, tab.url, action)])
        if (refused(result)) return undefined
        return result.code === 0 && result.stdout.trim() === "ok"
    }

    const goTo = (tab) => onTab(tab, tab.browser === SAFARI.id ? GO_TO_SAFARI : GO_TO)

    /** @type {WeakMap<object, Promise<any>>} The page in front, asked once per open */
    const pages = new WeakMap()
    const activeTab = (ctx) => {
        if (!pages.has(ctx)) pages.set(ctx, readActiveTab(ctx))
        return pages.get(ctx)
    }

    async function readActiveTab(ctx) {
        const browser = WITH_TABS.find((each) => each.id === ctx.frontmostAppID)
        if (!browser) return undefined
        const result = await cl.exec("/usr/bin/osascript", ["-e", browser === SAFARI ? SAFARI_ACTIVE_TAB : activeTabScript(browser.id)])
        if (result.code !== 0) { refused(result); return undefined }
        const [url, ...title] = result.stdout.replace(/\n$/, "").split("\n")
        return url ? tabRow(browser, { url, title: title.join(" ") }) : undefined
    }

    const page = { kind: "url", pick: ["browser.tabs", "browser.bookmarks"], current: "activeTab", preferCurrent: true, canPickMany: true, placeholder: "Which page" }

    return {
        name: "browser", displayName: "Browser", version: "0.2.0",
        description: "Finds open tabs, bookmarks and history, opens web addresses you type and searches the web. Tabs: Safari and Chromium browsers, such as Chrome, Edge and Arc. Bookmarks and history: Chromium browsers only, and Hammerspoon needs Full Disk Access.",
        categories: ["Web"],
        permissions: { Automation: "of the browser, for its tabs", "Full Disk Access": "for bookmarks and history, and for the icons of websites" },
        privacy: "What you search for goes to the search engine in `browser.searchUrl`.",
        configuration: {
            application: { type: "string", default: "", description: "The bundle id of the browser a URL opens in; empty for the default browser." },
            profile: { type: "string", default: "Default", description: "The browser profile bookmarks and history are read from." },
            historyLimit: { type: "integer", minimum: 0, default: 300, description: "How many pages of history are read from each browser, the latest first." },
            searchUrl: { type: "string", default: "https://duckduckgo.com/?q=%s", description: "The address of a web search; %s is the text." },
        },
        kinds: { tab: "url" },
        commands: [
            { id: "browser.newTab", title: "New Tab", category: "Browser", icon: { symbol: "plus" }, run: (args, ctx) => openNew("tab", ctx) },
            { id: "browser.newWindow", title: "New Window", category: "Browser", icon: { symbol: "macwindow.badge.plus" }, run: (args, ctx) => openNew("window", ctx) },
            { id: "browser.newPrivateWindow", title: "New Private Window", category: "Browser", icon: { symbol: "eye.slash" }, run: (args, ctx) => openNew("private window", ctx) },
            {
                id: "browser.goToTab", title: "Go to Tab", category: "Browser", icon: { symbol: "safari" }, args: { tab: { kind: "tab", pick: "browser.tabs" } },
                // A tab closed since, or a browser that may not be controlled, opens the URL instead.
                run: async ({ tab }) => { if (!await goTo(tab)) await open(tab.url) },
            },
            {
                id: "browser.closeTab", title: "Close Tab", category: "Browser", icon: { symbol: "xmark.square" },
                args: { tab: { kind: "tab", pick: "browser.tabs", current: "activeTab", preferCurrent: true, canPickMany: true } },
                run: async ({ tab: tabs }) => {
                    for (const tab of tabs) {
                        const closed = await onTab(tab, CLOSE)
                        if (closed === false) cl.alert("That tab is gone")
                        if (!closed) continue
                        readTabs(WITH_TABS.find((browser) => browser.id === tab.browser))
                    }
                },
            },
            { id: "browser.open", title: "Open in Browser", category: "Browser", icon: { symbol: "globe" }, args: { page: { ...page, current: undefined, preferCurrent: false } }, run: async ({ page: pages, ...more }) => { for (const page of pages) await openPage({ ...more, page }) } },
            { id: "browser.copyUrl", title: "Copy URL", category: "Browser", icon: { symbol: "link" }, args: { page }, run: ({ page: pages }) => cl.executeCommand("system.copy", { text: pages.map(({ url }) => url).join("\n") }) },
            {
                id: "browser.copyMarkdownLink", title: "Copy as Markdown Link", category: "Browser", icon: { symbol: "link" }, args: { page },
                run: ({ page: pages }) => cl.executeCommand("system.copy", { text: pages.map(({ label, url }) => `[${label.replace(/[[\]]/g, "\\$&")}](${url})`).join("\n") }),
            },
            {
                id: "browser.searchWeb", title: "Search the Web for ${query}", category: "Browser", icon: { symbol: "magnifyingglass" }, args: { query: { text: true, placeholder: "Search the web" } },
                run: ({ query }) => open(cl.setting("searchUrl").replace("%s", encodeURIComponent(query))),
            },
        ],
        sources: {
            "browser.tabs": { mode: "list", kinds: ["tab"], pickers: ["root", "tabs", "recent"], uses: ["frontmostAppID"], rows: tabRows },
            "browser.tabsRefused": { mode: "list", pickers: ["tabs"], rows: () => refusedTabs.size ? [refusedRow("automation", "macOS does not let Hammerspoon 2 control the browser")] : [] },
            "browser.bookmarks": { mode: "list", kinds: ["url"], pickers: ["bookmarks"], rows: bookmarkRows },
            // It names no `kinds`: a question for a URL does not list the history unasked.
            "browser.history": { mode: "list", pickers: ["history"], rows: askHistory },
            "browser.typedUrl": { mode: "search", kinds: ["url"], pickers: ["root"], rows: typedUrlRows },
        },
        pickers: [
            { name: "tabs", description: "The open tabs of your browsers. Return goes to the tab.", title: "Tabs", placeholder: "Go to a tab", empty: "No tabs" },
            { name: "bookmarks", description: "The bookmarks of your browsers. Hammerspoon needs Full Disk Access for them.", title: "Bookmarks", placeholder: "Open a bookmark", empty: "No bookmarks" },
            { name: "history", description: "The pages you visited, latest first. Hammerspoon needs Full Disk Access for them.", title: "History", placeholder: "Open a page from the history", empty: "No history", order: "given" },
        ],
        dispose: () => { for (const { folder } of icons.values()) if (folder) removeTempFolder(cl, folder) },
        context: {
            // The page in front, while a browser is in front: an item, and its parts.
            activeTab,
            url: async (ctx) => (await activeTab(ctx))?.url,
            pageTitle: async (ctx) => (await activeTab(ctx))?.label,
        },
    }
}

module.exports = Object.assign(plugin, { parseTabs, parseUrl, isSamePage, parseBookmarks })
