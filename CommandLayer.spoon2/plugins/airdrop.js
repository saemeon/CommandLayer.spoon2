// Sends a file, a link or the selected text with AirDrop, for example to a phone.

"use strict"

const isLink = (text) => /^https?:\/\/\S+$/.test(text)

module.exports = (cl) => {
    // What AirDrop gets for an item. A text is a link only when it is nothing else.
    function contentOf(item) {
        if (item?.path) return { paths: item.paths?.length ? item.paths : [item.path] }
        const text = String(item?.url ?? item?.text ?? (typeof item === "string" ? item : "")).trim()
        return text ? isLink(text) ? { url: text } : { text } : null
    }

    async function send({ item: given }, ctx) {
        let item = given
        for (const key of ["finderSelection", "selectedText", "activeTab"]) item ??= await cl.contextValue(ctx, key)
        const content = contentOf(item)
        if (!content) { cl.alert("Nothing is selected and no page is in front"); return }
        try {
            await cl.host.sharing.airDrop(content)
        } catch (error) {
            cl.alert(`AirDrop: ${error?.message ?? error}`)
        }
    }

    return {
        name: "airdrop", displayName: "AirDrop",
        description: "Sends a file, a link or the selected text with AirDrop, for example to your phone. macOS's AirDrop window opens, and you pick the device there. Text goes as a small file.",
        commands: [{
            id: "airdrop.send", title: "Send with AirDrop", category: "AirDrop", keywords: ["phone", "iphone", "share"], icon: { symbol: "square.and.arrow.up" },
            args: { item: { kind: ["file", "folder", "project", "text", "url", "tab", "quicklink"], optional: true } }, run: send,
        }],
    }
}
