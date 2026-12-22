import { createIndex } from "../lib/search"

const section = document.querySelector<HTMLElement>("#papers")!
const find = <T extends HTMLElement>(selector: string) => section.querySelector<T>(selector)!

const input = find<HTMLInputElement>("input")
const list = find("ol")
const count = find(".count")
const empty = find(".empty")
const egg = find(".egg")
const more = find("button.more")
const buttons = [...section.querySelectorAll<HTMLButtonElement>("[data-topic]")]
const rows = [...list.children] as HTMLElement[]
const years = rows.map((row) => row.querySelector(".year")!.textContent!)
const everything = rows.map((_, i) => i)

let expanded = false
let topic = ""
let shown = everything
let search: ReturnType<typeof createIndex> | undefined

// Built from the page itself the first time the search is used.
function index() {
  const names = new Map(buttons.map((b) => [b.dataset.topic!, `${b.textContent} ${b.dataset.terms ?? ""}`]))
  return createIndex(
    rows.map((row, i) => {
      const text = (selector: string) => row.querySelector(selector)!.textContent!
      const topics = row.dataset.topics!.split(" ").map((id) => names.get(id) ?? "")
      return [
        { text: text(".title"), weight: 3 },
        { text: text(".authors"), weight: 2 },
        { text: text(".venue"), weight: 2 },
        { text: years[i], weight: 2 },
        { text: row.dataset.keywords ?? "", weight: 2 },
        { text: topics.join(" "), weight: 1 },
      ]
    }),
  )
}

function update() {
  const query = input.value.trim()
  // A bare year is a filter, so its papers stay in list order.
  const ranked = query !== "" && !/^\d+$/.test(query)
  let next = everything
  if (query) {
    next = (search ??= index())(query)
    if (!ranked) next.sort((a, b) => a - b)
  }
  if (topic) next = next.filter((i) => rows[i].dataset.topics!.split(" ").includes(topic))

  if (next.length !== shown.length || next.some((n, i) => n !== shown[i])) {
    list.replaceChildren(...next.map((i) => rows[i]))
    next.forEach((n, i) => rows[n].classList.toggle("dated", years[n] !== years[next[i - 1]]))
    shown = next
  }
  const filtered = query !== "" || topic !== ""
  list.classList.toggle("ranked", ranked)
  list.classList.toggle("open", expanded || filtered)
  more.hidden = expanded || filtered

  const label = filtered ? `${next.length} of ${rows.length} papers` : `${rows.length} papers`
  if (count.textContent !== label) count.textContent = label

  empty.hidden = next.length > 0
  const year = query.match(/\b\d{4}\b/)?.[0]
  egg.textContent =
    next.length || !year ? "" : +year < 2020 ? "If only I had a tardis" : "If only I was more productive"
}

input.addEventListener("focus", () => (search ??= index()), { once: true })
input.addEventListener("input", update)

for (const button of buttons)
  button.addEventListener("click", () => {
    topic = topic === button.dataset.topic ? "" : button.dataset.topic!
    for (const b of buttons) b.setAttribute("aria-pressed", String(b.dataset.topic === topic))
    update()
  })

more.addEventListener("click", () => {
  const next = rows[12]
  expanded = true
  update()
  // The button is gone; carry keyboard focus on to the first paper it revealed.
  next.tabIndex = -1
  next.focus({ preventScroll: true })
})

addEventListener("keydown", (event) => {
  if (event.isComposing) return
  if (event.key === "Escape" && event.target === input && input.value) {
    event.preventDefault()
    input.value = ""
    update()
  } else if (event.key === "/" && !event.ctrlKey && !event.metaKey && !event.altKey) {
    const target = event.target as HTMLElement
    if (target.isContentEditable || target.matches?.("input, textarea, select")) return
    event.preventDefault()
    input.focus()
  }
})
