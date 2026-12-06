import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import ts from 'typescript';
const require = createRequire(import.meta.url);
const user={id:'learner'};
let currentUser=null,paid=false,ready=false,foreman=false,tree;
const assignments=[{learner_id:'learner',learner_label:'Synthetic learner',job_title:'Electrician',competency_codes:['COMP-007']}];
const courses=[{id:'one',title:'Electrical safety lesson',content:'Training body',competency_codes:['COMP-007']},{id:'two',title:'Concrete lesson',content:'Other body',competency_codes:['COMP-011']}];
const requests=[];
const supabase={
 rpc:async(name,args)=>{requests.push({name,args});return {data:{paid,foreman,catalog_ready:ready},error:null};},
 from(table){const q={select:()=>q,order:()=>q,range:async()=>({data:table==='pulseos_training_assignments'?assignments:courses,error:null}),then:(resolve,reject)=>Promise.resolve({data:table==='pulseos_training_assignments'?assignments:[],error:null}).then(resolve,reject)};return q;},
 functions:{invoke:async()=>({data:null,error:{message:'not ready'}})},
};
const output=ts.transpileModule(readFileSync('src/components/pulseos/OJTLearning.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText;
const module={exports:{}};
runInNewContext(output,{module,exports:module.exports,URL,URLSearchParams,window:{location:{search:'',origin:'https://test.example'}},require:id=>id==='../../lib/supabaseClient'?{supabase}:id==='./usePulseOSAuth'?{usePulseOSAuth:()=>({user:currentUser,loading:false,signIn:async()=>({error:null}),signUp:async()=>({error:null}),signOut:async()=>{}})}:id==='../../lib/competency-foundation'?{roles:[{id:'role',title:'Electrician'}]}:require(id)});
const render=async()=>{if(tree)await act(async()=>tree.unmount());await act(async()=>{tree=TestRenderer.create(React.createElement(module.exports.OJTLearning));});};
const text=()=>JSON.stringify(tree.toJSON());
await render();assert.match(text(),/Sign in to OJT training/);assert.doesNotMatch(text(),/Training body/);
currentUser=user;await render();assert.match(text(),/Checkout is closed/);assert.doesNotMatch(text(),/Pay \$399 once/);
ready=true;await render();const payButton=tree.root.findAllByType('button').find(b=>b.children.join('').includes('Pay $399 once'));
assert.ok(payButton);await act(async()=>payButton.props.onClick());assert.match(text(),/Checkout is not available/);
paid=true;await render();assert.match(text(),/Electrical safety lesson/);assert.match(text(),/Concrete lesson/);
await act(async()=>tree.root.findByType('input').props.onChange({target:{checked:true}}));
assert.match(text(),/Electrical safety lesson/);assert.doesNotMatch(text(),/Concrete lesson/);
await act(async()=>tree.root.findAllByType('button').find(b=>b.findAllByType('h3').length).props.onClick());assert.match(text(),/Training body/);
await act(async()=>tree.unmount());
console.log('OJT learner UI passed: sign-in gate, empty-catalog checkout closed, checkout error, paid library, job-required filter, course content rendering.');
