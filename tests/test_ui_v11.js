/* Requires Playwright and Chromium; no external network. */
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const root=path.join(__dirname,'..');
const seed=require('../data/eventos.json');
const state={categories:[{id:'shows',name:'Shows',active:true},{id:'festivais',name:'Festivais',active:true},{id:'cinema',name:'Cinema',active:true},{id:'exposicoes-cientificas',name:'Ciência',active:true}],following:[{id:'f1',name:'Sandy e Junior',aliases:['Sandy & Junior'],type:'artista'}],saved:{'tm-ZFIMVHtnMZ17ag7x':'pretendo'},feedback:{},customEvents:[],importedEvents:[],prefs:{city:'Guarulhos',region:'Grande São Paulo',radiusKm:45,exclusions:['k-pop'],notifications:{frequencia:'diaria'}},lastUpdate:null};
const server=http.createServer((req,res)=>{
  const name=req.url.split('?')[0].replace(/^\//,'')||'index.html';
  if(!['index.html','app.js','core.js','style.css','seed.js','data/eventos.json','manifest.webmanifest','dist/radar-cultural.html'].includes(name)){res.writeHead(404).end();return;}
  const ext=path.extname(name);res.setHeader('Content-Type',({'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json','.webmanifest':'application/manifest+json'})[ext]);
  res.end(fs.readFileSync(path.join(root,name)));
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
 try{
 const url='http://127.0.0.1:'+server.address().port;
 const page=await browser.newPage({viewport:{width:390,height:844},timezoneId:'America/Sao_Paulo'});
 const errors=[]; page.on('pageerror',e=>errors.push(e.message));
 await page.clock.setFixedTime(new Date('2026-12-17T19:00:00Z'));
 await page.addInitScript(s=>{if(!localStorage.getItem('radar-cultural-v1'))localStorage.setItem('radar-cultural-v1',JSON.stringify(s));},state);
 await page.goto(url); 
 const home=page.locator('#aba-inicio');
 const ids=await home.locator('[data-event-id]').evaluateAll(els=>els.map(x=>x.dataset.eventId));
 assert.equal(ids.length,24); assert.equal(new Set(ids).size,24);
 const sandy=home.locator('.grupo-evento').filter({has:page.getByRole('heading',{name:'Sandy e Junior — São Paulo',exact:true})});
 assert.equal(await sandy.count(),1); await sandy.locator('summary').click();
 assert.equal(await sandy.locator('.sessao').count(),12);
 const first=sandy.locator('[data-event-id="tm-ZFIMVHtnMZ17ag7x"]');
 assert.equal(await first.locator('select').inputValue(),'pretendo');
 assert.match(await first.innerText(),/19:30/);
 await first.locator('select').selectOption('ingresso');
 const second=sandy.locator('[data-event-id="tm-ZFIMVHtnMZ17ag33"]');
 assert.equal(await second.locator('select').inputValue(),'');
 await second.locator('select').selectOption('interesse');
 await page.locator('[data-aba="agenda"]').click();
 assert.equal(await page.locator('#aba-agenda [data-event-id]').count(),2);
 await page.reload();
 await page.locator('[data-aba="agenda"]').click();
 assert.equal(await page.locator('#aba-agenda [data-event-id]').count(),2);
 let stored=await page.evaluate(()=>JSON.parse(localStorage.getItem('radar-cultural-v1')));
 assert.equal(stored.saved['tm-ZFIMVHtnMZ17ag7x'],'ingresso');
 assert.equal(stored.saved['tm-ZFIMVHtnMZ17ag33'],'interesse');
 assert.equal(stored.prefs.radiusKm,45);
 const download=page.waitForEvent('download');
 await page.locator('#exportar-ics').click();
 const file=await (await download).path();const ics=fs.readFileSync(file,'utf8');
 assert.match(ics,/UID:tm-ZFIMVHtnMZ17ag7x@radar-cultural/);assert.match(ics,/UID:tm-ZFIMVHtnMZ17ag33@radar-cultural/);
 await page.locator('[data-aba="explorar"]').click();await page.locator('#f-busca').fill('Lollapalooza');
 const lolla=page.locator('#aba-explorar .grupo-evento'); assert.equal(await lolla.count(),1);
 await lolla.locator('summary').click();assert.equal(await lolla.locator('.sessao').count(),3);
 assert.match(await lolla.innerText(),/até/);
 await page.locator('#btn-atualizar').click();await page.waitForFunction(()=>JSON.parse(localStorage.getItem('radar-cultural-v1')).lastUpdate);
 stored=await page.evaluate(()=>JSON.parse(localStorage.getItem('radar-cultural-v1')));
 assert.equal(stored.importedEvents.length,24);assert.equal(stored.saved['tm-ZFIMVHtnMZ17ag7x'],'ingresso');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 assert.deepEqual(errors,[]);
 await page.goto(url+'/dist/radar-cultural.html');
 assert.equal(await page.locator('#aba-inicio .grupo-evento').count(),2);
 assert.deepEqual(errors,[]);
 console.log('UI Chromium: início sem repetição; grupos de 12 e 3; detalhes e horários; agenda por sessão, recarga, backup local, ICS, filtro, atualização JSON, largura móvel e versão offline por HTML: aprovados.');
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
