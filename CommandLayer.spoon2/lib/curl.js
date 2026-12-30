// Requests to a server of the person's own, through curl.

"use strict"

/** Options for curl's --config, which it reads from its input: a key in its arguments could be seen by other programs. */
const curlConfig = (options) => options.map(([name, value]) => `${name} = "${String(value).replace(/[\r\n]/g, "").replace(/["\\]/g, "\\$&")}"`).join("\n")

/**
 * @param {any} cl The plugin's `cl`
 * @param {string} url
 * @param {{ headers?: string[], data?: string }} [more] With `data` it is sent as a form
 * @returns {Promise<{ status: number, body: string } | null>} null without an answer
 */
async function request(cl, url, { headers = [], data = "" } = {}) {
    const input = curlConfig([
        ["url", url], ["proto", "=http,https"], ["max-time", 5], ["write-out", "\\n%{http_code}"],
        ...headers.map((header) => ["header", header]), ...(data ? [["data", data]] : []),
    ])
    const { code, stdout } = await cl.exec("/usr/bin/curl", ["--silent", "--globoff", "--config", "-"], { input })
    if (code !== 0) return null
    const end = stdout.lastIndexOf("\n")
    return { status: Number(stdout.slice(end + 1)), body: stdout.slice(0, end) }
}

module.exports = { curlConfig, request }
