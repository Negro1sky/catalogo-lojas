/* Como vende (unidade, conjunto, lote, consulta), medidas, época e padrões para antiquários. */
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const { criarAmbienteGAS, carregarServidor } = require('./gas_mock.js');
const codigo = fs.readFileSync(path.join(__dirname, '..', 'sistema', 'Codigo.gs'), 'utf8');
let falhas = 0, ok = 0;
function t(nome, fn) { try { fn(); ok++; console.log('  ok  ' + nome); } catch (e) { falhas++; console.log('  FALHOU  ' + nome + '\n        ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join('\n        ') : e)); } }
const rodar = (S, fn, ...a) => JSON.parse(JSON.stringify(S[fn](...JSON.parse(JSON.stringify(a)))));

const amb = criarAmbienteGAS();
const S = carregarServidor(codigo, amb, ['configurar_', 'definirSenha_', 'precoRotulo_', 'pastaEntrada_']);
S.configurar_(amb.SpreadsheetApp.getActiveSpreadsheet()); S.definirSenha_('senha-modos-1');
const tk = rodar(S, 'login', 'Ana', 'senha-modos-1').token;
const salvar = p => rodar(S, 'api', tk, 'salvarProduto', { produto: p });
const prod = cod => rodar(S, 'api', tk, 'carregar', {}).dados.produtos.find(p => p.codigo === cod);
const doSite = cod => rodar(S, 'getCatalogo').produtos.find(p => p.codigo === cod);

console.log('\nPadrões de loja nova');
t('categorias e estados pensados para antiquário', () => {
  const c = rodar(S, 'api', tk, 'carregar', {}).dados.config;
  const cats = String(c.categorias).split('\n');
  assert.strictEqual(cats[0], 'Móveis'); assert.ok(cats.includes('Arte sacra') && cats.includes('Louças e porcelanas') && cats[cats.length - 1] === 'Outros');
  assert.ok(!cats.includes('Equipamentos de cafeteria'));
  assert.deepStrictEqual(String(c.estados).split('\n'), ['Excelente', 'Muito bom', 'Bom, com marcas do tempo', 'Restaurado', 'Para restaurar']);
});
t('loja que já tem categorias próprias continua com as dela', () => {
  rodar(S, 'api', tk, 'salvarConfig', { config: { categorias: 'Mesas\nCadeiras\nOutros' } });
  assert.strictEqual(rodar(S, 'api', tk, 'carregar', {}).dados.config.categorias, 'Mesas\nCadeiras\nOutros');
  const amb2 = criarAmbienteGAS(), S2 = carregarServidor(codigo, amb2, ['configurar_']);
  S2.configurar_(amb2.SpreadsheetApp.getActiveSpreadsheet());
  const sh = amb2.SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Config');
  const v = sh.getDataRange().getValues(); const i = v.findIndex(r => r[0] === 'categorias');
  sh.getRange(i + 1, 2, 1, 1).setValues([['Mesas\nLuminárias']]);
  S2.configurar_(amb2.SpreadsheetApp.getActiveSpreadsheet());
  assert.strictEqual(sh.getDataRange().getValues()[i][1], 'Mesas\nLuminárias', 'configurar de novo não troca a lista');
});

console.log('\nComo vende');
t('preço por peça é o padrão', () => {
  const r = salvar({ nome: 'Xícara de porcelana', qtd_inicial: 4, preco_anunciado: 30 });
  const s = doSite(r.codigo); assert.strictEqual(prod(r.codigo).como_vende, 'unidade');
  assert.strictEqual(s.modo, 'unidade'); assert.strictEqual(s.preco, 30); assert.strictEqual(S.precoRotulo_(s), 'R$ 30,00 cada');
});
let conj;
t('conjunto: preço do conjunto e quantas peças tem', () => {
  conj = salvar({ nome: 'Jogo de 6 cadeiras', como_vende: 'conjunto', pecas_conjunto: 6, qtd_inicial: 1, preco_anunciado: 1200 }).codigo;
  const p = prod(conj); assert.strictEqual(p.como_vende, 'conjunto'); assert.strictEqual(p.pecas_conjunto, 6); assert.strictEqual(p.preco_a_combinar, false);
  const s = doSite(conj); assert.strictEqual(s.modo, 'conjunto'); assert.strictEqual(s.pecas, 6); assert.strictEqual(s.preco, 1200);
  assert.strictEqual(S.precoRotulo_(s), 'R$ 1.200,00 (conjunto com 6 peças)');
});
let lote;
t('lote com valores por peça, com "a partir de" opcional', () => {
  lote = salvar({ nome: 'Pratos variados', como_vende: 'lote', qtd_inicial: 1, preco_a_partir: 20, preco_anunciado: 150 }).codigo;
  const p = prod(lote); assert.strictEqual(p.como_vende, 'lote'); assert.strictEqual(p.preco_a_combinar, true);
  const s = doSite(lote); assert.strictEqual(s.modo, 'lote'); assert.strictEqual(s.preco, 0, 'referência interna não vai ao site'); assert.strictEqual(s.aPartir, 20);
  assert.strictEqual(S.precoRotulo_(s), 'Valores por peça, a partir de R$ 20,00');
});
let cons;
t('sob consulta: vai ao site sem preço', () => {
  cons = salvar({ nome: 'Oratório mineiro', como_vende: 'consulta', qtd_inicial: 1, preco_minimo: 3000 }).codigo;
  const p = prod(cons); assert.strictEqual(p.como_vende, 'consulta'); assert.strictEqual(p.preco_a_combinar, true); assert.strictEqual(p.modo_preco, 'consulta');
  const s = doSite(cons); assert.ok(s, 'aparece no site'); assert.strictEqual(s.modo, 'consulta'); assert.strictEqual(s.preco, 0); assert.strictEqual(s.aPartir, 0);
  assert.strictEqual(S.precoRotulo_(s), 'Preço sob consulta');
});
t('trocar de consulta para preço por peça sem preço pede o preço', () => {
  assert.throws(() => S.api(tk, 'salvarProduto', { produto: { codigo: cons, como_vende: 'unidade' } }), /sem preço o item não aparece/);
  salvar({ codigo: cons, como_vende: 'unidade', preco_anunciado: 3500 });
  assert.strictEqual(prod(cons).como_vende, 'unidade'); assert.strictEqual(doSite(cons).preco, 3500);
});
t('caixinha antiga "valores por peça" continua funcionando e desfaz conjunto e consulta', () => {
  salvar({ codigo: conj, preco_a_combinar: true }); assert.strictEqual(prod(conj).como_vende, 'lote');
  salvar({ codigo: conj, preco_a_combinar: false, preco_anunciado: 1200 }); assert.strictEqual(prod(conj).como_vende, 'unidade');
  salvar({ codigo: cons, como_vende: 'consulta' }); salvar({ codigo: cons, preco_a_combinar: false, preco_anunciado: 3500 });
  assert.strictEqual(prod(cons).como_vende, 'unidade'); assert.strictEqual(prod(cons).modo_preco, '');
});
t('item antigo (só preco_a_combinar na planilha) vira lote, igual ao que era', () => {
  const sh = amb.SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Produtos');
  const cab = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
  const linha = cab.map(c => ({ codigo: 'AN-001', nome: 'Pires antigos', qtd_inicial: 1, publicar: 'sim', revisao: 'OK', preco_a_combinar: 'sim' })[c] ?? '');
  sh.appendRow(linha);
  const p = prod('AN-001'); assert.strictEqual(p.como_vende, 'lote');
  const s = doSite('AN-001'); assert.strictEqual(s.modo, 'lote'); assert.strictEqual(S.precoRotulo_(s), 'Valores por peça');
});

console.log('\nMedidas e época');
t('ficam no item e aparecem no site, sem travessão', () => {
  const c = salvar({ nome: 'Cômoda de jacarandá', qtd_inicial: 1, preco_anunciado: 2800, medidas: '120 x 50 x 90 cm', epoca: 'Anos 50 — art déco' }).codigo;
  const p = prod(c); assert.strictEqual(p.medidas, '120 x 50 x 90 cm'); assert.ok(!/—/.test(p.epoca), p.epoca);
  const s = doSite(c); assert.strictEqual(s.medidas, '120 x 50 x 90 cm'); assert.ok(/Anos 50/.test(s.epoca));
});

console.log('\nEntrada de itens (Claude)');
t('JSON com como_vende, peças, a partir de, medidas e época', () => {
  amb.estado.props.MODO_PLATAFORMA = 'sim';
  const pasta = S.pastaEntrada_(), B = (x, tp, n) => amb.Utilities.newBlob(x, tp, n);
  ['a.jpg', 'b.jpg', 'c.jpg', 'd.jpg'].forEach(n => pasta.createFile(B('f' + n, 'image/jpeg', 'loja_' + n)));
  pasta.createFile(B(JSON.stringify({ itens: [
    { foto: 'loja_a.jpg', nome: 'Jogo de taças', como_vende: 'conjunto', pecas_conjunto: 12, preco: 480, medidas: '18 cm de altura', epoca: 'Anos 60' },
    { foto: 'loja_b.jpg', nome: 'Santo de madeira', como_vende: 'consulta' },
    { foto: 'loja_c.jpg', nome: 'Talheres avulsos', como_vende: 'lote', a_partir: 15 },
    { foto: 'loja_d.jpg', nome: 'Bandeja antiga', valores_por_peca: true }
  ] }), 'application/json', 'itens_modos.json'));
  const r = rodar(S, 'api', tk, 'importarEntrada', {});
  assert.strictEqual(r.entradaResultado.importados, 4, JSON.stringify(r.entradaResultado));
  const ps = r.dados.produtos, by = n => ps.find(p => p.nome === n);
  assert.strictEqual(by('Jogo de taças').como_vende, 'conjunto'); assert.strictEqual(by('Jogo de taças').pecas_conjunto, 12); assert.strictEqual(by('Jogo de taças').epoca, 'Anos 60');
  assert.strictEqual(by('Santo de madeira').como_vende, 'consulta'); assert.strictEqual(by('Santo de madeira').publicar, true, 'consulta vai ao site sem preço');
  assert.strictEqual(by('Talheres avulsos').como_vende, 'lote'); assert.strictEqual(by('Talheres avulsos').preco_a_partir, 15);
  assert.strictEqual(by('Bandeja antiga').como_vende, 'lote', 'campo antigo valores_por_peca ainda vale');
  delete amb.estado.props.MODO_PLATAFORMA;
});
t('carrinho do site: consulta conta como valor a combinar', () => {
  const site = rodar(S, 'getCatalogo'); const s = site.produtos.find(p => p.nome === 'Santo de madeira');
  assert.strictEqual(s.aCombinar, true); assert.strictEqual(s.preco, 0);
});
console.log('\n' + ok + ' ok, ' + falhas + ' falhas');
process.exit(falhas ? 1 : 0);
