// Reads a day as a person types it, for the plugins that take dates.

"use strict"

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"]
const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"]

const MONTH = "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)"
const ISO_DATE = /^(\d{4})-(\d{1,2})-(\d{1,2})$/
const POINT_DATE = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/
const DAY_MONTH = new RegExp(`^(\\d{1,2})\\.? ${MONTH}(?: (\\d{4}))?$`)
const MONTH_DAY = new RegExp(`^${MONTH} (\\d{1,2})(?:,? (\\d{4}))?$`)

const startOfDay = (at) => { const date = new Date(at); date.setHours(0, 0, 0, 0); return date }

// A date that exists, or null: 30 February does not.
function dateFrom(year, month, day) {
    const date = new Date(year, month, day)
    return date.getMonth() === month && date.getDate() === day ? date : null
}

/**
 * Reads a date. One without a year is in this year.
 * @param {string} text In lower case
 * @param {number} now
 * @returns {{ date: Date, isOpen?: boolean, isWeekday?: boolean } | null} `isOpen` when it has no year
 */
function readDate(text, now) {
    const dated = (date, more = {}) => date && { date, ...more }
    const today = startOfDay(now)
    const ahead = (days) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + days)
    const near = { yesterday: -1, today: 0, tomorrow: 1 }
    if (Object.hasOwn(near, text)) return dated(ahead(near[text]))
    const weekday = WEEKDAYS.indexOf(text)
    if (weekday >= 0) return dated(ahead((weekday - today.getDay() + 6) % 7 + 1), { isWeekday: true })
    const iso = ISO_DATE.exec(text)
    if (iso) return dated(dateFrom(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3])))
    const point = POINT_DATE.exec(text)
    if (point) return dated(dateFrom(Number(point[3]), Number(point[2]) - 1, Number(point[1])))
    const dayFirst = DAY_MONTH.exec(text)
    const named = dayFirst ?? MONTH_DAY.exec(text)
    if (!named) return null
    const [day, month] = dayFirst ? [named[1], named[2]] : [named[2], named[1]]
    const year = named[3]
    return dated(dateFrom(Number(year ?? today.getFullYear()), MONTHS.indexOf(month.slice(0, 3)), Number(day)), year ? {} : { isOpen: true })
}

module.exports = { WEEKDAYS, startOfDay, readDate }
