// The folders that zoxide counts, the most visited first.

"use strict"

const FOLDERS = ["Git/website", "Documents/Taxes", "Git/thesis", "Git/thesis/figures", "Pictures/Lisbon"].map((path) => `/Users/me/${path}`)

module.exports = { services: { home: "/Users/me" }, answers: (command) => command === "zoxide" ? { stdout: FOLDERS.join("\n") } : undefined }
