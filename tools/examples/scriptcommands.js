// A folder with four script commands.

"use strict"

const SCRIPTS = { "count.sh": ["Count the Lines of a Page", "📏"], "flip.py": ["Flip a Coin", "🪙"], "shorten.sh": ["Shorten a Link", "✂️"], "water.sh": ["Log a Glass of Water", "💧"] }
const textOf = (path) => { const [title, icon] = SCRIPTS[path.split("/").pop()]; return `#!/bin/bash\n# @raycast.title ${title}\n# @raycast.icon ${icon}\n` }

module.exports = {
    settings: { "scriptcommands.directories": ["~/Scripts"] },
    services: { home: "/Users/me", expand: (path) => path.replace(/^~/, "/Users/me"), fs: { exists: () => true, isDirectory: () => true, modified: () => 1, list: () => Object.keys(SCRIPTS), read: textOf } },
}
