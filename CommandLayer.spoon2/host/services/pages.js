// Pages a plugin writes for a browser to show, kept in the user's temporary folder.

"use strict"

/**
 * The file name of a page, with no folders in it.
 * @param {string} name
 * @returns {string}
 */
function fileName(name) {
    const last = String(name).split("/").pop() ?? ""
    return last === "" || last === "." || last === ".." ? "page.html" : last
}

const service = () => ({
    pages: {
        // Gives the path of the written file, or null.
        write(name, text) {
            const folder = `${hs.fs.tempDirectory()}CommandLayer`
            if (!hs.fs.isDirectory(folder) && !hs.fs.mkdir(folder)) return null
            const path = `${folder}/${fileName(name)}`
            return hs.fs.write(path, text) ? path : null
        },
    },
})

module.exports = Object.assign(service, { fileName })
