// What Proton Pass and the Keychain print, read: the names of their entries, and the secrets of one.
// The names are taken out at once, as Proton Pass gives the values with them.

"use strict"

const isObject = (value) => typeof value === "object" && value !== null && !Array.isArray(value)
const isText = (value) => typeof value === "string" && value !== ""
const list = (value) => Array.isArray(value) ? value : []

/** Reads JSON without repeating any of it in an error, as it holds secrets. */
function parse(text) {
    try { return JSON.parse(text) } catch { throw new Error("its answer could not be read") }
}

// ----- Proton Pass -----

const TYPES = { Login: "Login", Note: "Note", CreditCard: "Card", SshKey: "SSH key", Wifi: "Wi-Fi", Custom: "Custom", Identity: "Identity" }
const SECRETS = { password: "Password", private_key: "Private Key", number: "Card Number", verification_number: "Security Code", pin: "PIN" }

// `{ "Login": { … } }`: the type is the key.
const typed = (item) => Object.entries(isObject(item?.content?.content) ? item.content.content : {})[0] ?? ["", null]

/** @returns {{ share: string, name: string }[]} */
function protonVaults(text) {
    const answer = parse(text)
    return list(answer?.vaults ?? answer).filter((vault) => isText(vault?.share_id)).map(({ share_id: share, name }) => ({ share, name: isText(name) ? name : "" }))
}

/**
 * The entries of a vault that can have a secret, by name and without any.
 * @param {string} text
 * @param {{ share: string, name: string }} vault
 * @returns {{ share: string, item: string, title: string, about: string }[]}
 */
function protonItems(text, vault) {
    const answer = parse(text)
    return list(answer?.items ?? answer).filter((item) => isText(item?.id) && item.state !== "Trashed" && typed(item)[0] !== "Alias").map((item) => {
        const [type, data] = typed(item)
        const title = item.content?.title ?? item.title
        return {
            share: isText(item.share_id) ? item.share_id : vault.share, item: item.id, title: isText(title) ? title : "Untitled",
            about: [vault.name, [data?.username, data?.email].find(isText), type !== "Login" && TYPES[type]].filter(Boolean).join(" · "),
        }
    })
}

/**
 * The secrets of an entry. A one-time code is none: what is kept of it is its key.
 * @param {string} text
 * @returns {{ name: string, value: string }[]}
 */
function protonSecrets(text) {
    const answer = parse(text)
    const item = answer?.item ?? answer
    const [type, data] = typed(item)
    const hidden = (fields) => list(fields).filter((field) => isText(field?.content?.Hidden)).map((field) => ({ name: String(field.name ?? "Hidden"), value: field.content.Hidden }))
    return [
        ...Object.entries(SECRETS).filter(([key]) => isText(data?.[key])).map(([key, name]) => ({ name, value: data[key] })),
        ...hidden(item?.content?.extra_fields),
        ...list(data?.sections).flatMap((section) => hidden(section?.section_fields)),
        ...(type === "Note" && isText(item.content.note) ? [{ name: "Note", value: item.content.note }] : []),
    ]
}

// ----- the Keychain -----

// What apps keep for themselves, such as the key of a browser's own store.
const OF_APPS = /^(?:com|org|net|io|ch|de|me|co|app|dev)\.|Safe Storage|^[0-9A-F-]{32,}$|^group\.|\.(?:apple|icloud)\./i

const fromHex = (hex) => {
    const bytes = new Uint8Array((hex.match(/../g) ?? []).map((pair) => parseInt(pair, 16)))
    return decode(bytes)
}

// Hammerspoon has no TextDecoder.
function decode(bytes) {
    try { return decodeURIComponent([...bytes].map((byte) => `%${byte.toString(16).padStart(2, "0")}`).join("")) } catch { return null }
}

// `"as it is"`, or `0x…  "…"` when a sign is not ASCII.
function blob(text) {
    const hex = /^0x([0-9A-F]+)/.exec(text)
    if (hex) return fromHex(hex[1])
    return /^"([\s\S]*)"$/.exec(text)?.[1] ?? ""
}

/**
 * The passwords in what `security dump-keychain` prints, which has no values.
 * @param {string} text
 * @returns {{ isWeb: boolean, service: string, account: string, title: string }[]}
 */
function keychainItems(text) {
    const found = new Map()
    for (const part of text.split(/^keychain: /m).slice(1)) {
        const type = /^class: "(genp|inet)"$/m.exec(part)?.[1]
        if (!type) continue
        const field = (name) => blob(new RegExp(`^ +${name}<blob>=(.*)$`, "m").exec(part)?.[1] ?? "") ?? ""
        const isWeb = type === "inet"
        const service = field(isWeb ? '"srvr"' : '"svce"')
        const title = field("0x00000007 ") || service
        if (!service || field('"desc"') === "secure note" || OF_APPS.test(service) || OF_APPS.test(title)) continue
        const entry = { isWeb, service, account: field('"acct"'), title }
        found.set(JSON.stringify([isWeb, service, entry.account]), entry)
    }
    return [...found.values()]
}

/**
 * The password in what `security find-generic-password -g` prints on its error output.
 * @param {string} text
 * @returns {string | null}
 */
function keychainPassword(text) {
    const value = /^password: (.*)$/m.exec(text)?.[1]
    return value ? blob(value) || null : null
}

module.exports = { protonVaults, protonItems, protonSecrets, keychainItems, keychainPassword }
