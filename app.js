/* Radar Cultural — aplicação (interface). Lógica pura em core.js. */
(function () {
  'use strict';
  var C = window.RadarCore;
  var CHAVE = 'radar-cultural-v1';
  var HOME = { nome: 'Guarulhos (centro)', lat: -23.4538, lon: -46.5333 };

  var CATEGORIAS_PADRAO = [
    ['shows', 'Shows musicais'], ['teatro', 'Teatro'], ['musicais', 'Musicais'],
    ['exposicoes-arte', 'Exposições de arte'], ['exposicoes-cientificas', 'Exposições científicas'],
    ['astronomia', 'Astronomia e planetários'], ['museus', 'Museus e história'],
    ['feiras-livros', 'Feiras de livros'], ['palestras', 'Palestras e congressos'],
    ['espiritas', 'Eventos espíritas'], ['festivais', 'Festivais culturais'],
    ['cinema', 'Cinema e mostras'], ['veganos', 'Eventos veganos']
  ];
  var STATUS_AGENDA = { interesse: 'Tenho interesse', pretendo: 'Pretendo ir',
    ingresso: 'Ingresso adquirido', compareci: 'Compareci', 'sem-interesse': 'Não tenho interesse' };
  var STATUS_INGRESSO = { 'a-venda': 'À venda', 'pre-venda': 'Pré-venda / venda em abertura',
    gratuito: 'Gratuito', 'esgotado-parcial': 'Esgotado em parte', esgotado: 'Esgotado',
    'nao-informado': 'Venda não informada' };
  var FONTES = [
    ['Ticketmaster (Discovery API)', 'Integrável', 'API gratuita com chave própria (5.000 chamadas/dia). Coletor pronto em collector/.'],
    ['Eventim', 'Manual assistida', 'Sem API pública; eventos entram por curadoria/importação, com link oficial.'],
    ['Sesc SP / Sesc Guarulhos', 'Manual assistida', 'Sem API/RSS público localizado; programação entra por curadoria.'],
    ['Bandsintown', 'Requer consentimento', 'API só com consentimento escrito e app_id próprio.'],
    ['Songkick', 'Inviável no gratuito', 'API sob parceria com licença paga; não aprova projeto pessoal.'],
    ['Sympla', 'Não serve p/ descoberta', 'API pública só lê eventos da própria conta do organizador.'],
    ['Fever / Ingresso Rápido', 'Parceria', 'APIs voltadas a parceiros/organizadores, sem acesso público gratuito.'],
    ['Seated (e-mail)', 'Alerta existente', 'Avisos de anúncio por e-mail já monitorados fora do app.']
  ];

  function estadoPadrao() {
    return {
      categories: CATEGORIAS_PADRAO.map(function (c) {
        return { id: c[0], name: c[1], active: true, budget: null, custom: false };
      }),
      following: [
        { id: 'f-sandy-junior', type: 'artista', name: 'Sandy e Junior', aliases: ['Sandy & Junior', 'Sandy e Júnior'] },
        { id: 'f-sesc-guarulhos', type: 'instituicao', name: 'Sesc Guarulhos', aliases: [] },
        { id: 'f-lolla', type: 'assunto', name: 'Lollapalooza', aliases: ['Lolla'] },
        { id: 'f-the-town', type: 'assunto', name: 'The Town', aliases: [] },
        { id: 'f-astronomia', type: 'palavra-chave', name: 'astronomia', aliases: ['planetário', 'telescópio'] }
      ],
      saved: {}, feedback: {}, customEvents: [], importedEvents: [], downloadedEvents: [],
      prefs: { city: 'Guarulhos', region: 'Grande São Paulo', radiusKm: 45,
        exclusions: ['k-pop'],
        notifications: { novosSeguidos: true, relevancia: true, aberturaVendas: true,
          proximidade: true, alteracoes: true, frequencia: 'diaria' } },
      lastUpdate: null
    };
  }

  function incluirCategoriaVegana(s) {
    if (!s.categories.some(function (c) { return c.id === 'veganos'; })) {
      s.categories.push({ id: 'veganos', name: 'Eventos veganos', active: true, budget: null, custom: false });
    }
    return s;
  }

  var state;
  try { state = JSON.parse(localStorage.getItem(CHAVE)) || estadoPadrao(); }
  catch (e) { state = estadoPadrao(); }
  if (!state.categories) state = estadoPadrao();
  incluirCategoriaVegana(state);

  var eventos = [];
  function calcularEventos(dadosLocais) {
    var seed = (window.RADAR_SEED && window.RADAR_SEED.events) || [];
    // importedEvents includes legacy mixed records; preserve them without guessing provenance.
    // A current feed record wins a verifiedAt tie against a legacy import of the same ID.
    var todos = seed.concat(dadosLocais.importedEvents || [],
      dadosLocais.downloadedEvents || [], dadosLocais.customEvents || []);
    return C.dedupeEvents(todos).events
      .sort(function (a, b) { return new Date(a.startsAt) - new Date(b.startsAt); });
  }
  function recalcularEventos() { eventos = calcularEventos(state); }
  function salvar() { localStorage.setItem(CHAVE, JSON.stringify(state)); }
  function $(s, el) { return (el || document).querySelector(s); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function aviso(msg) {
    var el = $('#aviso'); el.textContent = msg; el.style.display = 'block';
    clearTimeout(aviso._t); aviso._t = setTimeout(function () { el.style.display = 'none'; }, 4200);
  }
  function fmtData(iso) {
    return new Date(iso).toLocaleString('pt-BR', { weekday: 'short', day: '2-digit',
      month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });
  }
  function fmtPreco(ev) {
    if (ev.priceMin === 0) return '<span class="gratis">Gratuito</span>';
    if (ev.priceMin == null) return '<span class="suave">Preço não informado pela fonte</span>';
    var f = function (v) { return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); };
    return '<span class="preco">' + f(ev.priceMin) +
      (ev.priceMax && ev.priceMax !== ev.priceMin ? ' – ' + f(ev.priceMax) : '') + '</span>';
  }
  function catNome(id) {
    var c = state.categories.find(function (x) { return x.id === id; });
    return c ? c.name : id;
  }
  function ctx() {
    return { home: HOME, allEvents: eventos,
      activeCategoryIds: state.categories.filter(function (c) { return c.active; }).map(function (c) { return c.id; }),
      exclusions: state.prefs.exclusions };
  }

  function cartao(ev, comMotivos, tituloGrupo) {
    var dist = C.haversineKm(HOME, ev);
    var motivos = comMotivos ? C.scoreEvent(ev, state, ctx()).reasons : [];
    var salvo = C.sessionValue(state.saved, ev);
    var fb = C.sessionValue(state.feedback, ev);
    var opcoes = '<option value="">Salvar na agenda…</option>' + Object.keys(STATUS_AGENDA).map(function (k) {
      return '<option value="' + k + '"' + (salvo === k ? ' selected' : '') + '>' + STATUS_AGENDA[k] + '</option>';
    }).join('');
    return '<article class="cartao' + (tituloGrupo ? ' sessao' : '') + '" data-event-id="' + esc(ev.id) + '">' +
      '<div class="selos"><span class="selo categoria">' + esc(catNome(ev.categoryId)) + '</span>' +
      '<span class="selo">' + esc(ev.status || 'não verificado') + '</span>' +
      '<span class="selo' + (ev.ticketStatus === 'esgotado-parcial' ? ' alerta' : '') + '">' +
        esc(STATUS_INGRESSO[ev.ticketStatus] || 'Venda não informada') + '</span>' +
      (ev.online ? '<span class="selo">Online</span>' : '') + '</div>' +
      (tituloGrupo ? (C.normalize(ev.title) !== C.normalize(tituloGrupo) ? '<div class="meta">' + esc(ev.title) + '</div>' : '') : '<h3>' + esc(ev.title) + '</h3>') +
      (ev.artist ? '<div class="meta">' + esc(ev.artist) + '</div>' : '') +
      '<div class="meta">📅 ' + fmtData(ev.startsAt) + (ev.endsAt ? ' até ' + fmtData(ev.endsAt) : '') + '</div>' +
      '<div class="meta">📍 ' + esc([ev.venue, ev.city].filter(Boolean).join(' · ')) +
        (dist != null ? ' · ~' + Math.round(dist) + ' km de Guarulhos' : '') + '</div>' +
      (ev.description ? '<p class="suave" style="margin:0">' + esc(ev.description) + '</p>' : '') +
      '<div>' + fmtPreco(ev) + '</div>' +
      (motivos.length ? '<div class="selos">' + motivos.map(function (m) {
        return '<span class="selo motivo">' + esc(m) + '</span>'; }).join('') + '</div>' : '') +
      '<div class="meta">Fonte: ' + esc((ev.sources || [ev.source]).join(' + ')) +
        ' · verificado em ' + esc(ev.verifiedAt || '—') + '</div>' +
      '<div class="acoes">' +
        (ev.url ? '<a href="' + esc(ev.url) + '" target="_blank" rel="noopener">Link oficial ↗</a>' : '') +
        '<select data-salvar="' + esc(ev.id) + '" aria-label="Classificar na agenda" style="width:auto">' + opcoes + '</select>' +
        '<button class="btn pequeno" data-feedback="like" data-id="' + esc(ev.id) + '" type="button">' +
          (fb === 'like' ? '♥ Curti' : '♡ Tenho interesse') + '</button>' +
        '<button class="btn pequeno" data-feedback="dislike" data-id="' + esc(ev.id) + '" type="button">' +
          (fb === 'dislike' ? 'Oculto' : 'Não me interessa') + '</button>' +
      '</div></article>';
  }
  var gruposAbertos = new Set();
  function gradeGrupos(grupos, comMotivos) {
    if (!grupos.length) return '<div class="vazio">Nenhum evento com esses critérios por enquanto.</div>';
    return '<div class="grade">' + grupos.map(function (g) {
      if (g.sessions.length === 1) return cartao(g.sessions[0], comMotivos);
      var locais = Array.from(new Set(g.sessions.map(function (e) { return e.venue; }).filter(Boolean)));
      var periods = g.sessions.filter(function (e) { return !!e.endsAt; }).length;
      var label = periods ? g.sessions.length + ' datas ou períodos' : g.sessions.length + ' apresentações';
      var byDate = g.sessions.slice().sort(function (a,b) { return new Date(a.startsAt) - new Date(b.startsAt); });
      var proxima = byDate[0];
      return '<article class="cartao grupo-evento" data-group-key="' + esc(g.key) + '">' +
        '<span class="selo categoria">' + esc(catNome(proxima.categoryId)) + '</span>' +
        '<h3>' + esc(g.title) + '</h3>' +
        '<div class="meta">📅 A partir de ' + fmtData(proxima.startsAt) + '</div>' +
        '<div class="meta">📍 ' + esc(locais.join(' · ')) + '</div>' +
        '<details class="sessoes" data-sessoes="' + esc(g.key) + '"' + (gruposAbertos.has(g.key) ? ' open' : '') + '>' +
        '<summary>Ver ' + label + '</summary>' +
        '<div class="lista-sessoes">' + g.sessions.map(function (ev) { return cartao(ev, comMotivos, g.title); }).join('') + '</div></details></article>';
    }).join('') + '</div>';
  }
  function grade(lista, comMotivos) { return gradeGrupos(C.groupEvents(lista), comMotivos); }

  /* ---------- Início ---------- */
  function renderInicio() {
    var futuros = C.filterEvents(eventos, {}, ctx());
    var grupos = C.homeGroups(futuros, state, ctx());
    var secao = function (nome, lista, motivos) {
      return lista.length ? '<h2>' + nome + '</h2>' + gradeGrupos(lista, motivos) : '';
    };
    $('#aba-inicio').innerHTML =
      '<p class="suave">' + C.groupEvents(futuros).length + ' eventos · ' + futuros.length + ' datas ou períodos em ' +
        esc(state.prefs.region) + ', a partir de ' + esc(state.prefs.city) + '.</p>' +
      secao('Recomendados para você', grupos.recommended, true) +
      secao('De quem você segue', grupos.followed, true) +
      secao('Gratuitos em destaque', grupos.free, true) +
      secao('Próximos eventos', grupos.upcoming, false) +
      (!futuros.length ? '<div class="vazio">Nenhum evento futuro por enquanto.</div>' : '') +
      '<p class="suave">Encontre todas as datas e eventos na aba Explorar.</p>';
  }

  /* ---------- Explorar ---------- */
  var filtros = { query: '', categoryId: '', city: '', withinDays: null, maxPrice: null,
    freeOnly: false, mode: '', ticketStatus: '', maxDistanceKm: null, sort: 'data' };
  function renderExplorar() {
    var cidades = Array.from(new Set(eventos.map(function (e) { return e.city; }).filter(Boolean))).sort();
    var lista = C.filterEvents(eventos, filtros, ctx());
    if (filtros.sort === 'preco') lista.sort(function (a, b) {
      return (a.priceMin == null ? 1e9 : a.priceMin) - (b.priceMin == null ? 1e9 : b.priceMin); });
    else if (filtros.sort === 'distancia') lista.sort(function (a, b) {
      return (C.haversineKm(HOME, a) || 1e9) - (C.haversineKm(HOME, b) || 1e9); });
    else if (filtros.sort === 'relevancia') lista.sort(function (a, b) {
      return C.scoreEvent(b, state, ctx()).score - C.scoreEvent(a, state, ctx()).score; });
    var chips = '<button class="chip' + (!filtros.categoryId ? ' ativo' : '') + '" data-cat="" type="button">Todas</button>' +
      state.categories.filter(function (c) { return c.active; }).map(function (c) {
        return '<button class="chip' + (filtros.categoryId === c.id ? ' ativo' : '') +
          '" data-cat="' + c.id + '" type="button">' + esc(c.name) + '</button>';
      }).join('');
    $('#aba-explorar').innerHTML =
      '<h2>Explorar</h2><div class="filtros">' +
      '<label>Buscar<input type="text" id="f-busca" placeholder="Artista, local, palavra-chave…" value="' + esc(filtros.query) + '"></label>' +
      '<div class="chips">' + chips + '</div>' +
      '<div class="linha">' +
      '<div><label>Cidade<select id="f-cidade"><option value="">Todas</option>' + cidades.map(function (c) {
        return '<option' + (filtros.city === c ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '</select></label></div>' +
      '<div><label>Período<select id="f-periodo">' +
        [['', 'Qualquer data'], ['7', 'Próximos 7 dias'], ['30', 'Próximos 30 dias'], ['90', 'Próximos 90 dias'], ['365', 'Próximo ano']]
        .map(function (o) { return '<option value="' + o[0] + '"' +
          (String(filtros.withinDays || '') === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') +
        '</select></label></div>' +
      '<div><label>Preço máximo (R$, pelo menor ingresso)<input type="number" id="f-preco" min="0" step="10" value="' +
        (filtros.maxPrice == null ? '' : filtros.maxPrice) + '" placeholder="Sem limite"></label></div>' +
      '<div><label>Distância máxima de Guarulhos (km)<input type="number" id="f-dist" min="1" value="' +
        (filtros.maxDistanceKm == null ? '' : filtros.maxDistanceKm) + '" placeholder="Sem limite"></label></div>' +
      '<div><label>Formato<select id="f-modo">' +
        [['', 'Presencial e online'], ['presencial', 'Só presencial'], ['online', 'Só online']]
        .map(function (o) { return '<option value="' + o[0] + '"' + (filtros.mode === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') +
        '</select></label></div>' +
      '<div><label>Ordenar por<select id="f-ordem">' +
        [['data', 'Data'], ['relevancia', 'Relevância para você'], ['preco', 'Menor preço'], ['distancia', 'Distância']]
        .map(function (o) { return '<option value="' + o[0] + '"' + (filtros.sort === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') +
        '</select></label></div></div>' +
      '<label class="check"><input type="checkbox" id="f-gratis"' + (filtros.freeOnly ? ' checked' : '') + '> Só eventos gratuitos</label>' +
      '</div>' +
      '<p class="suave">' + C.groupEvents(lista).length + ' evento(s) · ' + lista.length + ' datas ou períodos encontrados.</p>' + grade(lista, true) +
      '<details><summary>Adicionar evento manualmente (fonte sem integração)</summary>' +
      '<label>Título<input type="text" id="m-titulo"></label>' +
      '<label>Categoria<select id="m-cat">' + state.categories.map(function (c) {
        return '<option value="' + c.id + '">' + esc(c.name) + '</option>'; }).join('') + '</select></label>' +
      '<label>Data e hora<input type="datetime-local" id="m-data"></label>' +
      '<label>Local<input type="text" id="m-local"></label>' +
      '<label>Cidade<input type="text" id="m-cidade" value="Guarulhos"></label>' +
      '<label>Link oficial<input type="url" id="m-url" placeholder="https://…"></label>' +
      '<p><button class="btn-primario" id="m-adicionar" type="button">Adicionar como “não verificado”</button></p></details>';
    var ligar = function (id, fn, ev) { var el = $(id); if (el) el.addEventListener(ev || 'change', fn); };
    ligar('#f-busca', function (e) { filtros.query = e.target.value; renderExplorar(); manterFoco('#f-busca'); }, 'input');
    ligar('#f-cidade', function (e) { filtros.city = e.target.value; renderExplorar(); });
    ligar('#f-periodo', function (e) { filtros.withinDays = e.target.value ? +e.target.value : null; renderExplorar(); });
    ligar('#f-preco', function (e) { filtros.maxPrice = e.target.value === '' ? null : +e.target.value; renderExplorar(); });
    ligar('#f-dist', function (e) { filtros.maxDistanceKm = e.target.value === '' ? null : +e.target.value; renderExplorar(); });
    ligar('#f-modo', function (e) { filtros.mode = e.target.value; renderExplorar(); });
    ligar('#f-ordem', function (e) { filtros.sort = e.target.value; renderExplorar(); });
    ligar('#f-gratis', function (e) { filtros.freeOnly = e.target.checked; renderExplorar(); });
    document.querySelectorAll('[data-cat]').forEach(function (b) {
      b.addEventListener('click', function () { filtros.categoryId = b.dataset.cat; renderExplorar(); });
    });
    var add = $('#m-adicionar');
    if (add) add.addEventListener('click', function () {
      var titulo = $('#m-titulo').value.trim(), data = $('#m-data').value;
      if (!titulo || !data) { aviso('Informe ao menos título e data.'); return; }
      state.customEvents.push({ id: 'manual-' + Date.now(), title: titulo,
        categoryId: $('#m-cat').value, startsAt: new Date(data).toISOString(),
        venue: $('#m-local').value.trim(), city: $('#m-cidade').value.trim(),
        url: $('#m-url').value.trim(), priceMin: null, priceMax: null,
        ticketStatus: 'nao-informado', status: 'não verificado', online: false,
        source: 'Cadastro manual', verifiedAt: new Date().toISOString().slice(0, 10) });
      salvar(); recalcularEventos(); renderTudo(); aviso('Evento manual adicionado.');
    });
  }
  function manterFoco(sel) {
    var el = $(sel); if (!el) return;
    el.focus(); el.setSelectionRange(el.value.length, el.value.length);
  }

  /* ---------- Seguindo ---------- */
  var TIPOS = { artista: 'Artista/banda', companhia: 'Companhia de teatro',
    instituicao: 'Instituição cultural', museu: 'Museu', casa: 'Casa de espetáculos',
    organizador: 'Organizador', assunto: 'Assunto', 'palavra-chave': 'Palavra-chave' };
  function renderSeguindo() {
    var itens = state.following.map(function (f) {
      var n = eventos.filter(function (ev) { return C.matchesFollow(ev, f); }).length;
      return '<li class="item"><div><strong>' + esc(f.name) + '</strong> ' +
        '<span class="selo">' + esc(TIPOS[f.type] || f.type) + '</span>' +
        (f.aliases && f.aliases.length ? '<div class="meta">Também: ' + esc(f.aliases.join(', ')) + '</div>' : '') +
        '<div class="meta">' + n + ' evento(s) no radar</div></div>' +
        '<button class="btn pequeno perigo" data-remover-seguir="' + f.id + '" type="button">Remover</button></li>';
    }).join('');
    $('#aba-seguindo').innerHTML = '<h2>Seguindo</h2>' +
      '<p class="suave">O radar procura eventos futuros desses nomes (e das variações) nas fontes integradas e curadas. ' +
      'A correspondência exige o nome inteiro, para não confundir homônimos.</p>' +
      '<ul class="lista-simples">' + itens + '</ul>' +
      '<details open><summary>Adicionar monitoramento</summary>' +
      '<label>Tipo<select id="s-tipo">' + Object.keys(TIPOS).map(function (k) {
        return '<option value="' + k + '">' + TIPOS[k] + '</option>'; }).join('') + '</select></label>' +
      '<label>Nome<input type="text" id="s-nome" placeholder="Ex.: Planetário do Carmo"></label>' +
      '<label>Variações do nome (separadas por vírgula)<input type="text" id="s-alias" placeholder="Ex.: nome em inglês, grafia antiga"></label>' +
      '<p><button class="btn-primario" id="s-adicionar" type="button">Seguir</button></p></details>';
    $('#s-adicionar').addEventListener('click', function () {
      var nome = $('#s-nome').value.trim();
      if (!nome) { aviso('Informe o nome.'); return; }
      state.following.push({ id: 'f-' + Date.now(), type: $('#s-tipo').value, name: nome,
        aliases: $('#s-alias').value.split(',').map(function (x) { return x.trim(); }).filter(Boolean) });
      salvar(); renderTudo(); aviso('Agora você segue ' + nome + '.');
    });
    document.querySelectorAll('[data-remover-seguir]').forEach(function (b) {
      b.addEventListener('click', function () {
        state.following = state.following.filter(function (f) { return f.id !== b.dataset.removerSeguir; });
        salvar(); renderTudo(); aviso('Monitoramento removido.');
      });
    });
  }

  /* ---------- Agenda ---------- */
  var mesAgenda = new Date(); mesAgenda.setDate(1);
  function renderAgenda() {
    var salvos = eventos.filter(function (ev) { return C.sessionValue(state.saved, ev); });
    var grupos = Object.keys(STATUS_AGENDA).map(function (k) {
      var lista = salvos.filter(function (ev) { return C.sessionValue(state.saved, ev) === k; });
      return lista.length ? '<h3>' + STATUS_AGENDA[k] + ' (' + lista.length + ')</h3>' + grade(lista, false) : '';
    }).join('');
    var ano = mesAgenda.getFullYear(), mes = mesAgenda.getMonth();
    var primeiro = new Date(ano, mes, 1), dias = new Date(ano, mes + 1, 0).getDate();
    var celulas = '';
    for (var i = 0; i < primeiro.getDay(); i++) celulas += '<div class="dia"></div>';
    for (var d = 1; d <= dias; d++) {
      var doDia = salvos.filter(function (ev) {
        var dateText = function (iso) {
          var parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(iso));
          var values = {};
          parts.forEach(function (p) { values[p.type] = p.value; });
          return values.year + '-' + values.month + '-' + values.day;
        };
        var day = ano + '-' + String(mes + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
        return day >= dateText(ev.startsAt) && day <= dateText(ev.endsAt || ev.startsAt);
      });
      var hoje = new Date();
      celulas += '<div class="dia' + (hoje.getDate() === d && hoje.getMonth() === mes && hoje.getFullYear() === ano ? ' hoje' : '') +
        '"><b>' + d + '</b>' + doDia.map(function (ev) {
          return '<span class="ev" title="' + esc(ev.title) + '">' + esc(ev.title) + '</span>'; }).join('') + '</div>';
    }
    $('#aba-agenda').innerHTML = '<h2>Agenda</h2>' +
      (salvos.length ? grupos : '<div class="vazio">Nada salvo ainda. Use “Salvar na agenda” em qualquer evento.</div>') +
      '<h3>' + mesAgenda.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }) + '</h3>' +
      '<p><button class="btn pequeno" id="mes-ant" type="button">← Mês anterior</button> ' +
      '<button class="btn pequeno" id="mes-prox" type="button">Próximo mês →</button></p>' +
      '<div class="calendario">' + celulas + '</div>' +
      '<p style="margin-top:16px"><button class="btn-primario" id="exportar-ics" type="button">Exportar .ics (Google Agenda etc.)</button></p>' +
      '<p class="suave">A exportação inclui eventos marcados como interesse, pretendo ir ou ingresso adquirido.</p>';
    $('#mes-ant').addEventListener('click', function () { mesAgenda.setMonth(mesAgenda.getMonth() - 1); renderAgenda(); });
    $('#mes-prox').addEventListener('click', function () { mesAgenda.setMonth(mesAgenda.getMonth() + 1); renderAgenda(); });
    $('#exportar-ics').addEventListener('click', function () {
      var lista = salvos.filter(function (ev) {
        return ['interesse', 'pretendo', 'ingresso'].indexOf(C.sessionValue(state.saved, ev)) !== -1; });
      if (!lista.length) { aviso('Nenhum evento exportável na agenda.'); return; }
      baixar('radar-cultural.ics', C.buildICS(lista), 'text/calendar');
      aviso(lista.length + ' evento(s) exportado(s) em .ics.');
    });
  }
  function baixar(nome, conteudo, tipo) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
    a.download = nome; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  }

  /* ---------- Configurações ---------- */
  function renderConfig() {
    var p = state.prefs, n = p.notifications;
    var cats = state.categories.map(function (c) {
      return '<li class="item"><div><strong>' + esc(c.name) + '</strong>' +
        (c.custom ? ' <span class="selo">personalizada</span>' : '') +
        '<div class="meta">Limite financeiro: ' + (c.budget == null ? 'sem limite' : 'R$ ' + c.budget) + '</div></div>' +
        '<span><button class="btn pequeno" data-cat-toggle="' + c.id + '" type="button">' +
          (c.active ? 'Desativar' : 'Ativar') + '</button> ' +
        '<button class="btn pequeno" data-cat-orcamento="' + c.id + '" type="button">Limite R$</button> ' +
        (c.custom ? '<button class="btn pequeno perigo" data-cat-remover="' + c.id + '" type="button">Excluir</button>' : '') +
        '</span></li>';
    }).join('');
    var checkNotif = function (chave, rotulo) {
      return '<label class="check"><input type="checkbox" data-notif="' + chave + '"' +
        (n[chave] ? ' checked' : '') + '> ' + rotulo + '</label>';
    };
    $('#aba-config').innerHTML = '<h2>Configurações</h2>' +
      '<h3>Geografia e exclusões</h3>' +
      '<label>Cidade base<input type="text" id="p-cidade" value="' + esc(p.city) + '"></label>' +
      '<label>Região<input type="text" id="p-regiao" value="' + esc(p.region) + '"></label>' +
      '<label>Raio de interesse (km)<input type="number" id="p-raio" min="1" value="' + p.radiusKm + '"></label>' +
      '<label>Excluir sempre (separado por vírgula)<input type="text" id="p-exclusoes" value="' +
        esc(p.exclusions.join(', ')) + '"></label>' +
      '<p><button class="btn-primario" id="p-salvar" type="button">Salvar preferências</button></p>' +
      '<h3>Categorias</h3><ul class="lista-simples">' + cats + '</ul>' +
      '<label>Nova categoria<input type="text" id="cat-nova" placeholder="Ex.: Dança"></label>' +
      '<p><button class="btn" id="cat-adicionar" type="button">Criar categoria</button></p>' +
      '<h3>Notificações</h3>' +
      checkNotif('novosSeguidos', 'Novos eventos de quem sigo') +
      checkNotif('relevancia', 'Eventos de alta relevância') +
      checkNotif('aberturaVendas', 'Abertura de vendas') +
      checkNotif('proximidade', 'Aproximação de eventos salvos') +
      checkNotif('alteracoes', 'Alterações e cancelamentos') +
      '<label>Frequência máxima<select id="n-frequencia">' +
        [['imediata', 'Imediata'], ['diaria', 'Resumo diário'], ['semanal', 'Resumo semanal']]
        .map(function (o) { return '<option value="' + o[0] + '"' +
          (n.frequencia === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>' +
      '<p class="suave">Notificação web exige o app hospedado (HTTPS) e sua permissão; sem servidor de push, ' +
      'os alertas aparecem ao abrir/atualizar o app. E-mail depende do coletor em nuvem (ver documentação).</p>' +
      '<p><button class="btn" id="n-testar" type="button">Testar notificação neste aparelho</button></p>' +
      '<h3>Fontes e integração</h3><table><tr><th>Fonte</th><th>Situação</th><th>Detalhe</th></tr>' +
      FONTES.map(function (f) { return '<tr><td>' + esc(f[0]) + '</td><td>' + esc(f[1]) +
        '</td><td class="suave">' + esc(f[2]) + '</td></tr>'; }).join('') + '</table>' +
      '<h3>Dados e portabilidade</h3>' +
      '<p class="suave">Tudo fica neste aparelho (localStorage), sem conta e sem custo. Exporte o backup para trocar de aparelho ou guardar no Segundo Cérebro.</p>' +
      '<p><button class="btn" id="d-exportar" type="button">Exportar backup (.json)</button> ' +
      '<label class="btn" style="display:inline-block">Importar backup<input type="file" id="d-importar" accept=".json" hidden></label> ' +
      '<label class="btn" style="display:inline-block">Importar eventos (.json)<input type="file" id="d-eventos" accept=".json" hidden></label></p>' +
      '<p><button class="btn perigo" id="d-reset" type="button">Restaurar padrões (apaga preferências locais)</button></p>';

    $('#p-salvar').addEventListener('click', function () {
      p.city = $('#p-cidade').value.trim() || p.city;
      p.region = $('#p-regiao').value.trim() || p.region;
      p.radiusKm = +$('#p-raio').value || p.radiusKm;
      p.exclusions = $('#p-exclusoes').value.split(',').map(function (x) { return x.trim(); }).filter(Boolean);
      salvar(); renderTudo(); aviso('Preferências salvas neste aparelho.');
    });
    document.querySelectorAll('[data-cat-toggle]').forEach(function (b) {
      b.addEventListener('click', function () {
        var c = state.categories.find(function (x) { return x.id === b.dataset.catToggle; });
        c.active = !c.active; salvar(); renderTudo();
      });
    });
    document.querySelectorAll('[data-cat-orcamento]').forEach(function (b) {
      b.addEventListener('click', function () {
        var c = state.categories.find(function (x) { return x.id === b.dataset.catOrcamento; });
        var v = prompt('Limite financeiro para ' + c.name + ' (R$, vazio = sem limite):',
          c.budget == null ? '' : c.budget);
        if (v === null) return;
        c.budget = v.trim() === '' ? null : Math.max(0, +v.replace(',', '.') || 0);
        salvar(); renderTudo();
      });
    });
    document.querySelectorAll('[data-cat-remover]').forEach(function (b) {
      b.addEventListener('click', function () {
        state.categories = state.categories.filter(function (x) { return x.id !== b.dataset.catRemover; });
        salvar(); renderTudo();
      });
    });
    $('#cat-adicionar').addEventListener('click', function () {
      var nome = $('#cat-nova').value.trim(); if (!nome) return;
      state.categories.push({ id: 'custom-' + Date.now(), name: nome, active: true, budget: null, custom: true });
      salvar(); renderTudo(); aviso('Categoria criada.');
    });
    document.querySelectorAll('[data-notif]').forEach(function (el) {
      el.addEventListener('change', function () { n[el.dataset.notif] = el.checked; salvar(); });
    });
    $('#n-frequencia').addEventListener('change', function (e) { n.frequencia = e.target.value; salvar(); });
    $('#n-testar').addEventListener('click', function () {
      if (!('Notification' in window)) { aviso('Este navegador não suporta notificações web.'); return; }
      Notification.requestPermission().then(function (perm) {
        if (perm === 'granted') new Notification('Radar Cultural', { body: 'Notificações funcionando neste aparelho.' });
        else aviso('Permissão de notificação não concedida (' + perm + ').');
      });
    });
    $('#d-exportar').addEventListener('click', function () {
      baixar('radar-cultural-backup.json', C.serializeState(state), 'application/json');
    });
    $('#d-importar').addEventListener('change', function (e) { lerArquivo(e, function (txt) {
      try { state = incluirCategoriaVegana(C.parseState(txt)); salvar(); recalcularEventos(); renderTudo(); aviso('Backup importado.'); }
      catch (err) { aviso(err.message); }
    }); });
    $('#d-eventos').addEventListener('change', function (e) { lerArquivo(e, function (txt) {
      try {
        var dados = JSON.parse(txt);
        var lista = Array.isArray(dados) ? dados : dados.events;
        if (!Array.isArray(lista)) throw new Error('Formato de eventos não reconhecido.');
        var antes = eventos.length;
        state.importedEvents = (state.importedEvents || []).concat(lista);
        salvar(); recalcularEventos(); renderTudo();
        aviso('Eventos importados: ' + lista.length + ' recebidos, ' +
          (eventos.length - antes) + ' novos após deduplicação.');
      } catch (err) { aviso(err.message); }
    }); });
    $('#d-reset').addEventListener('click', function () {
      if (!confirm('Apagar preferências, agenda e cadastros locais e voltar aos padrões?')) return;
      state = estadoPadrao(); salvar(); recalcularEventos(); renderTudo(); aviso('Padrões restaurados.');
    });
  }
  function lerArquivo(e, fn) {
    var f = e.target.files[0]; if (!f) return;
    var r = new FileReader(); r.onload = function () { fn(String(r.result)); }; r.readAsText(f);
  }

  /* ---------- Atualização manual ---------- */
  function atualizarManual() {
    if (location.protocol === 'file:') {
      aviso('Aberto como arquivo local: use “Importar eventos (.json)” em Config, ou hospede o app para atualizar via data/eventos.json.');
      return;
    }
    aviso('Buscando data/eventos.json…');
    var aplicado = false;
    return fetch('data/eventos.json', { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (dados) {
      if (!dados || !Array.isArray(dados.events) || !dados.events.every(function (e) {
        return e && typeof e === 'object' && !Array.isArray(e) &&
          typeof e.id === 'string' && e.id.trim() &&
          typeof e.title === 'string' && e.title.trim() &&
          typeof e.categoryId === 'string' && e.categoryId.trim() &&
          typeof e.startsAt === 'string' && Number.isFinite(Date.parse(e.startsAt)) &&
          (e.endsAt == null || (typeof e.endsAt === 'string' && Number.isFinite(Date.parse(e.endsAt)))) &&
          (e.aliasIds == null || (Array.isArray(e.aliasIds) && e.aliasIds.every(function (id) { return typeof id === 'string'; })));
      })) throw new Error('Formato do catálogo não reconhecido.');
      var proximo = Object.assign({}, state, {
        downloadedEvents: dados.events,
        lastUpdate: new Date().toISOString()
      });
      var proximosEventos = calcularEventos(proximo);
      var idsAntes = new Set(eventos.flatMap(C.eventIds));
      var novos = proximosEventos.filter(function (e) {
        return !C.eventIds(e).some(function (id) { return idsAntes.has(id); });
      }).length;
      localStorage.setItem(CHAVE, JSON.stringify(proximo));
      state = proximo;
      eventos = proximosEventos;
      aplicado = true;
      renderTudo();
      aviso('Atualizado: ' + eventos.length + ' eventos (' + novos + ' novos).');
      notificarNovidades();
    }).catch(function (err) {
      aviso(aplicado ? 'Catálogo salvo. Não consegui concluir a exibição; recarregue a página.' :
        'Não consegui atualizar (' + err.message + '). Os dados locais foram mantidos.');
    });
  }
  function notificarNovidades() {
    var n = state.prefs.notifications;
    if (!n.novosSeguidos || !('Notification' in window) || Notification.permission !== 'granted') return;
    var futuros = C.filterEvents(eventos, {}, ctx());
    var achados = futuros.filter(function (ev) {
      return state.following.some(function (f) { return C.matchesFollow(ev, f); });
    });
    if (achados.length) new Notification('Radar Cultural',
      { body: achados.length + ' evento(s) de quem você segue no radar.' });
  }

  /* ---------- Navegação e eventos globais ---------- */
  function renderTudo() {
    renderInicio(); renderExplorar(); renderSeguindo(); renderAgenda(); renderConfig();
    var gerado = (window.RADAR_SEED && window.RADAR_SEED.generatedAt) || '';
    $('#data-atualizacao').textContent = state.lastUpdate
      ? new Date(state.lastUpdate).toLocaleString('pt-BR')
      : (gerado ? new Date(gerado).toLocaleDateString('pt-BR') + ' (coleta inicial)' : '—');
    $('#subtitulo').firstChild.textContent = state.prefs.city + ' e ' + state.prefs.region + ' · atualizado em ';
  }
  document.querySelectorAll('.navegacao button').forEach(function (b) {
    b.addEventListener('click', function () {
      document.querySelectorAll('.navegacao button').forEach(function (x) { x.classList.remove('ativo'); });
      document.querySelectorAll('.aba').forEach(function (x) { x.classList.remove('ativa'); });
      b.classList.add('ativo');
      $('#aba-' + b.dataset.aba).classList.add('ativa');
      window.scrollTo(0, 0);
    });
  });
  document.addEventListener('toggle', function (e) {
    if (!e.target.dataset || !e.target.dataset.sessoes) return;
    if (e.target.open) gruposAbertos.add(e.target.dataset.sessoes);
    else gruposAbertos.delete(e.target.dataset.sessoes);
  }, true);
  document.addEventListener('change', function (e) {
    var sel = e.target.closest && e.target.closest('[data-salvar]');
    if (!sel) return;
    var ev = eventos.find(function (x) { return x.id === sel.dataset.salvar; });
    var ids = ev ? C.eventIds(ev) : [sel.dataset.salvar];
    ids.forEach(function (id) { if (sel.value) state.saved[id] = sel.value; else delete state.saved[id]; });
    salvar();
    document.querySelectorAll('[data-salvar]').forEach(function (other) { if (ids.indexOf(other.dataset.salvar) !== -1) other.value = sel.value; });
    renderAgenda(); aviso('Agenda atualizada.');
  });
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-feedback]');
    if (!b) return;
    var id = b.dataset.id;
    var ev = eventos.find(function (x) { return x.id === id; });
    var ids = ev ? C.eventIds(ev) : [id];
    var value = (ev ? C.sessionValue(state.feedback, ev) : state.feedback[id]) === b.dataset.feedback ? null : b.dataset.feedback;
    ids.forEach(function (key) { if (value) state.feedback[key] = value; else delete state.feedback[key]; });
    salvar(); renderTudo();
    aviso(b.dataset.feedback === 'like' ? 'Anotado: mais eventos assim.' : 'Anotado: menos eventos assim.');
  });
  $('#btn-atualizar').addEventListener('click', atualizarManual);

  recalcularEventos();
  renderTudo();
})();
