// Why a program failed, in words for the person.

"use strict"

// More than this does not fit beside a row or in a message.
const LONGEST = 120

/**
 * The last line of what a program said about its failure, shortened.
 * @param {{ code: number, stdout?: string, stderr?: string }} result
 * @returns {string}
 */
function reasonOf({ code, stdout = "", stderr = "" }) {
    const said = `${stdout}\n${stderr}`.split("\n").map((line) => line.trim()).filter(Boolean).pop() ?? `It ended with ${code}`
    return said.length > LONGEST ? `${said.slice(0, LONGEST)}…` : said
}

/**
 * A row for a list that would be empty without a reason, as its program failed.
 * @param {string} label What could not be done
 * @param {{ code: number, stdout?: string, stderr?: string }} result
 */
const failedRow = (label, result) => ({ key: `failed:${label}`, label, description: reasonOf(result), enabled: false, alwaysShow: true, icon: { symbol: "exclamationmark.triangle" } })

module.exports = { reasonOf, failedRow }
