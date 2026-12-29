import test from 'node:test'
import assert from 'node:assert/strict'
import {authenticate} from '../src/api.ts'

const signedIn={username:'student',userId:7,jwtToken:'first',refreshToken:'before'}
const rotated={jwtToken:'second',refreshToken:'after'}
const ok=(data,status=200)=>Response.json({success:true,data},{status})
const fail=(status,message)=>Response.json({success:false,message},{status})
const note={id:13,title:'Scheduling',content:'Round robin',createdAt:'2026-10-01T12:00:00',imageUrl:'https://example.org/demo.jpg'}

function setup(handler,expired=()=>{},signup=false){
  return authenticate(signup,'student','dummy',expired,async(path,init)=>{
    assert.ok(path.startsWith('/api/v1/'))
    const route=path.slice('/api/v1'.length)
    if(route===(signup?'/auth/signup':'/auth/login')){
      assert.equal(init.method,'POST')
      assert.deepEqual(JSON.parse(init.body),{username:'student',password:'dummy'})
      assert.equal(init.headers.has('Authorization'),false)
      return ok(signedIn)
    }
    return handler(route,init)
  })
}

test('signup, concurrent 401s, one refresh, one retry per call and rotated logout',async()=>{
  const calls=[]
  const api=await setup((path,init)=>{
    calls.push(path)
    if(path==='/auth/refresh-token'){
      assert.deepEqual(JSON.parse(init.body),{refreshToken:'before'})
      assert.equal(init.headers.has('Authorization'),false)
      return ok(rotated)
    }
    if(path==='/auth/logout'){
      assert.deepEqual(JSON.parse(init.body),{refreshToken:'after'})
      return ok(null)
    }
    if(init.headers.get('Authorization')==='Bearer first')return fail(401,'Expired')
    assert.equal(init.headers.get('Authorization'),'Bearer second')
    return path==='/dashboard'?ok({totalNotes:3}):ok([])
  },undefined,true)
  const [totals,workspace]=await Promise.all([api.totals(),api.workspace()])
  assert.equal(totals.totalNotes,3)
  assert.deepEqual(workspace,{notes:[],folders:[]})
  await api.logout()
  assert.equal(calls.filter(p=>p==='/auth/refresh-token').length,1)
  assert.equal(calls.filter(p=>p==='/dashboard').length,2)
  assert.equal(calls.at(-1),'/auth/logout')
  await assert.rejects(api.totals(),/Sign in again/)
})

for(const rejected of [true,false]){
  test(rejected?'rejected refresh ends session':'second 401 ends session without a retry loop',async()=>{
    let requests=0,expired=0
    const api=await setup(path=>{
      requests++
      if(path==='/auth/refresh-token'&&!rejected) return ok(rotated)
      return fail(401,'Session ended')
    },()=>expired++)
    await assert.rejects(api.totals(),/Session ended/)
    assert.equal(expired,1)
    assert.equal(requests,rejected?2:3)
  })
}

test('workspace separates the synthetic folder, sorts recent notes and handles search and creation',async()=>{
  const api=await setup((route,init)=>{
    if(route==='/folder?includeNotes=true') return ok([
      {id:3,name:'OS',notes:[note]},
      {id:null,name:'NotInFolder',notes:[{...note,id:14,updatedAt:'2026-12-01T12:00:00'}]}
    ])
    if(route==='/folder'){
      assert.equal(init.method,'POST')
      assert.deepEqual(JSON.parse(init.body),{name:'Math'})
      return ok({name:'Math',id:4})
    }
    assert.equal(route,'/notes/search?query=C%2B%2B%20%26%20C')
    return ok([note])
  })
  const data=await api.workspace()
  assert.deepEqual(data.folders,['OS'])
  assert.deepEqual(data.notes.map(n=>[n.id,n.folder]),[['14',''],['13','OS']])
  assert.deepEqual(await api.search('C++ & C'),['13'])
  assert.equal((await api.createFolder('Math')).id,4)
})

test('multipart create, retain existing image, remove image, replace file',async()=>{
  const calls=[]
  const api=await setup((route,init)=>{
    assert.equal(init.headers.has('Content-Type'),false)
    const request=new Request('http://localhost'+route,init)
    return request.formData().then(parts=>{
      calls.push([route,init.method,JSON.parse(parts.get('note')),parts.get('image')?.name])
      return ok(note)
    })
  })
  const image=new File(['sample'],'scan.png',{type:'image/png'})
  const saved=await api.save({...note,id:''},image)
  await api.save(saved)
  await api.save({...saved,image:undefined})
  await api.save(saved,image)
  assert.deepEqual(calls.map(([path,method,dto,file])=>[path,method,dto.imageUrl,file]),[
    ['/notes','POST',null,'scan.png'],
    ['/notes/13','PUT',note.imageUrl,undefined],
    ['/notes/13','PUT',null,undefined],
    ['/notes/13','PUT',null,'scan.png']
  ])
  assert.deepEqual(Object.keys(calls[0][2]).sort(),['asyncEnrichment','content','imageUrl','summaryType','title'])
  assert.ok(calls.every(([, ,dto])=>dto.asyncEnrichment===true))
})

test('PDF upload produces an unsaved draft, and polling only updates summary fields',async()=>{
  const calls=[]
  const api=await setup((route,init)=>{
    calls.push(route)
    assert.equal(init.headers.get('Authorization'),'Bearer first')
    if(route==='/notes/import/pdf'){
      assert.equal(init.method,'POST')
      assert.equal(init.body.get('file').name,'notes.pdf')
      assert.equal(init.headers.has('Content-Type'),false)
      return ok({title:'notes',content:'Round robin',pages:1})
    }
    return ok({summaryPending:false,summary:'Done',summaryType:'SHORT'})
  })
  await assert.rejects(api.extractPdf(new File([],'empty.pdf')),/non-empty/)
  const draft=await api.extractPdf(new File(['%PDF-'],'notes.pdf',{type:'application/pdf'}))
  assert.equal(draft.content,'Round robin')
  assert.deepEqual(calls,['/notes/import/pdf'])
  const updated=await api.summaryStatus({...note,id:'13',summaryPending:true})
  assert.equal(calls[1],'/notes/13/summary-status')
  assert.equal(updated.content,note.content)
  assert.equal(updated.summaryPending,false)
  assert.equal(updated.summary,'Done')
})

test('summary, flashcard list and generation, replacement and quiz requests',async()=>{
  const calls=[]
  const api=await setup((path,init)=>{
    calls.push([init.method,path])
    if(path.includes('summary'))return ok({...note,summary:'An OS concept'})
    if(path.includes('quiz'))return ok([{question:'Which?',options:['A','B'],correctAnswer:'B',explanation:'B is right'}],201)
    return ok([{question:'Which?',answer:'B'}])
  })
  assert.equal((await api.summary({...note,folder:'OS'},'BULLET_POINTS')).summary,'An OS concept')
  await api.cards('13')
  await api.generateCards('13',50,false)
  await api.generateCards('13',1,true)
  assert.equal((await api.quiz('13',20))[0].correctAnswer,'B')
  assert.deepEqual(calls,[
    ['GET','/notes/refresh-summary/13?type=BULLET_POINTS'],
    ['GET','/notes/13/flashcards'],
    ['POST','/notes/13/flashcards/generate?count=50'],
    ['POST','/notes/13/flashcards/regenerate?count=1'],
    ['POST','/notes/13/quiz/generate?count=20']
  ])
})

test('errors stay visible and malformed answer keys cannot be graded',async()=>{
  const api=await setup(path=>path==='/folder'?fail(409,'Folder exists'):ok([{question:'Q',options:['a','b'],correctAnswer:'c'}]))
  await assert.rejects(api.createFolder('Math'),/Folder exists/)
  await assert.rejects(api.quiz('13',1),/ambiguous/)
  await assert.rejects(authenticate(false,'student','dummy',()=>{},async()=>new Response('<html>')),/Cannot reach/)
})
