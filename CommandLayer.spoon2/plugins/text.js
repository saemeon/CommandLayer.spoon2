/**
 * - `Format JSON`, `Minify JSON` and `Change Case…` change the selected text in its place. Without a selection they take the text that you copied, and copy the result. The two for JSON need `jq`: `brew install jq`.
 * - `Encode or Decode…` does the same for Base64 and for text in a web address. It shows each result before you pick.
 * - `Copy Hash…` copies the SHA-256, SHA-512, SHA-1 or MD5 of the selected text, or of the file selected in Finder. `Paste UUID` pastes a new one.
 * - `Count Words` shows the words, characters and lines of the selected text, or of the text that you copied.
 * - `Generate Password` copies a new password of 20 characters. It is not shown. It is marked as private, as password managers do it, so a clipboard history such as Maccy leaves it out. `text.passwordLength` and `text.passwordSigns` change what it is made of.
 * - `Paste as Plain Text` pastes what you copied without its formatting. `Paste as Markdown` keeps headings, links and lists as Markdown. It needs [pandoc](https://pandoc.org): `brew install pandoc`. After either command, the clipboard holds the text as it was pasted.
 *
 * ```launcher
 * # Each form of the selected text is shown before you pick one
 * type change case
 * press return
 * type case
 * ```
 *
 * ## Changelog
 *
 * - 0.1.2 (2027-01-02): No change for you: shared code.
 * - 0.1.1 (2027-01-02): "Copied" comes from the plugin System, as everywhere.
 *
 * ## For keys and plugins of your own
 *
 * - Context keys: `jqInstalled`, `pandocInstalled`.
 * - `text.formatJson`, `text.minifyJson` with `{ item }`, `text.changeCase`, `text.encode`, `text.copyHash` with `{ item, form }`, `text.pastePlain`, `text.pasteMarkdown`, `text.pasteUuid`, `text.count` with `{ item }`, `text.generatePassword`.
 */

// Changes the selected text in its place: JSON through jq, upper and lower case, Base64 and web
// addresses. Pastes what was copied without its formatting or as Markdown, counts words, and makes hashes,
// UUIDs and passwords.

"use strict"

const { firstLine } = require("../lib/failed.js")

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

const HASHES = { "SHA-256": "256", "SHA-512": "512", "SHA-1": "1", MD5: null }
// What a text that was no text before it was encoded looks like.
const NO_TEXT = /[\0\ufffd]/

// Without the letters and digits that look like another one: l, I, O, 0 and 1.
const LETTERS = ["abcdefghijkmnopqrstuvwxyz", "ABCDEFGHJKLMNPQRSTUVWXYZ", "23456789"]
const SIGNS = "-_.!?@#%+=*:"

/**
 * A password with at least one character of each set; each that fits is equally likely.
 * @param {number[]} bytes Random, from 0 to 255
 * @param {number} length
 * @param {string[]} sets
 * @returns {string | null} null when the bytes do not give one
 */
function passwordFrom(bytes, length, sets) {
    const all = sets.join("")
    // A byte above the last whole multiple would make the first characters likelier.
    const indexes = bytes.filter((byte) => byte < 256 - 256 % all.length).map((byte) => byte % all.length)
    for (let from = 0; from + length <= indexes.length; from += length) {
        const password = indexes.slice(from, from + length).map((index) => all[index]).join("")
        if (sets.every((set) => [...set].some((character) => password.includes(character)))) return password
    }
    return null
}

/** As a word processor counts: what stands between spaces and has a letter or a digit is a word. */
function countsOf(text) {
    const characters = [...text.replace(/\r\n/g, "\n")]
    return {
        words: text.split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word)).length,
        characters: characters.filter((each) => each !== "\n").length,
        withoutSpaces: characters.filter((each) => !/\s/.test(each)).length,
        lines: text.split("\n").filter((line) => line.trim()).length,
    }
}

const short = (text) => { const line = text.trim().replace(/\s+/g, " "); return line.length > SHORT ? `${line.slice(0, SHORT)}…` : line }

function plugin(cl) {
    const selection = { kind: "text", current: "wholeSelectedText", preferCurrent: true, optional: true }
    // Without a selection it is the text that was copied, but for a private copy such as a password.
    // One that is too long to read is not no selection: the copied text would stand for it unasked.
    async function textOf(item, ctx) {
        if (item) return item.text ?? (typeof item === "string" ? item : "")
        if (await cl.contextValue(ctx, "selectionTooLong")) return ""
        return await cl.contextValue(ctx, "clipboard") ?? ""
    }

    // Pasted over the selection. A text from elsewhere is only copied, as nothing says where it belongs.
    async function give(item, text) {
        if (item?.id === "selectedText") return cl.executeCommand("system.paste", { text })
        await cl.executeCommand("system.copy", { text })
        return undefined
    }

    // jq and not JSON.parse, which rounds long numbers.
    const json = (id, title, options) => ({
        id: `text.${id}`, title, category: "Text", icon: { symbol: "curlybraces" }, requires: ["jqInstalled"], args: { item: selection },
        run: async ({ item }, ctx) => {
            const text = await textOf(item, ctx)
            if (!text.trim()) { cl.alert(await nothing(ctx)); return undefined }
            const { code, stdout, stderr } = await cl.exec("jq", [...options(), "."], { input: text })
            if (code !== 0) { cl.alert(`This is not JSON: ${firstLine(stderr).replace(/^jq: (parse )?error[^:]*: /, "")}`); return undefined }
            return give(item, stdout.replace(/\n$/, ""))
        },
    })

    const NOTHING = "No text selected or copied"
    const nothing = async (ctx) => await cl.contextValue(ctx, "selectionTooLong") ? "The selected text is too long" : NOTHING
    const HANDED = { item: selection }

    /** The text in another code; undefined when it is not in the one that it is read from. */
    async function base64(text, options, end = (each) => each) {
        const { code, stdout } = await cl.exec("/usr/bin/base64", options, { input: text })
        return code === 0 && stdout && !NO_TEXT.test(stdout) ? end(stdout) : undefined
    }
    /** @type {Record<string, (text: string) => Promise<string | undefined>>} */
    const codes = {
        "Encode as Base64": (text) => base64(text, [], (given) => given.replace(/\s+/g, "")),
        "Decode from Base64": (text) => base64(text.replace(/\s+/g, ""), ["-D"]),
        "Encode for a URL": async (text) => encodeURIComponent(text),
        "Decode from a URL": async (text) => { try { return decodeURIComponent(text.replace(/\+/g, " ")) } catch { return undefined } },
    }

    async function codeRows({ item }, ctx) {
        const text = await textOf(item, ctx)
        const given = await Promise.all(Object.entries(codes).map(async ([name, change]) => ({ name, result: text && await change(text) })))
        return given.filter(({ result }) => result !== undefined && result !== "" && result !== text).map(({ name, result }) => ({ label: name, value: name, description: short(result) }))
    }

    // Of the selected text, else of the file selected in Finder, else of the copied text.
    async function hash({ item: given, form }, ctx) {
        const item = given ?? await cl.contextValue(ctx, "finderSelection")
        if (!Object.hasOwn(HASHES, form)) { cl.alert(`There is no hash "${form}"`); return undefined }
        const text = item?.path ? undefined : await textOf(item, ctx)
        if (text === "") { cl.alert(await nothing(ctx)); return undefined }
        const [program, options] = HASHES[form] ? ["/usr/bin/shasum", ["-a", HASHES[form]]] : ["/sbin/md5", ["-q"]]
        const { code, stdout } = await cl.exec(program, item?.path ? [...options, item.path] : options, text === undefined ? {} : { input: text })
        const [sum] = /[0-9a-f]{32,}/.exec(stdout) ?? []
        if (code !== 0 || !sum) { cl.alert("The hash could not be made"); return undefined }
        await cl.executeCommand("system.copy", { text: sum })
        cl.alert(`Copied the ${form} of ${item?.path ? item.label ?? "the file" : "the text"}`)
        return undefined
    }

    async function count({ item }, ctx) {
        const text = await textOf(item, ctx)
        if (!text.trim()) { cl.alert(await nothing(ctx)); return undefined }
        const counts = countsOf(text)
        const said = (number, unit) => `${number.toLocaleString()} ${unit}${number === 1 ? "" : "s"}`
        cl.alert(`${item ? "" : "Copied text: "}${said(counts.words, "word")}\n${said(counts.characters, "character")}, ${counts.withoutSpaces.toLocaleString()} without spaces\n${said(counts.lines, "line")} with text`)
        return counts
    }

    async function generatePassword() {
        const length = cl.setting("passwordLength")
        // macOS's own source of random numbers for keys. 16 times as many as needed, as some are left out.
        const { code, stdout } = await cl.exec("/usr/bin/openssl", ["rand", "-hex", String(length * 16)])
        const bytes = code === 0 ? (stdout.match(/[0-9a-f]{2}/g) ?? []).map((each) => parseInt(each, 16)) : []
        const password = passwordFrom(bytes, length, cl.setting("passwordSigns") ? [...LETTERS, SIGNS] : LETTERS)
        if (!password) { cl.alert("No password could be made"); return }
        await cl.executeCommand("system.copy", { text: password, isPrivate: true })
        cl.alert(`Copied a password of ${length} characters`)
    }

    // `clipboard` is empty for a private copy, so the formatted form of one is not read either.
    async function pasteAs(isMarkdown, ctx) {
        const text = await cl.contextValue(ctx, "clipboard")
        if (!text) { cl.alert("No text is copied"); return undefined }
        const html = isMarkdown ? cl.host.clipboard.readHTML() : null
        if (!html) return cl.executeCommand("system.paste", { text })
        const { code, stdout } = await cl.exec("pandoc", ["--from", "html-native_divs-native_spans", "--to", "gfm-raw_html", "--wrap", "none"], { input: html })
        if (code !== 0) { cl.alert("pandoc could not read what is copied"); return undefined }
        return cl.executeCommand("system.paste", { text: stdout.trim() })
    }

    return {
        name: "text", displayName: "Text", version: "0.1.2",
        description: "Changes the selected or copied text: upper and lower case, JSON (with jq), Base64 and web addresses. Pastes a copy without its formatting, or as Markdown (with pandoc). Counts words, and makes hashes, UUIDs and passwords.",
        categories: ["Text"],
        permissions: { "Control of Other Apps": "to read the selected text and to paste" },
        links: { jq: "https://jqlang.org", pandoc: "https://pandoc.org" },
        configuration: {
            indent: { type: "integer", minimum: 1, maximum: 7, default: 2, description: "How many spaces each level of formatted JSON is indented." },
            passwordLength: { type: "integer", minimum: 12, maximum: 128, default: 20, description: "How many characters a generated password has." },
            passwordSigns: { type: "boolean", default: true, description: `Whether a generated password has signs (${SIGNS}) beside letters and digits.` },
        },
        context: { jqInstalled: { title: "jq", instant: true, get: () => cl.host.hasProgram("jq"), hint: "brew install jq" }, pandocInstalled: { title: "pandoc", instant: true, get: () => cl.host.hasProgram("pandoc"), hint: "brew install pandoc" } },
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
                    if (!text.trim()) { cl.alert(await nothing(ctx)); return undefined }
                    if (!CASES[form]) { cl.alert(`There is no form "${form}"`); return undefined }
                    return give(item, CASES[form](text))
                },
            },
            {
                id: "text.encode", title: "Encode or Decode…", description: "Turns a text into Base64 or a web address, or back.", category: "Text", keywords: ["base64", "url", "percent", "escape"], icon: { symbol: "arrow.left.arrow.right" },
                args: { ...HANDED, form: { placeholder: "Into which form", options: codeRows, empty: NOTHING } },
                run: async ({ item, form }, ctx) => {
                    if (!Object.hasOwn(codes, form)) { cl.alert(`There is no form "${form}"`); return undefined }
                    const text = await textOf(item, ctx)
                    const result = text && await codes[form](text)
                    if (!result) { cl.alert(text ? "The text is not in that form" : await nothing(ctx)); return undefined }
                    return give(item, result)
                },
            },
            {
                id: "text.copyHash", title: "Copy Hash…", category: "Text", keywords: ["checksum", "sha256", "md5"], icon: { symbol: "number" },
                args: { item: { ...selection, kind: ["text", "file"] }, form: { placeholder: "Which hash", options: Object.keys(HASHES) } }, run: hash,
            },
            {
                id: "text.pasteUuid", title: "Paste UUID", category: "Text", keywords: ["guid", "random", "insert"], icon: { symbol: "key" },
                run: async () => cl.executeCommand("system.paste", { text: (await cl.exec("/usr/bin/uuidgen", [])).stdout.trim().toLowerCase() }),
            },
            { id: "text.count", title: "Count Words", category: "Text", keywords: ["word count", "characters", "length"], icon: { symbol: "number" }, args: HANDED, run: count },
            { id: "text.generatePassword", title: "Generate Password", description: "Copies a new password, without showing it.", category: "Text", keywords: ["random", "secure", "secret"], icon: { symbol: "key" }, run: generatePassword },
            { id: "text.pastePlain", title: "Paste as Plain Text", description: "Pastes what you copied without its formatting.", category: "Text", keywords: ["formatting", "unformatted"], icon: { symbol: "doc.plaintext" }, run: (args, ctx) => pasteAs(false, ctx) },
            { id: "text.pasteMarkdown", title: "Paste as Markdown", description: "Pastes what you copied as Markdown.", category: "Text", keywords: ["pandoc", "html"], icon: { symbol: "doc.text" }, requires: ["pandocInstalled"], run: (args, ctx) => pasteAs(true, ctx) },
        ],
    }
}

module.exports = Object.assign(plugin, { CASES, passwordFrom, countsOf })
