/**
 * ## Changelog
 *
 * - 0.2.0 (2027-01-02): Tells other plugins which rows were used, for a search that finds its rows itself.
 *
 * ## For keys and plugins of your own
 *
 * - The ranker, and `ranking.reset` for one row and `ranking.resetAll`.
 * - `ranking.getUsed` with `{ kinds }` gives the ids of the used rows of these kinds, in the order of `ranking.usage`, `ranking.history` at most. It gives none if use does not count while you type.
 */

// The order of the rows: how well a row matches, and how it was used.

"use strict"

const { rowKey } = require("../core/kernel.js")

// One pick lowers what earlier picks count to this much, for the mix of last and often.
const FADE = 0.97
// The most rows that are remembered, for no text and for each text together.
const ROWS = 3000
// What was picked for a text is remembered for texts up to this length: a longer one is not typed again.
const TEXT_LENGTH = 24
// How much use counts beside a match, which is at most 1.
const BONUS = 0.3
const HEADINGS = { recency: "Recently used", frecency: "Often used", frequency: "Most used" }

module.exports = (cl) => {
    // For each row, and for each text and row: how often it was picked, the sum of its picks with
    // the older ones faded, and the number of its last pick.
    /** @type {Record<string, { count: number, sum: number, at: number }>} */
    let used = {}
    let picks = 0

    const faded = (entry) => entry.sum * FADE ** (picks - entry.at)
    const keyOf = (key, text) => `${text.trim().toLowerCase()}\n${key}`

    // What sorts the used rows, the higher the earlier.
    const values = {
        recency: (entry) => entry.at,
        frecency: faded,
        frequency: (entry) => entry.count + entry.at / (picks + 1),
    }
    // The same between 0 and 1, to be added to a match.
    const shares = {
        recency: (entry) => 1 / (1 + (picks - entry.at) / 10),
        frecency: (entry) => faded(entry) / (faded(entry) + 4),
        frequency: (entry) => entry.count / (entry.count + 8),
    }

    function add(key) {
        const entry = used[key]
        used[key] = { count: (entry?.count ?? 0) + 1, sum: (entry ? faded(entry) : 0) + 1, at: picks }
    }

    function picked(key, text) {
        picks++
        add(keyOf(key, ""))
        if (text.trim() && text.trim().length <= TEXT_LENGTH) add(keyOf(key, text))
        const keys = Object.keys(used)
        if (keys.length > ROWS) {
            const kept = keys.sort((a, b) => used[b].at - used[a].at).slice(0, ROWS * 0.9)
            used = Object.fromEntries(kept.map((each) => [each, used[each]]))
        }
    }

    function rank(found, text) {
        const value = values[cl.setting("usage")]
        const share = shares[cl.setting("usage")]
        const role = text.trim() ? cl.setting("whenTyped") : "first"
        const uses = new Map(found.map((entry) => [entry, used[keyOf(entry.key, "")]]))
        // Where use decides first, only so many of the used rows are in front.
        if (role === "first") {
            const front = found.filter((entry) => uses.get(entry)).sort((a, b) => value(uses.get(b)) - value(uses.get(a)))
            for (const entry of front.slice(cl.setting("history"))) uses.delete(entry)
        }
        const useOf = (entry) => { const use = uses.get(entry); return use ? value(use) : -1 }

        // The row picked last for this very text gets 1, the one before it a half, and so on. It does
        // not fade: what a text stands for stays until another row is picked for it.
        const learned = new Map()
        if (text.trim() && cl.setting("learn")) {
            const before = found.flatMap((entry) => { const use = used[keyOf(entry.key, text)]; return use ? [{ entry, value: value(use) }] : [] })
            before.sort((a, b) => b.value - a.value).forEach(({ entry }, index) => learned.set(entry, 1 / (index + 1)))
        }

        const scored = found.map((entry, index) => {
            const use = uses.get(entry)
            return { entry, index, use: role === "ignore" ? -1 : useOf(entry), learned: learned.get(entry) ?? 0, match: entry.score + (role === "bonus" && use ? BONUS * share(use) : 0) }
        })
        const byUse = (a, b) => b.use - a.use
        const byMatch = (a, b) => (b.match + b.learned) - (a.match + a.learned)
        const byName = (a, b) => a.use < 0 && b.use < 0 ? a.entry.row.label.localeCompare(b.entry.row.label) : 0
        const orders = [...(role === "first" ? [(a, b) => b.learned - a.learned, byUse, byMatch] : [byMatch, byUse]), ...(cl.setting("unused") === "alphabetical" ? [byName] : [])]
        scored.sort((a, b) => orders.reduce((sofar, order) => sofar || order(a, b), 0) || a.index - b.index)
        // A list of which nothing or everything was used needs no headings.
        const isUsed = (each) => each.use >= 0 || each.learned > 0
        // Unless use decides first, the used rows are among the others.
        if (role !== "first" || !cl.setting("sections") || !scored.some(isUsed) || scored.every(isUsed)) return scored.map((each) => each.entry)
        return scored.map((each) => ({ ...each.entry, section: isUsed(each) ? HEADINGS[cl.setting("usage")] : "Other" }))
    }

    /** @param {{ kinds: string[] }} what @returns {string[]} */
    function getUsed({ kinds }) {
        if (cl.setting("quickOpen.ranker") !== "ranking" || cl.setting("whenTyped") === "ignore") return []
        const value = values[cl.setting("usage")]
        const found = Object.keys(used).filter((key) => kinds.some((kind) => key.startsWith(`\n${kind}:`))).sort((a, b) => value(used[b]) - value(used[a]))
        return found.slice(0, cl.setting("history")).map((key) => key.slice(key.indexOf(":") + 1))
    }

    function forget(key) {
        for (const each of Object.keys(used)) if (key === undefined || each.endsWith(`\n${key}`)) delete used[each]
    }

    function load(saved) {
        if (saved?.used) { ({ used, picks } = saved); return }
        // What the launcher kept up to 0.70: a count and the time of the last pick.
        const old = [
            ...Object.entries(saved?.frecency?.entries ?? {}).map(([key, entry]) => [keyOf(key, ""), entry]),
            ...Object.entries(saved?.learned?.entries ?? {}),
        ].sort(([, a], [, b]) => a.last - b.last)
        picks = old.length
        used = Object.fromEntries(old.map(([key, entry], index) => [key, { count: Math.max(1, Math.round(entry.rank)), sum: entry.rank, at: index + 1 }]))
    }

    const like = (title, matchType, usage, whenTyped, learn, more = {}) => ({
        title, settings: { ...(matchType ? { "quickOpen.matchType": matchType } : {}), "quickOpen.ranker": "ranking", ...(usage ? { "ranking.usage": usage } : {}), "ranking.whenTyped": whenTyped, "ranking.learn": learn, "ranking.unused": "given", ...more },
    })

    return {
        name: "ranking", displayName: "Ranking", version: "0.2.0", configurationDefaults: { "quickOpen.ranker": "ranking" },
        description: "Orders the rows by how well they match and by what you used. Press cmd+k on a row and pick Reset Ranking to forget its use.",
        categories: ["The Launcher"],
        configuration: {
            usage: {
                category: "Search", order: 3, type: "string", default: "recency", enum: ["recency", "frecency", "frequency"], enumItemLabels: ["Last used", "Last and often used", "Most used"],
                enumDescriptions: ["What you used last comes first.", "What you use often comes first, and older use counts less.", "What you used most comes first."],
                description: "Which of the rows you used come first.",
            },
            whenTyped: {
                category: "Search", order: 4, type: "string", default: "bonus", enum: ["ignore", "tiebreak", "bonus", "first"], enumItemLabels: ["Nothing", "Decides between equal matches", "Counts beside the match", "Decides first"],
                enumDescriptions: ["Only the match counts.", "The better match comes first; use decides when two match as well.", "A row you use can pass a slightly better match, not a much better one.", "Rows you used come before all others that match, as in VS Code's command palette."],
                description: "What your use does once you type. With nothing typed it always decides.",
            },
            history: { category: "Search", order: 3.1, type: "integer", minimum: 0, default: 50, description: "How many of the rows you used come first, where your use decides." },
            unused: {
                category: "Search", order: 3.2, type: "string", default: "given", enum: ["given", "alphabetical"], enumItemLabels: ["As given", "Alphabetical"],
                enumDescriptions: ["As the list gives them: commands and apps by name, tabs and windows as they are open, and so on.", "All by name, whatever they are."],
                description: "The order of the rows you did not use.",
            },
            sections: { category: "Search", order: 3.3, type: "boolean", default: true, description: "Says where the rows you used begin, and where the others do. While you type it does so if use decides first." },
            learn: { category: "Search", order: 5, type: "boolean", default: true, description: "Puts first what you picked for the same text before." },
        },
        // Read in the tools' code or documentation on 2026-12-30. They come close: a tool can have its own
        // scores, or put a full match first.
        presets: [
            like("Command Layer", "fuzzy", "recency", "bonus", true),
            like("VS Code, command palette", "words", "recency", "first", false, { "ranking.unused": "alphabetical" }),
            like("Albert", undefined, "recency", "first", false),
            like("zoxide", "contiguous", "frecency", "first", false),
            like("rofi", "contiguous", "frequency", "first", false),
            like("Raycast", undefined, "frecency", "tiebreak", true),
            like("Flow Launcher", undefined, "frequency", "bonus", true),
            like("PowerToys Run", undefined, "frequency", "bonus", false),
            like("fzf", "fuzzy", undefined, "ignore", false),
            like("dmenu", "contiguous", undefined, "ignore", false),
        ],
        rankers: { ranking: { displayName: "By match and use", load, save: () => ({ used, picks }), picked, rank, forget } },
        commands: [
            { id: "ranking.getUsed", after: "stay", run: getUsed },
            { id: "ranking.reset", title: "Reset Ranking", description: "Forgets the use of one row.", category: "Ranking", icon: { symbol: "arrow.counterclockwise" }, palette: false, args: { row: { when: "isRanked" } }, run: async ({ row }) => { await cl.executeCommand("quickOpen.resetRanking", { row }); cl.alert(`Its use is forgotten: ${row.label}`) } },
            { id: "ranking.resetAll", title: "Reset Ranking of Everything", description: "Forgets the use of every row.", category: "Ranking", icon: { symbol: "arrow.counterclockwise" }, confirm: "Forget what you used, for every row?", run: () => cl.executeCommand("quickOpen.resetRanking") },
        ],
        context: { isRanked: { item: true, get: (ctx, row) => keyOf(rowKey(row), "") in used } },
    }
}
