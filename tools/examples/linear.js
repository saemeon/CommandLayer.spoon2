// The open issues of a person, and those that a search finds.

"use strict"

const ISSUE = (identifier, title, state, type, project) => ({
    id: identifier, identifier, title, url: `https://linear.app/example/issue/${identifier}`, branchName: identifier.toLowerCase(),
    state: { name: state, type }, team: { name: "Web" }, project: { name: project },
})
const MINE = [ISSUE("WEB-42", "Search finds no page with an umlaut", "In Progress", "started", "Website"),
    ISSUE("WEB-38", "Shorten the front page", "Todo", "unstarted", "Website"), ISSUE("APP-17", "Login fails without a network", "In Review", "started", "App")]
const OTHERS = [ISSUE("APP-9", "Login with a passkey", "Backlog", "backlog", "App"), ISSUE("WEB-21", "Login page is slow", "Done", "completed", "Website")]

module.exports = {
    services: { secrets: { get: async () => "made-up", keys: () => [] } },
    answers: (command, args, { input = "" } = {}) => {
        const term = /\\"term\\":\\"([^\\]*)/.exec(input)?.[1].toLowerCase()
        const nodes = [...MINE, ...OTHERS].filter(({ title }) => title.toLowerCase().includes(term))
        return command === "/usr/bin/curl" ? { stdout: `${JSON.stringify({ data: term ? { searchIssues: { nodes } } : { viewer: { assignedIssues: { nodes: MINE } } } })}\n200` } : undefined
    },
}
