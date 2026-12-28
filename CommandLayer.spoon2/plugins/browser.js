// The tabs and bookmarks of Chromium browsers, typed URLs and web search.

"use strict"

const SUPPORT = "~/Library/Application Support"
const BROWSERS = [
    { id: "com.brave.Browser", name: "Brave", data: `${SUPPORT}/BraveSoftware/Brave-Browser` },
    { id: "com.google.Chrome", name: "Chrome", data: `${SUPPORT}/Google/Chrome` },
    { id: "com.microsoft.edgemac", name: "Edge", data: `${SUPPORT}/Microsoft Edge` },
    { id: "com.vivaldi.Vivaldi", name: "Vivaldi", data: `${SUPPORT}/Vivaldi` },
    { id: "company.thebrowser.Browser", name: "Arc", data: `${SUPPORT}/Arc/User Data` },
]
const AUTOMATION = "Allow Hammerspoon 2 to control the browser: System Settings > Privacy & Security > Automation"
const MAX_URL_LENGTH = 2048

// Inside an AppleScript string only a backslash and a double quote are special.
const appleScriptString = (text) => `"${String(text).replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`

// One line a tab: window, tab, whether it is the window's active tab, URL, title. The URLs
// and titles of a window are asked for as two lists, which is two Apple Events a window.
const tabsScript = (bundle) => `tell application id ${appleScriptString(bundle)}
  set out to ""
  set w to 0
  repeat with theWindow in windows
    set w to w + 1
    set current to active tab index of theWindow
    set urls to URL of tabs of theWindow
    set titles to title of tabs of theWindow
    repeat with i from 1 to count of urls
      set out to out & w & tab & i & tab & (i = current) & tab & (item i of urls) & tab & (item i of titles) & linefeed
    end repeat
  end repeat
  return out
end tell`

// Finds the tab by its URL, since tabs move and close between the list and the pick, and
// does `action` with window `theWindow` and tab number `i`. Prints "gone" when it is not there.
const onTabScript = (bundle, url, action) => `tell application id ${appleScriptString(bundle)}
  repeat with theWindow in windows
    set urls to URL of tabs of theWindow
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
const CLOSE = "close tab i of theWindow"

const activeTabScript = (bundle) => `tell application id ${appleScriptString(bundle)}
  if (count of windows) is 0 then return ""
  return (URL of active tab of front window) & linefeed & (title of active tab of front window)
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

const hostOf = (url) => /^[a-z][\w+.-]*:\/\/([^/?#]+)/i.exec(url)?.[1].replace(/^www\./, "") ?? url

function plugin(cl) {
    /** @type {Map<string, { window: number, index: number, active: boolean, url: string, title: string }[]>} By bundle id */
    const tabs = new Map()
    const reading = new Set()
    /** @type {Map<string, { modified: number, rows: any[] }>} Bookmark rows by file */
    const bookmarks = new Map()
    let warned = false

    const runningBrowsers = () => {
        const running = new Set(cl.host.applications.running().map((app) => app.id))
        return BROWSERS.filter((browser) => running.has(browser.id))
    }

    // True when macOS did not let the app control the browser; said once.
    function refused(result) {
        if (result.code === 0 || !/-174[34]/.test(result.stderr)) return false
        if (!warned) cl.alert(AUTOMATION)
        warned = true
        return true
    }

    // The tabs of the last read are shown at once; a read lands late and redraws.
    async function readTabs(browser) {
        if (reading.has(browser.id)) return
        reading.add(browser.id)
        const result = await cl.exec("/usr/bin/osascript", ["-e", tabsScript(browser.id)])
        reading.delete(browser.id)
        if (result.code !== 0) { refused(result); return }
        const before = JSON.stringify(tabs.get(browser.id) ?? [])
        const now = parseTabs(result.stdout)
        tabs.set(browser.id, now)
        if (JSON.stringify(now) !== before) cl.invalidate("browser.tabs")
    }

    const tabRow = (browser, tab) => ({
        kind: "tab", id: `${browser.id}:${tab.url}`, url: tab.url, browser: browser.id, label: tab.title || tab.url,
        description: `${browser.name} · ${hostOf(tab.url)}`, keywords: [tab.url], icon: { app: browser.id }, command: "browser.goToTab",
    })

    // With a browser in front, the tab you are on goes last: the first is the one before.
    function tabRows(query, ctx) {
        const rows = []
        const last = []
        const running = runningBrowsers()
        for (const id of [...tabs.keys()]) if (!running.some((browser) => browser.id === id)) tabs.delete(id)
        for (const browser of running) {
            readTabs(browser)
            for (const tab of tabs.get(browser.id) ?? []) {
                const current = browser.id === ctx.frontmostAppID && tab.window === 1 && tab.active
                ;(current ? last : rows).push(tabRow(browser, tab))
            }
        }
        return [...rows, ...last]
    }

    function bookmarkRows() {
        const rows = []
        for (const browser of BROWSERS) {
            const file = `${browser.data}/${cl.setting("profile")}/Bookmarks`
            const modified = cl.host.fs.modified(file)
            if (!modified) continue
            let hit = bookmarks.get(file)
            if (!hit || hit.modified !== modified) {
                hit = {
                    modified,
                    rows: parseBookmarks(cl.host.fs.read(file)).map((bookmark) => ({
                        kind: "url", id: bookmark.url, url: bookmark.url, label: bookmark.name,
                        description: [browser.name, bookmark.folder, hostOf(bookmark.url)].filter(Boolean).join(" · "),
                        keywords: [bookmark.url], icon: { app: browser.id }, command: "browser.open",
                    })),
                }
                bookmarks.set(file, hit)
            }
            rows.push(...hit.rows)
        }
        return rows
    }

    function typedUrlRows(query) {
        const url = parseUrl(query)
        return url ? [{ kind: "url", id: url, url, label: url, description: "Open URL", icon: { symbol: "link" }, command: "browser.open" }] : []
    }

    const open = (url) => cl.host.open(url, cl.setting("application") ? { bundle: cl.setting("application") } : {})

    // Does something to a tab found by its URL. Returns false when the tab or the way to it is gone.
    async function onTab(tab, action) {
        if (!tab.browser) return false
        const result = await cl.exec("/usr/bin/osascript", ["-e", onTabScript(tab.browser, tab.url, action)])
        if (refused(result)) return false
        return result.code === 0 && result.stdout.trim() === "ok"
    }

    /** @type {WeakMap<object, Promise<any>>} The page in front, asked once per open */
    const pages = new WeakMap()
    const activeTab = (ctx) => {
        if (!pages.has(ctx)) pages.set(ctx, readActiveTab(ctx))
        return pages.get(ctx)
    }

    async function readActiveTab(ctx) {
        const browser = BROWSERS.find((each) => each.id === ctx.frontmostAppID)
        if (!browser) return undefined
        const result = await cl.exec("/usr/bin/osascript", ["-e", activeTabScript(browser.id)])
        if (result.code !== 0) { refused(result); return undefined }
        const [url, ...title] = result.stdout.replace(/\n$/, "").split("\n")
        return url ? tabRow(browser, { url, title: title.join(" ") }) : undefined
    }

    const page = { kind: ["tab", "url"], pick: ["browser.tabs", "browser.bookmarks"], current: "activeTab", preferCurrent: true, placeholder: "Which page" }

    return {
        name: "browser",
        configuration: {
            application: { type: "string", default: "", description: "The bundle id of the browser a URL opens in; empty for the default browser." },
            profile: { type: "string", default: "Default", description: "The browser profile bookmarks are read from." },
            searchUrl: { type: "string", default: "https://duckduckgo.com/?q=%s", description: "The address of a web search; %s is the text." },
        },
        commands: [
            {
                id: "browser.goToTab", title: "Go to Tab", category: "Browser", icon: { symbol: "safari" }, args: { tab: { kind: "tab", pick: "browser.tabs" } },
                // A tab closed since, or a browser that may not be controlled, opens the URL instead.
                run: async ({ tab }) => { if (!await onTab(tab, GO_TO)) await open(tab.url) },
            },
            {
                id: "browser.closeTab", title: "Close Tab", category: "Browser", icon: { symbol: "xmark.square" },
                args: { tab: { kind: "tab", pick: "browser.tabs", current: "activeTab", preferCurrent: true } },
                run: async ({ tab }) => {
                    if (!await onTab(tab, CLOSE)) { cl.alert("That tab is gone"); return }
                    readTabs(BROWSERS.find((browser) => browser.id === tab.browser))
                },
            },
            { id: "browser.open", title: "Open in Browser", category: "Browser", icon: { symbol: "globe" }, args: { page: { ...page, current: undefined, preferCurrent: false } }, run: ({ page: item }) => open(item.url) },
            { id: "browser.copyUrl", title: "Copy URL", category: "Browser", icon: { symbol: "link" }, args: { page }, run: ({ page: item }) => cl.host.clipboard.write(item.url) },
            {
                id: "browser.copyMarkdownLink", title: "Copy as Markdown Link", category: "Browser", icon: { symbol: "link" }, args: { page },
                run: ({ page: item }) => cl.host.clipboard.write(`[${item.label.replace(/[[\]]/g, "\\$&")}](${item.url})`),
            },
            {
                id: "browser.searchWeb", title: "Search the Web for ${query}", category: "Browser", icon: { symbol: "magnifyingglass" }, args: { query: { text: true, placeholder: "Search the web" } },
                run: ({ query }) => open(cl.setting("searchUrl").replace("%s", encodeURIComponent(query))),
            },
        ],
        sources: {
            "browser.tabs": { mode: "list", kinds: ["tab"], pickers: ["root", "tabs", "recent"], uses: ["frontmostAppID"], rows: tabRows },
            "browser.bookmarks": { mode: "list", kinds: ["url"], pickers: ["bookmarks"], rows: bookmarkRows },
            "browser.typedUrl": { mode: "search", kinds: ["url"], pickers: ["root"], rows: typedUrlRows },
        },
        pickers: [
            { name: "tabs", prefix: "tabs ", placeholder: "Go to a tab", empty: "No tabs" },
            { name: "bookmarks", prefix: "bookmarks ", placeholder: "Open a bookmark", empty: "No bookmarks" },
        ],
        context: {
            // The page in front, while a browser is in front: an item, and its parts.
            activeTab,
            url: async (ctx) => (await activeTab(ctx))?.url,
            pageTitle: async (ctx) => (await activeTab(ctx))?.label,
        },
    }
}

module.exports = Object.assign(plugin, { parseTabs, parseUrl, parseBookmarks, appleScriptString })
