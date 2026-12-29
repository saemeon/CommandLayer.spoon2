// Radarr and Sonarr: their own search page for the film or series that is typed, or that the IMDb
// page in front is about. Nothing is added from here, so no API key is needed.

"use strict"

const APPS = {
    radarr: { name: "Radarr", finds: "Film", prefix: "movie ", symbol: "play.rectangle", port: 7878 },
    sonarr: { name: "Sonarr", finds: "Series", prefix: "series ", symbol: "display", port: 8989 },
}
// The address has the language in it on some pages: imdb.com/de/title/….
const TITLE = /^https?:\/\/(?:www\.|m\.)?imdb\.com\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?title\/(tt\d{7,})/i

/**
 * The film or series of an IMDb page.
 * @param {any} item A tab or a link, whose label is the page's title
 * @returns {{ id: string, apps: string[] } | null} `apps` are those that can have it: both, when the title does not say
 */
function imdbTitle(item) {
    const id = TITLE.exec(item?.url ?? "")?.[1]
    if (!id) return null
    const title = item.label ?? ""
    // "Inception (2010) - IMDb", but "Dark (TV Series 2017–2020) - IMDb".
    if (/\(TV (?:Mini[ -]?)?Series|\(TV Episode/i.test(title)) return { id, apps: ["sonarr"] }
    return { id, apps: /\((?:19|20)\d\d\)/.test(title) ? ["radarr"] : Object.keys(APPS) }
}

function plugin(cl) {
    const addressOf = (app) => cl.setting(app).trim().replace(/\/+$/, "")

    function search(app, term) {
        const address = addressOf(app)
        if (!address) { cl.alert(`Set the address of ${APPS[app].name} in the settings first`); return undefined }
        return cl.executeCommand("browser.open", { page: { url: `${address}/add/new?term=${encodeURIComponent(term)}` } })
    }

    const commands = Object.entries(APPS).flatMap(([app, { name, finds, prefix, symbol }]) => [
        {
            id: `arr.${app}Search`, title: `Search ${name} for \${query}`, category: finds, icon: { symbol }, prefix, when: `${app}Address`,
            args: { query: { text: true, placeholder: `${finds} to search for` } }, run: ({ query }) => search(app, query),
        },
        {
            id: `arr.${app}Page`, title: `Find This Page's ${finds} in ${name}`, category: "IMDb", icon: { symbol }, when: `${app}Address`,
            args: { page: { kind: ["tab", "url"], when: `${app}Title`, current: "activeTab", preferCurrent: true, optional: true } },
            run: ({ page }) => {
                const found = imdbTitle(page)
                if (!found) { cl.alert("No page of a film or series on IMDb is in front"); return undefined }
                return search(app, `imdb:${found.id}`)
            },
        },
    ])

    return {
        name: "arr", displayName: "Radarr and Sonarr",
        description: "Opens the search of Radarr for a film or of Sonarr for a series: for what you type, or for the IMDb page in front of the browser. You add it there. Set the address of each app you use.",
        links: { Radarr: "https://radarr.video", Sonarr: "https://sonarr.tv" },
        configuration: Object.fromEntries(Object.entries(APPS).map(([app, { name, port }]) => [app, {
            type: "string", format: "uri", default: "", description: `The address of ${name}, such as http://localhost:${port}. Its commands show once it is set.`,
        }])),
        commands,
        context: Object.fromEntries(Object.keys(APPS).flatMap((app) => [
            [`${app}Address`, () => addressOf(app) !== ""],
            [`${app}Title`, { item: true, get: (ctx, item) => imdbTitle(item)?.apps.includes(app) ?? false }],
        ])),
    }
}

module.exports = Object.assign(plugin, { imdbTitle })
