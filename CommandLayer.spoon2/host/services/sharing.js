// Sending with macOS's own sharing: AirDrop's window, or a new message in the email app. There the
// person picks who gets it.

"use strict"

/** @type {Record<string, { title: string, takesText: boolean }>} By the names of `hs.sharing.builtinServices` */
const SERVICES = { airdrop: { title: "AirDrop", takesText: false }, mail: { title: "Email", takesText: true } }

module.exports = () => ({
    sharing: {
        /**
         * Opens the window of a service with something to send.
         * @param {"airdrop" | "mail"} name
         * @param {{ paths?: string[], url?: string, text?: string }} what One of the three. A text goes as a file where the service takes none
         * @param {{ recipients?: string[], subject?: string }} [more] What an email has already
         * @returns {Promise<void>} Rejects with the reason when it was not sent
         */
        send: (name, { paths, url, text }, { recipients = [], subject = "" } = {}) => new Promise((resolve, reject) => {
            const { title, takesText } = SERVICES[name]
            const service = hs.sharing.createShare(hs.sharing.builtinServices[name])
            const folder = text === undefined || takesText ? null : `${hs.fs.tempDirectory().replace(/\/$/, "")}/commandlayer-share-${Date.now()}`
            const tidy = () => { if (folder) hs.fs.deletePath(folder) }
            if (folder) {
                hs.fs.mkdir(folder)
                hs.fs.write(`${folder}/Text.txt`, text ?? "")
            }
            const items = folder ? [`${folder}/Text.txt`] : paths ?? [url ?? text ?? ""]
            if (!service?.canShareItems(items)) { tidy(); reject(new Error(`${title} cannot send this`)); return }
            if (recipients.length) service.recipients = recipients
            if (subject) service.subject = subject
            service.setCallback((event, sent, error) => {
                if (event === "willShare") return
                tidy()
                // Closing the window without a choice is no failure; 3072 is macOS's number for it.
                if (event === "didFail" && !/cancel|3072/i.test(error ?? "")) reject(new Error(error ?? `${title} did not send it`))
                else resolve()
            })
            if (!service.shareItems(items)) { tidy(); reject(new Error(`${title} did not start`)) }
        }),
    },
})
