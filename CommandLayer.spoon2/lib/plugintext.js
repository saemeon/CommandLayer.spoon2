// The comment at the top of a plugin's file, as Markdown in sections. Any section is allowed. Those
// in SUPPORTED have a place of their own, on the website or in the settings window.

"use strict"

const SUPPORTED = { setup: "Before you start", changelog: "Changelog", others: "For keys and plugins of your own" }

/**
 * The sections in their order. What comes before the first heading has the title "".
 * @param {string} source The text of the file
 * @returns {{ title: string, text: string }[]}
 */
function sectionsOf(source) {
    const comment = /^\/\*\*\n([\s\S]*?)\n ?\*\/(?:\n|$)/.exec(source)?.[1] ?? ""
    /** @type {{ title: string, lines: string[] }[]} */
    const sections = [{ title: "", lines: [] }]
    let isCode = false
    for (const line of comment.split("\n").map((each) => each.replace(/^ ?\* ?/, ""))) {
        if (line.startsWith("```")) isCode = !isCode
        const title = isCode ? undefined : /^## +(.+?) *$/.exec(line)?.[1]
        if (title) sections.push({ title, lines: [] })
        else sections[sections.length - 1].lines.push(line)
    }
    return sections.map(({ title, lines }) => ({ title, text: lines.join("\n").trim() })).filter(({ title, text }) => title || text)
}

/**
 * The text of a supported section, in any case of its letters; "" without one.
 * @param {{ title: string, text: string }[]} sections
 * @param {keyof typeof SUPPORTED} name
 */
const supported = (sections, name) => sections.filter((each) => each.title.toLowerCase() === SUPPORTED[name].toLowerCase()).map(({ text }) => text).join("\n\n")

/** @param {{ title: string }} section */
const isSupported = ({ title }) => Object.values(SUPPORTED).some((each) => each.toLowerCase() === title.toLowerCase())

module.exports = { SUPPORTED, sectionsOf, supported, isSupported }
