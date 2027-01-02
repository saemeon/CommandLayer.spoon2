// The open tabs of Safari, as its script gives them, and a default browser.

"use strict"

const SAFARI = "com.apple.Safari"
const TABS = [["https://www.example.com/news", "News of the Day"], ["https://travel.example.com/lisbon", "Lisbon: a Weekend on Foot"], ["https://mail.example.com", "Inbox"],
    ["https://rail.example.com/tickets", "Tickets to Lisbon"], ["https://recipes.example.com/soup", "Soup with Lentils"], ["https://docs.example.com/plan", "Plan for the Spring"]]

module.exports = {
    uses: ["apps"],
    services: {
        expand: (path) => path, defaultBrowser: () => SAFARI, env: () => undefined, fs: { modified: () => 0, read: () => null, exists: () => false },
        applications: { running: () => [{ id: SAFARI }], frontmost: () => ({ id: SAFARI, name: "Safari" }) },
    },
    answers: (command, args) => command === "/usr/bin/osascript" && args[1].includes("set out to") ? {
        stdout: TABS.map(([url, title], index) => `1\t${index + 1}\t${index === 0}\t${url}\t${title}`).join("\n"),
    } : undefined,
}
