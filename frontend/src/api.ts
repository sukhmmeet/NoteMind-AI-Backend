import type {Note, Workspace} from './workspace'

type Tokens={jwtToken:string, refreshToken:string}
type Login=Tokens & {username:string, userId:number}
export type SummaryType='SHORT'|'DETAILED'|'BULLET_POINTS'
type NoteDto={
  id:number, title:string, content:string, imageUrl?:string, summary?:string,
  summaryPending?:boolean, summaryType?:SummaryType, createdAt:string, updatedAt?:string, folderId?:number
}
type Folder={id:number|null,name:string,notes?:NoteDto[]}
export type Totals={totalNotes:number,totalFolders:number,totalFlashcards:number,totalQuizzes:number}
export type Card={question:string,answer:string}
export type Question={question:string,options:string[],correctAnswer:string,explanation:string}
type Transport=typeof fetch
const unavailable='Cannot reach NoteMind. Check the backend connection and try again.'
export const message=(error:unknown)=>error instanceof Error?error.message:unavailable

class RequestError extends Error {
  status:number
  constructor(status:number,detail:string){
    super(detail)
    this.status=status
  }
}

async function send<T>(transport:Transport,path:string,method:string,body?:object,token?:string):Promise<T>{
  const headers=new Headers()
  if(token) headers.set('Authorization','Bearer '+token)
  const multipart=body instanceof FormData
  if(body&&!multipart) headers.set('Content-Type','application/json')
  let response:Response
  try{
    response=await transport('/api/v1'+path,{
      method,headers,cache:'no-store',redirect:'error',credentials:'omit',
      body:multipart?body:body?JSON.stringify(body):undefined,
      signal:AbortSignal.timeout(90000)
    })
  }catch{
    throw new RequestError(0,unavailable)
  }
  const result=await response.json().catch(()=>null)
  if(!response.ok||result?.success!==true){
    const detail=typeof result?.message==='string'?result.message:unavailable
    throw new RequestError(response.status,detail)
  }
  return result.data
}

function tokens(data:Tokens):Tokens{
  if(!data?.jwtToken||!data.refreshToken) throw new Error('The server returned an incomplete session.')
  return {jwtToken:data.jwtToken,refreshToken:data.refreshToken}
}

function toNote(dto:NoteDto,folder:string):Note{
  return {
    id:String(dto.id),title:dto.title,content:dto.content,folder,summaryPending:dto.summaryPending,
    art:dto.id%3,updated:Date.parse(dto.updatedAt||dto.createdAt)||Date.now(),
    image:dto.imageUrl||undefined,summary:dto.summary,summaryType:dto.summaryType
  }
}

// Each sign-in owns a separate token pair. Nothing is written to browser storage.
export async function authenticate(signup:boolean,username:string,password:string,
  expired:()=>void,transport:Transport=fetch){
  const login=await send<Login>(transport,signup?'/auth/signup':'/auth/login','POST',{username,password})
  let pair=tokens(login)
  let pending:Promise<void>|undefined
  let active=true
  const end=()=>{
    if(active){active=false;expired()}
  }
  async function rotate(){
    try{
      pair=tokens(await send<Tokens>(transport,'/auth/refresh-token','POST',{refreshToken:pair.refreshToken}))
    } catch(error){
      end()
      throw error
    } finally {pending=undefined}
  }
  async function request<T>(path:string,method='GET',body?:object):Promise<T>{
    if(!active) throw new Error('Sign in again.')
    const original=pair
    try{
      return await send<T>(transport,path,method,body,original.jwtToken)
    }catch(error){
      if(!active||!(error instanceof RequestError)||error.status!==401) throw error
      if(original===pair) await (pending??=rotate())
      if(!active) throw new Error('Sign in again.')
      try{
        return await send<T>(transport,path,method,body,pair.jwtToken)
      }catch(retryError){
        if(retryError instanceof RequestError&&retryError.status===401) end()
        throw retryError
      }
    }
  }
  return {
    username:login.username,
    async logout(){
      active=false
      await pending?.catch(()=>{})
      await send(transport,'/auth/logout','POST',{refreshToken:pair.refreshToken})
    },
    totals:()=>request<Totals>('/dashboard'),
    async workspace():Promise<Workspace>{
      // The grouped route includes unfiled notes in a synthetic null-ID folder.
      const groups=await request<Folder[]>('/folder?includeNotes=true')
      const folders=groups.filter(f=>f.id!=null).map(f=>f.name)
      const notes=groups.flatMap(f=>(f.notes??[]).map(n=>toNote(n,f.id==null?'':f.name)))
      return {folders,notes:notes.sort((a,b)=>b.updated-a.updated)}
    },
    createFolder:(name:string)=>request<Folder>('/folder','POST',{name}),
    async extractPdf(file:File){
      if(!file.size||file.size>10*1024*1024) throw new Error('Choose a non-empty PDF up to 10 MB.')
      const body=new FormData()
      body.append('file',file)
      return request<{title:string,content:string,pages:number}>('/notes/import/pdf','POST',body)
    },
    async summaryStatus(note:Note){
      const status=await request<Pick<NoteDto,'summaryPending'|'summary'|'summaryType'>>('/notes/'+note.id+'/summary-status')
      return {...note,...status}
    },
    async search(query:string){
      const matches=await request<NoteDto[]>('/notes/search?query='+encodeURIComponent(query))
      return matches.map(note=>String(note.id))
    },
    async save(note:Note,file?:File){
      const body=new FormData()
      body.append('note',JSON.stringify({
        title:note.title,content:note.content,asyncEnrichment:true,summaryType:note.summaryType||'SHORT',
        imageUrl:file?null:note.image??null
      }))
      if(file) body.append('image',file)
      const existing=Boolean(note.id)
      const saved=await request<NoteDto>(existing?'/notes/'+note.id:'/notes',existing?'PUT':'POST',body)
      return toNote(saved,note.folder)
    },
    async summary(note:Note,type:SummaryType){
      const dto=await request<NoteDto>('/notes/refresh-summary/'+note.id+'?type='+type)
      return toNote(dto,note.folder)
    },
    cards:(id:string)=>request<Card[]>('/notes/'+id+'/flashcards'),
    generateCards:(id:string,count:number,replace:boolean)=>request<Card[]>(
      '/notes/'+id+'/flashcards/'+(replace?'regenerate':'generate')+'?count='+count,'POST'),
    async quiz(id:string,count:number){
      const questions=await request<Question[]>('/notes/'+id+'/quiz/generate?count='+count,'POST')
      if(!questions.length||questions.some(q=>!q.question||!Array.isArray(q.options)||
          q.options.length<2||!q.options.includes(q.correctAnswer)||new Set(q.options).size!==q.options.length)){
        throw new Error('The quiz had missing or ambiguous answers. Please generate another quiz.')
      }
      return questions
    }
  }
}
export type Api=Awaited<ReturnType<typeof authenticate>>
