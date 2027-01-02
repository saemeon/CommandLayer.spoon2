// Three tabs of a browser.

"use strict"

const TABS = [["How to prune a rose", "videos.example.com/rose"], ["Weather in Lisbon", "weather.example.com/lisbon"], ["Shopping list", "notes.example.com/shopping"]]
    .map(([label, address]) => ({ kind: "tab", id: `https://${address}`, url: `https://${address}`, label, description: address, icon: { symbol: "globe" } }))

module.exports = { uses: ["terminal", () => ({ name: "browser", kinds: { tab: "url" }, sources: { "browser.tabs": { mode: "list", kinds: ["tab"], pickers: ["root"], rows: () => TABS } } })] }
