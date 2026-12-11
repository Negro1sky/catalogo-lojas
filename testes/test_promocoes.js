/* Testes das promoções por categoria (Ajustes > Promoções). */
const fs = require('fs');
const path = require('path');
const RAIZ = path.join(__dirname, '..');
const assert = require('assert');
const { criarAmbienteGAS, carregarServidor } = require('./gas_mock.js');
const codigo = fs.readFileSync(path.join(RAIZ, 'sistema', 'Codigo.gs'), 'utf8');
let falhas = 0, ok = 0;
function t(nome, fn) { try { fn(); ok++; console.log('  ok  ' + nome); } catch (e) { falhas++; console.log('  FALHOU  ' + nome + '\n        ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join('\n        ') : e)); } }
function rodar(S, fn, ...args) { return JSON.parse(JSON.stringify(S[fn](...JSON.parse(JSON.stringify(args))))); }
const amb = criarAmbienteGAS();
const S = carregarServidor(codigo, amb, ['configurar_', 'definirSenha_', 'hoje_', 'dataMaisDias_', 'lerObjetos_']);
const ss = amb.SpreadsheetApp.getActiveSpreadsheet();
S.configurar_(ss); S.definirSenha_('senha-teste-123');
const token = rodar(S, 'login', 'Joaquin', 'senha-teste-123').token;
rodar(S, 'api', token, 'importarProdutos', { linhas: [
  { codigo: 'TF-001', nome: 'Cômoda', categoria: 'Móveis', qtd_inicial: 1, preco_ideal: 900, preco_minimo: 800, preco_anunciado: 1000, publicar: 'sim' },
  { codigo: 'TF-002', nome: 'Cadeira', categoria: 'Móveis', qtd_inicial: 4, preco_minimo: 80, preco_anunciado: 100, publicar: 'sim' },
  { codigo: 'TF-003', nome: 'Abajur', categoria: 'Iluminação', qtd_inicial: 1, preco_minimo: 40, preco_anunciado: 60, publicar: 'sim' },
  { codigo: 'TF-004', nome: 'Pratos', categoria: 'Móveis', qtd_inicial: 1, preco_anunciado: 0, publicar: 'sim' },
  { codigo: 'TF-005', nome: 'Jogo de cadeiras', categoria: 'Móveis', qtd_inicial: 1, preco_minimo: 500, preco_anunciado: 600, publicar: 'sim' }
] });
rodar(S, 'api', token, 'salvarProduto', { produto: { codigo: 'TF-004', como_vende: 'lote', preco_a_partir: 20 } });
rodar(S, 'api', token, 'salvarProduto', { produto: { codigo: 'TF-005', como_vende: 'conjunto', pecas_conjunto: 6 } });
rodar(S, 'api', token, 'salvarCombo', { combo: { nome: 'Kit', itens: [{ codigo: 'TF-002', quantidade: 2 }], preco_final: 0, publico: true } });
const diaSemana = (() => { for (let i = 1; i < 10; i++) { const d = S.dataMaisDias_(i); const w = new Date(d + 'T12:00:00Z').getUTCDay(); if (w > 0 && w < 6) return d; } })();
function precoPlanilha(cod) { return S.lerObjetos_('Produtos').find(p => p.codigo === cod).preco_anunciado; }

console.log('\nPromoções por categoria');
t('sem promoção nada muda e não há faixa', () => {
  const c = rodar(S, 'getCatalogo');
  assert.deepStrictEqual(c.promocoes, []);
  const p = c.produtos.find(x => x.codigo === 'TF-001'); assert.strictEqual(p.preco, 1000); assert.strictEqual(p.precoAntigo, 0); assert.strictEqual(p.desconto, 0);
});
t('recusa desconto fora de 0 a 90', () => {
  assert.throws(() => S.api(token, 'salvarConfig', { config: { promocoes: JSON.stringify({ 'Móveis': 95 }) } }), /0 a 90/);
  assert.throws(() => S.api(token, 'salvarConfig', { config: { promocoes: JSON.stringify({ 'Móveis': 'abc' }) } }), /0 a 90/);
});
t('salva só as categorias com desconto', () => {
  const r = rodar(S, 'api', token, 'salvarConfig', { config: { promocoes: JSON.stringify({ 'Móveis': '20', 'Iluminação': 0, 'Outros': '' }) } });
  assert.strictEqual(r.dados.config.promocoes, '{"Móveis":20}');
});
t('site: preço novo, antigo riscado e etiqueta; lote só etiqueta; faixa com promoções ativas', () => {
  const c = rodar(S, 'getCatalogo');
  const p1 = c.produtos.find(x => x.codigo === 'TF-001'); assert.strictEqual(p1.preco, 800); assert.strictEqual(p1.precoAntigo, 1000); assert.strictEqual(p1.desconto, 20);
  const p5 = c.produtos.find(x => x.codigo === 'TF-005'); assert.strictEqual(p5.preco, 480); assert.strictEqual(p5.precoAntigo, 600);
  const p4 = c.produtos.find(x => x.codigo === 'TF-004'); assert.strictEqual(p4.preco, 0); assert.strictEqual(p4.precoAntigo, 0); assert.strictEqual(p4.desconto, 20);
  const p3 = c.produtos.find(x => x.codigo === 'TF-003'); assert.strictEqual(p3.preco, 60); assert.strictEqual(p3.desconto, 0);
  assert.deepStrictEqual(c.promocoes, [{ categoria: 'Móveis', pct: 20 }]);
  assert.ok(!JSON.stringify(c).includes('minimo_promo') && !JSON.stringify(c).includes('"preco_minimo"'), 'mínimo não vai para o site');
});
t('combos não mudam', () => {
  const c = rodar(S, 'getCatalogo'); assert.strictEqual(c.combos[0].preco, 200); assert.strictEqual(c.combos[0].precoSeparado, 200);
});
t('preço original continua guardado na planilha', () => {
  assert.strictEqual(precoPlanilha('TF-001'), 1000);
  rodar(S, 'api', token, 'salvarProduto', { produto: { codigo: 'TF-001', nome: 'Cômoda antiga' } });
  assert.strictEqual(precoPlanilha('TF-001'), 1000, 'salvar o item não grava o preço com desconto');
  const cab = ss.getSheetByName('Produtos').getDataRange().getValues()[0];
  assert.ok(!cab.some(c => /promo/.test(c)), 'nenhuma coluna nova na planilha');
});
t('painel recebe preço e mínimo com desconto', () => {
  const d = rodar(S, 'api', token, 'carregar', {}).dados; const p = d.produtos.find(x => x.codigo === 'TF-001');
  assert.strictEqual(p.preco_anunciado, 1000); assert.strictEqual(p.preco_promo, 800); assert.strictEqual(p.minimo_promo, 640); assert.strictEqual(p.promo_pct, 20);
});
t('carrinho do site: item com desconto, combo pelo preço normal', () => {
  const r = rodar(S, 'fecharCarrinho', { nome: 'Ana', whatsapp: '48999991111', dia: diaSemana, horario: '14:00', itens: [{ codigo: 'TF-001', quantidade: 1 }, { codigo: 'TF-002', quantidade: 1 }], combos: ['C-001'] });
  assert.strictEqual(r.total, 800 + 80 + 200);
});
t('venda do painel: referência com desconto e mínimo na mesma proporção', () => {
  const r = rodar(S, 'api', token, 'registrarVenda', { itens: [{ codigo: 'TF-002', quantidade: 1 }], status: 'Vendido', forma_pagamento: 'Pix' });
  const it = r.dados.vendas.find(v => v.id === r.vendaId).itens[0];
  assert.strictEqual(it.valor_linha, 80); assert.strictEqual(it.preco_anunciado_un, 80); assert.strictEqual(it.preco_minimo_un, 64);
  const abaixo = S.api(token, 'registrarVenda', { itens: [{ codigo: 'TF-002', quantidade: 1 }], valor_total: 60, status: 'Vendido' });
  assert.strictEqual(abaixo.ok, false); assert.ok(/64,00/.test(abaixo.confirmar), abaixo.confirmar);
});
t('zerar tudo: preços voltam ao original', () => {
  rodar(S, 'api', token, 'salvarConfig', { config: { promocoes: '' } });
  const c = rodar(S, 'getCatalogo'); const p = c.produtos.find(x => x.codigo === 'TF-001');
  assert.strictEqual(p.preco, 1000); assert.strictEqual(p.precoAntigo, 0); assert.deepStrictEqual(c.promocoes, []);
});
console.log('\n' + ok + ' ok, ' + falhas + ' falhas');
process.exit(falhas ? 1 : 0);
