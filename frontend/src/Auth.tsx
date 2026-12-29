import {useEffect, useRef, useState} from 'react'
import {ArrowRight, Eye, EyeOff, Layers} from 'lucide-react'
import {validateForm, type AuthValues, type Field} from './authForm'
import './auth.css'
import {authenticate,message,type Api} from './api'

type Props = {onEnter:(username:string,api?:Api)=>void,onExpire:()=>void,notice:string}
const fields:Field[]=['username','password','confirmation']
const labels={username:'Username',password:'Password',confirmation:'Confirm password'}

export function Auth({onEnter,onExpire,notice}:Props) {
  const offline=typeof location!=='undefined'&&location.protocol==='file:'
  const [busy,setBusy]=useState(false)
  const [errorMessage,setErrorMessage]=useState(notice)
  const [signup,setSignup]=useState(false)
  const [values,setValues]=useState<AuthValues>({username:'',password:'',confirmation:''})
  const [visible,setVisible]=useState<Partial<Record<Field,boolean>>>({})
  const [submitted,setSubmitted]=useState(false)
  const usernameInput=useRef<HTMLInputElement>(null)
  const errors=validateForm(values,signup)
  useEffect(()=>{
    document.title=(signup?'Sign up':'Sign in')+' · NoteMind'
  },[signup])

  function switchMode(){
    setErrorMessage('')
    setSignup(!signup)
    setValues({...values,password:'',confirmation:''})
    setVisible({})
    setSubmitted(false)
    usernameInput.current?.focus()
  }

  return <main className="auth">
    <div className="authTop">
      <div className="brand"><Layers size={25} strokeWidth={2.5}/>NoteMind</div>
      <button disabled={busy} onClick={()=>onEnter('Guest')}>Continue as guest <ArrowRight size={16}/></button>
    </div>
    <div className="authCenter">
      <section aria-labelledby="auth-title">
        <h1 id="auth-title">{signup?'Create your account':'Welcome back'}</h1>
        <p>{signup?'Get started with NoteMind.':'Sign in to your NoteMind workspace.'}</p>
        <form aria-labelledby="auth-title" aria-describedby="demo-notice" aria-busy={busy} noValidate onSubmit={async event=>{
          event.preventDefault()
          if(busy||offline) return
          setErrorMessage('')
          setSubmitted(true)
          const invalid=fields.find(field=>errors[field])
          if(invalid){
            event.currentTarget.querySelector<HTMLInputElement>('#'+invalid)?.focus()
            return
          }
          setBusy(true)
          try{
            const api=await authenticate(signup,values.username.trim(),values.password,onExpire)
            onEnter(api.username,api)
          }catch(error){setErrorMessage(message(error))}
          finally {setBusy(false)}
        }}>
          {fields.filter(field=>field!=='confirmation'||signup).map(field=>{
            const secret=field!=='username'
            const error=submitted && errors[field]
            const Icon=visible[field]?EyeOff:Eye
            return <div key={field}>
              <label htmlFor={field}>{labels[field]}</label>
              <div className="authField">
                <input id={field} ref={secret?undefined:usernameInput}
                  disabled={busy||offline} required autoComplete={!secret?'username':signup?'new-password':'current-password'} spellCheck={false} autoCapitalize="none"
                  type={secret&&!visible[field]?'password':'text'}
                  aria-invalid={Boolean(error)} aria-describedby={error?field+'-error':undefined}
                  value={values[field]} onChange={e=>setValues({...values,[field]:e.target.value})}/>
                {secret&&<button type="button" className="plain"
                  aria-label={(visible[field]?'Hide ':'Show ')+(field==='confirmation'?'password confirmation':'password')}
                  onClick={()=>setVisible({...visible,[field]:!visible[field]})}><Icon size={17}/></button>}
              </div>
              {error&&<small role="alert" id={field+'-error'}>{error}</small>}
            </div>
          })}
          {errorMessage&&<p role="alert">{errorMessage}</p>}
          <button className="primary" disabled={busy||offline} type="submit">{busy?'Connecting…':signup?'Create account':'Sign in'}<ArrowRight size={17}/></button>
        </form>
        <div className="authSwitch">{signup?'Already have an account?':'New to NoteMind?'}
          <button disabled={busy} onClick={switchMode}>{signup?'Sign in':'Sign up'}</button>
        </div>
        <p id="demo-notice" className="demoNotice">{offline?'Offline preview. Continue as guest to use local notes. Start the web app to sign in.':'Guest notes stay in this browser. Signing in opens your separate server workspace.'}</p>
      </section>
    </div>
  </main>
}
