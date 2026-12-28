// Whether Secure Input is on, and which app holds it. Only read: it is never switched off.

"use strict"

module.exports = () => ({
    /** @returns {{ app: string | null } | null} null while it is off; `app` is null when macOS does not say */
    secureInput() {
        if (!hs.eventtap.isSecureInputEnabled()) return null
        const pid = hs.eventtap.secureInputPID()
        return { app: (pid === null ? null : hs.application.fromPID(pid)?.name) || null }
    },
})
