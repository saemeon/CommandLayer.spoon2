// Sends files, a link or the selected text: with AirDrop, for example to a phone, or by email.

"use strict"

const isLink = (text) => /^https?:\/\/\S+$/.test(text)

module.exports = (cl) => {
    // What is sent for an item. A text is a link only when it is nothing else.
    function contentOf(item) {
        if (item?.path) return { paths: item.paths?.length ? item.paths : [item.path] }
        const text = String(item?.url ?? item?.text ?? (typeof item === "string" ? item : "")).trim()
        return text ? isLink(text) ? { url: text } : { text } : null
    }

    const send = (service, title) => async ({ item: given }, ctx) => {
        let item = given
        for (const key of ["finderSelection", "selectedText", "activeTab"]) item ??= await cl.contextValue(ctx, key)
        const content = contentOf(item)
        if (!content) { cl.alert("Nothing is selected and no page is in front"); return }
        try {
            await cl.host.sharing.send(service, content)
        } catch (error) {
            cl.alert(`${title}: ${error?.message ?? error}`)
        }
    }

    const args = { item: { kind: ["file", "folder", "project", "text", "url", "tab", "quicklink"], optional: true } }
    return {
        name: "share", displayName: "Share",
        description: "Sends the files selected in Finder, a link or the selected text, with AirDrop or as a new email. macOS's own window opens, and you pick there who gets it.",
        commands: [
            { id: "share.airdrop", title: "Send with AirDrop", category: "Share", keywords: ["phone", "iphone"], icon: { symbol: "square.and.arrow.up" }, args, run: send("airdrop", "AirDrop") },
            { id: "share.email", title: "Send by Email", category: "Share", keywords: ["mail", "attachment", "attach"], icon: { symbol: "envelope" }, args, run: send("mail", "Email") },
        ],
    }
}
