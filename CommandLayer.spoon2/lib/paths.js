// The paths of the files that a command gets, and the parts of a path.

"use strict"

/**
 * Every path that the items stand for: all of a selection in Finder, or the one of a file.
 * @param {any} items One or several, each an item or a path
 * @returns {string[]}
 */
const pathsOf = (items) => [items].flat().flatMap((item) => item?.paths?.length ? item.paths : [item?.path ?? item]).filter((path) => typeof path === "string" && path)

const withoutSlash = (path) => path.replace(/(?<=.)\/+$/s, "")
/** The name of a file or folder. The disk itself is "/". */
const nameOf = (path) => withoutSlash(path).slice(withoutSlash(path).lastIndexOf("/") + 1) || path
/** The folder that it is in. */
const parentOf = (path) => withoutSlash(path).slice(0, withoutSlash(path).lastIndexOf("/")) || "/"
/** A path as a person reads it, with `~` for the home folder. */
const shortPath = (path, home) => path === home || path.startsWith(`${home}/`) ? `~${path.slice(home.length)}` : path

module.exports = { nameOf, parentOf, pathsOf, shortPath, withoutSlash }
