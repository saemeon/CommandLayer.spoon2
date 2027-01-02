/**
 * ## Changelog
 *
 * - 0.1.1 (2027-01-02): Also takes rows of other plugins that count as a link.
 *
 * ## For keys and plugins of your own
 *
 * - `qrcode.show` with `{ item }`.
 */

// The selected text or an address as a QR code, to scan with a phone. macOS draws it.

"use strict"

const { page, escapeHtml } = require("../lib/html.js")

// A QR code holds about 2,300 bytes at the level that survives a little dirt.
const MOST = 2300
// The text comes as an argument, never as a part of the script.
const DRAW = `ObjC.import("CoreImage"); ObjC.import("AppKit")
function run([text]) {
  const filter = $.CIFilter.filterWithName("CIQRCodeGenerator")
  filter.setValueForKey($(text).dataUsingEncoding($.NSUTF8StringEncoding), "inputMessage")
  filter.setValueForKey("M", "inputCorrectionLevel")
  const image = filter.outputImage.imageByApplyingTransform($.CGAffineTransformMakeScale(10, 10))
  return $.NSBitmapImageRep.alloc.initWithCIImage(image).representationUsingTypeProperties(4, $()).base64EncodedStringWithOptions(0).js
}`

module.exports = (cl) => {
    async function show({ item: given }, ctx) {
        if (!given && await cl.contextValue(ctx, "selectionTooLong")) { cl.alert("The text is too long for a QR code"); return undefined }
        // Without a selection it is the page in front.
        const item = given ?? await cl.contextValue(ctx, "activeTab")
        const text = String(item?.url ?? item?.text ?? (typeof item === "string" ? item : "")).trim()
        if (!text) { cl.alert("No text is selected and no page is in front"); return undefined }
        if (encodeURIComponent(text).replace(/%../g, "x").length > MOST) { cl.alert("The text is too long for a QR code"); return undefined }
        const { code, stdout } = await cl.exec("/usr/bin/osascript", ["-l", "JavaScript", "-e", DRAW, text])
        const image = stdout.trim()
        if (code !== 0 || !/^[\w+/=]+$/.test(image)) { cl.alert("The QR code could not be drawn"); return undefined }
        return cl.executeCommand("webview.open", {
            title: "QR Code", width: 420, height: 500,
            // White around it, also in dark mode: a camera needs the edge.
            html: page(`<img alt="QR code" style="display:block;width:340px;margin:0 auto;background:white;padding:12px;border-radius:8px;image-rendering:pixelated" src="data:image/png;base64,${image}"><p style="text-align:center;overflow-wrap:anywhere">${escapeHtml(text.length > 120 ? `${text.slice(0, 120)}…` : text)}</p>`),
        })
    }

    return {
        name: "qrcode", displayName: "QR Code", version: "0.1.1",
        description: "Shows the selected text, or the address of a page or link, as a QR code, for example to open it on your phone. macOS draws it; nothing leaves this Mac.",
        categories: ["Text"],
        privacy: "Nothing. macOS draws the code.",
        configurationDefaults: { "qrcode.enabled": false },
        commands: [{
            id: "qrcode.show", title: "Show QR Code", category: "QR Code", icon: { symbol: "qrcode" },
            args: { item: { kind: ["text", "url", "quicklink"], current: "wholeSelectedText", preferCurrent: true, optional: true } }, run: show,
        }],
    }
}
