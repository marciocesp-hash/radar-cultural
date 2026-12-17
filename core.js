/* Radar Cultural — núcleo de lógica pura (sem DOM).
   Funciona no navegador (window.RadarCore) e no Node (module.exports),
   para ser testável de forma automatizada. */
(function (global) {
  'use strict';

  function normalize(text) {
    return String(text || '')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  }

  function haversineKm(a, b) {
    if (!a || !b || a.lat == null || b.lat == null) return null;
    var R = 6371, rad = Math.PI / 180;
    var dLat = (b.lat - a.lat) * rad, dLon = (b.lon - a.lon) * rad;
    var s = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(a.lat * rad) * Math.cos(b.lat * rad) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 2 * R * Math.asin(Math.sqrt(s));
  }

  /* Chave de deduplicação: título normalizado (sem sufixos de venda) + data + cidade.
     Dois registros da mesma apresentação vindos de fontes distintas colidem aqui. */
  function dedupeKey(ev) {
    var core = String(ev.title || '').split(/[|\u2014\u2013]/)[0];
    var title = normalize(core)
      .replace(/\b(pre venda|venda geral|ingressos|show)\b/g, ' ')
      .replace(/\s+/g, ' ').trim();
    var day = String(ev.startsAt || '').slice(0, 10);
    return title + '|' + day;
  }

  function dedupeEvents(events) {
    var seen = {}, out = [], removed = 0;
    (events || []).forEach(function (ev) {
      var k = dedupeKey(ev);
      if (seen[k]) {
        removed++;
        var keep = seen[k];
        // Mantém o registro mais completo; acumula as fontes.
        keep.sources = keep.sources || [keep.source];
        if (ev.source && keep.sources.indexOf(ev.source) === -1) keep.sources.push(ev.source);
        ['priceMin', 'priceMax', 'venue', 'address', 'url', 'description'].forEach(function (f) {
          if ((keep[f] == null || keep[f] === '') && ev[f] != null && ev[f] !== '') keep[f] = ev[f];
        });
        return;
      }
      var copy = Object.assign({}, ev);
      copy.sources = ev.sources || (ev.source ? [ev.source] : []);
      seen[k] = copy; out.push(copy);
    });
    return { events: out, removed: removed };
  }

  /* Correspondência de monitoramento: nome ou apelido precisa aparecer como
     sequência de palavras inteiras no texto do evento (evita homônimos parciais,
     ex.: seguir "Sandy" não casa com "Sandyford"). */
  function matchesFollow(ev, follow) {
    var hay = ' ' + normalize([ev.title, ev.artist, ev.organizer, ev.venue, ev.description].join(' ')) + ' ';
    var names = [follow.name].concat(follow.aliases || []);
    return names.some(function (n) {
      var needle = normalize(n);
      return needle && hay.indexOf(' ' + needle + ' ') !== -1;
    });
  }

  function isExcluded(ev, exclusions) {
    var hay = ' ' + normalize([ev.title, ev.artist, ev.description, (ev.tags || []).join(' ')].join(' ')) + ' ';
    return (exclusions || []).some(function (x) {
      var n = normalize(x);
      return n && hay.indexOf(' ' + n + ' ') !== -1;
    });
  }

  function filterEvents(events, f, ctx) {
    ctx = ctx || {};
    var now = ctx.now ? new Date(ctx.now) : new Date();
    return (events || []).filter(function (ev) {
      var start = new Date(ev.startsAt);
      if (f.onlyFuture !== false && start < now && !ev.endsAt) return false;
      if (f.query) {
        var hay = normalize([ev.title, ev.artist, ev.organizer, ev.venue, ev.city, ev.description].join(' '));
        if (hay.indexOf(normalize(f.query)) === -1) return false;
      }
      if (f.categoryId && ev.categoryId !== f.categoryId) return false;
      if (f.city && normalize(ev.city) !== normalize(f.city)) return false;
      if (f.freeOnly && !(ev.priceMin === 0)) return false;
      if (f.maxPrice != null && ev.priceMin != null && ev.priceMin > f.maxPrice) return false;
      if (f.mode === 'presencial' && ev.online) return false;
      if (f.mode === 'online' && !ev.online) return false;
      if (f.ticketStatus && ev.ticketStatus !== f.ticketStatus) return false;
      if (f.withinDays != null) {
        var limit = new Date(now.getTime() + f.withinDays * 86400000);
        if (start > limit) return false;
      }
      if (f.maxDistanceKm != null && ctx.home) {
        var d = haversineKm(ctx.home, ev);
        if (d != null && d > f.maxDistanceKm) return false;
      }
      if (ctx.activeCategoryIds && ctx.activeCategoryIds.indexOf(ev.categoryId) === -1) return false;
      if (ctx.exclusions && isExcluded(ev, ctx.exclusions)) return false;
      return true;
    });
  }

  /* Pontuação de recomendação explicável: cada ponto vem com um motivo legível. */
  function scoreEvent(ev, state, ctx) {
    ctx = ctx || {};
    var score = 0, reasons = [];
    var followed = (state.following || []).filter(function (fo) { return matchesFollow(ev, fo); });
    if (followed.length) { score += 50; reasons.push('Você segue ' + followed.map(function (x) { return x.name; }).join(', ')); }
    var cat = (state.categories || []).find(function (c) { return c.id === ev.categoryId; });
    if (cat && cat.active) { score += 10; reasons.push('Categoria ativa: ' + cat.name); }
    if (ev.priceMin === 0) { score += 15; reasons.push('Gratuito'); }
    if (cat && cat.budget != null && ev.priceMin != null && ev.priceMin <= cat.budget) {
      score += 10; reasons.push('Dentro do limite de ' + cat.name);
    }
    if (ctx.home) {
      var d = haversineKm(ctx.home, ev);
      if (d != null && d <= 15) { score += 15; reasons.push('Perto de você (~' + Math.round(d) + ' km)'); }
      else if (d != null && d <= 40) { score += 7; reasons.push('Na Grande São Paulo (~' + Math.round(d) + ' km)'); }
    }
    var fb = state.feedback || {};
    var likedCats = {}, likedArtists = {};
    (ctx.allEvents || []).forEach(function (e) {
      if (fb[e.id] === 'like') { likedCats[e.categoryId] = true; if (e.artist) likedArtists[normalize(e.artist)] = true; }
    });
    if (likedCats[ev.categoryId]) { score += 8; reasons.push('Parecido com o que você curtiu'); }
    if (ev.artist && likedArtists[normalize(ev.artist)]) { score += 12; reasons.push('Artista que você já curtiu'); }
    if (fb[ev.id] === 'dislike') score -= 1000;
    return { score: score, reasons: reasons };
  }

  function icsEscape(s) {
    return String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;')
      .replace(/,/g, '\\,').replace(/\n/g, '\\n');
  }
  function icsDate(iso) {
    var d = new Date(iso);
    return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  }
  function buildICS(events, nowIso) {
    var lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Radar Cultural//PT-BR//'];
    (events || []).forEach(function (ev) {
      var end = ev.endsAt || new Date(new Date(ev.startsAt).getTime() + 2 * 3600000).toISOString();
      lines.push('BEGIN:VEVENT',
        'UID:' + ev.id + '@radar-cultural',
        'DTSTAMP:' + icsDate(nowIso || new Date().toISOString()),
        'DTSTART:' + icsDate(ev.startsAt),
        'DTEND:' + icsDate(end),
        'SUMMARY:' + icsEscape(ev.title),
        'LOCATION:' + icsEscape([ev.venue, ev.address, ev.city].filter(Boolean).join(', ')),
        'DESCRIPTION:' + icsEscape((ev.description || '') + (ev.url ? '\n' + ev.url : '')),
        'END:VEVENT');
    });
    lines.push('END:VCALENDAR');
    return lines.join('\r\n') + '\r\n';
  }

  function serializeState(state) {
    return JSON.stringify({ app: 'radar-cultural', version: 1, exportedAt: new Date().toISOString(), state: state }, null, 2);
  }
  function parseState(json) {
    var data = JSON.parse(json);
    var state = data && data.app === 'radar-cultural' ? data.state : data;
    if (!state || !Array.isArray(state.categories) || !Array.isArray(state.following)) {
      throw new Error('Arquivo não reconhecido como backup do Radar Cultural.');
    }
    return state;
  }

  var api = { normalize: normalize, haversineKm: haversineKm, dedupeKey: dedupeKey,
    dedupeEvents: dedupeEvents, matchesFollow: matchesFollow, isExcluded: isExcluded,
    filterEvents: filterEvents, scoreEvent: scoreEvent, buildICS: buildICS,
    serializeState: serializeState, parseState: parseState };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.RadarCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
