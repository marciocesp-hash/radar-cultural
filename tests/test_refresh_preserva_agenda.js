'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const C=require('../core');
const key='radar-cultural-v1';
const file=process.argv[2] ? path.resolve(process.argv[2]) : path.join(__dirname,'../app.js');
function ev(id, title, date='2027-01-05T18:00:00-03:00'){
  return {id,title,startsAt:date,categoryId:'teatro',city:'Guarulhos',venue:'Sala de teste',verifiedAt:'2026-12-18'};
}
const personal=ev('import-1','Peça importada'), custom=ev('custom-1','Peça própria');
const seed=ev('same','Catálogo sem atualização');
const old=ev('same','Cópia antiga no armazenamento');
const fresh=ev('same','Catálogo corrigido','2027-01-05T19:00:00-03:00');
const publicOnly=ev('remote-1','Outro evento público');
const legacy={categories:[{id:'teatro',name:'Teatro',active:true}],following:[],prefs:{city:'Guarulhos',region:'SP',notifications:{novosSeguidos:false}},saved:{'import-1':'pretendo','custom-1':'pretendo'},feedback:{'import-1':'like'},customEvents:[custom],importedEvents:[old,personal],lastUpdate:null};
function browser(initial){
  const els=new Map();
  let value=JSON.stringify(initial), next, failWrite=false;
  const source=fs.readFileSync(file,'utf8');
  const marker=source.indexOf("  document.querySelectorAll('.navegacao button')");
  assert.ok(marker>0);
  const hook=source.slice(0,marker)+`
  renderTudo=renderAgenda;
  recalcularEventos(); renderTudo();
  window.TEST={refresh:atualizarManual,events:()=>eventos,export:()=>C.serializeState(state)};
  })();`;
  const window={RadarCore:C,RADAR_SEED:{events:[seed]}};
  const document={querySelector(s){if(!els.has(s))els.set(s,{style:{},addEventListener(){}});return els.get(s);}};
  const localStorage={getItem(k){assert.equal(k,key);return value;},setItem(k,v){assert.equal(k,key);if(failWrite) throw new Error('storage cheio');value=v;}};
  const context={document,window,localStorage,location:{protocol:'https:'},setTimeout(){},clearTimeout(){},fetch:()=>Promise.resolve(next)};
  vm.runInNewContext(hook,context);
  return {test:window.TEST, stored:()=>value, agenda:()=>els.get('#aba-agenda').innerHTML, toast:()=>els.get('#aviso').textContent,
    async refresh(d,status=200,badJSON=false){next={ok:status===200,status,json:()=>badJSON?Promise.reject(Error('JSON inválido')):Promise.resolve(d)}; await window.TEST.refresh();await new Promise(setImmediate);},
    writeFails(){failWrite=true;}};
}
function intact(b){
  assert.match(b.agenda(),/Peça importada/);
  assert.match(b.agenda(),/Peça própria/);
  const state=JSON.parse(b.stored());
  assert.equal(state.saved['import-1'],'pretendo'); assert.equal(state.saved['custom-1'],'pretendo');
  assert.equal(state.feedback['import-1'],'like'); assert.deepEqual(state.importedEvents,legacy.importedEvents);
}
(async()=>{
  const b=browser(legacy);
  intact(b);
  await b.refresh({events:[fresh,publicOnly]});
  intact(b);
  assert.equal(b.test.events().find(e=>e.id==='same').startsAt,fresh.startsAt);
  assert.match(b.toast(),/1 novos/);
  const loaded=browser(JSON.parse(b.stored())); intact(loaded);
  assert.equal(loaded.test.events().find(e=>e.id==='same').title,fresh.title);
  const portable=browser(C.parseState(loaded.test.export())); intact(portable);
  assert.equal(portable.test.events().find(e=>e.id==='remote-1').title,publicOnly.title);
  let prior=portable.stored();
  for (const [body, status, bad] of [[{},200],[null,200],[{events:[null]},200],[{events:{}},200],[{events:[{...fresh,startsAt:'amanhã'}]},200],[{},200,true],[{},503]]) {
    await portable.refresh(body,status,bad); assert.equal(portable.stored(),prior); intact(portable);
  }
  await portable.refresh({events:[]}); intact(portable);
  assert.equal(portable.test.events().some(e=>e.id==='remote-1'),false);
  assert.deepEqual(JSON.parse(portable.stored()).downloadedEvents,[]);
  prior=portable.stored(); portable.writeFails(); await portable.refresh({events:[publicOnly]});
  assert.equal(portable.stored(),prior); intact(portable);
  assert.equal(portable.test.events().some(e=>e.id==='remote-1'),false);
  console.log('OK: agenda, atualização preenchida/vazia, 7 respostas inválidas, falha de storage, recarga e backup.');
})().catch(e=>{console.error(e);process.exitCode=1;});
