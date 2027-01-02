/**
 * ```launcher
 * # Examples for a command line tool, ready to copy
 * type tldr
 * press return
 * type tar
 * press return
 * ```
 *
 * ## For keys and plugins of your own
 *
 * - Kinds of rows: `tldrPage`.
 * - `tldr.copyExample`, `tldr.pasteExample` with `{ page, example }`, `tldr.update`.
 *
 * ## Changelog
 *
 * - 0.1.1 (2027-01-02): No change for you: shared code.
 */

// Short examples for a command line tool, from the tldr pages. tealdeer keeps the pages on this
// Mac and gives them as Markdown; only its update uses the network.

"use strict"

const { firstLine } = require("../lib/failed.js")

/**
 * What a page says, as Markdown of the tldr pages.
 * @param {string} markdown
 * @returns {{ about: string, examples: { says: string, line: string }[] }}
 */
function parsePage(markdown) {
    const lines = markdown.split("\n").map((line) => line.trim())
    const examples = []
    let says = ""
    for (const line of lines) {
        if (line.startsWith("- ")) says = line.slice(2).replace(/:$/, "")
        else if (/^`.+`$/.test(line)) examples.push({ says, line: plain(line.slice(1, -1)) })
    }
    return { about: lines.find((line) => line.startsWith("> "))?.slice(2) ?? "", examples }
}

// `{{[-C|--directory]}}` is one option in its short and its long form, `{{path/to/file}}` a part to fill in.
const plain = (line) => line.replace(/\{\{\[([^\]|]*)\|([^\]]*)\]\}\}/g, "$2").replace(/\{\{(.*?)\}\}/g, "$1")

function plugin(cl) {
    async function rows() {
        const { code, stdout } = await cl.exec("tldr", ["--list"])
        const names = code === 0 ? stdout.split("\n").map((name) => name.trim()).filter(Boolean) : []
        if (!names.length) return cl.host.hasProgram("tldr") ? [{ kind: "tldrUpdate", id: "update", label: "Download the Pages", description: "There are none on this Mac yet", icon: { symbol: "arrow.down.circle" }, command: "tldr.update" }] : []
        return names.map((name) => ({ kind: "tldrPage", id: name, label: name, icon: { symbol: "terminal" }, command: "tldr.copyExample" }))
    }

    async function exampleRows({ page }) {
        const { code, stdout } = await cl.exec("tldr", ["--raw", "--", page.id ?? page])
        return code === 0 ? parsePage(stdout).examples.map(({ says, line }) => ({ label: line, description: says, value: line, icon: { symbol: "terminal" } })) : []
    }

    const onExample = (id, title, symbol, command) => ({
        id: `tldr.${id}`, title, category: "tldr", icon: { symbol },
        args: { page: { kind: "tldrPage", placeholder: "Examples for which command" }, example: { options: exampleRows, placeholder: "Which example", empty: "There is no page for it" } },
        run: ({ example }) => cl.executeCommand(command, { text: example }),
    })

    return {
        name: "tldr", displayName: "tldr", version: "0.1.1",
        description: "Shows short examples for a command line tool, such as tar or git commit, and copies or pastes the one you pick. The program tealdeer keeps the pages on this Mac.",
        categories: ["Developer Tools"],
        permissions: { "Control of Other Apps": "to paste" },
        privacy: "Nothing but a request to download the pages when you update them.",
        links: { tealdeer: "https://tealdeer-rs.github.io/tealdeer/", examples: "https://tldr.sh" },
        requires: ["tldrInstalled"],
        context: { tldrInstalled: { title: "tealdeer", instant: true, get: () => cl.host.hasProgram("tldr"), hint: "brew install tealdeer" } },
        commands: [
            onExample("copyExample", "Copy Example…", "doc.on.doc", "system.copy"),
            // It is pasted without a return, so nothing runs before you have filled in its parts.
            onExample("pasteExample", "Paste Example into the App in Front…", "doc.on.clipboard", "system.paste"),
            {
                id: "tldr.update", title: "Update the Pages", category: "tldr", icon: { symbol: "arrow.triangle.2.circlepath" },
                run: async () => {
                    cl.alert("Downloading the tldr pages")
                    const { code, stderr } = await cl.exec("tldr", ["--update"])
                    cl.alert(code === 0 ? "The tldr pages are up to date" : `tldr: ${firstLine(stderr) || "it is not installed"}`)
                },
            },
        ],
        sources: { "tldr.pages": { mode: "list", kinds: ["tldrPage"], pickers: ["tldr"], rows } },
        pickers: [{ name: "tldr", title: "tldr", placeholder: "A command line tool", empty: "No pages; is tealdeer installed?", description: "Command line tools, each with short examples to copy." }],
    }
}

module.exports = Object.assign(plugin, { parsePage })
