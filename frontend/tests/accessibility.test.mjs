import assert from 'node:assert/strict'
import {readFileSync, existsSync} from 'node:fs'
import {registerHooks} from 'node:module'
import test from 'node:test'
import ts from 'typescript'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'

// Render JSX directly in Node without a browser, network or a second build.
const hooks=registerHooks({
  resolve(specifier,context,next){
    if(specifier.startsWith('./') && context.parentURL?.includes('/frontend/')){
      for(const extension of ['.tsx','.ts']){
        const url=new URL(specifier+extension,context.parentURL)
        if(existsSync(url)) return {url:url.href,shortCircuit:true}
      }
    }
    return next(specifier,context)
  },
  load(url,context,next){
    if(url.endsWith('.css')) return {format:'module',shortCircuit:true,source:''}
    if(!url.endsWith('.tsx')) return next(url,context)
    const {outputText}=ts.transpileModule(readFileSync(new URL(url),'utf8'),{
      compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}
    })
    return {format:'module',shortCircuit:true,source:outputText}
  }
})
const {App,Dashboard}=await import('../src/main.tsx')
const {Editor}=await import('../src/Editor.tsx')
hooks.deregister()

function render(component,props={}){
  const html=renderToStaticMarkup(createElement(component,props))
  const ids=[...html.matchAll(/ id="([^"]+)"/g)].map(match=>match[1])
  assert.equal(new Set(ids).size,ids.length,'IDs should be unique')
  for(const [,id] of html.matchAll(/ (?:for|aria-controls|aria-describedby|aria-labelledby)="([^"]+)"/g)){
    assert.ok(ids.includes(id),'Missing label or control target '+id)
  }
  for(const [,attrs,body] of html.matchAll(/<button([^>]*)>(.*?)<\/button>/gs)){
    assert.ok(attrs.includes('aria-label=')||body.replace(/<[^>]+>/g,'').trim(),'Unnamed button')
  }
  return html
}

test('sign-in labels, demo notice and password controls',()=>{
  const html=render(App)
  assert.match(html,/aria-describedby="demo-notice"/)
  assert.match(html,/aria-label="Show password"/)
})

test('dashboard has a skip link, named dialogs, note headings and distinct navigation labels',()=>{
  const html=render(Dashboard,{username:'Guest'})
  assert.match(html,/href="#page-heading"/)
  assert.match(html,/id="page-heading"/)
  assert.match(html,/aria-label="Workspace navigation"/)
  assert.match(html,/aria-label="View all folders"/)
  assert.match(html,/aria-label="View all notes"/)
  assert.doesNotMatch(html,/Starred|Import PDF/)
  assert.equal(html.match(/<h3><button/g)?.length,3)
})

test('study panel starts collapsed through 800px and expanded above it',()=>{
  try {
    for(const width of [320,390,768,800,801,1280]){
      globalThis.window={innerWidth:width}
      const html=render(Editor,{initial:{title:'A'.repeat(150),content:'Two words.',folder:''},folders:[]})
      assert.ok(html.includes('aria-expanded="'+(width>800)+'"'))
      assert.equal(/<section[^>]* hidden=""/.test(html),width<=800)
      assert.match(html,/aria-keyshortcuts="Control\+s Meta\+s"/)
    }
  } finally {delete globalThis.window}
})
