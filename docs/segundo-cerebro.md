# Radar Cultural — registro de decisões (Segundo Cérebro)

Data: 17/12/2026 · Versão: 1.0 · Estado: funcional local; publicação não autorizada ainda.

## Decisões

1. **Inverter a busca**: o sistema organiza oportunidades; a pessoa só decide.
   Recomendação sempre com motivo legível, nunca caixa-preta.
2. **Legalidade acima de cobertura**: só automatiza fonte com API autorizada e
   gratuita (Ticketmaster Discovery). Eventim, Sesc, Fever, Ingresso Rápido,
   Sympla (só lê a própria conta), Songkick (licença paga) e Bandsintown
   (consentimento escrito) entram por curadoria com link oficial. Scraping
   foi descartado mesmo sendo tecnicamente possível.
3. **Nada inventado**: campo ausente = “não informado pela fonte”; preço
   ausente nunca vira zero; disponibilidade nunca é prometida.
4. **Portabilidade**: HTML/CSS/JS puro sem build, dados em JSON aberto,
   backup exportável, versão de arquivo único que funciona offline.
5. **Privacidade e custo zero**: estado pessoal só no aparelho
   (localStorage); nuvem gratuita apenas para coletar e servir dados públicos
   de eventos.
6. **Preferências já incorporadas**: base Guarulhos/Grande São Paulo; exclusão
   de k-pop; Sandy e Junior, Sesc Guarulhos, Lollapalooza, The Town e
   astronomia como monitoramentos iniciais; meia-entrada tratada como
   informação crítica (status “esgotado em parte” quando a meia comum acaba).
7. **Não simular automação**: atualização automática e push só são anunciados
   quando a infraestrutura estiver ativa; até lá, o app declara o modo manual.

## Pendências que dependem do Marcio

- Autorizar (ou não) hospedagem gratuita e criação da chave Ticketmaster
  gratuita para ligar a coleta diária.
- Conferir visualmente no Android e ajustar categorias/limites financeiros.
- Decidir a cadência de curadoria das fontes sem API (sugestão: semanal,
  delegável ao Octo, reaproveitando o monitoramento de shows existente).

## Conexões

- Monitoramento diário de shows internacionais em SP (ativo desde 17/12/2026,
  sem k-pop) é a semente de curadoria deste projeto.
- Agenda exporta `.ics`, compatível com o fluxo de calendários já usado.
