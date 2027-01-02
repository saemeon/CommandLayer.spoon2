// A person's open pull requests, as `gh` gives them.

"use strict"

const PULL_REQUESTS = [
    [42, "Find a page by its commands", "ada/website", "2027-01-02"], [17, "Draw the search box in dark mode", "ada/launcher", "2026-12-30"],
    [318, "Correct two links in the guide", "example/handbook", "2026-12-21"], [12, "Search in the file names too", "ada/launcher", "2026-12-18"],
].map(([number, title, nameWithOwner, day]) => ({ number, title, url: `https://github.com/${nameWithOwner}/pull/${number}`, repository: { nameWithOwner }, updatedAt: `${day}T09:00:00Z` }))

module.exports = { answers: (command, args) => command === "gh" && args[1] === "prs" ? { stdout: JSON.stringify(PULL_REQUESTS) } : undefined }
