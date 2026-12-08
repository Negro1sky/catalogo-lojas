# Guia do sistema (para o Claude)

Este repositório é o **Catálogo para lojas**: inventário, vendas e site público para lojas pequenas (antiquários, brechós), feito em Google Apps Script + Google Sheets + Google Drive. Quem cuida dele é o Joaquin (dono da Typica Floripa, a primeira loja a usar). Você é o parceiro técnico: recebe o pedido em linguagem normal, muda o código, testa e publica. O Joaquin nunca cola código.

## Como falar com o Joaquin

- Português do Brasil, natural. Respostas curtas e organizadas, sem jargão técnico quando não precisa.
- **Nunca use travessão (—)**, nem nas respostas nem em nenhum texto do sistema. Use vírgula, ponto ou parênteses.
- Sem emojis nos textos do sistema.
- Seja sincero: se uma ideia tem risco (dados, custo, complexidade para as lojas), diga e proponha o caminho melhor.
- Não peça para ele testar coisas que você mesmo consegue testar.

## Como o sistema funciona

```
casca/Codigo.gs      Instalador. É o ÚNICO arquivo no projeto Apps Script de cada loja. Quase nunca muda.
sistema/Codigo.gs    Servidor (todas as regras).
sistema/Admin.html   Painel da loja (?page=admin).
sistema/Catalogo.html  Site público dos clientes.
versoes.json         Lista de versões publicadas. "ref" = commit exato do código daquela versão.
testes/              Testes com o Google simulado (só Node, sem instalar nada).
ferramentas/publicar.py  Publica uma versão nova.
```

- Cada loja tem tudo na **própria conta Google**: planilha (os dados), fotos, vendas, clientes. O Joaquin e você **não têm acesso** aos dados das lojas. Este repositório só tem código e é **público**.
- A casca baixa os 3 arquivos de `sistema/` da versão escolhida, confere, guarda no Drive da loja (pasta "Catálogo - arquivos do sistema/Sistema (não mexer)") e roda o servidor com `new Function`. O HTML vem pela função global `FONTE_HTML_(nome)`.
- A loja atualiza quando quiser: painel **Ajustes > Sistema > Procurar atualização > Atualizar agora**, ou na planilha **Catálogo > Atualizar o sistema**. Dá para voltar para a versão anterior.
- O servidor também funciona "colado" (projeto com os 3 arquivos, sem casca). `infoSistema_()` diz qual é o modo.

### O que exige trocar a casca (evite)

A casca só expõe nomes fixos (`CASCA_ENTRADAS`): `doGet`, `getCatalogo`, `login`, `api`, `fecharCarrinho`, as funções `menu...` do menu, `backupAutomatico`, `entradaAutomatica`. Então:
- **Função nova chamada pelo site ou painel:** prefira uma ação nova dentro de `api(token, acao, dados)` (em `executarAcao_`). Se precisar mesmo de função pública nova, ponha o nome em `FUNCOES_PUBLICAS` e chame pelo cliente com `google.script.run.executar('nome', [args])`.
- **Item novo no menu da planilha, gatilho novo ou serviço do Google novo** (ex.: Gmail): precisa casca nova. Aí: aumente `CASCA_VERSAO`, publique a versão com `--casca-minima` e avise o Joaquin que as lojas vão precisar colar a casca de novo. Só faça isso se não houver outro jeito.

## Regras que não podem quebrar

1. **Dados das lojas são sagrados.** Nunca renomeie nem apague colunas ou chaves de configuração. Coluna nova: em `COLUNAS` (criada por `garantirColunas_`). Configuração nova: em `CONFIG_PADRAO` com um padrão que não mude o comportamento de quem já usa.
2. Nada de dado de loja, chave de API, ID de planilha, e-mail ou senha neste repositório.
3. Nada de coisa só da Typica no código. Se a Typica quer algo que as outras lojas não querem, vira opção de ligar e desligar em Ajustes.
4. O retorno das funções para o painel não pode ter `Date` (use texto). Os testes conferem.
5. Ferramentas de cadastro em massa (lote com fotos, IA, importar) só aparecem com o "modo plataforma" (propriedade `MODO_PLATAFORMA`, ligada pelo menu). As lojas veem o cadastro de item um por um.
6. A Entrada de itens (pasta do Drive que recebe lotes do Claude de cadastro) é de outro projeto. Daqui você nunca mexe no Drive das lojas.

## Testar

```
bash testes/rodar.sh
```
- `test_server.js`: regras gerais, importação, vendas, configuração.
- `test_carrinho.js`: carrinho do site, pagamentos, IA simulada, Entrada de itens, vendidos, abas.
- `test_casca.js`: instalador (baixar, cache, Drive, atualizar, voltar, download quebrado).
- O Google é simulado em `testes/gas_mock.js`. Se usar um serviço que o simulador não tem, acrescente nele.
- Mudou o painel ou o site? Se houver navegador (Playwright) na sessão, abra as páginas e olhe. Se não houver, ao menos confira a sintaxe do JavaScript das páginas.

## Publicar uma versão

1. Faça a mudança em `sistema/` (e testes novos em `testes/` quando fizer sentido).
2. Rode:
   ```
   COMMIT_RODAPE="<linhas de atribuição que a sessão pedir>" python3 ferramentas/publicar.py 2.2.1 "O que mudou, em uma ou duas frases para a loja ler."
   git push origin main
   ```
   O script coloca o número da versão nos arquivos, refaz `FUNCOES_DO_SISTEMA`, recusa travessão novo, roda os testes, faz o commit do código e registra a versão em `versoes.json` apontando para esse commit.
3. Confira o download como a loja faz:
   `curl -s https://raw.githubusercontent.com/Negro1sky/catalogo-lojas/main/versoes.json`
4. Diga ao Joaquin, em uma linha, o que mudou e: **"No painel: Ajustes > Sistema > Procurar atualização > Atualizar agora."**

Números de versão: último número para ajustes e correções (2.2.0 para 2.2.1), o do meio para novidades (2.2.x para 2.3.0).

Observação: este ambiente não deixa enviar tags para o GitHub. Por isso a versão aponta para o commit, não para uma tag. Não tente enviar tags.

## Como vende (preço)

Cada item tem um jeito de vender (`comoVende_(p)` no servidor, `comoVende(p)` no painel, `p.modo` no site):
- `unidade`: preço por peça (padrão).
- `conjunto`: preço do conjunto, vende junto; `pecas_conjunto` diz quantas peças tem.
- `lote`: peças de valores diferentes; o site mostra "Valores por peça" e, se houver, `preco_a_partir`.
- `consulta`: o site mostra "Preço sob consulta" e o botão "Perguntar o preço".

Guardado assim (compatível com lojas antigas): `lote` e `consulta` usam `preco_a_combinar = true` (sem preço fixo, preço da venda começa em zero); a coluna `modo_preco` guarda `conjunto` ou `consulta`. Para mudar, mande `como_vende` em `salvarProduto` (o servidor acerta as duas colunas em `aplicarCamposProduto_`). Itens também têm `medidas` e `epoca` (texto opcional).

## Mapa rápido do código

- `sistema/Codigo.gs`: `doGet` (site e painel), `api` → `executarAcao_` (todas as ações do painel), `dadosAdmin_` (o que o painel recebe), `catalogoPublico_` (o que o site recebe, só campos públicos), `configurar_` e `menu...` (planilha), `importarEntrada_` (Entrada de itens), pagamentos (`calcPagamento_`), IA (`chamarIA_`).
- `sistema/Admin.html`: tudo num `<script>`. Estado em `S`, ações de botão em `ACOES` (`data-a="nome"`), telas em `render...`, ajustes em `renderAjustes` com um `cartao...()` por seção.
- `sistema/Catalogo.html`: site público, tema pelas cores da loja (`aplicarTema`), carrinho que manda o pedido pelo WhatsApp.
