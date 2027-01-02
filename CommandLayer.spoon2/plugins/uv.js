/**
 * ```launcher
 * # The tools and Pythons that uv has installed, with a newer version where there is one
 * type uv
 * press return
 * ```
 *
 * ## Changelog
 *
 * - 0.1.2 (2027-01-02): No change for you: shared code.
 * - 0.1.1 (2027-01-02): Also takes rows of other plugins that count as a folder.
 *
 * ## For keys and plugins of your own
 *
 * - Kinds of rows: `uvTool`, `uvPython`, `pythonPackage`.
 * - `uv.upgradeTool` and `uv.uninstallTool` with `{ tool }`, `uv.installTool` with `{ query }`, `uv.uninstallPython` with `{ python }`, `uv.showPackages` with `{ place }` (a project, a folder or a Python), and `uv.upgradeAllTools`.
 */

// The tools and Pythons that uv keeps, and the packages of a Python environment. What changes
// something runs in the terminal, where its output and questions can be seen.

"use strict"

const { firstLine } = require("../lib/failed.js")

/**
 * The tools in `uv tool list`: a line `name v1.2.3`, then a line `- program` for each.
 * @param {string} text
 * @returns {{ name: string, version: string, latest?: string, programs: string[] }[]}
 */
function parseTools(text) {
    const tools = []
    for (const line of text.split("\n")) {
        const found = /^([\w.-]+) v(\S+)(?: \[latest: ([^\]]+)\])?/.exec(line)
        if (found) tools.push({ name: found[1], version: found[2], ...(found[3] ? { latest: found[3] } : {}), programs: [] })
        else if (line.startsWith("- ")) tools.at(-1)?.programs.push(line.slice(2).trim())
    }
    return tools
}

function plugin(cl) {
    const inTerminal = (title, cmd, target) => cl.executeCommand("terminal.run", { cmd, title: `uv: ${title}`, ...(target ? { target } : {}) })
    const nameOf = (item) => item.id ?? item

    async function read(args) {
        const result = await cl.exec("uv", [...args, "--color", "never"])
        if (result.code !== 0) throw new Error(firstLine(result.stderr) || "uv did not answer")
        return result.stdout
    }

    // The newest versions are asked for once the tools are shown, as this goes over the network.
    let latest = new Map()
    let asked = -Infinity
    async function askLatest() {
        if (cl.host.now() - asked < 3600 * 1000) return
        asked = cl.host.now()
        latest = new Map(parseTools(await read(["tool", "list", "--outdated"])).map((tool) => [tool.name, tool.latest]))
        if (latest.size) cl.invalidate("uv.tools")
    }

    async function toolRows() {
        const tools = parseTools(await read(["tool", "list"]))
        askLatest().catch(() => { asked = -Infinity })
        return tools.map(({ name, version, programs }) => ({
            kind: "uvTool", id: name, label: name, command: "uv.upgradeTool", icon: { symbol: "wrench.and.screwdriver" },
            description: [`Tool ${version}`, latest.has(name) && latest.get(name) !== version ? `${latest.get(name)} is out` : null, programs.join(", ")].filter(Boolean).join(" · "),
        }))
    }

    async function pythonRows() {
        return JSON.parse(await read(["python", "list", "--only-installed", "--output-format", "json"]))
            // One Python under several names has one key, so it is one row.
            .map(({ key, version, path }) => ({
                kind: "uvPython", id: key, label: `Python ${version}`, description: path, path, version, managed: path.includes("/uv/python/"),
                command: "uv.showPackages", icon: { symbol: "chevron.left.forwardslash.chevron.right" },
            }))
    }

    // A project's own environment, or the Python itself.
    const pythonOf = (place) => place.kind === "uvPython" ? place.path : `${place.path}/.venv/bin/python`

    async function packageRows({ place }) {
        const python = pythonOf(place)
        if (!cl.host.fs.exists(python)) return []
        const found = JSON.parse(await read(["pip", "list", "--python", python, "--format", "json"]))
        return found.map(({ name, version }) => ({ kind: "pythonPackage", id: name, label: name, description: version, icon: { symbol: "shippingbox" } }))
    }

    const onTool = (id, title, symbol, more) => ({ id: `uv.${id}`, title, category: "uv", icon: { symbol }, args: { tool: { kind: "uvTool", placeholder: "Which tool" } }, ...more })

    return {
        name: "uv", displayName: "uv", version: "0.1.2",
        description: "Lists the Python tools and Python versions that uv has installed, to upgrade or remove them, and the packages in the environment of a project. uv does the work, in the terminal.",
        categories: ["Developer Tools"],
        privacy: "uv downloads Python and packages from their servers.",
        links: { uv: "https://docs.astral.sh/uv/" },
        requires: ["uvInstalled"],
        context: { uvInstalled: { title: "uv", instant: true, get: () => cl.host.hasProgram("uv"), hint: "brew install uv" } },
        commands: [
            onTool("upgradeTool", "Upgrade Tool…", "arrow.up.circle", { run: ({ tool }) => inTerminal("Upgrade", ["uv", "tool", "upgrade", nameOf(tool)]) }),
            onTool("uninstallTool", "Uninstall Tool…", "trash", { confirm: "Uninstall ${tool.label}?", run: ({ tool }) => inTerminal("Uninstall", ["uv", "tool", "uninstall", nameOf(tool)]) }),
            { id: "uv.upgradeAllTools", title: "Upgrade All Tools", category: "uv", icon: { symbol: "arrow.up.circle" }, run: () => inTerminal("Upgrade All", ["uv", "tool", "upgrade", "--all"]) },
            {
                id: "uv.installTool", title: "Install Tool ${query}", category: "uv", icon: { symbol: "shippingbox" },
                args: { query: { text: true, placeholder: "Tool to install" } },
                run: ({ query }) => inTerminal("Install", ["uv", "tool", "install", "--", query]),
            },
            {
                id: "uv.uninstallPython", title: "Uninstall Python…", category: "uv", icon: { symbol: "trash" },
                args: { python: { kind: "uvPython", when: "managed", placeholder: "Which Python" } }, confirm: "Uninstall ${python.label}? Environments that use it stop working.",
                run: ({ python }) => inTerminal("Uninstall", ["uv", "python", "uninstall", nameOf(python)]),
            },
            {
                id: "uv.showPackages", title: "Show Python Packages…", category: "uv", icon: { symbol: "shippingbox" },
                args: {
                    place: { kind: ["folder", "uvPython"], pick: "projects", placeholder: "The packages of which project" },
                    package: { options: packageRows, placeholder: "Opens its page on PyPI", empty: "No environment .venv there, or no packages in it" },
                },
                run: ({ package: found }) => cl.executeCommand("system.open", { target: `https://pypi.org/project/${encodeURIComponent(nameOf(found))}/` }),
            },
        ],
        sources: {
            "uv.tools": { mode: "list", kinds: ["uvTool"], pickers: ["uv"], rows: toolRows },
            "uv.pythons": { mode: "list", kinds: ["uvPython"], pickers: ["uv"], rows: pythonRows },
        },
        pickers: [{ name: "uv", title: "uv", placeholder: "Tools and Pythons", description: "The Python tools and Python versions that uv has installed." }],
    }
}

module.exports = Object.assign(plugin, { parseTools })
