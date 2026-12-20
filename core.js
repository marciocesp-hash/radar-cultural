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

  /* Identidade de sessão: título inteiro, instante, duração e local.
     Sem local ou horário confiável não há fusão entre IDs distintos. */
  function instant(value) {
    if (!value || !/T\d{2}:\d{2}.*(?:Z|[+-]\d{2}:\d{2})$/i.test(String(value))) return '';
    var ms = Date.parse(value);
    return isNaN(ms) ? '' : new Date(ms).toISOString();
  }
  function dedupeKey(ev) {
    var title = normalize(ev.title), start = instant(ev.startsAt);
    var city = normalize(ev.city), venue = normalize(ev.venue), end = ev.endsAt ? instant(ev.endsAt) : '';
    if (!title || !start || !city || !venue || (ev.endsAt && !end)) return null;
    return JSON.stringify([title, start, end, city, venue, !!ev.online]);
  }
  function eventIds(ev) {
    return Array.from(new Set([ev.id].concat(ev.aliasIds || []).filter(Boolean)));
  }
  function mergeEvent(keep, other, aliases) {
    var copy = Object.assign({}, keep);
    if (other.categoryId === "veganos") copy.categoryId = "veganos";
    copy.sources = Array.from(new Set([].concat(keep.sources || [], keep.source || [], other.sources || [], other.source || []).filter(Boolean)));
    ['priceMin', 'priceMax', 'venue', 'address', 'url', 'description'].forEach(function (f) {
      if ((copy[f] == null || copy[f] === '') && other[f] != null && other[f] !== '') copy[f] = other[f];
    });
    if (aliases) copy.aliasIds = Array.from(new Set(eventIds(keep).concat(eventIds(other)))).filter(function (id) { return id !== copy.id; });
    return copy;
  }
  function dedupeEvents(events) {
    var byId = new Map(), unique = [], seen = new Map(), out = [], removed = 0;
    (events || []).forEach(function (ev) {
      if (ev.id && byId.has(ev.id)) {
        var i = byId.get(ev.id), prev = unique[i];
        var newer = String(ev.verifiedAt || '') >= String(prev.verifiedAt || '');
        unique[i] = mergeEvent(newer ? ev : prev, newer ? prev : ev, true);
        removed++;
      } else {
        if (ev.id) byId.set(ev.id, unique.length);
        unique.push(Object.assign({}, ev, { sources: Array.from(new Set([].concat(ev.sources || [], ev.source || []).filter(Boolean))) }));
      }
    });
    unique.forEach(function (ev) {
      var k = dedupeKey(ev);
      if (k && seen.has(k)) {
        var i = seen.get(k);
        out[i] = mergeEvent(out[i], ev, true);
        removed++;
      } else {
        if (k) seen.set(k, out.length);
        out.push(ev);
      }
    });
    return { events: out, removed: removed };
  }

  /* Agrupamento visual, nunca uma fusão de sessões.
     seriesId é opcional; o catálogo legado continua aceito sem alteração. */
  function groupIdentity(ev) {
    var title = normalize(ev.title), city = normalize(ev.city), cat = ev.categoryId || '';
    var year = String(ev.startsAt || '').slice(0, 4);
    if (ev.seriesId) return { key: JSON.stringify(['series', ev.seriesId, city, cat]), title: ev.seriesTitle || ev.title };
    var artist = normalize(ev.artist).replace(/^sandy junior$/, 'sandy e junior');
    if (cat === 'shows' && city === 'sao paulo' && artist === 'sandy e junior' &&
        /^(sandy e junior sao paulo(?: nubank parque| morumbis)?|sandy e junior nada e por acaso morumbis(?: data extra)?)$/.test(title)) {
      return { key: JSON.stringify(['sandy-junior-sp', year]), title: 'Sandy e Junior — São Paulo' };
    }
    var venue = normalize(ev.venue);
    return { key: title && city && venue && year ? JSON.stringify([title, cat, city, venue, year, !!ev.online]) :
      JSON.stringify(['individual', ev.id || ev.startsAt, title, city, venue, cat]), title: ev.title };
  }
  function groupEvents(events) {
    var groups = new Map();
    (events || []).forEach(function (ev) {
      var identity = groupIdentity(ev);
      if (!groups.has(identity.key)) groups.set(identity.key, { key: identity.key, title: identity.title, sessions: [] });
      groups.get(identity.key).sessions.push(ev);
    });
    return Array.from(groups.values()).map(function (group) {
      group.sessions.sort(function (a, b) { return new Date(a.startsAt) - new Date(b.startsAt); });
      return group;
    });
  }
  function homeGroups(events, state, ctx) {
    var groups = groupEvents(events);
    var used = new Set();
    function take(list) {
      return list.filter(function (g) { return !used.has(g.key); }).slice(0, 6).map(function (g) { used.add(g.key); return g; });
    }
    var followed = take(groups.filter(function (g) {
      return g.sessions.some(function (e) { return (state.following || []).some(function (f) { return matchesFollow(e, f); }); });
    }));
    var free = take(groups.filter(function (g) { return g.sessions.some(function (e) { return e.priceMin === 0; }); }));
    var scored = groups.map(function (g) {
      return { g: g, score: Math.max.apply(null, g.sessions.map(function (e) { return scoreEvent(e, state, ctx).score; })) };
    }).filter(function (x) { return x.score > 0; }).sort(function (a, b) { return b.score - a.score; });
    var recommended = take(scored.map(function (x) { return x.g; }));
    var upcoming = take(groups);
    return { recommended: recommended, followed: followed, free: free, upcoming: upcoming };
  }
  function sessionValue(values, ev) {
    var ids = eventIds(ev);
    for (var i = 0; i < ids.length; i++) if (values && values[ids[i]]) return values[ids[i]];
    return '';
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
      if (f.onlyFuture !== false && new Date(ev.endsAt || ev.startsAt) < now) return false;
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
      if (sessionValue(fb, e) === 'like') { likedCats[e.categoryId] = true; if (e.artist) likedArtists[normalize(e.artist)] = true; }
    });
    if (likedCats[ev.categoryId]) { score += 8; reasons.push('Parecido com o que você curtiu'); }
    if (ev.artist && likedArtists[normalize(ev.artist)]) { score += 12; reasons.push('Artista que você já curtiu'); }
    if (sessionValue(fb, ev) === 'dislike') score -= 1000;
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
    dedupeEvents: dedupeEvents, groupEvents: groupEvents, homeGroups: homeGroups, eventIds: eventIds, sessionValue: sessionValue, matchesFollow: matchesFollow, isExcluded: isExcluded,
    filterEvents: filterEvents, scoreEvent: scoreEvent, buildICS: buildICS,
    serializeState: serializeState, parseState: parseState };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.RadarCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
