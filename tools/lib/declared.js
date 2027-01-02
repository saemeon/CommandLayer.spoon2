// What a file declares for the launcher, as far as it is written out in it. The file is only read and never
// run, as it can be by anyone: a value that is computed is not known here.

"use strict"

const espree = require("espree")

/** The value of a literal, a list or an object; undefined for anything else. */
function valueOf(node) {
    if (node?.type === "Literal") return ["string", "number", "boolean"].includes(typeof node.value) ? node.value : undefined
    if (node?.type === "TemplateLiteral") return node.expressions.length ? undefined : node.quasis[0].value.cooked
    if (node?.type === "ArrayExpression") return node.elements.map(valueOf)
    if (node?.type !== "ObjectExpression") return undefined
    return Object.fromEntries(node.properties.filter((each) => each.type === "Property" && !each.computed)
        .map(({ key, value }) => [key.name ?? String(key.value), valueOf(value)]).filter(([, value]) => value !== undefined))
}

const listOf = (value) => Array.isArray(value) ? value.filter((each) => each && typeof each === "object") : []
const textOf = (value) => typeof value === "string" ? value : ""

/**
 * The plugins that a file declares: each object with a name and commands, lists or settings.
 * @param {string} source
 * @returns {{ name: string, displayName: string, description: string, privacy: string, commands: any[], pickers: any[], sources: any[], settings: [string, any][] }[]}
 */
function declaredIn(source) {
    /** @type {ReturnType<typeof declaredIn>} */
    const found = []
    const visit = (node) => {
        if (Array.isArray(node)) { node.forEach(visit); return }
        if (!node || typeof node.type !== "string") return
        const made = node.type === "ObjectExpression" ? valueOf(node) : {}
        if (textOf(made.name) && (made.commands || made.pickers || made.panel || made.configuration)) {
            const { title = made.displayName ?? made.name, prefix, description: about, items } = made.panel ?? {}
            found.push({
                name: made.name, displayName: textOf(made.displayName) || made.name, description: textOf(made.description), privacy: textOf(made.privacy),
                // An entry of a panel is a command too, named after the plugin.
                commands: [...listOf(made.commands), ...listOf(items).filter(({ id }) => textOf(id)).map(({ id, label, description }) => ({ id: `${made.name}.${id}`, title: label, description }))]
                    .filter((each) => textOf(each.id) && textOf(each.title)).map(({ id, title: name, description }) => ({ id, title: name, description: textOf(description), keys: [] })),
                pickers: [...listOf(made.pickers), ...(made.panel ? [{ name: made.name, title, prefix, description: about }] : [])].filter((each) => textOf(each.name) && textOf(each.title)).map(({ name, title: shown, prefix: typed, description }) => ({ name, title: shown, prefix: textOf(typed), description: textOf(description) })),
                sources: Object.entries(made.sources ?? {}).filter(([, each]) => each && typeof each === "object" && each.mode !== "actions").map(([name, { kinds, mode }]) => ({ name, mode: textOf(mode), kinds: Array.isArray(kinds) ? kinds.filter((kind) => typeof kind === "string") : [], lists: [] })),
                settings: Object.entries(made.configuration ?? {}).filter(([, each]) => typeof each === "object").map(([key, each]) => [key.startsWith(`${made.name}.`) ? key : `${made.name}.${key}`, { default: each.default, description: textOf(each.description) }]),
            })
            return
        }
        Object.values(node).forEach(visit)
    }
    try { visit(espree.parse(source, { ecmaVersion: "latest" })) } catch { /* A file that cannot be read declares nothing. */ }
    return found
}

module.exports = { declaredIn }
