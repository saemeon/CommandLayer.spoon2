// Changes the selected text in its place: JSON through jq, and upper and lower case.

"use strict"

const capital = (word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()

/** The words of a name: "parseHTTPUrl_v2" is parse, HTTP, Url, v2. */
const wordsOf = (line) => line.replace(/(\p{Ll}|\p{N})(\p{Lu})/gu, "$1 $2").replace(/(\p{Lu})(\p{Lu}\p{Ll})/gu, "$1 $2").match(/[\p{L}\p{N}\p{M}]+/gu) ?? []

// A name is made of each line, and the space before it stays.
const named = (join) => (text) => text.replace(/^(\s*)(.*\S)/gmu, (_, space, line) => space + join(wordsOf(line)))

/** @type {Record<string, (text: string) => string>} */
const CASES = {
    "UPPER CASE": (text) => text.toUpperCase(),
    "lower case": (text) => text.toLowerCase(),
    "Title Case": (text) => text.toLowerCase().replace(/(^|[\s"“„«(/-])(\p{L})/gu, (_, before, letter) => before + letter.toUpperCase()),
    "Sentence case": (text) => text.toLowerCase().replace(/(^\s*|[.!?]\s+|\n\s*)(\p{L})/gu, (_, before, letter) => before + letter.toUpperCase()),
    camelCase: named((words) => words.map((word, index) => index ? capital(word) : word.toLowerCase()).join("")),
    PascalCase: named((words) => words.map(capital).join("")),
    snake_case: named((words) => words.join("_").toLowerCase()),
    "kebab-case": named((words) => words.join("-").toLowerCase()),
    CONSTANT_CASE: named((words) => words.join("_").toUpperCase()),
}
const SHORT = 60

const short = (text) => { const line = text.trim().replace(/\s+/g, " "); return line.length > SHORT ? `${line.slice(0, SHORT)}…` : line }

function plugin(cl) {
    const selection = { kind: "text", current: "wholeSelectedText", preferCurrent: true, optional: true }
    // Without a selection it is the text that was copied, but for a private copy such as a password.
    const textOf = async (item, ctx) => item?.text ?? (typeof item === "string" ? item : await cl.contextValue(ctx, "clipboard") ?? "")

    // Pasted over the selection. A text from elsewhere is only copied, as nothing says where it belongs.
    async function give(item, text) {
        if (item?.id === "selectedText") return cl.executeCommand("system.paste", { text })
        await cl.executeCommand("system.copy", { text })
        cl.alert("Copied")
        return undefined
    }

    // jq and not JSON.parse, which rounds long numbers.
    const json = (id, title, options) => ({
        id: `text.${id}`, title, category: "Text", icon: { symbol: "curlybraces" }, requires: ["jqInstalled"], args: { item: selection },
        run: async ({ item }, ctx) => {
            const text = await textOf(item, ctx)
            if (!text.trim()) { cl.alert("No text selected or copied"); return undefined }
            const { code, stdout, stderr } = await cl.exec("jq", [...options(), "."], { input: text })
            if (code !== 0) { cl.alert(`This is not JSON: ${stderr.trim().split("\n")[0].replace(/^jq: (parse )?error[^:]*: /, "")}`); return undefined }
            return give(item, stdout.replace(/\n$/, ""))
        },
    })

    return {
        name: "text", displayName: "Text",
        description: "Changes the selected text in its place: formats JSON, and changes between upper and lower case, camelCase, snake_case and others. Without a selection it changes the text that you copied. JSON is formatted by jq, which macOS brings.",
        links: { jq: "https://jqlang.org" },
        configuration: { indent: { type: "integer", minimum: 1, maximum: 7, default: 2, description: "How many spaces each level of formatted JSON is indented." } },
        context: { jqInstalled: { title: "jq", instant: true, get: () => cl.host.hasProgram("jq"), hint: "brew install jq" } },
        commands: [
            { ...json("formatJson", "Format JSON", () => ["--indent", String(cl.setting("indent"))]), keywords: ["beautify", "pretty"] },
            { ...json("minifyJson", "Minify JSON", () => ["--compact-output"]), keywords: ["compact"] },
            {
                id: "text.changeCase", title: "Change Case…", category: "Text", keywords: ["uppercase", "lowercase", "camel", "snake"], icon: { symbol: "textformat" },
                args: {
                    item: selection,
                    form: { placeholder: "Into which form", options: async ({ item }, ctx) => { const text = await textOf(item, ctx); return Object.keys(CASES).map((name) => ({ label: name, value: name, description: short(CASES[name](text)) })) } },
                },
                run: async ({ item, form }, ctx) => {
                    const text = await textOf(item, ctx)
                    if (!text.trim()) { cl.alert("No text selected or copied"); return undefined }
                    if (!CASES[form]) { cl.alert(`There is no form "${form}"`); return undefined }
                    return give(item, CASES[form](text))
                },
            },
        ],
    }
}

module.exports = Object.assign(plugin, { CASES })
