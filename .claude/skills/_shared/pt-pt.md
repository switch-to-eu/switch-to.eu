# European Portuguese (pt) house style

The `pt` locale is **European Portuguese (Portugal)** in the **pre-AO90 spelling**, addressed with **tu**. Owner decision, 2026-12-19. Never Brazilian Portuguese, never AO90 spelling. Every rule in `voice.md` applies in Portuguese too.

## Spelling: pre-AO90

Keep the silent consonants and forms that the 1990 agreement dropped. When unsure whether a word had one before 1990, keep the more traditional Portuguese spelling.

| Write (pre-AO90) | Not (AO90) |
|---|---|
| acção, direcção, protecção, selecção, colecção | ação, direção, proteção, seleção, coleção |
| actual, actualizar, actualização, actividade | atual, atualizar, atualização, atividade |
| objectivo, efectivo, respectivo, exacto, facto | objetivo, efetivo, respetivo, exato, fato |
| óptimo, óptica, adoptar, adopção | ótimo, ótica, adotar, adoção |
| eléctrico, electrónico, correio electrónico | elétrico, eletrónico |
| arquitectura, factor, sector, contacto | arquitetura, fator, setor, contato |
| projecto, aspecto, espectáculo, recepção, excepção | projeto, aspeto, espetáculo, receção, exceção |
| Janeiro, Fevereiro … Dezembro (months capitalised) | janeiro, fevereiro … dezembro |
| Primavera, Verão, Outono, Inverno | primavera, verão |

## Register: tu

Address the reader as **tu**, like the Dutch je/jij: a friend who did the research.

- Imperatives in the tu form: **Escolhe**, **Muda**, **Instala**, **Exporta**, **Abre**, **Vê**, **Faz**. Not "Escolha", "Mude", "Instale".
- Possessives: **o teu**, **a tua**, **os teus dados**. Never "você", "seu", "sua" for the reader.
- Plain words, short sentences. Portuguese drifts towards long, nominal sentences: fight it, use verbs.

## Vocabulary: Portugal, not Brazil

| Use | Avoid |
|---|---|
| ecrã | tela |
| telemóvel | celular |
| equipa | time |
| ficheiro | arquivo (for a file) |
| transferir, descarregar | baixar |
| palavra-passe | senha (except where the product itself says "senha") |
| utilizador | usuário |
| aplicação, app | aplicativo |
| registar-se, criar conta | cadastrar-se |
| apagar, eliminar | deletar |
| guardar | salvar |
| ligar, ligação | conectar, conexão |
| partilhar | compartilhar |
| definições | configurações (fine only when quoting a product's menu) |
| rastreio, monitorização | rastreamento |
| cópia de segurança | backup is fine too |
| encriptação ponta a ponta, encriptado | criptografia de ponta a ponta |
| armazenamento na nuvem | armazenamento em nuvem |
| correio electrónico, email | e-mail with hyphen is fine, pick one per file |
| gratuito, grátis | free (untranslated) |
| subscrição | assinatura (for a paid plan) |
| caixa de correio | caixa postal |

## Legal names and institutions

- **GDPR → RGPD** (Regulamento Geral sobre a Protecção de Dados). Portuguese readers, the press and the CNPD all say RGPD. (Dutch keeps GDPR by house choice. French and Portuguese use the local acronym.)
- DMA, DSA, AI Act, Data Act, Cloud Act stay as they are.
- CNPD for the Portuguese data protection authority. Comissão Europeia, Parlamento Europeu, Tribunal de Justiça da UE. "UE" not "EU" in running text (the brand name switch-to.eu stays).
- "Big Tech" may stay, or "as grandes tecnológicas".

## Numbers, money, dates, typography

- `3,99 €`, `3,99 €/mês`, `19,99 $/mês` for dollar prices, `120 milhões de euros`, `40 %`, `1 TB`, `15 GB`.
- Thousands with a space: `1 500`, `40 000`, `200 000`. Not `40.000`.
- "Worth knowing" is `## A ter em conta`. Products take masculine articles (o Signal, o Qwant), companies feminine (a Proton, a Meta).
- Dates: `2 de Novembro de 2026` (pre-AO90 capitalised month).
- Quotation marks in prose: « … ». Inside JSON message strings, keep whatever quote style the English uses.
- House rules: no em dashes (use commas, colons or full stops), no semicolons, no exclamation marks, no marketing words (revolucionário, inovador, incontornável, perfeito, sem esforço).

## What stays untranslated

Brand, product and service names, plan names that the company itself uses in English (Proton Unlimited, Mail Plus), technical terms people use in English in Portugal (app, cloud, API, URL, VPN, open source / código aberto both fine), code, URLs, slugs, markdown and guide markers.

## Keywords and SEO

Adapt to what people in Portugal type into Google: "alternativa europeia ao Gmail", "email seguro", "armazenamento na nuvem europeu", "alternativa ao WhatsApp". Not word-for-word translations of the English keywords. Meta titles stay under ~60 characters, meta descriptions 140-160 characters.

## Review status

`pt` content enters with `draft: true` in every `pt.md` (articles included) until the owner has read it. In production a draft `pt.md` is skipped and the page falls back to English. Removing the `draft` line publishes that translation.
