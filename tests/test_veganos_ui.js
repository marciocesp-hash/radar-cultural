/* Integration with a minimal DOM/storage stub; not a real browser test. */
'use strict';
const assert=require('node:assert/strict'), vm=require('node:vm'), fs=require('node:fs'), path=require('node:path');
const root=path.join(__dirname,'..');
const data=require('../data/eventos.json');
const elements=new Map(), handlers={};
function element(sel){
 if(!elements.has(sel)) elements.set(sel,{innerHTML:'',value:'',style:{},firstChild:{},dataset:{},events:{},addEventListener(k,fn){this.events[k]=fn;},focus(){},setSelectionRange(){}});
 return elements.get(sel);
}
const document={querySelector:element,querySelectorAll(){return [];},addEventListener(k,fn){handlers[k]=fn;}};
const prefs={city:'Guarulhos',region:'Grande São Paulo',radiusKm:45,exclusions:['k-pop'],notifications:{frequencia:'diaria'}};
const existing={categories:[{id:'shows',name:'Shows',active:true},{id:'festivais',name:'Festivais',active:true},{id:'cinema',name:'Cinema',active:true},{id:'exposicoes-cientificas',name:'Ciência',active:true}],following:[{id:'f1',name:'Sandy e Junior',aliases:['Sandy & Junior'],type:'artista'}],saved:{'tm-ZFIMVHtnMZ17ag7x':'pretendo'},feedback:{},customEvents:[],importedEvents:[],prefs,lastUpdate:null};
let stored=JSON.stringify(existing);
const context=vm.createContext({document,localStorage:{getItem(){return stored},setItem(k,v){assert.equal(k,'radar-cultural-v1');stored=v}},Date,Intl,console,location:{protocol:'https:'},fetch:()=>Promise.resolve({ok:true,json:()=>Promise.resolve(data)}),setTimeout:()=>0,clearTimeout:()=>{},window:null});
context.window=context;
['core.js','seed.js','app.js'].forEach(n=>vm.runInContext(fs.readFileSync(path.join(root,n),'utf8'),context));
const html=()=>element('#aba-explorar').innerHTML;
assert.match(html(), /data-cat="veganos"/);
const previous=JSON.parse(stored);
handlers.change({target:{closest:()=>({value:'ingresso',dataset:{salvar:'tm-ZFIMVHtnMZ17ag7x'}})}});
const after=JSON.parse(stored);
assert.deepEqual(after.prefs,previous.prefs);
assert.equal(after.saved['tm-ZFIMVHtnMZ17ag7x'],'ingresso');
assert.equal(after.categories.filter(c=>c.id==='veganos').length,1);
console.log('Migração de categoria e agenda/preferências preservadas no DOM simulado.');
