// What was used last: two projects, two tabs, two windows and two apps.

"use strict"

const made = (source, kind, symbol, entries) => () => ({ name: source.split(".")[0], sources: { [source]: {
    mode: "list", kinds: [kind], pickers: ["recent"], rows: () => entries.map(([label, description]) => ({ kind, id: label, label, description, icon: { symbol } })),
} } })

module.exports = {
    uses: [
        made("projects", "project", "folder", [["website", "~/Git/website"], ["thesis", "~/Git/thesis"]]),
        made("browser.tabs", "tab", "globe", [["Weather in Lisbon", "weather.example.com"], ["How to prune a rose", "garden.example.com"]]),
        made("windows", "window", "macwindow", [["Inbox", "Mail"], ["Lisbon in May", "Notes"]]),
        made("apps.recent", "app", "app", [["Calendar", "App"], ["Safari", "App"]]),
    ],
}
