// macOS's own translation. It works on this Mac, once the two languages are downloaded.

"use strict"

module.exports = () => ({
    translation: {
        /** @returns {Promise<string>} "installed", "supported" (not downloaded yet) or "unsupported" */
        status: async (from, to) => hs.translation.status(from, to),
        async translate(text, from, to) {
            const session = hs.translation.session(from, to)
            if (!session) throw new Error("translation needs macOS 26 or later")
            return session.translate(text)
        },
    },
})
