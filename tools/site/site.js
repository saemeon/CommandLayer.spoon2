// What a page of the website does in the browser: the search of the whole site, and a button that copies an
// example. On the home page it starts the launcher to try. Without JavaScript the pages are as complete, and none of
// these is shown.

"use strict"

{
    const MOST = 12
    const box = document.querySelector(".search")
    const field = box.querySelector("input")
    const list = box.querySelector("ul")
    const status = box.querySelector("[role=status]")
    let loading = null
    let at = -1

    // The index is a script, so that it can also be read where the site is opened as files. It comes with the first use.
    const load = () => loading ??= new Promise((resolve) => {
        const script = document.createElement("script")
        script.src = "search-index.js"
        script.onload = () => resolve(globalThis.SEARCH)
        script.onerror = () => { loading = null; resolve(null) }
        document.head.append(script)
    })

    // The pages write colour, and the settings color.
    const plain = (text) => text.toLowerCase().replace(/(col|fav)our/g, "$1or")

    /** How well one word fits an entry: in its name it counts most, above all at the start of it. */
    function score(word, { name, page, more }) {
        const place = name.indexOf(word)
        if (place === 0) return name.length === word.length ? 12 : 8
        if (place > 0) return /[a-z0-9]/.test(name[place - 1]) ? 4 : 6
        return page.includes(word) ? 2 : more.includes(word) ? 1 : 0
    }

    /** The entries that have each word, the best first. Of two that fit as well, the one with the shorter name. */
    function found({ pages, entries }, text) {
        const words = plain(text).split(/\s+/).filter(Boolean)
        return entries.map(([name, page, anchor, more = ""]) => {
            const entry = { name: plain(name), page: plain(pages[page][1]), more: plain(more) }
            const scores = words.map((word) => score(word, entry))
            // A page comes before its chapters.
            return { name, title: pages[page][1], href: pages[page][0] + (anchor ? `#${anchor}` : ""), more, score: scores.includes(0) ? 0 : scores.reduce((sum, each) => sum + each, anchor ? 0 : 1) }
        }).filter((each) => each.score).sort((a, b) => b.score - a.score || a.name.length - b.name.length).slice(0, MOST)
    }

    function highlight(index) {
        const rows = [...list.children]
        at = rows.length ? (index + rows.length) % rows.length : -1
        rows.forEach((row, each) => row.setAttribute("aria-selected", String(each === at)))
        rows[at]?.scrollIntoView({ block: "nearest" })
        if (at < 0) field.removeAttribute("aria-activedescendant")
        else field.setAttribute("aria-activedescendant", rows[at].id)
    }

    function close() {
        list.hidden = true
        status.hidden = true
        field.setAttribute("aria-expanded", "false")
        highlight(-1)
    }

    const part = (tag, text) => Object.assign(document.createElement(tag), { textContent: text })
    async function show() {
        const text = field.value.trim()
        if (!text) { list.replaceChildren(); close(); return }
        const index = await load()
        if (field.value.trim() !== text) return
        const rows = index ? found(index, text) : []
        list.replaceChildren(...rows.map(({ name, title, href, more }, each) => {
            const row = Object.assign(document.createElement("li"), { id: `found-${each}` })
            row.setAttribute("role", "option")
            const link = Object.assign(document.createElement("a"), { href, tabIndex: -1 })
            link.append(part("strong", name), part("small", [title === name ? "" : title, more].filter(Boolean).join(" · ")))
            row.append(link)
            return row
        }))
        list.hidden = !rows.length
        field.setAttribute("aria-expanded", String(rows.length > 0))
        status.hidden = rows.length > 0
        status.textContent = rows.length ? "" : index ? `Nothing found for “${text}”.` : "The search could not be loaded."
        highlight(rows.length ? 0 : -1)
    }

    field.addEventListener("input", show)
    field.addEventListener("focus", () => { void load(); void show() })
    field.addEventListener("keydown", (event) => {
        if (event.isComposing) return
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault()
            if (list.hidden) void show()
            else highlight(at + (event.key === "ArrowDown" ? 1 : -1))
        } else if (event.key === "Enter") {
            event.preventDefault()
            list.children[at]?.querySelector("a").click()
        } else if (event.key === "Escape") {
            if (list.hidden && status.hidden) field.blur()
            close()
        }
    })
    // A link to a chapter of this page loads nothing, so the list is closed here.
    list.addEventListener("click", () => { close(); field.blur() })
    document.addEventListener("click", (event) => { if (!box.contains(event.target)) close() })
    box.addEventListener("focusout", ({ relatedTarget }) => { if (relatedTarget && !box.contains(relatedTarget)) close() })

    // On the page of the extensions `/` is for its own search.
    const hasOwn = document.querySelector(".find") !== null
    addEventListener("keydown", (event) => {
        const isTyping = document.activeElement?.matches("input, textarea, select") ?? false
        const isSlash = event.key === "/" && !hasOwn && !isTyping && !event.metaKey && !event.ctrlKey
        if (!isSlash && !(event.key === "k" && (event.metaKey || event.ctrlKey))) return
        event.preventDefault()
        field.focus()
        field.select()
    })
    box.hidden = false

    // Only a page that the browser trusts can use the clipboard: one from https, from this Mac or from a file.
    if (navigator.clipboard) for (const block of document.querySelectorAll("main pre:not(.mermaid)")) {
        const button = Object.assign(document.createElement("button"), { type: "button", className: "copy", textContent: "Copy" })
        const say = (text) => { button.textContent = text; setTimeout(() => { button.textContent = "Copy" }, 1500) }
        button.addEventListener("click", () => {
            navigator.clipboard.writeText((block.querySelector("code") ?? block).textContent.replace(/\n$/, "")).then(() => say("Copied"), () => say("Not copied"))
        })
        const frame = Object.assign(document.createElement("div"), { className: "code" })
        block.replaceWith(frame)
        frame.append(block, button)
    }

    // The launcher to try takes the place of the picture. It is loaded only when someone starts it.
    const demo = document.querySelector("#try")
    if (demo) {
        const button = demo.querySelector("button")
        button.addEventListener("click", () => {
            button.disabled = true
            const script = Object.assign(document.createElement("script"), { src: "demo.js" })
            script.onload = () => { button.remove() }
            script.onerror = () => { button.disabled = false; button.textContent = "It could not be loaded. Try again" }
            document.head.append(script)
        })
        demo.hidden = false
    }
}
