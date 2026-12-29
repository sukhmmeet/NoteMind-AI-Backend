import { useEffect, useRef, useState } from 'react'
import { ArrowRight, ChevronRight, FileText, Folder, FolderPlus, Folders, LayoutDashboard,
  Layers, ListChecks, PanelLeft, Plus, Search, FileUp, X, Menu, List, LayoutGrid, LogOut } from 'lucide-react'
import { Editor } from './Editor'
import { Art } from './Art'
import { loadWorkspace, saveWorkspace, type Note, type Workspace } from './workspace'
import { message, type Api, type Totals } from './api'
import './style.css'
import { Auth } from './Auth'

const pages = ['Dashboard','All notes','Folders'] as const
type Page = typeof pages[number]
const icons = [LayoutDashboard,FileText,Folders]
const date = new Date()
const greeting = date.getHours()<12?'morning':date.getHours()<18?'afternoon':'evening'

function elapsed(time:number) {
  const m=Math.floor((Date.now()-time)/60000)
  if(m<1) return 'Just now'
  if(m<60) return m+' min ago'
  if(m<1440) return Math.floor(m/60)+' hr ago'
  return new Date(time).toLocaleDateString('en-US',{month:'short',day:'numeric'})
}

export function App(){
  const [session,setSession]=useState<{username:string,api?:Api}>()
  const [notice,setNotice]=useState('')
  const [leaving,setLeaving]=useState(false)
  async function logout(){
    setLeaving(true)
    try {await session?.api?.logout()}
    catch {setNotice('Signed out locally. The server could not confirm token revocation.')}
    finally {setSession(undefined);setLeaving(false)}
  }
  if(leaving) return <main className="connection" role="status">Signing out…</main>
  return session
    ? <Dashboard {...session} onLogout={logout}/>
    : <Auth notice={notice} onEnter={(username,api)=>{setNotice('');setSession({username,api})}}
        onExpire={()=>{setNotice('Your session ended. Please sign in again.');setSession(undefined)}}/>
}

export function Dashboard({username,onLogout,api}:{username:string,onLogout:()=>void,api?:Api}){
  const initials=username.split(/\s+/).slice(0,2).map(part=>Array.from(part)[0]).join('').toUpperCase()
  const [data,setData]=useState<Workspace>(()=>api?{notes:[],folders:[]}:loadWorkspace())
  const [totals,setTotals]=useState<Totals>()
  const [loadError,setLoadError]=useState('')
  const [attempt,setAttempt]=useState(0)
  const [creating,setCreating]=useState(false)
  const [folderError,setFolderError]=useState('')
  const [matches,setMatches]=useState<string[]>([])
  const [searchStatus,setSearchStatus]=useState('')
  const [searchOpen,setSearchOpen]=useState(false)
  const [statsError,setStatsError]=useState('')
  const pdfPicker=useRef<HTMLInputElement>(null)
  const pdfDialog=useRef<HTMLDialogElement>(null)
  const [pdfError,setPdfError]=useState('')
  const [pollError,setPollError]=useState(false)
  const [pollAttempt,setPollAttempt]=useState(0)
  const {notes,folders}=data
  const [page,setPage]=useState<Page>('Dashboard')
  const [folder,setFolder]=useState('')
  const [collapsed,setCollapsed]=useState(false)
  const [mobile,setMobile]=useState(false)
  const [query,setQuery]=useState('')
  const [list,setList]=useState(false)
  const [sort,setSort]=useState('recent')
  const [filter,setFilter]=useState('')
  const [draft,setDraft]=useState<Note>()
  const [name,setName]=useState('')
  const [error,setError]=useState(false)
  const search=useRef<HTMLDialogElement>(null)
  const createFolder=useRef<HTMLDialogElement>(null)
  const drawer=useRef<HTMLDialogElement>(null)
  const heading=useRef<HTMLHeadingElement>(null)
  const sidebarToggle=useRef<HTMLButtonElement>(null)
  const searchField=useRef<HTMLInputElement>(null)
  const [notice,setNotice]=useState('')
  const duplicateFolder=folders.some(f=>f.toLowerCase()===name.trim().toLowerCase())
  useEffect(()=>{
    if(!api) return
    const pending=notes.filter(n=>n.summaryPending)
    if(!pending.length){setPollError(false);return}
    let stopped=false
    let failures=0
    let timer:ReturnType<typeof setTimeout>
    async function poll(){
      if(stopped||!api)return
      try{
        const finished=new Map<string,Note>()
        for(const note of pending){
          if(stopped)return
          const result=await api.summaryStatus(note)
          if(!result.summaryPending) finished.set(note.id,result)
        }
        if(stopped)return
        failures=0
        setPollError(false)
        if(finished.size){
          setData(prev=>({...prev,notes:prev.notes.map(n=>finished.get(n.id)??n)}))
          setDraft(prev=>prev?finished.get(prev.id)??prev:prev)
          return
        }
      }catch{
        if(stopped)return
        if(++failures>=3){setPollError(true);return}
      }
      timer=setTimeout(poll,failures?8000:4000)
    }
    timer=setTimeout(poll,3000)
    return ()=>{stopped=true;clearTimeout(timer)}
  },[api,notes,pollAttempt])
  useEffect(()=>{
    if(!api) return
    let current=true
    setLoadError('')
    Promise.all([api.workspace(),api.totals()]).then(([workspace,stats])=>{
      if(current){setData(workspace);setTotals(stats)}
    }).catch(e=>{if(current) setLoadError(message(e))})
    return ()=>{current=false}
  },[api,attempt])

  useEffect(()=>{
    setMatches([])
    setSearchStatus('')
    if(!api||!searchOpen||!query.trim()) return
    let current=true
    setSearchStatus('Searching…')
    const timer=setTimeout(()=>{
      api.search(query.trim()).then(ids=>{
        if(current){setMatches(ids);setSearchStatus('')}
      }).catch(()=>{if(current) setSearchStatus('Server search failed. Showing matches from loaded notes.')})
    },300)
    return ()=>{current=false;clearTimeout(timer)}
  },[api,query,searchOpen])

  const statsRequest=useRef(0)
  function refreshTotals(){
    if(!api) return
    const seq=++statsRequest.current
    api.totals().then(stats=>{
      if(seq===statsRequest.current){setTotals(stats);setStatsError('')}
    }).catch(()=>{if(seq===statsRequest.current) setStatsError('Could not update workspace totals.')})
  }

  useEffect(()=>{
    const desktop=window.matchMedia('(min-width: 931px)')
    function closeDrawer(){ if(desktop.matches) setMobile(false) }
    desktop.addEventListener('change',closeDrawer)
    return ()=>desktop.removeEventListener('change',closeDrawer)
  },[])

  useEffect(()=>{
    document.title=(folder||page)+' · NoteMind'
    heading.current?.focus({preventScroll:true})
  },[page,folder,Boolean(totals)])

  function toggleSidebar(){
    setCollapsed(value=>!value)
    requestAnimationFrame(()=>sidebarToggle.current?.focus())
  }

  useEffect(()=>{
    if(api) return
    try {saveWorkspace(data); setError(false)} catch {setError(true)}
  },[data,api])
  useEffect(()=>{
    function shortcut(e:KeyboardEvent){
      if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){
        e.preventDefault()
        if((!api||totals)&&!document.querySelector('dialog[open]')) openSearch()
      }
    }
    window.addEventListener('keydown',shortcut)
    return ()=>window.removeEventListener('keydown',shortcut)
  },[api,totals])
  useEffect(()=>{
    if(mobile) drawer.current?.showModal()
    else drawer.current?.close()
  },[mobile])

  if(api&&!totals) return <main className="connection">
    {loadError?<><p role="alert">{loadError}</p><button className="primary" onClick={()=>setAttempt(attempt+1)}>Retry</button></>:<p role="status">Loading your notes…</p>}
    <button onClick={onLogout}>Sign out</button>
  </main>

  function go(next:Page,selected=''){
    setNotice('')
    setPage(next); setFolder(selected); setMobile(false); setFilter('')
    window.scrollTo(0,0)
  }
  function openSearch(){
    drawer.current?.close()
    setMobile(false); setQuery(''); setSearchOpen(true); search.current?.showModal()
    searchField.current?.focus()
  }
  function edit(note?:Note){
    search.current?.close()
    setDraft(note??{id:api?'':crypto.randomUUID(),title:'',content:'',folder:api?'':folder,art:notes.length%3,updated:Date.now()})
  }
  async function importPdf(file:File){
    if(!api)return
    setPdfError('')
    pdfDialog.current?.showModal()
    try{
      const draft=await api.extractPdf(file)
      pdfDialog.current?.close()
      edit({id:'',title:draft.title,content:draft.content,updated:Date.now(),folder:'',art:notes.length%3})
    }catch(error){setPdfError(message(error))}
  }
  function addFolder(){
    drawer.current?.close()
    setMobile(false); setName(''); setFolderError(''); createFolder.current?.showModal()
  }

  const home=page==='Dashboard'
  const visible=notes.filter(n=>(!folder||n.folder===folder)&&
    (!filter||n.folder===filter))
  if(!home) visible.sort((a,b)=>sort==='title'?a.title.localeCompare(b.title):sort==='oldest'?a.updated-b.updated:b.updated-a.updated)
  const results=notes.filter(n=>matches.includes(n.id)||[n.title,n.content,n.folder].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
  const stats=[
    {label:'Total notes',value:totals?.totalNotes??notes.length,Icon:FileText},
    {label:'Folders',value:totals?.totalFolders??folders.length,Icon:Folder},
    {label:'Flashcards',value:totals?.totalFlashcards??32,Icon:Layers},
    {label:'Quizzes',value:totals?.totalQuizzes??6,Icon:ListChecks}
  ]
  const sidebar=<>
    <div className="brand"><Layers size={25} strokeWidth={2.5}/>NoteMind
      <button ref={mobile?undefined:sidebarToggle} className="plain desktop" aria-label="Collapse sidebar" onClick={toggleSidebar}><PanelLeft/></button>
      <button className="plain small" aria-label="Close navigation" onClick={()=>setMobile(false)}><X/></button>
    </div>
    <nav aria-label="Workspace">
      <button className="search" aria-keyshortcuts="Control+k Meta+k" onClick={openSearch}><Search/>Search<kbd>Ctrl K</kbd></button>
      {pages.map((p,i)=>{
        const Icon=icons[i]
        return <button key={p} aria-current={page===p&&!folder?'page':undefined} onClick={()=>go(p)}><Icon/>{p}</button>
      })}
      <div className="label">My folders<button className="plain" aria-label="New folder" onClick={addFolder}><Plus/></button></div>
      {folders.map(f=><button key={f} aria-current={folder===f?'page':undefined} onClick={()=>go('Folders',f)}><Folder/><span>{f}</span></button>)}
    </nav>
    <div className="profile"><b>{initials}</b><div><span>{username}</span><small>{api?'Signed in':'Local workspace'}</small></div>
      <button className="plain" title="Sign out" aria-label="Sign out" onClick={onLogout}><LogOut/></button>
    </div>
  </>
  return <div className={collapsed?'shell collapsed':'shell'}>
    <a className="skip" href="#page-heading">Skip to content</a>
    {!collapsed&&<aside>{sidebar}</aside>}
    <dialog ref={drawer} className="drawer" id="navigation" aria-label="Workspace navigation"
      onClick={e=>{if(e.target===e.currentTarget && e.clientX>e.currentTarget.getBoundingClientRect().right) setMobile(false)}}
      onClose={()=>setMobile(false)}>{mobile&&sidebar}</dialog>
    <main>
      <header>
        <button className="plain small" aria-label="Open navigation" aria-expanded={mobile} aria-controls="navigation" onClick={()=>setMobile(true)}><Menu/></button>
        {collapsed&&<button ref={sidebarToggle} className="plain desktop" aria-label="Expand sidebar" onClick={toggleSidebar}><PanelLeft/></button>}
        <span>Workspace</span><ChevronRight size={14}/>
        {folder?<><button onClick={()=>go('Folders')}>Folders</button><ChevronRight size={14}/></>:null}
        <strong>{folder||page}</strong>
        <button className={collapsed?'plain':'plain small'} aria-label="Search notes" onClick={openSearch}><Search/></button>
      </header>
      <div className="content">
        <div className="srOnly" role="status">{notice}</div>
        {error&&<p role="alert">Browser storage is unavailable. Changes will be lost on reload.</p>}
        {statsError&&<button onClick={refreshTotals}>{statsError} Retry</button>}
        {pollError&&<button onClick={()=>{setPollError(false);setPollAttempt(i=>i+1)}}>Could not check summaries. Retry</button>}
        <div className="intro">
          <div><h1 id="page-heading" ref={heading} tabIndex={-1}>{home?`Good ${greeting}, ${username.split(/\s+/)[0]}`:folder||page}</h1>
          <p>{home?date.toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric',year:'numeric'}):page==='Folders'&&!folder?'Organize your notes by subject.':visible.length+(visible.length===1?' note':' notes')}</p></div>
          {api&&folder?<button onClick={()=>go('All notes')}>All notes <ArrowRight/></button>:page==='Folders'&&!folder?<button className="primary" onClick={addFolder}><FolderPlus/>New folder</button>:
            <div className="noteActions">
              {api&&<button className="importPdf" onClick={()=>pdfPicker.current?.click()}><FileUp/>Import PDF</button>}
              <button className="primary" onClick={()=>edit()}><Plus/>New note</button>
            </div>}
        </div>
        {home&&<div className="stats">{stats.map(({label,value,Icon})=><div key={label}><Icon/><div><small>{label}</small><b>{value}</b></div></div>)}</div>}
        {(page!=='Folders'||folder)&&<section>
          {home&&<div className="heading"><h2>Recent notes</h2><button aria-label="View all notes" onClick={()=>go('All notes')}>View all <ArrowRight/></button></div>}
          {!home&&<div className="noteTools">
            {!folder&&<select aria-label="Filter by folder" value={filter} onChange={e=>setFilter(e.target.value)}>
              <option value="">All folders</option>
              {folders.map(f=><option key={f}>{f}</option>)}
            </select>}
            <select aria-label="Sort notes" value={sort} onChange={e=>setSort(e.target.value)}>
              <option value="recent">Last edited</option>
              <option value="oldest">Oldest first</option>
              <option value="title">Title A–Z</option>
            </select>
            <div>
              <button className="plain" aria-label="Grid view" aria-pressed={!list} onClick={()=>setList(false)}><LayoutGrid/></button>
              <button className="plain" aria-label="List view" aria-pressed={list} onClick={()=>setList(true)}><List/></button>
            </div>
          </div>}
          <div className={!home&&list?'noteRows':'grid'}>
            {visible.slice(0,home?3:undefined).map(n=><article key={n.id}>
              <div className="card">
                {n.image?<img className="art" alt="" src={n.image}/>:<Art kind={n.art}/>}
                <div className="details">
                  <h3><button className="openNote" onClick={()=>edit(n)} aria-describedby={'meta-'+n.id}>{n.title}</button></h3>
                  <p>{n.content||'Empty note'}</p>
                  {n.summaryPending&&<small>Generating summary…</small>}
                  <div id={'meta-'+n.id} className="meta"><Folder size={14}/><span>{n.folder||'Unfiled'}</span><time dateTime={new Date(n.updated).toISOString()}>{elapsed(n.updated)}</time></div>
                </div>
              </div>
            </article>)}
          </div>
          {!visible.length&&<p className="empty">{api&&folder?'This folder is empty. The server does not support moving notes into folders yet.':filter?'No matching notes in this folder.':'Create a note to get started.'}</p>}
        </section>}
        {(home||page==='Folders'&&!folder)&&<section>
          {home&&<div className="heading"><h2>Folders</h2><button aria-label="View all folders" onClick={()=>go('Folders')}>View all <ArrowRight/></button></div>}
          <div className="folderList">{folders.slice(0,home?4:undefined).map(f=>{
            const count=notes.filter(n=>n.folder===f).length
            return <button key={f} onClick={()=>go('Folders',f)}><Folder fill="#eee"/><span>{f}</span><small>{count} {count===1?'note':'notes'}</small><ChevronRight size={15}/></button>
          })}</div>
        </section>}
      </div>
    </main>
    {api&&<>
    <input hidden className="pdfPicker" ref={pdfPicker} type="file" accept=".pdf,application/pdf" onChange={e=>{
      const file=e.target.files?.[0]
      e.target.value=''
      if(file) void importPdf(file)
    }}/>
    <dialog ref={pdfDialog} aria-label="Import PDF" onCancel={e=>{if(!pdfError)e.preventDefault()}}>
      <h2>Import PDF</h2>
      {pdfError?<><p role="alert">{pdfError}</p><button className="primary" onClick={()=>pdfDialog.current?.close()}>Close</button></>:
        <p role="status">Extracting text for review. Nothing has been saved yet.</p>}
    </dialog>
    </>}
    <dialog ref={search} aria-label="Search notes" onClose={()=>setSearchOpen(false)}>
      <div className="heading"><h2>Search notes</h2><button aria-label="Close search" onClick={()=>search.current?.close()}><X/></button></div>
      <input ref={searchField} type="search" aria-label="Search by title, content or folder" placeholder="Search by title, content or folder" value={query} onChange={e=>setQuery(e.target.value)}/>
      {searchStatus?<small role="status">{searchStatus}</small>:<div className="srOnly" role="status">{results.length} matching notes</div>}
      <div className="results">{results.map(n=><button key={n.id} onClick={()=>edit(n)}><FileText/><span>{n.title}</span></button>)}
      {!results.length&&!searchStatus&&<p>No notes match your search.</p>}</div>
    </dialog>
    <dialog ref={createFolder} aria-label="New folder" onCancel={e=>{if(creating)e.preventDefault()}}>
      <form onSubmit={async e=>{
        e.preventDefault()
        if(creating||duplicateFolder||!name.trim()) return
        setCreating(true); setFolderError('')
        try{
          const added=api?(await api.createFolder(name.trim())).name:name.trim()
          setData(prev=>({...prev,folders:[added,...prev.folders]}))
          refreshTotals()
          createFolder.current?.close(); go('Folders',added)
        }catch(e){setFolderError(message(e))}
        finally{setCreating(false)}
      }}>
        <h2>New folder</h2>
        <input disabled={creating} aria-label="Folder name" aria-invalid={duplicateFolder} aria-describedby={duplicateFolder?'folder-error':undefined} placeholder="Folder name" maxLength={60} value={name} onChange={e=>setName(e.target.value)}/>
        {duplicateFolder&&<small id="folder-error" role="alert">This folder already exists.</small>}
        {folderError&&<p role="alert">{folderError}</p>}
        <footer><button type="button" disabled={creating} onClick={()=>createFolder.current?.close()}>Cancel</button>
        <button className="primary" disabled={creating||!name.trim()||duplicateFolder}>{creating?'Creating…':'Create folder'}</button></footer>
      </form>
    </dialog>
    {draft&&<Editor initial={draft} api={api} onGenerated={refreshTotals}
      onSummary={updated=>setData(prev=>({...prev,notes:prev.notes.map(n=>n.id===updated.id?updated:n)}))}
      folders={folders} onClose={()=>setDraft(undefined)}
      onSave={updated=>{
        setNotice(updated.title+' saved in this workspace')
        if(filter!==updated.folder) setFilter('')
        setData({...data,notes:[updated,...notes.filter(n=>n.id!==updated.id)]})
        refreshTotals()
        setDraft(undefined)
        if(page==='Folders' && folder!==updated.folder) go(updated.folder?'Folders':'All notes',updated.folder)
      }}/>}
  </div>
}
