export type Note = {
  id: string
  title: string
  content: string
  folder: string
  summaryPending?: boolean
  updated: number
  art: number
  image?: string
  summary?: string
  summaryType?: import('./api').SummaryType
}
export type Workspace = { notes: Note[], folders: string[] }
const key = 'notemind.demo.v1'

const samples = [
  ['Database Systems', 'Database normalization', 'Normalization reduces data redundancy and helps prevent update anomalies in relational databases.\n\n1NF requires atomic values. 2NF removes partial dependencies. 3NF removes transitive dependencies on a key.'],
  ['Machine Learning', 'Gradient descent', 'An optimization algorithm that iteratively adjusts model parameters to minimize a loss function.\n\nThe learning rate controls the size of each step. A large step may overshoot the minimum.'],
  ['Computer Networks', 'TCP/IP model', 'The four layers of the TCP/IP model describe how data travels between devices on a network.\n\nApplication, transport, internet and link layers each have a distinct job.'],
  ['Operating Systems', 'Process scheduling', 'Round robin gives each ready process a fixed time slice before returning it to the queue.'],
  ['Database Systems', 'SQL joins', 'An inner join returns matching records. A left join also keeps unmatched rows from the left table.'],
  ['Computer Networks', 'DNS resolution', 'A recursive resolver checks its cache before querying the DNS hierarchy.'],
  ['Machine Learning', 'Linear regression', 'The least squares method minimizes the sum of squared residuals.'],
  ['Operating Systems', 'Virtual memory', 'Page tables map virtual pages to physical frames.'],
  ['Database Systems', 'ACID properties', 'Atomicity, consistency, isolation and durability describe transaction guarantees.']
]

export function loadWorkspace(): Workspace {
  try {
    const saved = localStorage.getItem(key)
    if (saved) return JSON.parse(saved)
  } catch {
    // File previews may block browser storage. Keep the workspace usable in memory.
  }
  const notes = samples.map(([folder,title,content],i) => ({
    id: String(i), folder,title,content,art:i%3,
    updated: Date.now() - ([12,120,300][i] ?? (i-2)*1440)*60000
  }))
  return {notes,folders:[...new Set(notes.map(n=>n.folder))]}
}

export function saveWorkspace(data: Workspace) {
  localStorage.setItem(key, JSON.stringify(data))
}
