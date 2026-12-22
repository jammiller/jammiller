import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';
const require=createRequire(import.meta.url);
function load(file,mocks={}) {
 const output=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText;
 const module={exports:{}};
 runInNewContext(output,{module,exports:module.exports,require:id=>mocks[id]??require(id)});
 return module.exports;
}
const pricing=load('src/components/pulseos/TrainingPricing.tsx');
const enrollment=load('src/components/pulseos/PublicEnrollmentForm.tsx',{'../../lib/supabaseClient':{supabase:{}}});
const program=load('src/components/pulseos/ConstructionReadiness.tsx',{'./TrainingPricing':pricing,'./PublicEnrollmentForm':enrollment});
const ojt=load('src/components/pulseos/OJTPublicPage.tsx',{'./TrainingPricing':pricing,'./ConstructionReadiness':program});
const competencies=load('src/lib/competency-foundation.ts');
const workforce=load('src/components/pulseos/WorkforceMode.tsx',{'./OJTCompliance':{OJTCompliance:()=>null},'../../lib/competency-foundation':competencies});
for(const [Component,props] of [[program.ConstructionReadiness,{isHome:true}],[program.ConstructionReadiness,{}],[ojt.OJTPublicPage,{}],[workforce.WorkforceMode,{initialView:'library'}],[workforce.WorkforceMode,{initialView:'roles'}]]) {
 const html=renderToStaticMarkup(React.createElement(Component,props));
 const text=html.replace(/<[^>]+>/g,' ');
 assert.doesNotMatch(text,/\bstudents?\b|\bacademy\b|\bschools?\b|software|platforms?|business services|course builder|role builder|UbD|analytics|curriculum architecture|engagement tools|your stack|partnership/i);
 assert.doesNotMatch(html,/href="\/(course-builder|learning-intelligence)/);
 assert.match(text,/OJT/);
 if(Component===program.ConstructionReadiness) {
  assert.match(html,/id="enrollment-form"/);
  assert.match(html,/name="fullName"/);
  assert.match(html,/name="phone"/);
  assert.match(html,/href="#enrollment-form"/);
  assert.match(text,/Submit enrollment request/);
 }
}
const home=renderToStaticMarkup(React.createElement(program.ConstructionReadiness));
assert.match(home,/How effective OJT works/);
assert.match(home,/What to record after supervised practice/);
assert.match(home,/\$399/);
assert.match(home,/href="\/ojt-learning"/);
for(const path of ['pulseos/public/llms.txt','pulseos/public/pulseos-manifest.json','pulseos/role-builder/index.html','pulseos/competency-library/index.html']) {
 const text=readFileSync(path,'utf8');
 // Domain name is a historical URL, not technology marketing.
 assert.doesNotMatch(text.replaceAll('pulseosplatform.com','pulseos.example'),/students?|academy|UbD|analytics|Role Builder|Course Builder|business services|Platform/i);
}
assert.doesNotMatch(readFileSync('pulseos/public/sitemap.xml','utf8'),/course-builder/);
console.log('OJT public copy passed: five public views, practical OJT guidance, no student/technology/business-service marketing or tool links, preserved $399 enrollment.');
