import {exchange} from '../src/cloud.js'
import {blank} from '../src/model.js'
import assert from 'node:assert/strict'
const savedFetch=globalThis.fetch
try{
 let remote={revision:2,profile_revision:3,display_name:'Cloud',avatar:'',payload:blank()}
 let writes=0
 globalThis.fetch=async (url,options)=>{
   const body=JSON.parse(options.body)
   assert.equal(body.p_owner,'test')
   if(url.endsWith('/load_workout'))return Response.json(remote)
   assert(url.endsWith('/save_workout'))
   assert.equal(body.p_revision,2)
   assert.equal(body.p_profile_revision,3)
   assert(!('name' in body.p_payload.profile))
   assert.equal(body.p_name,'Cloud')
   if(body.p_profile_revision!==remote.profile_revision)return new Response('',{status:409})
   writes++
   return Response.json({revision:3,profile_revision:3})
 }
 const initial={data:blank(),rev:0,pr:0,dirty:false}
 const call=state=>exchange(state,'test','test')
 const {next}=await call(initial)
 assert.equal(next.data.profile.name,'Cloud')
 assert.equal(next.pr,3)
 const pushed=await call({...next,dirty:true})
 assert.equal(pushed.next.rev,3)
 assert(!pushed.next.dirty)
 remote.profile_revision=4
 const retry=await call({...next,dirty:true})
 assert.equal(retry.next.dirty,false)
 assert.equal(retry.next.pr,4)
 remote.display_name='Changed on another device'
 const conflict=await call({...next,dirty:true})
 assert(conflict.conflict)
 assert.equal(writes,1)
}finally{globalThis.fetch=savedFetch}
