// The window of the launcher to try: a field and a list in the page, drawn from the views of the real kernel.

"use strict"

const kernelModule = require("../../CommandLayer.spoon2/core/kernel.js")
const { mac, others, settings } = require("./mac.js")
const plugins = /** @type {any[]} */ (require("plugins"))
const { size, paths } = require("icons")

// More rows than anyone scrolls through.
const MOST = 200
// How long a command may take to ask something, before the launcher counts as closed.
const CLOSED = 150
const KEYS = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right", Enter: "enter", Escape: "escape", Tab: "tab", Backspace: "backspace", " ": "space" }
const isMac = /mac|iphone|ipad/i.test(navigator.platform)

const element = (tag, given = {}, ...inside) => {
    const made = document.createElement(tag)
    for (const [name, value] of Object.entries(given)) if (value !== undefined) made.setAttribute(name, value)
    made.append(...inside)
    return made
}

/** A codicon for a symbol, an emoji as it is, and for an app or a file a tile with its first letter. */
function iconOf(icon) {
    if (icon?.glyph && !icon.font) return element("i", {}, icon.glyph)
    if (paths[icon?.symbol]) {
        const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg")
        svg.setAttribute("viewBox", `0 0 ${size} ${size}`)
        svg.append(document.createElementNS("http://www.w3.org/2000/svg", "path"))
        svg.firstElementChild?.setAttribute("d", paths[icon.symbol])
        return element("i", {}, svg)
    }
    const name = String(icon?.app ?? icon?.file ?? "").replace(/\.app$/, "").split(/[./]/).filter(Boolean).at(-1)
    if (!name) return icon?.fallback ? iconOf(icon.fallback) : element("i")
    const hue = [...name].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) * 47 % 360
    return element("i", { class: "tile", style: `--hue: ${hue}` }, name[0].toUpperCase())
}

/** The name of a row, with the letters that were found in bold. */
const nameOf = ({ label, positions = [] }) => element("strong", {}, ...[...label].map((letter, index) => positions.includes(index) ? element("b", {}, letter) : letter))

function start(box) {
    const field = /** @type {HTMLInputElement} */ (element("input", { type: "text", role: "combobox", "aria-expanded": "true", "aria-controls": "demo-rows", "aria-autocomplete": "list", "aria-label": "Search with the launcher", autocomplete: "off", autocapitalize: "off", autocorrect: "off", spellcheck: "false", enterkeyhint: "go" }))
    const list = element("ul", { id: "demo-rows", role: "listbox", "aria-label": "Rows" })
    const foot = element("div", { class: "foot" })
    const panel = element("div", { class: "panel" }, field, list, foot)
    const said = element("p", { role: "status" })
    const again = element("button", { type: "button" }, "Open the launcher again")
    const closed = element("div", { class: "closed", hidden: "" }, said, again)
    box.replaceChildren(panel, closed)

    let told = []
    let view = null
    let isOpen = false
    let selected = 0

    const presenter = {
        isAvailable: () => true, drawsKeys: true, drawsChecks: true, drawsFooter: true, drawsHint: false,
        onQuery: null, onPick: null, onDismiss: null, onHighlight: null, onButton: null,
        show(given) { isOpen = true; presenter.update(given) },
        update(given) { view = given; if (field.value !== given.query) field.value = given.query; field.placeholder = given.placeholder; draw(); highlight(given.selected, false) },
        hide() { isOpen = false }, highlighted: () => selected,
    }

    function draw() {
        panel.hidden = false
        closed.hidden = true
        let section
        list.replaceChildren(...view.rows.slice(0, MOST).flatMap((row, index) => {
            const option = element("li", { id: `demo-row-${index}`, role: "option", "aria-disabled": row.enabled ? undefined : "true", "data-at": index },
                iconOf(row.icon), nameOf(row), ...(row.description ? [element("span", {}, row.description)] : []),
                ...(row.picked !== undefined ? [element("kbd", {}, row.picked ? "✓" : "○")] : (row.keybinding ? [element("kbd", {}, row.keybinding.join(""))] : [])))
            const heading = row.section && row.section !== section ? [element("li", { class: "section", role: "presentation" }, row.section)] : []
            section = row.section
            return [...heading, option]
        }))
    }

    function highlight(index, isNews = true) {
        selected = Math.max(0, Math.min(index, Math.min(view.rows.length, MOST) - 1))
        for (const option of list.querySelectorAll("[role=option]")) option.setAttribute("aria-selected", String(Number(option.dataset.at) === selected))
        const current = list.querySelector("[aria-selected=true]")
        // Not scrollIntoView(), which would move the page too.
        if (current) {
            const top = selected === 0 ? 0 : current.offsetTop
            if (top < list.scrollTop) list.scrollTop = top
            else if (top + current.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = top + current.offsetHeight - list.clientHeight
            field.setAttribute("aria-activedescendant", current.id)
        } else field.removeAttribute("aria-activedescendant")
        const { text, buttons } = view.footer(selected)
        foot.replaceChildren(element("span", {}, text), ...buttons.map(({ id, label, keys }) => {
            const button = element("button", { type: "button", tabindex: "-1" }, label, " ", element("kbd", {}, keys.join("")))
            button.addEventListener("click", () => { field.focus(); if (id === "quickOpen.accept") pick(); else act(() => presenter.onButton(id, selected)) })
            return button
        }))
        if (isNews) presenter.onHighlight?.(selected)
    }

    // Does something, and tells what it would do on a Mac once the launcher is closed.
    function act(run, what) {
        told = []
        run()
        setTimeout(() => {
            if (isOpen) return
            panel.hidden = true
            closed.hidden = false
            said.textContent = told.length ? `On your Mac, this ${told.join(", then ")}.` : what ?? "The launcher is closed."
            again.focus({ preventScroll: true })
        }, CLOSED)
    }

    function pick(modifiers = []) {
        const row = view.rows[selected]
        if (!row) return
        if (row.enabled && row.picked === undefined) isOpen = false
        const isAnswer = view.footer(selected).buttons[0]?.label === "Choose"
        act(() => presenter.onPick(selected, modifiers), isAnswer ? "On your Mac, this is done now." : `On your Mac, this ${row.kind === "command" ? "runs" : "opens"} “${row.label}”.`)
    }

    const tell = (text) => { if (!told.includes(text)) told.push(text) }
    const host = { ...mac(tell), presenter, alert: (text) => tell(`says “${text}”`) }
    const kernel = kernelModule.create(host, {})
    for (const plugin of [...plugins, ...others(tell)]) kernel.use(plugin)
    const problems = kernel.start({ settings: JSON.stringify(settings), keybindings: null })

    field.addEventListener("input", () => presenter.onQuery?.(field.value))
    field.addEventListener("keydown", (event) => {
        if (event.isComposing || !isOpen) return
        const isCommand = isMac ? event.metaKey : event.ctrlKey
        const modifiers = [isMac && event.ctrlKey && "ctrl", event.altKey && "alt", event.shiftKey && "shift", isCommand && "cmd"].filter(Boolean)
        const key = KEYS[event.key]
        const took = () => {
            if (key === "enter") { pick(modifiers); return true }
            if (key === "escape") { isOpen = false; act(() => presenter.onDismiss("escape")); return true }
            if (["left", "right", "space", "backspace"].includes(key) && !modifiers.length) return kernel.pressInField(key, { text: field.value, from: field.selectionStart, length: field.selectionEnd - field.selectionStart })
            // A letter is for the field.
            if (!key && !modifiers.some((name) => name !== "shift")) return false
            if (kernel.press([...modifiers, key ?? event.key.toLowerCase()].join("+"))) return true
            if ((key === "up" || key === "down") && !modifiers.length) { highlight(selected + (key === "down" ? 1 : -1)); return true }
            return false
        }
        // Not for the page either: its search has `cmd+k` too.
        if (took()) { event.preventDefault(); event.stopPropagation() }
    })
    // The field keeps the keyboard.
    list.addEventListener("mousedown", (event) => event.preventDefault())
    list.addEventListener("click", ({ target }) => {
        const option = /** @type {HTMLElement} */ (target).closest("[role=option]")
        if (option) { highlight(Number(option.dataset.at)); pick() }
    })
    const open = () => { kernel.enter(); field.focus({ preventScroll: true }) }
    again.addEventListener("click", open)
    open()
    return { problems }
}

globalThis.DEMO = start(document.getElementById("demo"))
