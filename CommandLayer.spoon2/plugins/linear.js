/**
 * ```launcher
 * # First your open issues, then a search of all issues
 * type linear
 * press return
 * type login
 * ```
 *
 * ## Before you start
 *
 * Make a personal API key in Linear's settings, under [Security & Access](https://linear.app/settings/account/security). The permission "Read" is enough. If you cannot make one, an admin of the workspace has to allow keys of members.
 *
 * Enter it with `Set Token…`. It is kept in the [Keychain](../configure/settings.md#keys-and-tokens).
 *
 * ## Use it
 *
 * - **Linear** lists the open issues that are assigned to you. A text searches all issues. Pick one to open it. `cmd+k` copies its ID, its link or its branch name.
 * - `Linear: New Issue…` opens Linear's own page with your title.
 * - The launcher changes nothing in Linear.
 *
 * ## For keys and plugins of your own
 *
 * - Kinds of rows: `linearIssue` (with `identifier`, `url`, `branchName`).
 * - `linear.open`, `linear.copyId`, `linear.copyLink`, `linear.copyBranchName` with `{ issue }`, `linear.newIssue` with `{ query }`; the source `linear.issues`, a search; off as shipped. Read only.
 */

// Linear through its GraphQL API (https://linear.app/developers/graphql): your open issues, and a
// search. It only reads; a new issue is made on Linear's own page.

"use strict"

const { account } = require("../lib/account.js")

const API = "https://api.linear.app/graphql"
const MOST = 50
const FIELDS = "id identifier title url branchName state { name type } team { name } project { name }"
const OPEN_ISSUES = `query($first: Int!) { viewer { assignedIssues(first: $first, orderBy: updatedAt, filter: { state: { type: { nin: ["completed", "canceled", "duplicate"] } } }) { nodes { ${FIELDS} } } } }`
const SEARCH = `query($first: Int!, $term: String!) { searchIssues(first: $first, term: $term) { nodes { ${FIELDS} } } }`

const SYMBOLS = { started: "circle.lefthalf.filled", completed: "checkmark.circle", canceled: "xmark.circle", duplicate: "xmark.circle" }

// Linear can answer with 200 and a list of errors.
function mistakeOf(answer) {
    const { message, extensions = {} } = answer?.errors?.[0] ?? {}
    if (!answer?.errors?.length) return undefined
    if (extensions.code === "AUTHENTICATION_ERROR") return { needsToken: true }
    if (extensions.code === "RATELIMITED") return { reason: "too many requests, try again in a minute" }
    return { reason: extensions.userPresentableMessage || message }
}

module.exports = (cl) => {
    // Linear takes a key of a person without "Bearer".
    const { request, notice } = account(cl, { name: "linear", displayName: "Linear", scheme: "", mistakeOf })

    const rowOf = ({ id, identifier, title, url, branchName, state, team, project }) => ({
        kind: "linearIssue", id, identifier, url, branchName, label: title,
        description: [identifier, state?.name, project?.name ?? team?.name].filter(Boolean).join(" · "),
        icon: { symbol: SYMBOLS[state?.type] ?? "circle" }, command: "linear.open",
    })

    async function rows(query, ctx, signal) {
        const term = query.trim()
        try {
            const { data } = await request(API, { data: term ? { query: SEARCH, variables: { first: MOST, term } } : { query: OPEN_ISSUES, variables: { first: MOST } }, signal }) ?? {}
            return ((term ? data?.searchIssues : data?.viewer?.assignedIssues)?.nodes ?? []).map(rowOf)
        } catch (error) {
            return signal?.aborted ? [] : [notice(error)]
        }
    }

    const command = (id, title, symbol, run) => ({
        id: `linear.${id}`, title, category: "Linear", icon: { symbol }, palette: false, args: { issue: { kind: "linearIssue", pick: "linear.issues" } }, run,
    })
    const copy = (field) => ({ issue }) => cl.executeCommand("system.copy", { text: issue[field] })

    return {
        name: "linear", displayName: "Linear", version: "0.1.0",
        description: "Lists the open issues that are assigned to you in Linear, and finds any issue by its text. Opens one, or copies its ID, link or branch name. Needs an API key that you make in Linear, and changes nothing there.",
        categories: ["Work with Others"],
        privacy: "Your token and what you search for go to Linear.",
        links: { Linear: "https://linear.app" },
        configurationDefaults: { "linear.enabled": false },
        configuration: { token: { type: "string", secret: true, description: "Your personal API key, with the permission Read. Make one at linear.app/settings/account/security." } },
        pickers: [{ name: "linear", title: "Linear", placeholder: "Search issues", description: "Your open issues in Linear, and a search of all issues.", empty: "No issues", order: "given" }],
        // Linear allows thirty searches in a minute.
        sources: { "linear.issues": { mode: "search", delay: 0.6, kinds: ["linearIssue"], pickers: ["linear"], rows } },
        commands: [
            command("open", "Open in Linear", "arrow.up.forward.app", ({ issue }) => cl.executeCommand("system.open", { target: issue.url })),
            command("copyId", "Copy Issue ID", "number", copy("identifier")),
            command("copyLink", "Copy Link", "link", copy("url")),
            command("copyBranchName", "Copy Branch Name", "arrow.triangle.branch", copy("branchName")),
            {
                id: "linear.newIssue", title: "New Issue ${query}", category: "Linear", icon: { symbol: "plus.circle" }, args: { query: { text: true, placeholder: "Title of the issue" } },
                run: ({ query }) => cl.executeCommand("system.open", { target: `https://linear.new?title=${encodeURIComponent(query)}` }),
            },
        ],
    }
}
