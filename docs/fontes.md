# Relatório de investigação das fontes — 17/12/2026

Critério: só entra como integração automática o que tem mecanismo autorizado
(API/RSS) e gratuito. Página pública não é autorização de coleta automatizada.
Quando não há API utilizável, a fonte entra por curadoria manual assistida
(evento conferido por pessoa/agente, com link oficial) — qualidade e
legalidade acima de quantidade.

| Fonte | Cobertura | API/RSS autorizado | Autenticação | Limites gratuitos | Coleta automatizada | Confiabilidade | Viabilidade |
|---|---|---|---|---|---|---|---|
| Ticketmaster (Discovery API) | Shows, festivais, teatro e família nos mercados Ticketmaster, incl. Brasil | Sim, oficial | Chave gratuita própria | 5.000 chamadas/dia, 5/seg | Permitida nos termos da API (sem revender dados; cache razoável) | Alta; é a bilheteria | **Integrada** (coletor pronto; verificado ao vivo em 17/12/2026 buscando Sandy & Junior, Lollapalooza e The Town no Brasil) |
| Eventim | Grandes shows/festivais no Brasil (Santana, Wu-Tang etc.) | Não há API pública | — | — | Endpoints internos não documentados existem, mas usá-los não é mecanismo autorizado | Alta como bilheteria | Curadoria manual com link oficial |
| Sesc SP (incl. Guarulhos) | Programação cultural ampla e barata/gratuita na Grande SP | Nenhum API/RSS público localizado | — | — | Não autorizada por mecanismo público | Alta (instituição) | Curadoria manual; é a fonte local mais valiosa para Guarulhos |
| Bandsintown | Turnês de artistas no mundo todo | Sim, mas restrita | app_id só com consentimento escrito | Não publicado | Só com consentimento; voltada a artistas/representantes | Boa p/ turnês internacionais | Futura, se houver consentimento; não presumir acesso |
| Songkick | Base global de shows/festivais | Sim, sob parceria | Contrato + licença paga | Sem tier gratuito; não aprova projeto pessoal/educacional | Termos proíbem scraping sem consentimento expresso | Boa | **Inviável** no gratuito |
| Sympla | Eventos médios/pequenos no Brasil inteiro | API pública existe, mas só lê eventos/pedidos da própria conta do organizador | Token da conta | — | Não serve para descobrir eventos de terceiros | Alta no seu escopo | Não integra descoberta; no máximo, se um dia houver conta de organizador |
| Fever | Experiências e exposições imersivas em SP | APIs de parceiro/organizador | Contrato de parceria | Sem acesso público gratuito | Não autorizada p/ terceiros | Boa no nicho | Curadoria manual |
| Ingresso Rápido | Teatro, musicais e shows | Sem API pública localizada | — | — | Não autorizada por mecanismo público | Boa | Curadoria manual |
| Seated | Anúncios de shows de artistas seguidos, por e-mail | Alertas por e-mail ao fã | Cadastro do usuário | Gratuito | É um alerta para a pessoa, não uma API de coleta | Alta (vem do artista) | Já usado fora do app (monitoramento de e-mails); integração futura via leitura autorizada da caixa |
| Sites oficiais de artistas/teatros/museus e secretarias de Cultura | Pontual, autoritativa | Raro (alguns têm RSS de notícias) | — | — | Caso a caso, respeitando termos/robots | Máxima p/ o próprio evento | Curadoria; RSS quando existir e permitir |

## Conclusão operacional

- **Automatizável hoje, grátis e dentro dos termos: Ticketmaster Discovery.**
  É suficiente para shows/festivais grandes vendidos por ela (Sandy e Junior,
  Lollapalooza, The Town etc.), mas **não** cobre Eventim (Santana, Wu-Tang),
  Sesc Guarulhos, teatro independente, museus, planetários nem eventos
  espíritas. Quem prometer cobertura total automática e gratuita dessas fontes
  está raspando sem autorização ou inventando dado.
- O desenho sustentável é **híbrido**: coletor automático (Ticketmaster) +
  curadoria periódica das demais fontes (humano/agente conferindo e gravando
  em `data/eventos.json` com fonte e data) + cadastro manual no app.
- Preço na Discovery API é frequentemente ausente/incompleto; o app trata
  preço ausente como “não informado”, nunca como zero.
- Frequência de atualização das fontes: bilheterias atualizam em tempo real;
  a curadoria vale pela data de verificação exibida em cada evento, e evento
  com verificação antiga deve ser reconferido no link oficial antes da compra.
