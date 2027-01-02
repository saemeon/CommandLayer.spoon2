/**
 * ## For keys and plugins of your own
 *
 * - `editor.open` with `{ target, line, remote }`.
 */

// Opens a file or folder in whichever editor is installed.

"use strict"

// Code and Cursor take a line only after --goto and open a remote; Zed and Sublime take
// path:line as it is. The first one installed is used.
const EDITORS = [
    { name: "code", goto: true, paths: ["/opt/homebrew/bin/code", "/usr/local/bin/code", "/Applications/Visual Studio Code.app/Contents/Resources/app/bin/code"] },
    { name: "cursor", goto: true, paths: ["/opt/homebrew/bin/cursor", "/usr/local/bin/cursor", "/Applications/Cursor.app/Contents/Resources/app/bin/cursor"] },
    { name: "zed", paths: ["/opt/homebrew/bin/zed", "/usr/local/bin/zed", "/Applications/Zed.app/Contents/MacOS/cli"] },
    { name: "subl", paths: ["/opt/homebrew/bin/subl", "/usr/local/bin/subl", "/Applications/Sublime Text.app/Contents/SharedSupport/bin/subl"] },
]

/**
 * The arguments an editor takes for a path, a line and a remote.
 * @param {{ goto?: boolean }} editor
 * @param {{ target?: string, line?: number, remote?: string }} what `remote` is VS Code's
 *   authority, such as `ssh-remote+host`
 * @returns {string[] | null} null when the editor cannot open it
 */
function editorArgs(editor, { target, line, remote }) {
    const at = target && line ? `${target}:${line}` : target
    if (!editor.goto) return remote || !at ? null : [at]
    const args = remote ? ["--remote", remote] : []
    if (target && line) args.push("--goto", at)
    else if (target) args.push(target)
    return args
}

function plugin(cl) {
    async function open({ target, line, remote }) {
        const path = typeof target === "string" && target !== "" ? cl.host.expand(target) : undefined
        const number = Number(line) >= 1 ? Math.floor(Number(line)) : undefined
        const wanted = cl.setting("application")
        for (const editor of EDITORS) {
            if (wanted !== "auto" && editor.name !== wanted) continue
            const bin = editor.paths.find((candidate) => cl.host.fs.exists(candidate))
            const args = bin && editorArgs(editor, { target: path, line: number, remote })
            if (!args) continue
            const result = await cl.exec(bin, args)
            if (result.code !== 0) cl.alert(`Could not open ${path ?? remote} in ${editor.name}`)
            return
        }
        if (remote) { cl.alert("No editor here opens a remote window: VS Code or Cursor does"); return }
        if (!path) { cl.alert("No editor found"); return }
        // Never nothing: a file opens in its default app, a folder in Finder.
        await cl.host.open(path)
    }

    return {
        name: "editor", displayName: "Editor", version: "0.1.0",
        description: "Opens files and folders in the code editor that you choose, such as VS Code, Cursor, Zed or Sublime Text.",
        categories: ["Developer Tools"],
        links: { "VS Code": "https://code.visualstudio.com", Cursor: "https://cursor.com", Zed: "https://zed.dev", "Sublime Text": "https://www.sublimetext.com" },
        configuration: {
            application: {
                type: "string", default: "auto", enum: ["auto", ...EDITORS.map((editor) => editor.name)],
                enumItemLabels: ["The first one installed", ...EDITORS.map((editor) => editor.title)],
                description: "The editor a file or folder opens in; auto is the first one installed.",
            },
        },
        commands: [{ id: "editor.open", run: open }],
    }
}

module.exports = Object.assign(plugin, { editorArgs })
