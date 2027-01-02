// A few pages and databases, as Notion's search gives them.

"use strict"

const PAGES = [["page", "Plan for the spring", "2027-01-02"], ["data_source", "Reading list", "2027-01-01"],
    ["page", "Travel plan: Lisbon", "2026-12-28"], ["page", "Notes from the workshop", "2026-12-20"], ["data_source", "Meal plan", "2026-12-11"]]
    .map(([object, title, day], index) => ({
        object, id: `page-${index + 1}`, url: `https://www.notion.com/made-up-${index + 1}`, last_edited_time: `${day}T09:00:00.000Z`,
        ...(object === "page" ? { properties: { Name: { type: "title", title: [{ plain_text: title }] } } } : { title: [{ plain_text: title }] }),
    }))

module.exports = {
    services: { secrets: { get: async () => "made-up", keys: () => [] } },
    answers: (command, args, { input = "" } = {}) => {
        const query = /\\"query\\":\\"([^\\]*)/.exec(input)?.[1].toLowerCase() ?? ""
        return command === "/usr/bin/curl" ? { stdout: `${JSON.stringify({ results: PAGES.filter((page) => JSON.stringify(page).toLowerCase().includes(query)) })}\n200` } : undefined
    },
}
