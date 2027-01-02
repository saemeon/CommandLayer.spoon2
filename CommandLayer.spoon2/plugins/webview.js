/**
 * ## For keys and plugins of your own
 *
 * - `webview.open` with `{ target, html, file, title, width, height }`: one window, closed with escape.
 */

// A page in a window of its own: a destination for other commands, as `system.open` is.

"use strict"

const TITLE = "Web View"

/** A path as a URL. A space, `#` or `?` in a name is part of the name. */
const fileUrl = (path) => `file://${path.split("/").map(encodeURIComponent).join("/")}`

const given = (value) => typeof value === "string" && value.trim() !== ""
const points = (value) => typeof value === "number" && value > 0 ? value : undefined

function plugin(cl) {
    /**
     * What to show: HTML, a file or a URL, the first that is given.
     * @param {{ html?: string, file?: string, target?: string }} args
     * @returns {{ html?: string, url?: string, problem?: string } | null} Null when nothing is given
     */
    function pageOf({ html, file, target }) {
        if (given(html)) return { html }
        if (given(file)) {
            const path = cl.host.expand(file)
            if (!path.startsWith("/") || !cl.host.fs.exists(path) || cl.host.fs.isDirectory(path)) return { problem: `There is no file ${file}` }
            // As a page and not as its text, so its relative links and images are found.
            return { url: fileUrl(path) }
        }
        if (!given(target)) return null
        const url = target.trim()
        return /^(https?|file):\/\//i.test(url) ? { url } : { problem: `Not a web address: ${url}` }
    }

    function open(args) {
        const page = pageOf(args)
        // A command that had nothing to fill in is no reason to open an empty window.
        if (!page) return
        if (page.problem) {
            cl.alert(page.problem)
            return
        }
        const opened = cl.host.webview.open({
            ...page,
            title: given(args.title) ? args.title : TITLE,
            width: points(args.width), height: points(args.height),
            share: { w: cl.setting("width") / 100, h: cl.setting("height") / 100 },
        })
        if (!opened) cl.alert("A web view needs macOS 26 or later")
    }

    return {
        name: "webview", displayName: "Web View", version: "0.1.0",
        description: "The small window in which the launcher shows a web page, a file or a result. Its size is a setting.",
        categories: ["Web", "The Launcher"],
        configuration: {
            width: { type: "number", default: 60, description: "The window's width, as a percentage of the screen." },
            height: { type: "number", default: 70, description: "The window's height, as a percentage of the screen." },
        },
        commands: [{ id: "webview.open", run: open }],
        dispose: () => cl.host.webview.close(),
    }
}

module.exports = Object.assign(plugin, { fileUrl })
