// Maccy's clipboard history, in Maccy's own window: Maccy keeps, searches and pastes it.

"use strict"

const MACCY = "/Applications/Maccy.app"

module.exports = (cl) => {
    const installed = () => cl.host.fs.exists(MACCY)

    async function open() {
        // A key or a call runs the command whatever its `when` says.
        if (!installed()) { cl.alert("Maccy is not installed"); return }
        // Maccy is a menu bar app, which `cl.host.applications.running` leaves out.
        const running = (await cl.exec("/usr/bin/pgrep", ["-x", "Maccy"])).code === 0
        // Maccy shows its window when it is opened while it runs. In the background (-g), so
        // the app in front stays active and gets what Maccy pastes.
        const result = await cl.exec("/usr/bin/open", ["-g", MACCY])
        if (result.code !== 0) cl.alert("Could not open Maccy")
        else if (!running) cl.alert("Maccy was not running and starts now; run Clipboard History again")
    }

    return {
        name: "maccy", displayName: "Maccy",
        description: "Opens the clipboard history of the app Maccy, which keeps, searches and pastes what you copied.",
        links: { Maccy: "https://maccy.app" },
        requires: { name: "Maccy", installed, install: "brew install --cask maccy" },
        commands: [{
            id: "maccy.open", title: "Clipboard History", category: "Maccy", keywords: ["paste", "copied"], icon: { symbol: "doc.on.clipboard" },
            when: "maccyInstalled",
            // Maccy closes its window when that loses the focus, which moves once more just
            // after the launcher has closed.
            run: () => { cl.host.after(0.1, open) },
        }],
        context: { maccyInstalled: installed },
    }
}
