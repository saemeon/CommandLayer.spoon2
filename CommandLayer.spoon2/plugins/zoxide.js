// The folders you visit, in zoxide's order, and zoxide told about the ones opened here.

"use strict"

const zoxide = require("../lib/zoxide.js")

function plugin(cl) {
    // The first rows wait for zoxide, so only a later change needs another draw.
    const visited = zoxide.reader(cl, (answer, before) => { if (before) cl.invalidate("zoxide") })

    const short = (path) => path === cl.host.home || path.startsWith(`${cl.host.home}/`) ? `~${path.slice(cl.host.home.length)}` : path
    // Shown whatever is typed: with no folders there is nothing to match.
    const notice = (label, description) => ({ label, description, enabled: false, alwaysShow: true })

    function build({ code, folders, stderr }) {
        // env, which finds zoxide on the PATH, ends with 127 when there is none.
        if (code === 127) return [notice("zoxide is not installed", "It ranks the folders you visit: brew install zoxide")]
        if (code !== 0) return [notice(stderr.trim().split("\n")[0] || `zoxide ended with ${code}`, "zoxide gave no folders")]
        return folders.map((path) => ({
            kind: "folder", id: path, path, label: path.slice(path.lastIndexOf("/") + 1) || path, description: short(path),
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

    async function open({ folder }) {
        const path = typeof folder === "string" ? folder : folder.path
        await cl.executeCommand("system.open", { target: path })
        if (!cl.setting("learn")) return
        const result = await cl.exec("zoxide", ["add", path])
        if (result.code !== 0) cl.log("error", `zoxide add: ${result.stderr.trim()}`)
    }

    return {
        name: "zoxide",
        configuration: {
            learn: { type: "boolean", default: true, description: "Count a folder opened from zoxide's list as a visit, with zoxide add." },
        },
        // Without a title: on a folder's actions it would stand beside "Open" of the files plugin.
        commands: [{ id: "zoxide.open", args: { folder: { kind: "folder", pick: "zoxide" } }, run: open }],
        sources: {
            zoxide: { mode: "list", kinds: ["folder"], pickers: ["zoxide"], rows },
        },
        pickers: [{ name: "zoxide", title: "zoxide", prefix: "zoxide ", placeholder: "Folders you visit", empty: "No folders", order: "given" }],
    }
}

module.exports = plugin
