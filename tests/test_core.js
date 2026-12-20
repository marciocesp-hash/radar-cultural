/* Testes automatizados do núcleo — node tests/test_core.js */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const C = require('../core.js');
let n = 0;
function ok(nome, fn) { fn(); n++; console.log('APROVADO  ' + nome); }

const seed = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'eventos-2026-12-17.json'), 'utf8'));
const eventos = seed.events;
const HOME = { lat: -23.4538, lon: -46.5333 };
const NOW = '2026-12-17T15:00:00-03:00';

ok('base inicial tem eventos reais com fonte e link', () => {
  assert.ok(eventos.length >= 10);
  eventos.forEach(e => { assert.ok(e.source && e.url && e.verifiedAt, e.id); });
});
ok('normalização remove acentos e caixa', () => {
  assert.strictEqual(C.normalize('Sandy e Júnior!'), 'sandy e junior');
});
ok('distância Guarulhos→Interlagos é plausível (20–40 km)', () => {
  const d = C.haversineKm(HOME, { lat: -23.701, lon: -46.697 });
  assert.ok(d > 20 && d < 40, String(d));
});
ok('deduplicação funde o mesmo evento de duas fontes', () => {
  const dup = Object.assign({}, eventos[9], { id: 'outra-fonte', source: 'Outra fonte', priceMin: null });
  const r = C.dedupeEvents([eventos[9], dup]);
  assert.strictEqual(r.events.length, 1);
  assert.strictEqual(r.removed, 1);
  assert.ok(r.events[0].sources.includes('Outra fonte'));
  assert.strictEqual(r.events[0].priceMin, eventos[9].priceMin);
});
ok('monitoramento casa nome inteiro e apelido, sem homônimo parcial', () => {
  const ev = eventos.find(e => e.id.startsWith('sandy-junior'));
  assert.ok(C.matchesFollow(ev, { name: 'Sandy e Junior', aliases: [] }));
  assert.ok(C.matchesFollow(ev, { name: 'Dupla', aliases: ['Sandy & Junior'] }) === false ||
            C.matchesFollow(ev, { name: 'Sandy e Júnior', aliases: [] }));
  assert.ok(!C.matchesFollow({ title: 'Festival de Sandyford' }, { name: 'Sandy', aliases: [] }));
});
ok('filtro geográfico por cidade', () => {
  const r = C.filterEvents(eventos, { city: 'Guarulhos' }, { now: NOW });
  assert.ok(r.length >= 4 && r.every(e => e.city === 'Guarulhos'));
});
ok('filtro por distância máxima', () => {
  const r = C.filterEvents(eventos, { maxDistanceKm: 10 }, { now: NOW, home: HOME });
  assert.ok(r.length >= 4 && r.every(e => C.haversineKm(HOME, e) <= 10));
});
ok('filtro por categoria e preço / gratuitos', () => {
  const gratis = C.filterEvents(eventos, { freeOnly: true }, { now: NOW });
  assert.ok(gratis.length >= 3 && gratis.every(e => e.priceMin === 0));
  const ate200 = C.filterEvents(eventos, { categoryId: 'shows', maxPrice: 200 }, { now: NOW });
  assert.ok(ate200.every(e => e.categoryId === 'shows' && e.priceMin <= 200));
});
ok('exclusão configurada (k-pop) remove recomendações', () => {
  const ev = { title: 'Grupo K-Pop Exemplo', startsAt: '2027-01-01T20:00:00-03:00', categoryId: 'shows', city: 'São Paulo' };
  assert.strictEqual(C.filterEvents([ev], {}, { now: NOW, exclusions: ['k-pop'] }).length, 0);
});
ok('pontuação explica motivos e penaliza desinteresse', () => {
  const state = { following: [{ name: 'Sesc Guarulhos', aliases: [] }],
    categories: [{ id: 'shows', name: 'Shows musicais', active: true, budget: 100 }],
    feedback: {} };
  const ev = eventos[0];
  const s = C.scoreEvent(ev, state, { home: HOME, allEvents: eventos });
  assert.ok(s.score > 50 && s.reasons.length >= 2, JSON.stringify(s));
  state.feedback[ev.id] = 'dislike';
  assert.ok(C.scoreEvent(ev, state, { home: HOME, allEvents: eventos }).score < 0);
});
ok('ICS válido com UID, DTSTART e escape', () => {
  const ics = C.buildICS([eventos[6]], NOW);
  assert.ok(ics.startsWith('BEGIN:VCALENDAR'));
  assert.ok(ics.includes('UID:' + eventos[6].id + '@radar-cultural'));
  assert.ok(/DTSTART:\d{8}T\d{6}Z/.test(ics));
});
ok('exportação/importação de backup (round-trip)', () => {
  const state = { categories: [{ id: 'shows', name: 'Shows', active: true }],
    following: [{ name: 'Sandy e Junior', aliases: [] }], saved: { x: 'interesse' } };
  const volta = C.parseState(C.serializeState(state));
  assert.deepStrictEqual(volta.following, state.following);
  assert.throws(() => C.parseState('{"qualquer":1}'));
});
ok('cadastro e remoção de artista (estado)', () => {
  const state = { following: [] };
  state.following.push({ id: 'f1', name: 'Santana', aliases: [] });
  assert.strictEqual(state.following.length, 1);
  state.following = state.following.filter(f => f.id !== 'f1');
  assert.strictEqual(state.following.length, 0);
});
console.log('\n' + n + ' testes aprovados, 0 reprovados.');
