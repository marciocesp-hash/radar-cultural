# Arquitetura, custos, limitações e evolução

## Arquitetura (v1.0)

```
Fontes autorizadas/curadas
  ├─ Ticketmaster Discovery API ──► collector/coletar.py (nuvem, 1×/dia)
  └─ Curadoria manual (Eventim, Sesc, museus…) ──► edição de data/eventos.json
                                   │  (deduplicação + fonte + data de verificação)
                                   ▼
                        data/eventos.json  (arquivo portátil, versionável)
                                   │
              hospedagem estática gratuita (GitHub/Cloudflare Pages, Netlify)
                                   │
                                   ▼
   App web mobile-first (HTML/CSS/JS puro, sem framework, sem build)
   ├─ core.js   lógica pura testável: filtros, distância, deduplicação,
   │            monitoramento por nome/apelido, pontuação explicável, ICS, backup
   ├─ app.js    interface: Início, Explorar, Seguindo, Agenda, Configurações
   └─ localStorage no aparelho: categorias, seguindo, agenda, feedback,
      preferências, eventos manuais/importados (exportável em JSON)
```

Decisões: sem framework e sem build (portabilidade e longevidade); dados em
JSON aberto (não preso a plataforma); estado pessoal só no aparelho (privacidade,
zero custo, funciona offline na versão de arquivo único); coletor só com
biblioteca padrão do Python (roda em qualquer nuvem gratuita).

Detecção de novidades/alterações/cancelamentos: o coletor funde a coleta nova
com a base existente deduplicando por título+data+cidade e preservando fontes;
mudança de data/local aparece como registro novo e o antigo sai ao expirar.
Comparação fina (diff campo a campo com alerta) é evolução v1.1 — hoje o app
mostra a data de verificação para a pessoa julgar a atualidade.

## Estimativa de custos de manutenção

| Item | Custo |
|---|---|
| Hospedagem estática (GitHub/Cloudflare Pages ou Netlify, plano gratuito) | R$ 0 |
| Coletor diário (GitHub Actions: minutos ilimitados em repo público; cota gratuita cobre 1 execução curta/dia em repo privado) | R$ 0 |
| Ticketmaster Discovery API (chave gratuita, 5.000 chamadas/dia; uso previsto < 50/dia) | R$ 0 |
| Domínio próprio (opcional) | ~R$ 40–60/ano, só se quiser |
| Tempo de curadoria das fontes sem API | o custo real: ~15–30 min/semana de conferência, ou delegar ao Octo |

Risco de custo futuro: se alguma fonte gratuita mudar os termos, o desenho
híbrido degrada para curadoria sem quebrar o app.

## Limitações e riscos (explícitos)

1. Cobertura automática limitada à Ticketmaster; Eventim/Sesc/teatro/museus
   dependem de curadoria — sem curadoria, a base envelhece (a data de
   verificação em cada cartão denuncia isso).
2. Sem hospedagem ativada, não há atualização automática nem push; o app
   funciona local/offline e atualiza por importação manual.
3. Preços e disponibilidade mudam rápido (meia-entrada esgota em minutos);
   o app nunca promete disponibilidade — sempre remete ao link oficial.
4. Distâncias são aproximadas (coordenadas do local/cidade, linha reta a
   partir do centro de Guarulhos), não tempo de deslocamento.
5. localStorage é por aparelho/navegador: trocar de celular exige exportar e
   importar o backup (um toque em Configurações).
6. Homônimos: monitoramento exige nome inteiro e aceita apelidos, mas artista
   com nome genérico ainda pode gerar falso positivo — o feedback
   “não me interessa” corrige a recomendação.
7. Nenhuma imagem de evento é exibida: direitos de uso das fotos das
   bilheterias não foram licenciados para este app.

## Plano de evolução

- **v1.1** — Ativar hospedagem + workflow diário; diff de alterações com
  destaque “novo / mudou / cancelado”; alerta por e-mail a partir do coletor
  (SMTP gratuito ou serviço com tier gratuito, com autorização).
- **v1.2** — Curadoria assistida recorrente das fontes sem API (Sesc Guarulhos,
  Eventim, museus, planetários, eventos espíritas) gravando em
  `data/eventos.json` com fonte e verificação — reaproveita o monitoramento
  de shows já ativo.
- **v1.3** — PWA instalável com cache offline e push web (exige HTTPS +
  chaves VAPID próprias, gratuitas); sincronização opcional do backup.
- **v2.0** — Novas fontes autorizadas se surgirem (consentimento Bandsintown,
  RSS de instituições, dados abertos municipais/estaduais de cultura);
  recomendação por histórico de comparecimento.
