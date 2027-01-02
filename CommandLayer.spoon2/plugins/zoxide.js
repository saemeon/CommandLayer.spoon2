/**
 * ```launcher
 * # The folders that you visit most, narrowed by a word
 * type zoxide
 * press return
 * type thesis
 * ```
 *
 * ## For keys and plugins of your own
 *
 * - Kinds of rows: `folder`.
 * - `zoxide.open` with `{ folder }` (an item or a path), which counts the visit; both this and `projects` read through `lib/zoxide.js`.
 *
 * ## Changelog
 *
 * - 0.1.1 (2027-01-02): No change for you: shared code.
 */

// The folders you visit, in zoxide's order, and zoxide told about the ones picked here.

"use strict"

const zoxide = require("../lib/zoxide.js")
const { nameOf, shortPath } = require("../lib/paths.js")
const { firstLine } = require("../lib/failed.js")

// An app is a folder on disk too, so a path counts only from an item of one of these kinds.
const FOLDER_KINDS = ["folder", "project"]

function plugin(cl) {
    // The first rows wait for zoxide, so only a later change needs another draw.
    const visited = zoxide.reader(cl, (answer, before) => { if (before) cl.invalidate("zoxide") })

    const short = (path) => shortPath(path, cl.host.home)
    // Shown whatever is typed: with no folders there is nothing to match.
    const notice = (label, description) => ({ label, description, enabled: false, alwaysShow: true })

    function build({ code, folders, stderr }) {
        // env, which finds zoxide on the PATH, ends with 127 when there is none.
        if (code === 127) return [notice("zoxide is not installed", "It ranks the folders you visit: brew install zoxide")]
        if (code !== 0) return [notice(firstLine(stderr) || `zoxide ended with ${code}`, "zoxide gave no folders")]
        return folders.map((path) => ({
            kind: "folder", id: path, path, label: nameOf(path), description: short(path),
            // zoxide matches on the whole path, so a parent folder finds a row here too.
            keywords: [short(path)], icon: { file: path }, command: "zoxide.open",
        }))
    }

    // The list of the last open is shown at once and read again behind it.
    function rows() {
        const last = visited.last()
        const next = visited.read()
        return last ? build(last) : next.then(build)
    }

    async function count(path) {
        if (!cl.setting("learn")) return
        const result = await cl.exec("zoxide", ["add", path])
        // Without zoxide there is nothing to count in, and its list says so.
        if (result.code !== 0 && result.code !== 127) cl.log("error", `zoxide add: ${result.stderr.trim()}`)
    }

    async function open({ folder }) {
        const path = typeof folder === "string" ? folder : folder.path
        await cl.executeCommand("system.open", { target: path })
        await count(path)
    }

    // A folder that another command got. zoxide.open counts its own, also when a key runs it.
    async function picked({ command, args }) {
        if (command === "zoxide.open") return
        const given = Object.values(args).find((value) => [value].flat().some((each) => FOLDER_KINDS.includes(each?.kind) && typeof each.path === "string"))
        for (const { kind, path } of [given ?? []].flat()) if (FOLDER_KINDS.includes(kind) && typeof path === "string") await count(path)
    }

    return {
        name: "zoxide", displayName: "zoxide", version: "0.1.1",
        description: "Lists the folders you visit most, as the command line tool zoxide counts them, and opens one. Folders you pick here count too.",
        categories: ["Files and Folders"],
        links: { zoxide: "https://github.com/ajeetdsouza/zoxide" },
        requires: ["zoxideInstalled"],
        context: { zoxideInstalled: { title: "zoxide", instant: true, get: () => cl.host.hasProgram("zoxide"), hint: "brew install zoxide" } },
        configuration: {
            learn: { type: "boolean", default: true, description: "Tell zoxide when you pick a folder or a project here, so that it counts as a visit." },
        },
        // Without a title: on a folder's actions it would stand beside "Open" of the files plugin.
        commands: [{ id: "zoxide.open", args: { folder: { kind: "folder", pick: "zoxide" } }, run: open }],
        sources: {
            zoxide: { mode: "list", kinds: ["folder"], pickers: ["zoxide"], rows },
        },
        pickers: [{ name: "zoxide", description: "The folders you visit, the most visited first.", title: "zoxide", placeholder: "Folders you visit", empty: "No folders", order: "given" }],
        picked,
    }
}

module.exports = plugin
