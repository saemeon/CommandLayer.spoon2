/**
 * ```launcher
 * # A text is searched in a folder while you type
 * type search in
 * press return
 * press return
 * type garden
 * ```
 *
 * ## Changelog
 *
 * - 0.1.1 (2027-01-02): Also takes rows of other plugins that count as a folder.
 *
 * ## For keys and plugins of your own
 *
 * - Kinds of rows: `textMatch` (with `path`, `line`).
 * - `grep.searchIn` with `{ place, match }`; folders from `grep.roots`.
 */

// Search In…: text in a folder or a file, searched with ripgrep as you type; a line found
// opens in the editor.

"use strict"

// Shorter text is on too many lines to be of use.
const MIN_LENGTH = 3

// Shown around a line found.
const LINES_BEFORE = 6
const LINES_AFTER = 40

// Stands between the path, the line number and the text. A colon can be in a file's name.
const SEPARATOR = "\x1f"

const withoutSlash = (path) => path.length > 1 ? path.replace(/\/+$/, "") : path
const nameOf = (path) => path.slice(path.lastIndexOf("/") + 1)
const parentOf = (path) => path.slice(0, path.lastIndexOf("/")) || "/"

/**
 * The arguments rg takes to find a text, as it is written, in files and folders.
 * @param {string} text
 * @param {string[]} paths
 * @param {{ maxPerFile: number, maxColumns: number }} limits
 * @returns {string[]}
 */
function searchArgs(text, paths, { maxPerFile, maxColumns }) {
    return [
        "--fixed-strings", "--smart-case", "--max-count", String(maxPerFile),
        "--max-columns", String(maxColumns), "--max-columns-preview",
        // Without --with-filename rg leaves the path out when it searches one file.
        "--line-number", "--with-filename", "--no-heading", "--color", "never", `--field-match-separator=${SEPARATOR}`,
        "--", text, ...paths,
    ]
}

/**
 * Reads the lines rg prints with the arguments of `searchArgs`.
 * @param {string} stdout
 * @param {number} limit
 * @returns {{ path: string, line: number, text: string }[]}
 */
function parseMatches(stdout, limit) {
    const matches = []
    for (const printed of stdout.split("\n")) {
        if (matches.length >= limit) break
        const [path, line, ...text] = printed.split(SEPARATOR)
        if (text.length > 0) matches.push({ path, line: Number(line), text: text.join(SEPARATOR).trim() })
    }
    return matches
}

function plugin(cl) {
    const short = (path) => path === cl.host.home || path.startsWith(`${cl.host.home}/`) ? `~${path.slice(cl.host.home.length)}` : path
    const notice = (label, description) => ({ label, description, enabled: false })

    // Folders of the setting come before the projects and files the question also lists.
    const roots = () => cl.setting("roots").map((root) => {
        const path = withoutSlash(cl.host.expand(String(root)))
        return { kind: "folder", id: path, path, label: short(path), description: "Search root", icon: { file: path } }
    })

    async function searchRows(query, ctx, signal, given) {
        const place = given.place
        // Finder's selection can be several files.
        const paths = (place?.paths?.length ? place.paths : [place?.path])
            .filter((path) => typeof path === "string" && path !== "").map((path) => withoutSlash(cl.host.expand(path)))
        if (paths.length === 0) return [notice("No folder or file to search in")]
        const where = paths.length > 1 ? `${paths.length} items in ${short(parentOf(paths[0]))}` : short(paths[0])
        if (query.trim().length < MIN_LENGTH) return [notice(`Search in ${where}`, `Type at least ${MIN_LENGTH} characters`)]

        const args = searchArgs(query, paths, { maxPerFile: cl.setting("maxPerFile"), maxColumns: cl.setting("maxColumns") })
        const result = await cl.exec("rg", args, { signal })
        if (signal?.aborted) return []
        // env, which finds rg on the PATH, ends with 127 when there is none.
        if (result.code === 127) return [notice("ripgrep is not installed", "Search In… runs rg: brew install ripgrep")]

        const base = paths.length > 1 || !cl.host.fs.isDirectory(paths[0]) ? parentOf(paths[0]) : paths[0]
        const inside = base === "/" ? "/" : `${base}/`
        const rows = parseMatches(result.stdout, cl.setting("maxResults")).map(({ path, line, text }) => ({
            kind: "textMatch", key: `${path}:${line}`, path, line, label: text || nameOf(path),
            description: `${path.startsWith(inside) ? path.slice(inside.length) : short(path)}:${line}`,
        }))
        // 1 is nothing found. After an error the lines found before it are still of use.
        if (result.code !== 0 && result.code !== 1) {
            const why = result.stderr.trim().split("\n")[0] || `rg ended with ${result.code}`
            cl.log("error", `rg in ${where}: ${why}`)
            return [...rows, notice(why, `The search in ${where} failed`)]
        }
        return rows.length > 0 ? rows : [notice(`No results for “${query.trim()}”`, `In ${where}`)]
    }

    // The lines around the one found.
    async function preview({ path, line }) {
        const first = Math.max(1, line - LINES_BEFORE)
        const { stdout } = await cl.exec("/usr/bin/sed", ["-n", `${first},${line + LINES_AFTER}p;${line + LINES_AFTER}q`, path])
        const lines = stdout.replace(/\n$/, "").split("\n")
        return { text: lines.map((text, index) => `${first + index === line ? "▸" : " "} ${String(first + index).padStart(4)}  ${text.slice(0, 300).replace(/\t/g, "    ")}`).join("\n") }
    }

    return {
        name: "grep", displayName: "Text Search", version: "0.1.1",
        description: "Pick Search In… and a folder, and search the text of its files as you type, from three letters on. A line you pick opens in the editor. Hidden files and those that .gitignore names are left out.",
        categories: ["Files and Folders"],
        links: { ripgrep: "https://github.com/BurntSushi/ripgrep" },
        requires: ["ripgrepInstalled"],
        context: { ripgrepInstalled: { title: "ripgrep", instant: true, get: () => cl.host.hasProgram("rg"), hint: "brew install ripgrep" } },
        configuration: {
            roots: { type: "array", items: { type: "string" }, default: [], description: "Folders Search In… offers first; ~ is your home folder." },
            maxResults: { type: "integer", minimum: 1, default: 200, description: "At most this many lines found, in all." },
            maxPerFile: { type: "integer", minimum: 1, default: 5, description: "At most this many lines found in one file." },
            maxColumns: { type: "integer", minimum: 1, default: 200, description: "A longer line found is cut to this many characters." },
        },
        commands: [{
            id: "grep.searchIn", title: "Search In…", category: "Text", icon: { symbol: "text.magnifyingglass" },
            args: {
                place: {
                    kind: ["file", "folder"], options: roots, pick: ["projects", "files"],
                    current: "finderSelection", preferCurrent: true, placeholder: "Search in which folder or file",
                },
                match: { pick: "grep.search", placeholder: "Text to search" },
            },
            run: ({ match }) => cl.executeCommand("editor.open", { target: match.path, line: match.line }),
        }],
        previews: { textMatch: preview },
        sources: {
            "grep.search": { mode: "search", delay: 0.15, rows: searchRows },
        },
    }
}

module.exports = Object.assign(plugin, { searchArgs, parseMatches })
