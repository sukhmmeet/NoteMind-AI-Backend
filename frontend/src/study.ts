// Local recall exercises use the exact wording of the note. No model or network call.
export function studyMaterial(content: string) {
  const lines = content.split(/\n+|(?<=[.!?])\s+/u).map(s => s.trim()).filter(Boolean)
  const sentences = [...new Set(lines)]
  const terms = (s: string) => s.match(/[\p{L}\p{N}][\p{L}\p{N}-]{2,}/gu) ?? []
  const pool = [...new Set(terms(content).map(w => w.toLowerCase()))]
  const used = new Set<string>()
  const cards = []
  for (const sentence of sentences) {
    const words = [...new Set(terms(sentence))]
    if (words.length < 2) continue
    const answer = words.sort((a,b) => b.length - a.length)
      .find(w => !used.has(w.toLowerCase()) && w.length > 3)
    if (!answer) continue
    const correct = answer.toLowerCase()
    used.add(correct)
    const question = sentence.replace(new RegExp('(?<![\\p{L}\\p{N}-])'+answer+'(?![\\p{L}\\p{N}-])','giu'), '_____')
    const inSentence = new Set(words.map(w => w.toLowerCase()))
    const options = pool.filter(w => !inSentence.has(w)).slice(0,3)
    if (!options.length) options.push(...pool.filter(w => w !== correct).slice(0,3))
    options.splice((sentence.length + cards.length) % (options.length + 1),0,correct)
    cards.push({question, answer, correct, options, sentence})
    if (cards.length === 10) break
  }
  return {sentences, cards}
}

export function extractSummary(sentences:string[], mode:string) {
  // Rank by repeated content words and keep the selected lines in reading order.
  const limit = mode==='Short'?1:mode==='Detailed'?4:6
  const terms = sentences.map(line=>new Set(line.toLowerCase().match(/[\p{L}\p{N}]{5,}/gu)??[]))
  const counts = new Map<string,number>()
  for(const words of terms) for(const word of words) counts.set(word,(counts.get(word)??0)+1)
  return sentences.map((line,i)=>({
    line,i,score:[...terms[i]].reduce((sum,word)=>sum+(counts.get(word)??1)-1,0)
  })).sort((a,b)=>b.score-a.score).slice(0,limit).sort((a,b)=>a.i-b.i).map(entry=>entry.line)
}
