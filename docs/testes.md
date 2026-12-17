# Relatório de testes e evidências — 17/12/2026

Ambiente: Node v24.22.1, Python 3.12.3, servidor HTTP local.
Comandos executados e saída real resumida abaixo.

## Testes automatizados (`node tests/test_core.js`) — 13/13 aprovados

1. Base inicial tem eventos reais com fonte, link e data de verificação.
2. Normalização remove acentos e caixa (“Sandy e Júnior!” → “sandy e junior”).
3. Distância Guarulhos→Interlagos plausível (entre 20 e 40 km).
4. Deduplicação funde o mesmo evento vindo de duas fontes, acumulando fontes
   e completando campos ausentes.
5. Monitoramento casa nome inteiro e apelido, sem falso positivo de homônimo
   parcial (“Sandy” não casa “Sandyford”).
6. Filtro geográfico por cidade (Guarulhos retorna só Guarulhos).
7. Filtro por distância máxima (≤ 10 km retorna só o entorno).
8. Filtros por categoria, preço máximo e gratuitos.
9. Exclusão configurada (k-pop) remove o evento dos resultados.
10. Pontuação de recomendação explica motivos e penaliza “não me interessa”.
11. ICS gerado com UID, DTSTART em UTC e escape de texto.
12. Exportação/importação de backup em JSON (round-trip) e rejeição de
    arquivo estranho.
13. Cadastro e remoção de artista no estado.

## Coletor (`python3 collector/coletar.py --fixture …`)

Fixture no formato real da Discovery API com 2 registros do mesmo evento
(um deles “pré-venda”): saída `2 coletados, 1 eventos finais` — conversão e
deduplicação aprovadas, sem rede e sem chave.

## Descoberta real em fonte permitida

Consulta ao vivo à Ticketmaster Discovery API em 17/12/2026 (Brasil) retornou
eventos reais de Sandy & Junior (12 datas), Lollapalooza e The Town —
evidência de que a fonte integrada cobre o país. A base inicial do app traz
11 eventos reais conferidos nas páginas oficiais/imprensa especializada
(Eventim, Ticketmaster, Sesc via imprensa local), cada um com fonte e link.

## Servidor e sintaxe

- `node --check app.js` e `core.js`: sintaxe válida.
- Servido localmente: `GET /index.html → HTTP 200`; `data/eventos.json`
  acessível (é o que o botão “Atualizar agora” consome quando hospedado).
- Versão de arquivo único `dist/radar-cultural.html` gerada sem nenhuma
  referência externa (0 `src=`), ~59 KB.

## Critérios de aceitação

| Critério | Resultado |
|---|---|
| Cadastro e remoção de artistas | Aprovado (teste 13 + tela Seguindo) |
| Persistência das preferências | Aprovado (localStorage; backup round-trip teste 12) |
| Descoberta de eventos reais em fontes permitidas | Aprovado (Discovery API ao vivo + base curada de 11 eventos) |
| Identificação das fontes originais | Aprovado (fonte, link e verificação em cada cartão; teste 1) |
| Filtragem geográfica | Aprovado (testes 6 e 7) |
| Filtragem por categoria e preço | Aprovado (teste 8) |
| Salvamento de eventos (agenda) | Aprovado (5 classificações, lista + calendário, ICS teste 11) |
| Deduplicação | Aprovado (teste 4 + coletor) |
| Funcionamento em tela de smartphone | Parcial — layout mobile-first com navegação inferior e grade responsiva; sem navegador gráfico neste ambiente para captura de tela, a conferência visual final é no aparelho (arquivo único anexo) |
| Exportação e importação dos dados | Aprovado (testes 11 e 12; importação de eventos com contagem de novos) |
| Atualização manual | Aprovado (botão busca `data/eventos.json` hospedado; importação de JSON no modo arquivo, com aviso explícito) |
| Atualização automática | Parcial — coletor + workflow diário prontos e testados offline; ativação depende de hospedar e cadastrar a chave gratuita (decisão do usuário, sem custo) |
| Notificações | Parcial — preferências e teste de notificação web prontos; push/e-mail dependem de hospedagem/coletor ativos |
