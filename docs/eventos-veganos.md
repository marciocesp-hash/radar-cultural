# Radar Cultural — eventos veganos (integração 20/12/2026)

- Nova categoria padrão `veganos` (Eventos veganos), ativa também em instalações existentes e backups antigos, sem alterar as demais preferências, IDs, agenda, armazenamento ou endereço.
- Escopo de descoberta: todos os 39 municípios da RMSP, sem corte de raio; filtros explícitos de Explorar continuam sob controle do usuário. Demais categorias e buscas permanecem como estavam.
- Municípios conforme Lei Complementar estadual 1.139/2011: https://www.al.sp.gov.br/repositorio/legislacao/lei.complementar/2011/lei.complementar-1139-16.06.2011.html (Embu das Artes também aceita Embu).
- Coletor opcional Ticketmaster: quatro termos x 39 municípios (156 buscas adicionais por rodada, antes de eventuais falhas); não ativado nem executado online. Aceita tema vegano explicitamente indicado e município informado na fonte; não presume município a partir de coordenadas. Sem garantia de cobertura da API.
- Arquivos de resposta bruta vegana para mesclar.py devem ter "vegan" no nome; valida tema e município. Deduplicação retém classificação vegana se uma fonte a tiver indicado, preservando IDs/aliases e dados por sessão.
- Os 36 registros do catálogo vivo de 20/12 foram preservados e acrescentada uma feira documentada. HTML offline regenerado com seed atual. A correção de atualização e preservação de agenda foi integrada e testada.

## Instrução para a tarefa diária existente do Muse

Acrescente, sem substituir os interesses e fontes anteriores: pesquisar diariamente eventos veganos em todos os 39 municípios da RMSP, independentemente do raio de Guarulhos; pesquisar feiras, festivais, gastronomia, oficinas, palestras, congressos, encontros de direitos/proteção animal associados ao veganismo e bazares com temática vegana. Consultar fontes públicas oficiais dos organizadores, agendas culturais e plataformas de eventos autorizadas, usando termos como vegano, vegana, vegan, veganismo, feira vegana, festival vegano. Eventos mistos só entram quando a programação vegana específica estiver confirmada. Não incluir restaurante comum, postagem sem evento, evento passado ou município não confirmado. Não inventar horário, preço, endereço ou disponibilidade; informar lacunas. Classificar em categoryId "veganos", preservar identificadores estáveis, sessões, fontes, data de verificação, links e demais dados existentes. Revalidar alterações/cancelamentos. Não duplicar. Atualizar apenas catálogo e seed conforme rotina existente; não sobrescrever código ou agenda. Nenhum gasto, contato, compra ou scraping proibido. Reportar novidades e lacunas, mesmo quando não encontrar eventos.

O Muse é externo: sua tarefa não foi alterada por esta entrega. Aplicar a instrução à tarefa existente antes da próxima coleta e verificar resultado real. Integração e publicação autorizadas em 20/12/2026.

## Testes locais
- 13 testes core + 14 v1.1 aprovados com a fixture histórica de 24 sessões; DOM simulado histórico aprovado.
- 8 verificações Python anteriores e 10 verificações veganas aprovadas; filtro/deduplicação JS e migração em DOM simulado aprovados.
- A suíte antiga tem pressupostos fixos sobre a base de 17/12; contra o catálogo vivo a verificação de pontuação por índice já falha na versão original, sem alterações. Não substituir o catálogo vivo para satisfazer esses testes.
- Os registros anteriores foram comparados e preservados; seed sincronizado com JSON. Sem teste no Android real, coleta online ou execução do Muse.

## Fontes prioritárias solicitadas em 20/12/2026

- Encontro Vegano JMA — Instagram https://www.instagram.com/encontrovegano/ (identificado no perfil institucional https://br.linkedin.com/company/encontro-vegano); Facebook https://www.facebook.com/encontrovegano/.
- Vegnice Eventos Veganos — Instagram https://www.instagram.com/vegniceoficial/ (identificado pelo produtor em https://www.sympla.com.br/evento/feira-vegana-na-rua-augusta/3586966); Facebook https://www.facebook.com/Vegnice ; anúncios no Sympla e na Agenda Viva SP. A página histórica serve apenas como evidência de identificação, não como evento futuro.
- Priorizar ambos os organizadores todas as rodadas, por nome e @, independentemente da disponibilidade de acesso ao Instagram. Quando houver bloqueio, consultar canais públicos alternativos e não contornar login ou restrições. Conferir data/ano, município, local e link específico da edição; não tomar post antigo como próximo evento. Registrar fonte efetivamente consultada, data da checagem e ausência de novos anúncios quando aplicável.
- Em 20/12/2026, main ainda não incluía a categoria e o feed de 09h possuía 36 registros, nenhum com referência vegana. A configuração do Muse não foi alterada. Antes da integração, rebasear a candidata sobre main recente sem substituir catálogo ou seed mantidos pelo Muse.

## Primeira descoberta manual (20/12/2026)

- Feira Vegana de Natal, Encontro Vegano, 20/12/2026, 12h–19h, Rua Joaquim Távora, 605, São Paulo; entrada gratuita (consumo à parte). Fonte: https://vivaacidadenews.com.br/events/feira-vegana-de-natal-vila-mariana/ (agenda cultural; não confirmação direta do organizador).
- Nenhuma edição futura da Vegnice foi confirmada nesta busca. Não cadastrar eventos anteriores como futuros.
- Muse: instruções prontas, execução agendada ainda não validada. Agrupar mudanças em um único commit por rodada, apenas se houver dados novos ou alterados; não alterar permissões, código ou agenda.
