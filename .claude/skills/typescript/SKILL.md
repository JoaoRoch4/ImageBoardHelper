---
name: typescript
description: "Use ao mexer no TypeScript do Image Board Helper: os módulos de src/ (.ts), types/userscript.d.ts, types/qtmediaplayer.d.ts (o contrato com o OwlView), as ferramentas tools/*.mts, tools/build.mts e o image-board-helper.user.js gerado, tsconfig.json, tools/tsconfig.json, eslint.config, package.json; quando o npm run check ou o Tests do Actions falham (o gerado diferente do build, tipos, ESLint, I18N, test:tools), quando o build recusa um módulo (nome de topo repetido, global sombreado, checkLoadOrder, export default/enum/namespace), ao subir o TypeScript, o typescript-eslint ou o @types/node, ou quando o tsc ou o node_modules falham num lado (Termux ou container) e não no outro."
---

# O TypeScript do Image Board Helper

O script é **um arquivo só** (`image-board-helper.user.js`, commitado, instalado pelo
link do commit) gerado dos módulos de `src/` **sem empacotador**: o `tools/build.mts` apaga
os tipos de cada módulo no lugar (`stripTypeScriptTypes` do Node) e junta todos num IIFE,
na ordem em que o ESM os rodaria, sem os `import` e sem os `export`. Daí vêm as regras que
um projeto TypeScript comum não tem. As regras completas e o porquê: `CLAUDE.md`, seção do
código-fonte e de comandos.

## Onde fica cada coisa

| O quê | Onde |
|---|---|
| Os módulos do script | `src/**/*.ts`, um por assunto; a ordem é a dos imports do `main.ts` |
| O bloco de metadados (`@version`, `@resource`) | `src/header.txt` |
| Os `GM_*` e o `querySelector` frouxo | `types/userscript.d.ts` (erro novo ali é sinal, não ruído) |
| O contrato com o app | `types/qtmediaplayer.d.ts`, byte a byte o `src/ts/contract.d.ts` do OwlView |
| O build e o que ele confere | `tools/build.mts`, testado em `tools/build.test.mts` |
| As ferramentas (Node puro, ESM) | `tools/*.mts`, checadas por `tools/tsconfig.json` |
| Os tipos do script | `tsconfig.json`: ES2020 + DOM, estrito, `verbatimModuleSyntax`, `noUnusedLocals`, nada emitido |

## Comandos

No container, na raiz:

```sh
npm ci              # o node_modules guarda o binário do TS 7 só desta plataforma
npm run build       # gera o image-board-helper.user.js: commite junto com o src/
npm run check       # o gerado = o build, I18N, ESLint, tsc (src e tools), test:tools
npm run typecheck   # só os dois tsc
```

**Nunca edite o `.user.js` à mão:** o `check` falha se ele não for o que `src/` gera.
`smoke` e `test:*` fazem o build antes, e a ferramenta `deploy` do MCP `phone` roda o
`check`. O `npm run deploy` **não** roda (é o `deploy --skip-check`): ele é o terceiro
passo do `maestro B` neste projeto, depois do `build` e do `check`.

## O escopo único (o que o build recusa)

Todos os módulos viram **um escopo só** dentro do IIFE, então:

- **Nenhum nome de topo pode existir em dois módulos.** Um local com o nome de um nome de
  topo de outro módulo não faz mal.
- **Nenhum módulo pode usar um global** (`open`, `name`, `status`…) que outro declara no
  topo: pegaria a variável do outro.
- **Um valor de topo lido no carregamento antes de o módulo dele rodar** daria
  `ReferenceError`; o `checkLoadOrder` recusa antes.
- **Sintaxe proibida em `src/`:** `export default`, `export *`, `export { … }` (o build
  recusa), `enum`, `namespace` e propriedades de parâmetro (o `stripTypeScriptTypes` recusa:
  não são só tipos).
- Imports sem extensão em `src/`; nas ferramentas, com ela (`./ffrdp.mts`) e `import type`
  para tipos.
- **Sem dependências em tempo de execução:** o `package.json` só tem ferramentas de
  desenvolvimento.

## Dois TypeScripts

- `typescript-native` (alias `npm:typescript@^7`) **faz a checagem**: os scripts chamam
  `node node_modules/typescript-native/bin/tsc`, porque o `tsc` do PATH é o outro.
- `typescript` fica no 6.0 só porque o `typescript-eslint` pede a API JavaScript dele
  (aceita `<6.1.0`). Quando o `typescript-eslint` aceitar o 7, vira um só.
- Subir o TS 7 é subir o `typescript-native`, não o `typescript`.
- O TS 7 é o compilador nativo (Go): o `node_modules` guarda o binário de **uma**
  plataforma, então o `npm ci` roda no lado que vai rodar o `tsc`. Um `node_modules` feito
  no container falha no Termux nativo e vice-versa.
- O LSP é o do próprio TS 7 (`tsc --lsp --stdio`), pelo plugin `typescript-native-lsp@local`
  e o `~/.local/bin/ts-native-lsp`, que acha o `typescript-native` aqui.

## Erros comuns

| Sintoma | Causa |
|---|---|
| `check`: o gerado difere | `src/` mudou sem `npm run build`, ou alguém editou o `.user.js` |
| O build recusa um nome | o mesmo nome de topo em dois módulos, ou um global sombreado |
| `ReferenceError` só no script gerado | ordem de carregamento: um valor de topo lido antes do módulo dele |
| O `tsc` do PATH dá outros erros | é o 6.0 do `typescript-eslint`: use o `npm run typecheck` |
| O job `protocol` do OwlView fica vermelho | o `types/qtmediaplayer.d.ts` do `main` daqui difere do `src/ts/contract.d.ts` de lá: mude os dois juntos (o Tests daqui não compara) |
