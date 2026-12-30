// Finds a series or film on the person's Plex server and opens its page in Plex's web app: for a
// series, the page of the episode that comes next.

"use strict"

const curl = require("../lib/curl.js")
const keychain = require("../lib/keychain.js")

// A token: https://support.plex.tv/articles/204059436-finding-an-authentication-token-x-plex-token/.
// It is kept for the address, so that another address never gets it.
const SERVICE = "CommandLayer Plex"
const WEB = "https://app.plex.tv/desktop/#!/server"
const FOUND = 20

// "Dr." is said as "doctor", and "The Wire" as "Wire".
const words = (text) => (text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").match(/[\p{L}\p{N}]+/gu) ?? [])
    .filter((word, index) => index > 0 || word !== "the").map((word) => word === "doctor" ? "dr" : word)

/**
 * The titles that were meant: the ones with this very name, else with all these words, else with
 * no other words than these, as "House" for "Dr. House".
 * @param {string} text
 * @param {{ title: string }[]} titles
 */
function meant(text, titles) {
    const said = words(text)
    const rules = [(name) => name.join(" ") === said.join(" "), (name) => said.every((word) => name.includes(word)), (name) => name.length > 0 && name.every((word) => said.includes(word))]
    for (const rule of rules) {
        const fitting = titles.filter(({ title }) => rule(words(title)))
        if (fitting.length) return fitting
    }
    return []
}

function plugin(cl) {
    const secrets = keychain(cl, SERVICE)
    /** @type {{ address: string, token: string } | null} The token, once it was read */
    let known = null

    const address = () => cl.setting("address").trim().replace(/\/+$/, "")

    // Gives the content of the answer; what went wrong is thrown, in words for the person.
    async function ask(path) {
        const where = address()
        if (known?.address !== where) known = { address: where, token: await secrets.get(where) }
        const { token } = known
        const answer = await curl.request(cl, `${where}${path}`, { headers: ["Accept: application/json", ...(token ? [`X-Plex-Token: ${token}`] : [])] })
        if (!answer) throw new Error(`No answer from ${where}`)
        if (answer.status === 401 || answer.status === 403) {
            // It may have been set meanwhile.
            known = null
            throw new Error(token ? "Plex refused the token" : "Plex asks for a token: run Set Token…")
        }
        if (answer.status < 200 || answer.status > 299) throw new Error(`Plex answered with the error ${answer.status}`)
        let content
        try { content = JSON.parse(answer.body).MediaContainer } catch { /* another page */ }
        if (!content) throw new Error(`${where} is not Plex`)
        return content
    }

    async function search(text) {
        const { Hub: hubs = [] } = await ask(`/hubs/search?query=${encodeURIComponent(text)}&limit=${FOUND}`)
        return hubs.filter(({ type }) => type === "show" || type === "movie").flatMap(({ Metadata: titles = [] }) => titles)
    }

    // What fits the text. Without that, the last word is searched too, and everything found is offered.
    async function find(text) {
        const found = await search(text)
        const fitting = meant(text, found)
        const last = words(text).at(-1)
        if (fitting.length || !last || last === text.toLowerCase()) return fitting.length ? fitting : found
        const more = (await search(last)).filter((title) => !found.some((each) => each.ratingKey === title.ratingKey))
        const others = meant(text, more)
        return others.length ? others : [...found, ...more]
    }

    // Where the person is in a series; one without such an episode opens its own page.
    async function nextOf(show) {
        const { Metadata: [details] = [] } = await ask(`/library/metadata/${show.ratingKey}?includeOnDeck=1`)
        return [details?.OnDeck?.Metadata].flat()[0] ?? show
    }

    const describe = ({ type, year }) => [type === "show" ? "Series" : "Film", year].filter(Boolean).join(" · ")

    async function watch(text) {
        if (!address()) { cl.alert("Set the address of Plex in the settings first"); return undefined }
        try {
            const titles = await find(text)
            if (!titles.length) { cl.alert(`Plex has nothing called “${text}”`); return undefined }
            const title = titles.length === 1 ? titles[0] : await cl.executeCommand("quickOpen.input", {
                placeholder: `Which “${text}”?`,
                options: titles.map((each) => ({ label: each.title, description: describe(each), value: each, icon: { symbol: each.type === "show" ? "tv" : "film" } })),
            })
            if (!title) return undefined
            const { machineIdentifier } = await ask("/identity")
            const item = title.type === "show" ? await nextOf(title) : title
            if (item !== title) cl.alert(`${title.title}: season ${item.parentIndex}, episode ${item.index}`)
            return cl.executeCommand("browser.open", { page: { url: `${WEB}/${machineIdentifier}/details?key=${encodeURIComponent(`/library/metadata/${item.ratingKey}`)}` } })
        } catch (error) {
            cl.alert(error.message)
            return undefined
        }
    }

    return {
        name: "plex", displayName: "Plex",
        description: "Finds a series or film on your Plex server and opens it in the browser, a series at its next episode. It needs the address of your server and a token.",
        links: { Plex: "https://www.plex.tv" },
        configuration: {
            address: { type: "string", format: "uri", default: "", description: "Where your Plex server is, such as http://localhost:32400. The token is not kept here but in macOS's Keychain, by the command Set Token…." },
        },
        configurationDefaults: { "plex.enabled": false },
        commands: [
            {
                id: "plex.watch", title: "Watch ${title}", category: "Plex", icon: { symbol: "play.rectangle" }, prefix: "watch ", when: "plexAddress",
                args: { title: { text: true, placeholder: "A series or film on your Plex server" } }, run: ({ title }) => watch(title),
            },
            { id: "plex.setToken", title: "Set Token…", category: "Plex", icon: { symbol: "key" }, when: "plexAddress", run: () => secrets.ask(address(), "Plex Token") },
        ],
        context: { plexAddress: () => address() !== "" },
    }
}

module.exports = Object.assign(plugin, { meant })
