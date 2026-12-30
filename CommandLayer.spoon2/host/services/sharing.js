// Sending with AirDrop. macOS's own window opens, and there the person picks who gets it.

"use strict"

module.exports = () => ({
    sharing: {
        /**
         * Opens AirDrop's window.
         * @param {{ paths?: string[], url?: string, text?: string }} what One of the three. AirDrop takes no text, so a text goes as a file
         * @returns {Promise<void>} Rejects with the reason when AirDrop did not send it
         */
        airDrop: ({ paths, url, text }) => new Promise((resolve, reject) => {
            const service = hs.sharing.createShare(hs.sharing.builtinServices.airdrop)
            const folder = text === undefined ? null : `${hs.fs.tempDirectory().replace(/\/$/, "")}/commandlayer-airdrop-${Date.now()}`
            const tidy = () => { if (folder) hs.fs.deletePath(folder) }
            if (folder) {
                hs.fs.mkdir(folder)
                hs.fs.write(`${folder}/Text.txt`, text)
            }
            const items = folder ? [`${folder}/Text.txt`] : paths ?? [url ?? ""]
            if (!service?.canShareItems(items)) { tidy(); reject(new Error("AirDrop cannot send this")); return }
            service.setCallback((event, sent, error) => {
                if (event === "willShare") return
                tidy()
                // Closing the window without a choice is no failure; 3072 is macOS's number for it.
                if (event === "didFail" && !/cancel|3072/i.test(error ?? "")) reject(new Error(error ?? "AirDrop did not send it"))
                else resolve()
            })
            if (!service.shareItems(items)) { tidy(); reject(new Error("AirDrop did not start")) }
        }),
    },
})
