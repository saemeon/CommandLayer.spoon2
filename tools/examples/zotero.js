// A small library, as Zotero's own API gives it. The authors and titles are made up.

"use strict"

const ITEMS = [["Trade after the Storm", "Adams and Brown", "2024", "adams2024trade"], ["Counting What Is Missing", "Clark", "2019", "clark2019counting"],
    ["Networks of Small Firms", "Davis et al.", "2022", "davis2022networks"], ["A Short History of Maps", "Evans", "2011", "evans2011maps"],
    ["Errors in Household Surveys", "Brown", "2021", "brown2021errors"]]
    .map(([title, creatorSummary, parsedDate, citationKey], index) => ({
        key: `ITEM${index + 1}`, meta: { creatorSummary, parsedDate }, data: { itemType: index === 3 ? "book" : "journalArticle", title, citationKey },
    }))

module.exports = {
    services: { fs: { exists: () => true } },
    answers: (command, args) => {
        const text = args.find((each) => each.startsWith("q="))?.slice(2).toLowerCase() ?? ""
        return command === "/usr/bin/curl" ? { stdout: JSON.stringify(ITEMS.filter((item) => JSON.stringify(item).toLowerCase().includes(text))) } : undefined
    },
}
