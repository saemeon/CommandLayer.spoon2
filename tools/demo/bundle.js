// Puts the launcher to try on the home page into one script: the real core and some plugins, with the made-up Mac
// of `mac.js` and the window of `main.js`. Each file stays as it is and finds the others by `require`.

"use strict"

const fs = require("node:fs")
const path = require("node:path")
const { CODICONS } = require("../../CommandLayer.spoon2/plugins/codicons.js")
const { paths, size } = require("../icons.json")

const ROOT = path.join(__dirname, "..", "..")
const START = path.join(__dirname, "main.js")
// The plugins that can be tried. The first ones make the launcher itself.
const PLUGINS = ["workbench", "ranking", "system", "help", "form", "favorites", "apps", "windows", "files", "browser", "projects", "git", "snippets", "calculator", "emoji"]

/** The files that `start` needs, with what each calls the others. */
function modulesOf(start) {
    /** @type {Map<string, { text: string, needs: Record<string, string> }>} */
    const found = new Map()
    const add = (file) => {
        if (found.has(file)) return
        const text = fs.readFileSync(file, "utf8")
        const needs = {}
        found.set(file, { text, needs })
        // `plugins` and `icons` are made below.
        for (const [, name] of text.matchAll(/\brequire\("([^"]+)"\)/g)) {
            if (["plugins", "icons"].includes(name)) { needs[name] = name; continue }
            if (!name.startsWith(".")) throw new Error(`${path.relative(ROOT, file)} needs "${name}", which a browser does not have`)
            needs[name] = require.resolve(path.resolve(path.dirname(file), name))
            add(needs[name])
        }
    }
    add(start)
    const plugins = Object.fromEntries(PLUGINS.map((name) => [name, path.join(ROOT, "CommandLayer.spoon2", "plugins", `${name}.js`)]))
    Object.values(plugins).forEach(add)
    found.set("plugins", { text: `module.exports = [${PLUGINS.map((name) => `require("${name}")`)}]`, needs: plugins })
    const all = [...found.values()].map(({ text }) => text).join("\n")
    const drawn = Object.entries(CODICONS).filter(([symbol, [name]]) => paths[name] && all.includes(`"${symbol}"`)).map(([symbol, [name]]) => [symbol, paths[name]])
    found.set("icons", { text: `module.exports = ${JSON.stringify({ size, paths: Object.fromEntries(drawn) })}`, needs: {} })
    return found
}

/** The script. It begins at once, and the element with the id `demo` becomes the launcher. */
function bundle() {
    const found = modulesOf(START)
    const number = new Map([...found.keys()].map((file, index) => [file, index]))
    const parts = [...found.values()].map(({ text, needs }) => `[function (require, module, exports) {${text}\n}, ${JSON.stringify(Object.fromEntries(Object.entries(needs).map(([name, file]) => [name, number.get(file)])))}]`)
    return `(() => {
const files = [${parts.join(",\n")}], loaded = []
const load = (at) => {
    if (!loaded[at]) { const module = loaded[at] = { exports: {} }; files[at][0]((name) => load(files[at][1][name]), module, module.exports) }
    return loaded[at].exports
}
load(${number.get(START)})
})()
`
}

module.exports = { bundle, PLUGINS }
if (require.main === module) process.stdout.write(bundle())
