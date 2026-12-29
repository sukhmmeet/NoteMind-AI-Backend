import test from 'node:test'
import assert from 'node:assert/strict'
import { studyMaterial, extractSummary } from '../src/study.ts'
import { loadWorkspace, saveWorkspace } from '../src/workspace.ts'

test('empty notes and single words do not create unusable exercises',()=>{
  assert.deepEqual(studyMaterial('  \n '),{cards:[],sentences:[]})
  assert.equal(studyMaterial('Databases').cards.length,0)
})

test('every sample note produces questions with one correct option',()=>{
  globalThis.localStorage={getItem:()=>null}
  for(const note of loadWorkspace().notes){
    const {cards}=studyMaterial(note.content)
    assert.ok(cards.length>0)
    for(const {question,correct,options,sentence} of cards){
      assert.ok(note.content.includes(sentence))
      assert.ok(question.includes('_____'))
      assert.equal(new Set(options).size,options.length)
      assert.equal(options.filter(o=>o===correct).length,1)
      assert.ok(options.length>=2 && options.length<=4)
    }
  }
})

test('duplicate lines and repeated terms are masked consistently',()=>{
  const {cards}=studyMaterial('Packets carry packets. Packets carry packets.')
  assert.equal(cards.length,1)
  assert.equal(cards[0].question,'_____ carry _____.')
})

test('practice sets are capped at ten and summaries retain source order',()=>{
  const lines=Array.from({length:14},(_,i)=>'Chapter'+i+' covers logic.')
  const {cards,sentences}=studyMaterial(lines.join('\n'))
  assert.equal(cards.length,10)
  assert.deepEqual(extractSummary(sentences,'Detailed'),lines.slice(0,4))
  assert.deepEqual(extractSummary(sentences,'Bullet points'),lines.slice(0,6))
  assert.deepEqual(extractSummary(['Intro.','Memory pages.','Memory blocks.'],'Short'),['Memory pages.'])
})

test('edited notes and image references survive a storage round trip',()=>{
  const storage=new Map()
  globalThis.localStorage=storageAdapter(storage)
  const data=loadWorkspace()
  Object.assign(data.notes[0],{title:'Revised',image:'data:image/png;base64,AA=='})
  saveWorkspace(data)
  assert.deepEqual(loadWorkspace(),data)
})

function storageAdapter(storage){
  return {getItem:key=>storage.get(key),setItem:(key,value)=>storage.set(key,value)}
}
