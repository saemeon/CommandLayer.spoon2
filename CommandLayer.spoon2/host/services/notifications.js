// The notifications on screen, closed through Accessibility. macOS has no call for it.

"use strict"

const { quickly } = require("./filedialog.js")

const BUNDLE = "com.apple.notificationcenterui"
// An alert stays, a banner goes by itself, and a stack holds several of an app.
const NOTIFICATION = /^AXNotificationCenter(?:Alert|Banner)(Stack)?$/
// A notification is about ten levels deep.
const DEPTH = 20

// What Notification Centre calls the two actions, in the languages of macOS 27.2. Only the whole name
// counts, as the buttons of a notification, such as Reply, are actions beside them.
const CLOSE = new Set(["Close", "Schließen", "Fermer", "Chiudi", "Cerrar", "Fechar", "Sluit", "Luk", "Lukk", "Stäng", "Sulje", "Zamknij", "Zavřít", "Zatvoriť", "Zapri", "Zatvori",
    "Bezárás", "Închideți", "Tanca", "Kapat", "Tutup", "Đóng", "Κλείσιμο", "Закрыть", "Закрити", "סגירה", "إغلاق", "बंद करें", "ปิด", "닫기", "閉じる", "關閉", "关闭"])
const CLEAR_ALL = new Set(["Clear All", "Alle entfernen", "Tout effacer", "Elimina tutto", "Borrar todo", "Limpar Tudo", "Limpar tudo", "Wis alles", "Ryd alt", "Fjern alt", "Rensa alla", "Tyhjennä kaikki",
    "Wymaż wszystko", "Smazat vše", "Vymazať všetky", "Počisti vse", "Očisti sve", "Összes törlése", "Degajați tot", "Esborra‑ho tot", "Tümünü Sil", "Bersihkan Semua", "Kosongkan Semua", "Xóa tất cả",
    "Εκκαθάριση όλων", "Очистить все", "Очистити всі", "ניקוי הכול", "مسح الكل", "सभी साफ़ करें", "ล้างทั้งหมด", "모두 지우기", "すべて消去", "全部清除"])

/**
 * Finds the action that closes a notification. macOS writes one as `Name:Close`, and more lines.
 * @param {string[]} actions
 * @param {boolean} isStack
 * @returns {string | undefined} Nothing when there is none, or when an app's own button has that name too
 */
function closingAction(actions, isStack) {
    const names = isStack ? CLEAR_ALL : CLOSE
    const found = actions.filter((action) => names.has(/^Name:([^\n]*)/.exec(action)?.[1].trim() ?? ""))
    return found.length === 1 ? found[0] : undefined
}

/**
 * The notifications below an element, each with the action that closes it, if there is one.
 * @returns {{ element: HSAXElement, action: string | undefined }[]}
 */
function notificationsIn(element, depth = 0) {
    const kind = NOTIFICATION.exec(element.subrole ?? "")
    const action = kind && closingAction(element.actionNames(), Boolean(kind[1]))
    if (action) return [{ element, action }]
    // A stack that cannot be closed as a whole may have its notifications inside.
    const inside = depth < DEPTH ? element.children().flatMap((child) => notificationsIn(child, depth + 1)) : []
    return kind && !inside.length ? [{ element, action: undefined }] : inside
}

module.exports = Object.assign(() => ({
    notifications: {
        /**
         * Closes each notification that is on screen now, and presses nothing else.
         * @returns {{ closed: number, left: number }} `left` are those that could not be closed
         */
        close: () => quickly(() => {
            const app = hs.application.matchingBundleID(BUNDLE)
            const root = app && hs.ax.applicationElement(app)
            const found = root ? notificationsIn(root) : []
            let closed = 0
            for (const { element, action } of found) {
                // One can be gone by itself meanwhile.
                try { if (action && element.performAction(action)) closed++ } catch { /* it counts as left */ }
            }
            return { closed, left: found.length - closed }
        }),
    },
}), { closingAction })
