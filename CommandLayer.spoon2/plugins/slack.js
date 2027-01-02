/**
 * ```launcher
 * # A channel or a person is found by name
 * type slack
 * press return
 * type da
 * ```
 *
 * ## Before you start
 *
 * Slack gives a token only to an app, so you make a small one for yourself:
 *
 * 1. Open [this page of Slack](https://api.slack.com/apps?new_app=1&manifest_json=%7B%22display_information%22%3A%7B%22name%22%3A%22Command%20Layer%22%7D%2C%22oauth_config%22%3A%7B%22scopes%22%3A%7B%22user%22%3A%5B%22channels%3Aread%22%2C%22groups%3Aread%22%2C%22users%3Aread%22%2C%22search%3Aread%22%5D%7D%7D%7D). The name and the permissions are filled in. Pick your workspace and create the app.
 * 2. Pick "Install to Workspace" and allow it. Some workspaces ask an admin first.
 * 3. Copy the "User OAuth Token" under "OAuth & Permissions". It begins with `xoxp-`.
 *
 * Enter it with `Set Token…`. It is kept in the [Keychain](../configure/settings.md#keys-and-tokens).
 *
 * ## Use it
 *
 * - **Slack** lists your channels and the people of the workspace. A pick opens it in Slack's app. The list is read again after an hour.
 * - **Slack Messages** finds messages, the latest first. It takes Slack's own words too, such as `from:@kim` and `in:#general`. Slack calls this way of searching old, so it could stop working.
 * - The launcher only reads, and sends no message.
 *
 * ## For keys and plugins of your own
 *
 * - Kinds of rows: `slackChat` (with `type`, `team`), `slackMessage` (with `url`).
 * - `slack.open` with `{ chat }`, `slack.openMessage` and `slack.copyLink` with `{ message }`; the sources `slack.chats` and `slack.messages`; off as shipped. Read only.
 */

// Slack through its Web API (https://docs.slack.dev/apis/web-api/): your channels, the people, and a
// search of messages. It only reads; Slack's own links open what you pick.

"use strict"

const { account } = require("../lib/account.js")

const API = "https://slack.com/api"
const PAGE = 200
// Slack allows twenty pages of people in a minute.
const MOST_PAGES = 15
const KEPT_MS = 60 * 60 * 1000
const MOST_MESSAGES = 30
const SCOPES = ["channels:read", "groups:read", "users:read", "search:read"]
// Opens Slack's page for a new app with the name and the permissions filled in.
const NEW_APP = `https://api.slack.com/apps?new_app=1&manifest_json=${encodeURIComponent(JSON.stringify({ display_information: { name: "Command Layer" }, oauth_config: { scopes: { user: SCOPES } } }))}`

const REFUSED = ["not_authed", "invalid_auth", "token_revoked", "token_expired", "account_inactive"]

// Slack answers with 200 also when it refuses.
function mistakeOf(answer) {
    if (answer?.ok !== false) return undefined
    if (REFUSED.includes(answer.error)) return { needsToken: true }
    if (answer.error === "missing_scope") return { reason: `the token lacks the permission ${answer.needed}` }
    if (answer.error === "ratelimited") return { reason: "too many requests, try again in a minute" }
    return { reason: answer.error }
}

/**
 * A message as a person reads it. Slack writes a link as `<url|text>` and a person as `<@U123>`.
 * @param {string} text
 * @param {(id: string) => string | undefined} nameOf
 * @returns {string}
 */
function plain(text, nameOf = () => undefined) {
    return text.replace(/<([^<>|]+)(?:\|([^<>]*))?>/g, (whole, target, label) => {
        if (target.startsWith("@")) return `@${label || nameOf(target.slice(1)) || "someone"}`
        if (target.startsWith("#")) return `#${label || "channel"}`
        return label || target.replace(/^!/, "@")
    }).replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim()
}

function plugin(cl) {
    const { request, notice } = account(cl, { name: "slack", displayName: "Slack", mistakeOf })
    const ask = (method, parameters, signal) => request(`${API}/${method}?${Object.entries(parameters).map(([name, value]) => `${name}=${encodeURIComponent(value)}`).join("&")}`, { signal })

    /** @type {{ at: number, rows: any[], names: Map<string, string> } | null} */
    let kept = null
    /** @type {Promise<any> | null} */
    let reading = null

    async function all(method, field, parameters) {
        const found = []
        let cursor = ""
        for (let page = 0; page < MOST_PAGES; page++) {
            const answer = await ask(method, { ...parameters, limit: PAGE, ...(cursor && { cursor }) })
            found.push(...answer?.[field] ?? [])
            cursor = answer?.response_metadata?.next_cursor ?? ""
            if (!cursor) break
        }
        return found
    }

    async function read() {
        const [{ team_id: team }, channels, members] = await Promise.all([
            ask("auth.test", {}), all("users.conversations", "channels", { types: "public_channel,private_channel", exclude_archived: true }), all("users.list", "members", {}),
        ])
        const people = members.filter((member) => !member.deleted && !member.is_bot && member.id !== "USLACKBOT")
            .map(({ id, name, real_name: realName, profile = {} }) => ({ id, name, label: profile.real_name || realName || name, shown: profile.display_name }))
        const byLabel = (a, b) => a.label.localeCompare(b.label)
        kept = {
            at: cl.host.now(), names: new Map(people.map(({ id, label }) => [id, label])),
            rows: [
                ...channels.map(({ id, name, is_private: isPrivate }) => ({ kind: "slackChat", id, team, type: "channel", section: "Channels", label: name, icon: { symbol: isPrivate ? "lock" : "number" }, command: "slack.open" })).sort(byLabel),
                ...people.map(({ id, name, label, shown }) => ({ kind: "slackChat", id, team, type: "user", section: "People", label, description: shown && shown !== label ? shown : "", keywords: [name], icon: { symbol: "person" }, command: "slack.open" })).sort(byLabel),
            ],
        }
        return kept
    }

    // The list of the last read is shown at once, and read again behind it after an hour.
    function readAgain() {
        reading ??= read().finally(() => { reading = null })
        return reading
    }

    async function chats() {
        if (kept) {
            if (cl.host.now() - kept.at > KEPT_MS) readAgain().then(() => cl.invalidate("slack.chats"), (error) => cl.log("error", error.message))
            return kept.rows
        }
        try { return (await readAgain()).rows } catch (error) { return [notice(error)] }
    }

    async function messages(text, ctx, signal) {
        const query = text.trim()
        if (query.length < 2) return []
        try {
            const answer = await ask("search.messages", { query, count: MOST_MESSAGES, sort: "timestamp" }, signal)
            const nameOf = (id) => kept?.names.get(id)
            return (answer?.messages?.matches ?? []).filter(({ permalink }) => /^https:/.test(permalink ?? "")).map((/** @type {any} */ { text: said = "", user, username, channel = {}, permalink, ts }) => {
                // For a direct message the name of the channel is the ID of the person.
                const place = channel.is_im || /^[UW][A-Z0-9]{8,}$/.test(channel.name ?? "") ? "Direct message" : `#${channel.name}`
                return {
                    kind: "slackMessage", id: permalink, url: permalink, label: plain(said, nameOf) || "A message without text",
                    description: [nameOf(user) ?? username, place, new Date(Number(ts) * 1000).toLocaleDateString()].filter(Boolean).join(" · "),
                    icon: { symbol: "text.bubble" }, command: "slack.openMessage",
                }
            })
        } catch (error) {
            return signal?.aborted ? [] : [notice(error)]
        }
    }

    return {
        name: "slack", displayName: "Slack", version: "0.1.0",
        description: "Lists the channels and people of your Slack workspace, and opens one in Slack's app. A second list searches messages. It only reads, with the token of a small app of your own.",
        categories: ["Work with Others"],
        privacy: "Your token and what you search for go to Slack.",
        links: { Slack: "https://slack.com", "app of your own": NEW_APP },
        configurationDefaults: { "slack.enabled": false },
        configuration: { token: { type: "string", secret: true, description: "The User OAuth Token of your own Slack app. It begins with xoxp-." } },
        pickers: [
            { name: "slack", title: "Slack", placeholder: "Go to a channel or a person", description: "Your channels and the people of your Slack workspace.", empty: "No channel or person" },
            { name: "slackMessages", keywords: ["search"], title: "Slack Messages", placeholder: "Search messages", description: "Searches the messages in Slack, the latest first.", empty: "Type at least two letters", order: "given" },
        ],
        sources: {
            "slack.chats": { mode: "list", kinds: ["slackChat"], pickers: ["slack"], rows: chats },
            // Slack allows twenty searches in a minute.
            "slack.messages": { mode: "search", delay: 0.8, kinds: ["slackMessage"], pickers: ["slackMessages"], rows: messages },
        },
        commands: [
            {
                id: "slack.open", title: "Open in Slack", category: "Slack", icon: { symbol: "arrow.up.forward.app" }, palette: false, args: { chat: { kind: "slackChat", pick: "slack.chats" } },
                run: ({ chat: { type, team, id } }) => cl.executeCommand("system.open", { target: `slack://${type}?team=${encodeURIComponent(team)}&id=${encodeURIComponent(id)}` }),
            },
            {
                id: "slack.openMessage", title: "Open Message", category: "Slack", icon: { symbol: "text.bubble" }, palette: false, args: { message: { kind: "slackMessage" } },
                run: ({ message }) => cl.executeCommand("system.open", { target: message.url }),
            },
            {
                id: "slack.copyLink", title: "Copy Link", category: "Slack", icon: { symbol: "link" }, palette: false, args: { message: { kind: "slackMessage" } },
                run: ({ message }) => cl.executeCommand("system.copy", { text: message.url }),
            },
        ],
    }
}

module.exports = Object.assign(plugin, { plain })
