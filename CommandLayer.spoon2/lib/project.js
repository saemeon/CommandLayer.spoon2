// The project that a file belongs to.

"use strict"

const parentOf = (path) => path.slice(0, path.lastIndexOf("/")) || "/"

/**
 * The folder of a file's project: the nearest one that VS Code or git knows, or the file's own.
 * @param {{ exists(path: string): boolean }} fs
 * @param {string} path
 */
function projectOf(fs, path) {
    for (let folder = parentOf(path); folder !== "/"; folder = parentOf(folder)) {
        if ([".vscode", ".git"].some((name) => fs.exists(`${folder}/${name}`))) return folder
    }
    return parentOf(path)
}

module.exports = { projectOf }
