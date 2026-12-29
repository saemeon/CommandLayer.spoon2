// What the plugins for Radarr and Sonarr share: the app's own search page, for a typed title or for
// the IMDb page in front. Nothing is added from here, so no API key is needed.

"use strict"

// The address has the language in it on some pages: imdb.com/de/title/….
const TITLE = /^https?:\/\/(?:www\.|m\.)?imdb\.com\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?title\/(tt\d{7,})/i

/**
 * The film or series of an IMDb page.
 * @param {any} item A tab or a link, whose label is the page's title
 * @returns {{ id: string, finds: string[] } | null} `finds` has both when the title does not say
 */
function imdbTitle(item) {
    const id = TITLE.exec(item?.url ?? "")?.[1]
    if (!id) return null
    const title = item.label ?? ""
    // "Inception (2010) - IMDb", but "Dark (TV Series 2017–2020) - IMDb".
    if (/\(TV (?:Mini[ -]?)?Series|\(TV Episode/i.test(title)) return { id, finds: ["series"] }
    return { id, finds: /\((?:19|20)\d\d\)/.test(title) ? ["film"] : ["film", "series"] }
}

/**
 * The plugin of one of the two apps.
 * @param {{ name: string, displayName: string, finds: "film" | "series", symbol: string, port: number, website: string }} app
 */
const arr = ({ name, displayName, finds, symbol, port, website }) => (cl) => {
    const address = () => cl.setting("address").trim().replace(/\/+$/, "")

    function search(term) {
        if (!address()) { cl.alert(`Set the address of ${displayName} in the settings first`); return undefined }
        return cl.executeCommand("browser.open", { page: { url: `${address()}/add/new?term=${encodeURIComponent(term)}` } })
    }

    return {
        name, displayName,
        description: `Opens the search of ${displayName} for a ${finds}: for what you type, or for the IMDb page in front of the browser. You add it there. It needs the address of your ${displayName}.`,
        links: { [displayName]: website },
        configuration: {
            address: { type: "string", format: "uri", default: "", description: `Where your ${displayName} is, such as http://localhost:${port}. The commands show once it is set.` },
        },
        configurationDefaults: { [`${name}.enabled`]: false },
        commands: [
            {
                id: `${name}.search`, title: "Search for ${query}", category: displayName, icon: { symbol }, prefix: `${name} `, when: `${name}Address`,
                args: { query: { text: true, placeholder: `Search ${displayName} for a ${finds}` } }, run: ({ query }) => search(query),
            },
            {
                id: `${name}.searchPage`, title: `Find This IMDb Page in ${displayName}`, category: "Browser", icon: { symbol }, when: `${name}Address`,
                args: { page: { kind: ["tab", "url"], when: `${name}Title`, current: "activeTab", preferCurrent: true, optional: true } },
                run: ({ page }) => {
                    const found = imdbTitle(page)
                    if (!found) { cl.alert("No page of a film or series on IMDb is in front"); return undefined }
                    return search(`imdb:${found.id}`)
                },
            },
        ],
        context: {
            [`${name}Address`]: () => address() !== "",
            [`${name}Title`]: { item: true, get: (ctx, item) => imdbTitle(item)?.finds.includes(finds) ?? false },
        },
    }
}

module.exports = { arr, imdbTitle }
