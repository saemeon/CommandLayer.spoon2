// The paths of the files that a command gets, and the parts of a path.

"use strict"

/**
 * Every path that the items stand for: all of a selection in Finder, or the one of a file.
 * @param {any} items One or several, each an item or a path
 * @returns {string[]}
 */
const pathsOf = (items) => [items].flat().flatMap((item) => item?.paths?.length ? item.paths : [item?.path ?? item]).filter((path) => typeof path === "string" && path)

const withoutSlash = (path) => path.length > 1 ? path.replace(/\/$/, "") : path
const nameOf = (path) => withoutSlash(path).slice(withoutSlash(path).lastIndexOf("/") + 1)
const parentOf = (path) => withoutSlash(path).slice(0, withoutSlash(path).lastIndexOf("/")) || "/"

module.exports = { nameOf, parentOf, pathsOf, withoutSlash }
