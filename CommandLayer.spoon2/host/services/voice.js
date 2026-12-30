// Listening for spoken phrases with macOS's speech recognition, on this Mac. It knows only the
// phrases it is given. macOS asks for the microphone the first time.

"use strict"

module.exports = () => ({
    voice: {
        /**
         * Listens until `stop` is called.
         * @param {string[]} phrases
         * @param {(phrase: string) => void} heard Called with the phrase as it was given
         * @returns {{ stop: () => void } | null} null when macOS has no speech recognition to give
         */
        listen(phrases, heard) {
            const listener = hs.voicecontrol.create(phrases)
            if (!listener) return null
            listener.setCallback((phrase) => heard(phrase)).start()
            return { stop: () => { listener.stop() } }
        },
    },
})
