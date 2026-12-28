// The apps that can open a file, a folder or a URL, as Launch Services lists them.

"use strict"

module.exports = () => ({
    /**
     * Lists the apps for a target, the default marked. Empty for a path that does not exist.
     * @param {string} target An absolute path or a URL
     * @returns {{ path: string, name: string, isDefault: boolean }[]}
     */
    openers(target) {
        let preferred
        let paths
        if (target.startsWith("/")) {
            // A link's own type is "symbolic link", so the type is read from what it points to.
            const type = hs.fs.fileUTI(hs.fs.pathToAbsolute(target) ?? target)
            if (!type) return []
            preferred = hs.application.pathForFileType(type)
            paths = hs.application.pathsForFileType(type)
        } else {
            const scheme = target.slice(0, target.indexOf(":"))
            const id = hs.urlevent.getDefaultHandler(scheme)
            preferred = id ? hs.application.pathForBundleID(id) : null
            paths = hs.urlevent.getAllHandlersForScheme(scheme).map((each) => hs.application.pathForBundleID(each))
        }
        // The paths end in a slash, and the default is not always among the others.
        const found = new Set([preferred, ...paths].filter(Boolean))
        return [...found].map((path) => ({
            path: path.replace(/\/$/, ""),
            name: (hs.fs.displayName(path) ?? path.replace(/\/$/, "").replace(/^.*\//, "")).replace(/\.app$/, ""),
            isDefault: path === preferred,
        }))
    },
})
