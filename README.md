# Radar Cultural — v1.1 (candidata)

Central cultural pessoal para descobrir, monitorar e organizar eventos em
Guarulhos e na Grande São Paulo. Mobile-first, tema escuro, português brasileiro,
sem conta, sem custo e sem depender do computador pessoal.

## Mudanças na v1.1

- Um cartão por grupo de apresentações; expandir para ver cada data, preço, local, fonte e link individual.
- Cada sessão continua com ID, classificação na agenda, feedback e exportação ICS próprios. Eventos de vários dias mostram início e fim.
- A página inicial não repete o mesmo grupo entre seções; na aba Explorar todos os resultados filtrados continuam disponíveis.
- Deduplicação conservadora por instante, local, cidade, título e duração; IDs alternativos preservados. A base e o seed mantêm o esquema original.
- O Muse pode continuar atualizando a base usando o mesmo formato. O agrupamento é uma camada de apresentação, não uma alteração em massa dos registros.
- Consulte [notas e validação da v1.1](docs/v1.1.md). Esta versão é candidata até autorização de publicação.

## Como usar (do mais simples ao mais completo)

1. **Arquivo único (Android ou qualquer navegador):** abra
   `dist/radar-cultural.html`. Funciona offline com a base inicial de eventos
   reais coletados em 17/12/2026. Preferências, agenda e cadastros ficam
   salvos no próprio aparelho (localStorage).
2. **Hospedado grátis (recomendado para atualização automática):** publique a
   pasta num serviço estático gratuito (GitHub Pages, Cloudflare Pages ou
   Netlify — nenhum foi contratado nem publicado por esta entrega). Com o app
   hospedado, o botão **Atualizar agora** busca `data/eventos.json` novo.
3. **Coleta automática diária:** crie um repositório com este código, cadastre
   o segredo `TICKETMASTER_API_KEY` (chave gratuita em
   developer.ticketmaster.com) e ative o workflow já pronto em
   `.github/workflows/atualizar-eventos.yml`. Ele roda todo dia às 08h30
   (horário de São Paulo), coleta eventos da Ticketmaster, deduplica com a
   curadoria manual e atualiza `data/eventos.json`. Custo: R$ 0.

## O que funciona hoje

- Cinco áreas: **Início** (recomendações explicáveis, quem você segue,
  gratuitos, próximos), **Explorar** (busca e filtros por categoria, cidade,
  período, preço, distância, formato e gratuidade), **Seguindo** (artistas,
  companhias, instituições, museus, casas, organizadores, assuntos e
  palavras-chave, com variações de nome), **Agenda** (cinco classificações,
  lista + calendário mensal, exportação `.ics`) e **Configurações**
  (geografia, exclusões, categorias com limite financeiro por categoria,
  notificações, fontes, backup).
- 13 categorias iniciais + categorias personalizadas (criar, ativar/desativar,
  limite em R$, excluir as personalizadas).
- Recomendação com motivos legíveis e aprendizado por “tenho interesse” /
  “não me interessa”. Exclusão padrão: **k-pop** (editável).
- Base inicial com **11 eventos reais** verificados em 17/12/2026, cada um com
  fonte, link oficial, data de verificação e situação da venda. Campo ausente
  significa “a fonte não informou” — nada é estimado ou inventado.
- Cadastro manual de eventos de fontes sem integração (marcados como
  “não verificado”), importação de eventos em JSON com deduplicação,
  exportação/importação completa de backup em JSON.
- Coletor em Python (só biblioteca padrão) para a Ticketmaster Discovery API,
  com deduplicação entre fontes e preservação da curadoria manual.

## O que é experimental ou depende de infraestrutura

- **Atualização automática** só existe depois de hospedar + ativar o workflow
  (passos acima). Sem isso, a atualização é manual (botão/importação) — o app
  diz isso na tela, sem simular automação inexistente.
- **Notificações push** exigem app hospedado em HTTPS e um servidor de push;
  hoje há o teste de notificação web no aparelho e alertas ao atualizar.
  E-mail de alerta depende do coletor em nuvem (evolução documentada).
- **Eventim, Sesc, Fever, Ingresso Rápido, Sympla, Songkick e Bandsintown**
  não oferecem, hoje, API pública gratuita de descoberta utilizável para um
  projeto pessoal — ver `docs/fontes.md`. Esses eventos entram por curadoria
  (como os da base inicial) ou cadastro manual, sempre com link oficial.
  Raspar páginas dessas fontes foi descartado por respeito aos termos de uso.

## Estrutura

```
index.html  style.css  app.js  core.js  seed.js  manifest.webmanifest
data/eventos.json          base de eventos (curadoria + coleta)
dist/radar-cultural.html   versão de arquivo único
collector/coletar.py       coletor Ticketmaster (nuvem gratuita)
collector/config.json      buscas e cidades do coletor
.github/workflows/         atualização diária pronta para ativar
tests/                     testes automatizados + fixture
docs/                      fontes, arquitetura, testes, custos/limitações/evolução, Segundo Cérebro
```

## Testes

```
node tests/test_core.js
python3 collector/coletar.py --fixture tests/fixture-ticketmaster.json --saida /tmp/eventos.json
```

Resultados e critérios de aceitação em `docs/testes.md`.

## Eventos veganos (20/12/2026)

Categoria e cobertura dos 39 municípios da RMSP; instruções de coleta e integração Muse em [docs/eventos-veganos.md](docs/eventos-veganos.md).
