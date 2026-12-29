// Icons for a page: a picture as text.

"use strict"

const { imageOf } = require("../presenter.js")

const SCALE = 3

module.exports = () => ({
    /**
     * @param {any} icon As in a row
     * @returns {{ url: string, template: boolean } | null} A template has a shape only, and takes the colour of the text
     */
    iconUrl(icon) {
        const kept = imageOf(icon)
        // A copy, since the launcher keeps the image; larger, for a sharp picture on a Retina screen.
        const image = kept?.duplicate()
        if (image) image.size = new HSSize(image.size.w * SCALE, image.size.h * SCALE)
        const url = image?.toDataURL("png")
        return kept && url ? { url, template: kept.template } : null
    },
})
