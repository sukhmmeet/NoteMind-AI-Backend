import test from 'node:test'
import assert from 'node:assert/strict'
import {validateForm} from '../src/authForm.ts'

const form={username:'student',password:'sample only',confirmation:''}

test('login accepts the two fields from AuthRequestDto',()=>{
  assert.deepEqual(validateForm(form,false),{})
})

test('empty and whitespace-only inputs produce individual field errors',()=>{
  const errors=validateForm({username:'  ',password:' ',confirmation:''},true)
  assert.deepEqual(Object.keys(errors),['username','password','confirmation'])
})

test('signup requires exact matching confirmation without trimming the password',()=>{
  assert.ok(validateForm(form,true).confirmation)
  assert.ok(validateForm({...form,confirmation:form.password+' '},true).confirmation)
  assert.deepEqual(validateForm({...form,confirmation:form.password},true),{})
})
