import assert from 'node:assert/strict'
import {blank,validate,ledger,scheduled,shift,week,startWorkout,tally,achievements} from '../src/model.js'
const d=blank()
const p={id:'a',name:'A',days:[0,2],start:'2026-12-28',repeat:false,exercises:[{name:'Тяга',sets:2,reps:5,weight:12}]}
d.programs.push(p)
assert.equal(week('2027-01-03'),p.start)
assert.equal(shift('2024-03-01',-1),'2024-02-29')
assert(scheduled(p,'2026-12-30'))
assert(!scheduled(p,'2027-01-04'))
let w=startWorkout(p,p.start)
w.exercises[0].setsData[0].done=true
assert.deepEqual(tally(w),{total:2,doneCount:1,percent:50,volume:60})
assert(!p.exercises[0].setsData)
d.workouts.push({...w,completed:true})
assert.equal(ledger(validate(d),'2026-12-29').streak,1)
assert.equal(ledger(d,'2026-12-31').streak,0)
const schedule=ledger(d).schedule
for(const s of ['2026-12-21','2026-12-28','2026-12-30','2027-01-04']){
 assert.equal(schedule.has(s),scheduled(p,s))
 assert.deepEqual(schedule.plans(s),scheduled(p,s)?[p]:[])
}
assert.equal(achievements(d,[p.start]).completedGoals.length,1)
assert.throws(()=>validate({workouts:[{date:'2026-02-30',exercises:[]}]}))
assert.throws(()=>validate({programs:[{days:[],exercises:[{name:'X',sets:1e9}]}]}))
assert.throws(()=>validate({workouts:[],profile:{avatar:'javascript:test'}}))
