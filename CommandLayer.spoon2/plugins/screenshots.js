/**
 * **Screenshots** lists your screenshots, the latest first, with the commands on a file under `cmd+k`. With RichChooser 0.24 or newer it is a grid of pictures. `Paste Latest Screenshot` pastes the newest one into the app in front, as a file that you copied in Finder. It then stays on the clipboard.
 * - The folder is the one that macOS saves screenshots in: press `shift+cmd+5`, then Options. Only screenshots that are still in that folder count.
 * - While the small preview is in the corner of the screen, macOS has not saved the file yet, and the screenshot before it is pasted. To avoid the wait, switch "Show Floating Thumbnail" off in the same Options.
 * - An app that takes no files pastes the name of the file, or nothing.
 *
 * ## Changelog
 *
 * - 0.1.3 (2027-01-02): Makes the small pictures only once when the list opens twice at once.
 * - 0.1.2 (2027-01-02): When Spotlight cannot search for the screenshots, a row says why.
 * - 0.1.1 (2027-01-02): Removes its small pictures when the launcher loads again.
 *
 * ## For keys and plugins of your own
 *
 * - Kinds of rows: `file`.
 * - `screenshots.pasteLatest`, `screenshots.showToolbar`, `screenshots.captureScreen`, `screenshots.captureSelection`, `screenshots.copyScreen`, `screenshots.copySelection`.
 */

// Screenshots: macOS takes them, by its own shortcuts and its own app. Those in the folder where it
// saves them are listed, and the latest one is pasted.

"use strict"

const { nameOf, parentOf, shortPath, withoutSlash } = require("../lib/paths.js")
const { pressing } = require("../lib/press.js")
const { parseRecent } = require("../lib/spotlight.js")
const { failedRow, reasonOf } = require("../lib/failed.js")
const { makeTempFolder, removeTempFolder } = require("../lib/tempfolder.js")

// By bundle id: the app has lived in more than one folder.
const BUNDLE = "com.apple.screenshot.launcher"
// macOS marks each screenshot for Spotlight, so its name can be in any language. A recording has the mark too.
const QUERY = 'kMDItemIsScreenCapture == 1 && kMDItemContentTypeTree != "public.movie"'
// The longer side of a small picture, in pixels: twice the size of a tile.
const SMALL = 256

function plugin(cl) {
    const press = pressing(cl)
    const short = (path) => shortPath(path, cl.host.home)

    // Where macOS saves them: its setting `location`, or the desktop while there is none.
    async function folderOf() {
        const { code, stdout } = await cl.exec("/usr/bin/defaults", ["read", "com.apple.screencapture", "location"])
        return withoutSlash(cl.host.expand(code === 0 && stdout.trim() || "~/Desktop"))
    }

    /** @returns {Promise<{ paths: string[], failed?: any }>} `failed` is what mdfind ended with when it could not search */
    async function latest(signal) {
        const folder = await folderOf()
        const result = await cl.exec("/usr/bin/mdfind", ["-onlyin", folder, "-attr", "kMDItemFSCreationDate", QUERY], { signal })
        if (signal?.aborted) return { paths: [] }
        if (result.code !== 0) { cl.log("error", `mdfind: ${result.stderr}`); return { paths: [], failed: result } }
        return { paths: parseRecent(result.stdout, "kMDItemFSCreationDate").filter((path) => parentOf(path) === folder).slice(0, cl.setting("limit")) }
    }

    // The small pictures, by path. Their folder goes when the launcher loads again.
    const small = new Map()
    /** @type {Promise<string> | undefined} */
    let making
    let smallFolder = ""

    // macOS's own program draws them, as the pictures themselves are too large to keep 25 of them.
    async function drawSmall(paths) {
        // Before the folder is there, so that a list that opens meanwhile does not draw them too.
        for (const path of paths) small.set(path, null)
        smallFolder = await (making ??= makeTempFolder(cl, "screenshots"))
        if (!smallFolder) return
        await cl.exec("/usr/bin/qlmanage", ["-t", "-s", String(SMALL), "-o", smallFolder, ...paths])
        for (const path of paths) small.set(path, `${smallFolder}/${nameOf(path)}.png`)
        cl.invalidate("screenshots.list")
    }

    async function rows(query, ctx, signal) {
        const { paths, failed } = await latest(signal)
        if (failed) return [failedRow("The screenshots could not be searched", failed)]
        const missing = paths.filter((path) => !small.has(path))
        if (missing.length) drawSmall(missing)
        return paths.map((path) => ({
            kind: "file", id: path, path, label: nameOf(path), description: short(path), command: "files.open",
            icon: small.get(path) ? { path: small.get(path), fallback: { file: path } } : { file: path },
        }))
    }

    async function pasteLatest() {
        const { paths: [path], failed } = await latest()
        if (!path) { cl.alert(failed ? `The screenshots could not be searched\n${reasonOf(failed)}` : `No screenshot found in ${short(await folderOf())}`); return undefined }
        return cl.executeCommand("system.paste", { paths: [path] })
    }

    // macOS's own shortcuts, so the system takes the picture.
    const capture = (id, title, modifiers, key) => ({
        id: `screenshots.${id}`, title, category: "Screenshot", icon: { symbol: id.startsWith("copy") ? "doc.on.clipboard" : "camera" },
        run: (args, ctx) => press(modifiers, key, `${title} did not start`, ctx),
    })

    return {
        name: "screenshots", displayName: "Screenshots", version: "0.1.3",
        description: "Takes screenshots with macOS's own tools, lists those you have with their pictures, and pastes the latest one.",
        categories: ["The Mac", "Files and Folders"],
        permissions: { "Control of Other Apps": "to press macOS's own shortcuts and to paste" },
        links: { "macOS's own tools": "https://support.apple.com/guide/mac-help/mh26782/mac" },
        configuration: {
            limit: { type: "integer", minimum: 1, default: 25, description: "How many screenshots are listed." },
        },
        commands: [
            {
                id: "screenshots.showToolbar", title: "Show Toolbar", description: "Opens macOS's own tools for screenshots and recordings.", category: "Screenshot", keywords: ["recording", "capture"], icon: { symbol: "camera.viewfinder" },
                run: () => cl.executeCommand("system.open", { bundle: BUNDLE, title: "Screenshot" }),
            },
            capture("captureScreen", "Capture Entire Screen", ["cmd", "shift"], "3"),
            capture("captureSelection", "Capture Selected Portion", ["cmd", "shift"], "4"),
            capture("copyScreen", "Copy Entire Screen", ["ctrl", "cmd", "shift"], "3"),
            capture("copySelection", "Copy Selected Portion", ["ctrl", "cmd", "shift"], "4"),
            {
                id: "screenshots.pasteLatest", title: "Paste Latest Screenshot", description: "Pastes the newest screenshot as a file.", category: "Screenshot", keywords: ["insert", "picture", "capture"], icon: { symbol: "photo" },
                run: pasteLatest,
            },
        ],
        sources: { "screenshots.list": { mode: "list", kinds: ["file"], pickers: ["screenshots"], rows } },
        pickers: [{ name: "screenshots", description: "The screenshots in the folder where macOS saves them, the latest first.", title: "Screenshots", presenter: "grid", placeholder: "The latest screenshots", empty: "No screenshots", order: "given" }],
        dispose: () => { if (smallFolder) removeTempFolder(cl, smallFolder) },
    }
}

module.exports = plugin
