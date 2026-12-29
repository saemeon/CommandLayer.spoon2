// Radarr's search for a film.

"use strict"

const { arr } = require("../lib/arr.js")

module.exports = arr({ name: "radarr", displayName: "Radarr", finds: "film", symbol: "play.rectangle", port: 7878, website: "https://radarr.video" })
