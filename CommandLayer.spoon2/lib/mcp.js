// The Model Context Protocol over HTTP, for a server that has tools only and keeps nothing between
// two requests: https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http
// A client from before that revision greets first, and is answered as it expects.

"use strict"

const PATH = "/mcp"
const MODERN = "2026-07-28"
const LEGACY = ["2025-11-25", "2025-06-18"]
const META = "io.modelcontextprotocol"
// How long a client may keep the list of tools, which is the same until the launcher is updated.
const FRESH_MS = 300_000

const PARSE_ERROR = -32700
const INVALID_REQUEST = -32600
const NO_METHOD = -32601
const INVALID_PARAMS = -32602
const HEADER_MISMATCH = -32020
const UNSUPPORTED_VERSION = -32022

const isObject = (value) => typeof value === "object" && value !== null && !Array.isArray(value)

const respond = (status, value = undefined, headers = {}) => ({
    status, headers: { ...(value === undefined ? {} : { "Content-Type": "application/json" }), "Cache-Control": "no-store", ...headers }, body: value === undefined ? "" : JSON.stringify(value),
})
const failure = (status, code, message, { id, data, headers } = /** @type {any} */ ({})) =>
    respond(status, { jsonrpc: "2.0", ...(id === undefined ? {} : { id }), error: { code, message, ...(data ? { data } : {}) } }, headers)

/** The names under which a server on this Mac is reached. */
const addresses = (port) => ["localhost", "127.0.0.1", "[::1]"].map((name) => `${name}:${port}`)

/**
 * Compares in a time that does not tell how much of it is right.
 * @param {string} given
 * @param {string} expected
 * @returns {boolean}
 */
function isSame(given, expected) {
    let different = given.length ^ expected.length
    for (let index = 0; index < expected.length; index++) different |= (given.charCodeAt(index) || 0) ^ expected.charCodeAt(index)
    return different === 0
}

/** A header's value: what is not plain text comes as `=?base64?…?=`. Hammerspoon has no `atob`. */
function decoded(value) {
    const [, text] = /^=\?base64\?([A-Za-z0-9+/]*)=*\?=$/.exec(value ?? "") ?? []
    if (text === undefined) return value
    const bits = [...text].map((letter) => "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/".indexOf(letter).toString(2).padStart(6, "0")).join("")
    return (bits.match(/.{8}/g) ?? []).map((byte) => String.fromCharCode(parseInt(byte, 2))).join("")
}

/**
 * Says why a request may not come in, or nothing. A web page can send requests to this Mac too: its
 * browser names the page in `Origin`, and the page's own address in `Host` when that address was made to lead here.
 * @param {{ headers: Record<string, string> }} request With the names of the headers in small letters
 * @param {{ port: number, token: string | undefined }} access
 * @returns {{ reason: string, response: any } | null}
 */
function refusal({ headers }, { port, token }) {
    const own = addresses(port)
    if (!own.includes(String(headers.host ?? "").toLowerCase())) return { reason: "its Host is not this Mac", response: failure(403, INVALID_REQUEST, "Forbidden") }
    if (headers.origin !== undefined && !own.some((address) => headers.origin.toLowerCase() === `http://${address}`)) return { reason: "it comes from a web page", response: failure(403, INVALID_REQUEST, "Forbidden") }
    const [, given] = /^Bearer +(\S+)$/i.exec(headers.authorization ?? "") ?? []
    if (!token || !given || !isSame(given, token)) return { reason: "its token is missing or wrong", response: failure(401, INVALID_REQUEST, "Unauthorized", { headers: { "WWW-Authenticate": "Bearer" } }) }
    return null
}

/**
 * Answers one request.
 * @param {{ method: string, path: string, headers: Record<string, string>, body: string }} request
 * @param {{ port: number, token: string | undefined, version: string, instructions: string, tools: any[], call: (name: string, args: any) => Promise<{ text: string, isError?: boolean }>, refused: (reason: string) => void }} server
 *   `call` runs one of `tools`; `refused` hears why a request did not come in
 * @returns {Promise<{ status: number, headers: Record<string, string>, body: string }>}
 */
async function answer({ method, path, headers: given, body }, server) {
    const headers = Object.fromEntries(Object.entries(given).filter(([, value]) => value !== undefined && value !== null).map(([name, value]) => [name.toLowerCase(), String(value)]))
    const refused = refusal({ headers }, server)
    if (refused) { server.refused(refused.reason); return refused.response }
    if (path !== PATH) return failure(404, INVALID_REQUEST, "Not found")
    if (method !== "POST") return failure(405, INVALID_REQUEST, "Only POST", { headers: { Allow: "POST" } })
    if (!/^application\/json\s*(;|$)/i.test(headers["content-type"] ?? "")) return failure(415, INVALID_REQUEST, "The body has to be application/json")

    let message
    try { message = JSON.parse(body) } catch { return failure(400, PARSE_ERROR, "The body is not JSON") }
    if (!isObject(message) || message.jsonrpc !== "2.0" || typeof message.method !== "string" || (message.params !== undefined && !isObject(message.params))) return failure(400, INVALID_REQUEST, "The body is not one request")
    const { id, params = {} } = message
    // What has no id is told to the server and wants no answer.
    if (!("id" in message)) return respond(202)
    if (typeof id !== "string" && !Number.isInteger(id)) return failure(400, INVALID_REQUEST, "The id has to be a text or a whole number")

    const wanted = headers["mcp-protocol-version"]
    const serverInfo = { name: "commandlayer", title: "Command Layer", version: server.version }
    const capabilities = { tools: {} }
    const isModern = wanted === MODERN
    if (message.method === "initialize" && !isModern) {
        const protocolVersion = LEGACY.includes(params.protocolVersion) ? params.protocolVersion : LEGACY[0]
        return respond(200, { jsonrpc: "2.0", id, result: { protocolVersion, capabilities, serverInfo, instructions: server.instructions } })
    }
    if (wanted === undefined) return failure(400, HEADER_MISMATCH, "The header MCP-Protocol-Version is missing", { id })
    if (!isModern && !LEGACY.includes(wanted)) return failure(400, UNSUPPORTED_VERSION, "Unsupported protocol version", { id, data: { supported: [MODERN, ...LEGACY], requested: wanted } })
    if (isModern) {
        const meta = isObject(params._meta) ? params._meta : {}
        if (typeof meta[`${META}/protocolVersion`] !== "string" || !isObject(meta[`${META}/clientCapabilities`])) return failure(400, INVALID_PARAMS, "_meta needs the protocol version and the capabilities of the client", { id })
        if (meta[`${META}/protocolVersion`] !== wanted) return failure(400, HEADER_MISMATCH, "MCP-Protocol-Version is not that of the body", { id })
        if (decoded(headers["mcp-method"]) !== message.method) return failure(400, HEADER_MISMATCH, "Mcp-Method is not that of the body", { id })
        if (message.method === "tools/call" && decoded(headers["mcp-name"]) !== params.name) return failure(400, HEADER_MISMATCH, "Mcp-Name is not that of the body", { id })
    }

    const result = (value, isList = false) => respond(200, { jsonrpc: "2.0", id, result: isModern
        ? { resultType: "complete", ...value, ...(isList ? { ttlMs: FRESH_MS, cacheScope: "private" } : {}), _meta: { [`${META}/serverInfo`]: serverInfo } } : value })
    if (message.method === "server/discover" && isModern) return result({ supportedVersions: [MODERN, ...LEGACY], capabilities, instructions: server.instructions }, true)
    if (message.method === "ping" && !isModern) return result({})
    if (message.method === "tools/list") return result({ tools: server.tools }, true)
    if (message.method === "tools/call") {
        if (!server.tools.some((tool) => tool.name === params.name)) return failure(200, INVALID_PARAMS, "Unknown tool", { id })
        if (params.arguments !== undefined && !isObject(params.arguments)) return failure(200, INVALID_PARAMS, "The arguments have to be an object", { id })
        const { text, isError = false } = await server.call(params.name, params.arguments ?? {})
        return result({ content: [{ type: "text", text }], isError })
    }
    return failure(isModern ? 404 : 200, NO_METHOD, "Method not found", { id })
}

module.exports = { PATH, MODERN, LEGACY, answer, decoded, isSame }
