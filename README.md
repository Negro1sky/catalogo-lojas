# Catálogo para lojas

Sistema de inventário, vendas e site público para lojas (antiquários, brechós), feito em Google Apps Script + Google Sheets.

Cada loja instala o sistema na **própria conta Google**. A planilha, as fotos, as vendas e os clientes ficam só com a loja. Este repositório tem apenas o código.

## Como funciona a atualização

- `casca/Codigo.gs` é o único arquivo que vai no projeto do Apps Script da loja. Ele quase nunca muda.
- A casca baixa daqui os arquivos de `sistema/` (servidor, painel e site), confere e guarda no Drive da loja.
- A loja atualiza quando quiser: no painel, em **Ajustes > Sistema**, ou na planilha, em **Catálogo > Atualizar o sistema**. Dá para voltar para a versão anterior.
- `versoes.json` lista as versões publicadas. Cada versão aponta para um commit (`ref`), então o código de uma versão nunca muda depois de publicado.

A atualização só baixa código. Nenhum dado da loja é enviado para fora.

## Instalação numa loja

1. Crie uma planilha nova na conta Google da loja e abra **Extensões > Apps Script**.
2. Apague o conteúdo do arquivo de código e cole `casca/Codigo.gs`. Salve.
3. Na planilha (recarregue a página): **Catálogo > 1. Configurar sistema** (pede o nome da loja) e depois **2. Definir senha do painel**.
4. No editor: **Implantar > Nova implantação > App da Web**, executar como **Eu**, acesso **Qualquer pessoa**.
5. O link do app é o site dos clientes. O painel é o mesmo link com `?page=admin`.

## Para quem desenvolve

- Guia completo (arquitetura, regras, testes e como publicar): `CLAUDE.md`.
- Testes: `bash testes/rodar.sh` (só precisa do Node).
- Publicar: `python3 ferramentas/publicar.py 2.2.1 "o que mudou"` e depois `git push origin main`.
