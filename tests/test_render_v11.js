/* Integration with a minimal DOM/storage stub; not a real browser test. */
'use strict';
const assert=require('node:assert/strict'), vm=require('node:vm'), fs=require('node:fs'), path=require('node:path');
const root=path.join(__dirname,'..');
const data=require('./fixtures/eventos-2026-12-17.json');
const elements=new Map(), handlers={};
function element(sel){
 if(!elements.has(sel)) elements.set(sel,{innerHTML:'',value:'',style:{},firstChild:{},dataset:{},events:{},addEventListener(k,fn){this.events[k]=fn;},focus(){},setSelectionRange(){}});
 return elements.get(sel);
}
const document={querySelector:element,querySelectorAll(){return [];},addEventListener(k,fn){handlers[k]=fn;}};
const prefs={city:'Guarulhos',region:'Grande São Paulo',radiusKm:45,exclusions:['k-pop'],notifications:{frequencia:'diaria'}};
const existing={categories:[{id:'shows',name:'Shows',active:true},{id:'festivais',name:'Festivais',active:true},{id:'cinema',name:'Cinema',active:true},{id:'exposicoes-cientificas',name:'Ciência',active:true}],following:[{id:'f1',name:'Sandy e Junior',aliases:['Sandy & Junior'],type:'artista'}],saved:{'tm-ZFIMVHtnMZ17ag7x':'pretendo'},feedback:{},customEvents:[],importedEvents:[],prefs,lastUpdate:null};
let stored=JSON.stringify(existing);
class FixtureDate extends Date { constructor(...args){super(...(args.length?args:['2026-12-17T15:00:00-03:00']))} static now(){return Date.parse('2026-12-17T15:00:00-03:00')} }
const context=vm.createContext({document,localStorage:{getItem(){return stored},setItem(k,v){assert.equal(k,'radar-cultural-v1');stored=v}},Date:FixtureDate,Intl,console,location:{protocol:'https:'},fetch:()=>Promise.resolve({ok:true,json:()=>Promise.resolve(data)}),setTimeout:()=>0,clearTimeout:()=>{},window:null});
context.window=context;
context.RADAR_SEED=data;
['core.js','app.js'].forEach(n=>vm.runInContext(fs.readFileSync(path.join(root,n),'utf8'),context));
const html=()=>element('#aba-inicio').innerHTML;
const ids=s=>[...s.matchAll(/data-event-id="([^"]+)"/g)].map(m=>m[1]);
const id1='tm-ZFIMVHtnMZ17ag7x',id2='tm-ZFIMVHtnMZ17ag33';
assert.equal(ids(html()).length,24);assert.equal(new Set(ids(html())).size,24);
assert.equal((html().match(/class="cartao grupo-evento"/g)||[]).length,2);
assert.match(html(),/Ver 12 apresentações/);assert.match(html(),/Ver 3 datas ou períodos/);
assert.match(html(),/até/);
assert.match(element('#aba-agenda').innerHTML,new RegExp('data-event-id="'+id1+'"'));
function change(id,value){handlers.change({target:{closest:()=>({value,dataset:{salvar:id}})}})}
change(id1,'ingresso');change(id2,'interesse');
assert.equal(JSON.parse(stored).saved[id1],'ingresso');
assert.equal(JSON.parse(stored).saved[id2],'interesse');
assert.equal(ids(element('#aba-agenda').innerHTML).length,2);
assert.deepEqual(JSON.parse(stored).prefs,prefs);
element('#f-busca').events.input({target:{value:'Lollapalooza'}});
assert.equal(ids(element('#aba-explorar').innerHTML).length,3);
assert.match(element('#aba-explorar').innerHTML,/Ver 3 datas ou períodos/);
element('#btn-atualizar').events.click();
setImmediate(()=>{
 assert.equal(JSON.parse(stored).downloadedEvents.length,24);
 assert.equal(JSON.parse(stored).saved[id1],'ingresso');
 assert.equal(new Set(ids(html())).size,24);
 assert.equal(ids(html()).length,24);
 console.log('Integração DOM simulado: 24 IDs sem repetição; agrupamentos; período; leitura de agenda anterior; classificação por sessão; preferências; filtro; atualização JSON.');
});
