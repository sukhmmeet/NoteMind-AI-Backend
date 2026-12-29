import {useEffect, useMemo, useRef, useState} from 'react'
import {ArrowLeft, ArrowRight, BookOpen, ImagePlus, RotateCcw, X} from 'lucide-react'
import type {Note} from './workspace'
import {extractSummary,studyMaterial} from './study'
import {message,type Api,type Card,type Question,type SummaryType} from './api'
import './editor.css'

type Props = {
  api?:Api
  onGenerated?:()=>void
  onSummary?:(note:Note)=>void
  initial:Note
  folders:string[]
  onSave:(note:Note)=>void
  onClose:()=>void
}

export function Editor({initial,folders,onSave,onClose,api,onGenerated,onSummary}:Props) {
  const [note,setNote]=useState(initial)
  const [file,setFile]=useState<File>()
  const [saving,setSaving]=useState(false)
  const [saveError,setSaveError]=useState('')
  const [generating,setGenerating]=useState(false)
  const locked=saving||generating
  const [open,setOpen]=useState(()=>window.innerWidth>800)
  const dialog=useRef<HTMLDialogElement>(null)
  const titleInput=useRef<HTMLInputElement>(null)
  const [imageError,setImageError]=useState('')
  const [reading,setReading]=useState(false)
  const fileInput=useRef<HTMLInputElement>(null)
  const dirty=(!initial.id&&!!note.content)||note.title!==initial.title || note.content!==initial.content || note.folder!==initial.folder || note.image!==initial.image
  useEffect(()=>{
    setNote(current=>({...current,summary:initial.summary,summaryPending:initial.summaryPending}))
  },[initial.summary,initial.summaryPending])
  async function attach(file:File){
    setImageError('')
    const limit=api?10:1
    if(!['image/png','image/jpeg','image/webp'].includes(file.type) || file.size>limit*1024*1024){
      setImageError('Choose a PNG, JPEG or WebP up to '+limit+' MB.')
      return
    }
    setReading(true)
    try {
      const reader=new FileReader()
      const image=await new Promise<string>((resolve,reject)=>{
        reader.onload=()=>resolve(String(reader.result))
        reader.onerror=reject
        reader.readAsDataURL(file)
      })
      const preview=new Image()
      preview.src=image
      await preview.decode()
      setFile(file)
      setNote(current=>({...current,image}))
    } catch {
      setImageError('This image could not be opened. Try another file.')
    } finally { setReading(false) }
  }
  useEffect(()=>{
    const el=dialog.current!
    el.showModal()
    if(!initial.title) titleInput.current?.focus()
    return ()=>el.close()
  },[initial.title])
  useEffect(()=>{
    const narrow=window.matchMedia('(max-width: 800px)')
    function fit(){setOpen(!narrow.matches)}
    narrow.addEventListener('change',fit)
    return ()=>narrow.removeEventListener('change',fit)
  },[])
  useEffect(()=>{
    if(!dirty) return
    function warn(e:BeforeUnloadEvent){ e.preventDefault(); e.returnValue=true }
    window.addEventListener('beforeunload',warn)
    return ()=>window.removeEventListener('beforeunload',warn)
  },[dirty])
  function cancel(){
    if(locked) return
    if(!dirty || window.confirm('Discard your unsaved changes?')) onClose()
  }
  async function save(){
    if(reading||locked||!note.title.trim()) return
    if(api&&!note.content.trim()){setSaveError('Add note content before saving.');return}
    if(api&&!dirty){onClose();return}
    const updated={...note,title:note.title.trim(),updated:Date.now()}
    setSaving(true);setSaveError('')
    try{onSave(api?await api.save(updated,file):updated)}
    catch(error){setSaveError(message(error))}
    finally{setSaving(false)}
  }
  const count=note.content.match(/\S+/g)?.length??0
  return <dialog ref={dialog} className="writer" aria-label="Note editor"
    onCancel={e=>{e.preventDefault();cancel()}}
    onKeyDown={e=>{
      if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();save()}
    }}>
    <div className="writerBar">
      <button className="plain" disabled={locked} aria-label="Close editor" onClick={cancel}><X/></button>
      <select disabled={!!api} aria-label="Folder" title={api?'The server does not support moving notes yet.':undefined} value={note.folder} onChange={e=>setNote({...note,folder:e.target.value})}>
        <option value="">Unfiled</option>{folders.map(f=><option key={f}>{f}</option>)}
      </select>
      <button className="studyToggle" disabled={locked} aria-expanded={open} aria-controls="study-tools" onClick={()=>setOpen(!open)}>
        <BookOpen/><span className="studyLabel">Study</span>{open&&<span className="returnLabel">Back to note</span>}
      </button>
      <button className="primary" aria-keyshortcuts="Control+s Meta+s" disabled={locked||reading||!note.title.trim()} onClick={save}>{saving?'Saving…':generating?'Working…':api&&!dirty&&note.id?'Done':'Save note'}</button>
    </div>
    {saveError&&<p className="saveError" role="alert">{saveError}</p>}
    <div className="writerBody">
      <div className="paper">
        <input readOnly={locked} ref={titleInput} aria-label="Note title" required maxLength={150} placeholder="Note title" value={note.title}
          onChange={e=>setNote({...note,title:e.target.value})}/>
        <textarea required={!!api} readOnly={locked} aria-label="Note content" placeholder="Start writing…" value={note.content}
          onChange={e=>setNote({...note,content:e.target.value})}/>
        {note.image&&<img className="attachment" src={note.image} alt="Note attachment"/>}
        {imageError&&<small role="alert">{imageError}</small>}
        <input hidden ref={fileInput} type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{
          const file=e.target.files?.[0]
          if(file) void attach(file)
          e.target.value=''
        }}/>
        <div className="paperFoot">
          <button disabled={locked||reading} onClick={()=>fileInput.current?.click()}><ImagePlus/>{reading?'Reading…':note.image?'Replace':'Attach image'}</button>
          {note.image&&<button disabled={locked||reading} onClick={()=>{setFile(undefined);setImageError('');setNote({...note,image:undefined})}}>Remove</button>}
          <small>{count} {count===1?'word':'words'} · {dirty?'Unsaved changes':api?'Server workspace':'Local only'}</small>
        </div>
        {api&&<small>Save to generate a summary and tags in the background. The AI provider receives your text and any image. Imported PDFs are saved as text only.</small>}
      </div>
      <section id="study-tools" className="study" aria-label="Study tools" hidden={!open}>
        {api&&(!note.id||dirty||reading)?<p>Save this note and reopen it to use the study tools.</p>:
          <Study key={note.content} content={note.content} api={api} note={note}
            onBusy={setGenerating} onGenerated={onGenerated}
            onSummary={updated=>{setNote(updated);onSummary?.(updated)}}/>}
      </section>
    </div>
  </dialog>
}

const tabs=['Summary','Flashcards','Quiz'] as const
function Study({content,api,note,onBusy,onSummary,onGenerated}:{
  content:string,api?:Api,note:Note,onBusy:(busy:boolean)=>void,onSummary:(n:Note)=>void,onGenerated?:()=>void
}){
  const [tab,setTab]=useState<typeof tabs[number]>('Summary')
  const [mode,setMode]=useState('Short')
  const [index,setIndex]=useState(0)
  const [flipped,setFlipped]=useState(false)
  const [answers,setAnswers]=useState<string[]>([])
  const question=useRef<HTMLHeadingElement>(null)
  const recall=useRef<HTMLButtonElement>(null)
  const [remoteCards,setRemoteCards]=useState<Card[]>()
  const [remoteQuiz,setRemoteQuiz]=useState<Question[]>([])
  const [amount,setAmount]=useState('5')
  const [busy,setBusy]=useState(false)
  const [problem,setProblem]=useState('')
  const [type,setType]=useState<SummaryType>(note.summaryType||'SHORT')
  const {sentences,cards:localCards}=useMemo(()=>studyMaterial(api?'':content),[content,api])
  const cards=api?remoteCards??[]:localCards
  const summary=useMemo(()=>extractSummary(sentences,mode),[sentences,mode])
  const card=cards[index]
  const quiz=api?remoteQuiz.map(q=>({...q,correct:q.correctAnswer,sentence:q.explanation})):localCards.filter(c=>c.options.length>=2)
  const current=quiz[answers.length]
  const max=tab==='Quiz'?20:50
  const validAmount=Number.isInteger(+amount)&&+amount>=1&&+amount<=max
  async function run(action:()=>Promise<void>){
    if(busy)return
    setProblem('');setBusy(true);onBusy(true)
    try{await action()}catch(error){setProblem(message(error))}
    finally{setBusy(false);onBusy(false)}
  }
  function loadCards(){
    if(api) void run(async()=>setRemoteCards(await api.cards(note.id)))
  }
  function generate(){
    if(!api)return
    if(tab==='Flashcards'&&cards.length&&!window.confirm('Replace all saved flashcards for this note?')) return
    void run(async()=>{
      if(tab==='Summary') onSummary(await api.summary(note,type))
      else if(tab==='Flashcards'){
        const next=await api.generateCards(note.id,+amount,Boolean(cards.length))
        setIndex(0);setFlipped(false);setRemoteCards(next)
        if(!next.length)throw new Error('The server returned no cards. Try a different count.')
      }else{
        setRemoteQuiz(await api.quiz(note.id,+amount));setAnswers([])
      }
      onGenerated?.()
    })
  }
  function move(step:number){
    setIndex(index+step)
    setFlipped(false)
    requestAnimationFrame(()=>recall.current?.focus())
  }
  function updateAnswers(next:string[]){
    setAnswers(next)
    requestAnimationFrame(()=>question.current?.focus())
  }
  return <>
    <div className="studyTabs" role="group" aria-label="Practice mode">{tabs.map(t=><button disabled={busy} key={t} aria-pressed={tab===t} onClick={()=>{
      setTab(t);setProblem('');setAmount('5')
      if(t==='Flashcards'&&!remoteCards) loadCards()
    }}>{t}</button>)}</div>
    {api?<div className="generation">
      {tab==='Summary'?<select disabled={busy} aria-label="Summary type" value={type} onChange={e=>setType(e.target.value as SummaryType)}>
        <option value="SHORT">Short</option><option value="DETAILED">Detailed</option><option value="BULLET_POINTS">Bullet points</option>
      </select>:<label>Count (1–{max})<input type="number" min={1} max={max} disabled={busy} value={amount} onChange={e=>setAmount(e.target.value)}/></label>}
      {tab==='Flashcards'&&!remoteCards?<button className="primary" disabled={busy} onClick={loadCards}>Load cards</button>:
        <button className="primary" disabled={busy||!validAmount} onClick={generate}>
          {tab==='Summary'?'Refresh summary':tab==='Quiz'?'Generate quiz':cards.length?'Replace cards':'Generate cards'}
        </button>}
    </div>:<small>Local practice · Uses the exact text of your note</small>}
    {problem&&<p role="alert">{problem}</p>}
    {busy?<p role="status">Waiting for the server…</p>:
    api&&tab==='Summary'?<p role="status" className="summaryText">{note.summaryPending?'Saved. Generating the summary and tags in the background…':note.summary||'Refresh to generate a summary.'}</p>:
    !api&&!sentences.length?<p>Add text to your note to start studying.</p>:
    tab==='Summary'?<>
      <select aria-label="Summary type" value={mode} onChange={e=>setMode(e.target.value)}>
        <option>Short</option><option>Detailed</option><option>Bullet points</option>
      </select>
      {mode==='Bullet points'?<ul>{summary.map(s=><li key={s}>{s}</li>)}</ul>:
        <p>{summary.join(' ')}</p>}
    </>:tab==='Flashcards'&&card?<>
      <small id="card-count">Card {index+1} of {cards.length}</small>
      <button ref={recall} className="recall" aria-describedby="card-count" onClick={()=>setFlipped(!flipped)}>
        <span aria-live="polite">{flipped?card.answer:card.question}</span><small>{flipped?'Show question':'Reveal answer'}</small>
      </button>
      <div className="paging">
        <button disabled={!index} onClick={()=>move(-1)}><ArrowLeft/>Previous</button>
        <button disabled={index===cards.length-1} onClick={()=>move(1)}>Next<ArrowRight/></button>
      </div>
    </>:tab==='Quiz'&&quiz.length?current?<>
      <small id="question-count">Question {answers.length+1} of {quiz.length}</small>
      <h3 ref={question} tabIndex={-1} aria-describedby="question-count">{current.question}</h3>
      {current.options.map(option=><button className="option" key={option} onClick={()=>updateAnswers([...answers,option])}>{option}</button>)}
    </>:<>
      <h2 ref={question} tabIndex={-1}>Score {answers.filter((a,i)=>a===quiz[i].correct).length} / {quiz.length}</h2>
      <button onClick={()=>updateAnswers([])}><RotateCcw/>Try again</button>
      {quiz.map((q,i)=><div key={i}>
        <b>{answers[i]===q.correct?'Correct':'Incorrect'} · {answers[i]}</b>
        {api&&answers[i]!==q.correct&&<p>Correct answer: {q.correct}</p>}
        <p>{q.sentence}</p>
      </div>)}
    </>:api?(!problem&&<p>{tab==='Quiz'?'Generate a quiz to start practicing.':'No saved flashcards yet.'}</p>):<p>Write a sentence with several distinct words to create a practice exercise.</p>}
  </>
}
