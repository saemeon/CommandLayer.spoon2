/**
 * - `Send with AirDrop` sends the files selected in Finder, the selected text, or the page in front. A selection of more than 50,000 characters is too long: you read so, and nothing is sent. It is also under `cmd+k` on a file, a tab or a link. macOS's window opens and you pick the device there. Text arrives as a small file.
 * - `Send by Email` opens a new message with the same: the selected files as attachments, the text or the address.
 *
 * ```launcher
 * # Emails that are sent often are rows of their own
 * type send
 * ```
 *
 * ## Emails you send often
 *
 * ```json
 * "share.mails": [
 *     { "title": "Send Mail to Work", "to": "me@example.com", "subject": "For work" }
 * ]
 * ```
 *
 * Select files in Finder and pick Send Mail to Work: a new email opens with the files, the address and the subject. You check it and send it. Without files it takes the selected text, or the address of the page in front.
 *
 * ## Changelog
 *
 * - 0.1.1 (2027-01-02): Also takes rows of other plugins that count as a link.
 *
 * ## For keys and plugins of your own
 *
 * - `share.airdrop`, `share.email` with `{ item }`, the email also with `{ to, subject }` (a file, link or text; without one `finderSelection`, `wholeSelectedText`, then `activeTab`).
 */

// Sends files, a link or the selected text: with AirDrop, for example to a phone, or by email.

"use strict"

const { pathsOf } = require("../lib/paths.js")

const isLink = (text) => /^https?:\/\/\S+$/.test(text)

module.exports = (cl) => {
    // What is sent for the items: files, or their texts, each on a line. A text is a link only when it is nothing else.
    function contentOf(items) {
        if (items.every((item) => item?.path)) return { paths: pathsOf(items) }
        const text = items.map((item) => String(item?.url ?? item?.text ?? item?.path ?? (typeof item === "string" ? item : "")).trim()).filter(Boolean).join("\n")
        return text ? isLink(text) ? { url: text } : { text } : null
    }

    const send = (service, title) => async ({ item: items, to = "", subject = "" }, ctx) => {
        let item = items
        for (const key of ["finderSelection", "wholeSelectedText"]) item ??= await cl.contextValue(ctx, key)
        // Never the page in its place: that would send something else than what is selected.
        if (!item && await cl.contextValue(ctx, "selectionTooLong")) { cl.alert("The selected text is too long to send"); return }
        item ??= await cl.contextValue(ctx, "activeTab")
        const content = item ? contentOf([item].flat()) : null
        if (!content) { cl.alert("Nothing is selected and no page is in front"); return }
        try {
            await cl.host.sharing.send(service, content, { recipients: to.split(",").map((each) => each.trim()).filter(Boolean), subject })
        } catch (error) {
            cl.alert(`${title}: ${error?.message ?? error}`)
        }
    }

    // The person's own emails, each a row that opens one with its address and subject.
    const mails = () => cl.setting("mails").map(({ title, to, subject }) => ({
        kind: "mail", id: title, label: title, description: to, icon: { symbol: "envelope" }, command: "share.email", args: { to, subject },
    }))

    const args = { item: { kind: ["file", "folder", "text", "url", "quicklink"], canPickMany: true, optional: true } }
    return {
        name: "share", displayName: "Share", version: "0.1.1",
        description: "Sends the files selected in Finder, a link or the selected text, with AirDrop or as a new email. macOS's own window opens, and you check it there and send it.",
        categories: ["Work with Others"],
        privacy: "What you share goes to the person or device that you choose in macOS's window.",
        configuration: {
            mails: { type: "array", items: { type: "object", additionalProperties: false, required: ["title", "to"], properties: {
                title: { type: "string", description: "The name of the row, such as Send Mail to Work." },
                to: { type: "string", description: "Who gets it. A comma separates several addresses." },
                subject: { type: "string", description: "The subject it starts with." },
            } }, default: [], description: "Emails that you send often. Each is a row in the launcher that opens a new email with its address and subject, and what is selected." },
        },
        commands: [
            { id: "share.airdrop", title: "Send with AirDrop", category: "Share", keywords: ["phone", "iphone"], icon: { symbol: "square.and.arrow.up" }, args, run: send("airdrop", "AirDrop") },
            { id: "share.email", title: "Send by Email", category: "Share", keywords: ["mail", "attachment", "attach"], icon: { symbol: "envelope" }, args, run: send("mail", "Email") },
        ],
        sources: { "share.mails": { mode: "list", pickers: ["root"], rows: mails } },
    }
}
