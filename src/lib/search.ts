// Paper search. A match counts for where it is, not how often or how long the text is,
// so equally good matches tie, and ties keep list order: newest first.

const tokenize = (text: string) =>
  text.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().match(/[a-z0-9]+/g) ?? []

export interface Field {
  text: string
  weight: number
}

export function createIndex(docs: Field[][]) {
  // For each document, every word with the weight of the best field it appears in.
  const words = docs.map((fields) => {
    const best = new Map<string, number>()
    for (const { text, weight } of fields)
      for (const word of tokenize(text)) best.set(word, Math.max(best.get(word) ?? 0, weight))
    return best
  })

  /** Returns document indices, best first. Every term must match; if nothing matches them
   *  all, any may, except that a year is never dropped ("SIGIR 2019" is not all of SIGIR). */
  return function search(query: string): number[] {
    const terms = tokenize(query)
    const hits = words.map((best, doc) => {
      let score = 0, matched = 0, wrongYear = false
      for (const term of terms) {
        // Beginnings of words count for half, so results settle while you are still typing.
        let value = 0
        for (const [word, weight] of best) if (word.startsWith(term)) value = Math.max(value, word === term || word === `${term}s` ? weight * 2 : weight)
        if (value) matched++
        else if (/^\d{4}$/.test(term)) wrongYear = true
        score += value
      }
      return { doc, score, matched, wrongYear }
    })
    const all = hits.filter((hit) => hit.matched === terms.length)
    return (all.length ? all : hits.filter((hit) => hit.matched && !hit.wrongYear))
      .sort((a, b) => b.score - a.score || a.doc - b.doc)
      .map((hit) => hit.doc)
  }
}
