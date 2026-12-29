// Sonarr's search for a series.

"use strict"

const { arr } = require("../lib/arr.js")

module.exports = arr({ name: "sonarr", displayName: "Sonarr", finds: "series", symbol: "display", port: 8989, website: "https://sonarr.tv" })
