// Requests to an online service, with the token that a person made there once and keeps in the
// secret setting `token` of the plugin.

"use strict"

/** Options for curl's --config, which it reads from its input: a token in its arguments could be seen by other programs. */
const curlConfig = (options) => options.map(([name, value]) => `${name} = "${String(value).replace(/[\r\n]/g, "").replace(/["\\]/g, "\\$&")}"`).join("\n")

const UNREACHABLE = { 5: "no connection", 6: "no connection", 7: "no connection", 28: "no answer in time" }

function parsed(body) {
    try { return JSON.parse(body) } catch { return null }
}

/**
 * @param {any} cl The plugin's `cl`
 * @param {{ name: string, displayName: string, headers?: string[], scheme?: string, mistakeOf?: (answer: any) => { reason?: string, needsToken?: boolean } | undefined }} service
 *   `name` is the plugin's; `scheme` is the word before the token; `mistakeOf` finds what is wrong in an answer
 */
const account = (cl, { name, displayName, headers = [], scheme = "Bearer ", mistakeOf = () => undefined }) => ({
    /**
     * Sends one request.
     * @param {string} url
     * @param {{ method?: string, data?: any, signal?: AbortSignal }} [more] `data` is sent as JSON, with POST
     * @returns {Promise<any>} The answer, read as JSON; null for an empty one. Rejects with a text for the
     *   person; `needsToken` says that a token is missing or refused
     */
    async request(url, { method, data, signal } = {}) {
        const fail = (reason, more = {}) => { throw Object.assign(new Error(`${displayName}: ${reason}`), more) }
        const token = await cl.secrets.get("token")
        if (!token) fail("no token is set", { needsToken: true })
        const input = curlConfig([
            ["url", url], ["proto", "=https"], ["connect-timeout", 5], ["max-time", 15], ["write-out", "\\n%{http_code}"],
            ...[`Authorization: ${scheme}${token}`, ...headers, ...(data ? ["Content-Type: application/json"] : [])].map((header) => ["header", header]),
            ...(data ? [["data-raw", JSON.stringify(data)]] : []), ...(method ? [["request", method]] : []),
        ])
        // Without the person's own .curlrc, which could write the request to a file.
        const { code, stdout } = await cl.exec("/usr/bin/curl", ["--disable", "--silent", "--globoff", "--config", "-"], { input, signal })
        if (code !== 0) fail(UNREACHABLE[code] ?? `curl ended with ${code}`)
        const end = stdout.lastIndexOf("\n")
        const status = Number(stdout.slice(end + 1))
        const answer = parsed(stdout.slice(0, end))
        const mistake = mistakeOf(answer)
        if (status === 401 || mistake?.needsToken) fail(mistake?.reason ?? "the token is refused", { needsToken: true })
        if (status === 429) fail("too many requests, try again in a minute")
        if (mistake) fail(mistake.reason ?? `it answered with ${status}`)
        if (status < 200 || status > 299) fail(answer?.message ?? answer?.error ?? `it answered with ${status}`)
        return answer
    },

    /** A row that says what went wrong; without a good token it asks for one. */
    notice: ({ message, needsToken }) => needsToken
        ? { label: "Set Token…", description: message, icon: { symbol: "key" }, command: `${name}.setToken`, alwaysShow: true }
        : { label: message, enabled: false, alwaysShow: true },
})

module.exports = { account, curlConfig }
