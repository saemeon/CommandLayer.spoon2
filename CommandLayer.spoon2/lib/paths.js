// The paths of the files that a command gets.

"use strict"

/**
 * Every path that the items stand for: all of a selection in Finder, or the one of a file.
 * @param {any} items One or several, each an item or a path
 * @returns {string[]}
 */
const pathsOf = (items) => [items].flat().flatMap((item) => item?.paths?.length ? item.paths : [item?.path ?? item]).filter((path) => typeof path === "string" && path)

module.exports = { pathsOf }
