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
  { codigo: 'TF-005', nome: 'Jogo de cadeiras', categoria: 'Móveis', qtd_inicial: 1, preco_minimo: 500, preco_anunciado: 600, publicar: 'sim' },
  { codigo: 'TF-006', nome: 'Luminária de pé', categoria: 'Iluminação', qtd_inicial: 1, preco_minimo: 400, preco_anunciado: 500, publicar: 'sim' },
  { codigo: 'TF-007', nome: 'Aparador', categoria: 'Iluminação', qtd_inicial: 1, preco_anunciado: 500, publicar: 'sim' },
  { codigo: 'TF-008', nome: 'Banqueta', categoria: 'Tapetes e têxteis', qtd_inicial: 1, preco_anunciado: 217.36, publicar: 'sim' },
  { codigo: 'TF-009', nome: 'Poltrona da casa', categoria: 'Móveis', qtd_inicial: 1, preco_anunciado: 300, publicar: 'sim' }
] });
rodar(S, 'api', token, 'salvarCombo', { combo: { nome: 'Sala', itens: [{ codigo: 'TF-006', quantidade: 1 }, { codigo: 'TF-007', quantidade: 1 }], preco_final: 900, publico: true } });
rodar(S, 'api', token, 'salvarCombo', { combo: { nome: 'Sala fixa', itens: [{ codigo: 'TF-006', quantidade: 1 }], preco_final: 450, publico: true, fora_promocao: true } });
rodar(S, 'api', token, 'salvarProduto', { produto: { codigo: 'TF-004', como_vende: 'lote', preco_a_partir: 20 } });
rodar(S, 'api', token, 'salvarProduto', { produto: { codigo: 'TF-005', como_vende: 'conjunto', pecas_conjunto: 6 } });
rodar(S, 'api', token, 'salvarCombo', { combo: { nome: 'Kit', itens: [{ codigo: 'TF-002', quantidade: 2 }], preco_final: 0, publico: true } });
const diaSemana = (() => { for (let i = 1; i < 10; i++) { const d = S.dataMaisDias_(i); const w = new Date(d + 'T12:00:00Z').getUTCDay(); if (w > 0 && w < 6) return d; } })();
function precoPlanilha(cod) { return S.lerObjetos_('Produtos').find(p => p.codigo === cod).preco_anunciado; }

console.log('\nPromoções por categoria');
t('sem promoção nada muda e não há faixa', () => {
  const c = rodar(S, 'getCatalogo');
  assert.strictEqual(c.promoMax, 0);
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
  assert.strictEqual(c.promoMax, 20);
  assert.ok(!JSON.stringify(c).includes('minimo_promo') && !JSON.stringify(c).includes('"preco_minimo"'), 'mínimo não vai para o site');
});
t('combo sem preço final acompanha a soma dos itens com desconto', () => {
  const c = rodar(S, 'getCatalogo'), k = c.combos.find(x => x.nome === 'Kit');
  assert.strictEqual(k.preco, 160); assert.strictEqual(k.precoAntigo, 200); assert.strictEqual(k.desconto, 20);
});
t('combo com preço final cai na mesma proporção (1.000 vira 700, combo de 900 vira 630)', () => {
  rodar(S, 'api', token, 'salvarConfig', { config: { promocoes: JSON.stringify({ 'Móveis': 20, 'Iluminação': 30 }) } });
  const c = rodar(S, 'getCatalogo'), k = c.combos.find(x => x.nome === 'Sala');
  assert.strictEqual(k.preco, 630); assert.strictEqual(k.precoAntigo, 900); assert.strictEqual(k.desconto, 30);
  assert.strictEqual(c.promoMax, 30, 'faixa mostra o maior desconto');
});
t('combo fora da promoção mantém o preço', () => {
  const k = rodar(S, 'getCatalogo').combos.find(x => x.nome === 'Sala fixa');
  assert.strictEqual(k.preco, 450); assert.strictEqual(k.precoAntigo, 0); assert.strictEqual(k.desconto, 0);
  const cab = ss.getSheetByName('Combos').getDataRange().getValues()[0]; assert.ok(cab.includes('fora_promocao'));
});
t('item fora da promoção não tem desconto, nem dentro do combo', () => {
  rodar(S, 'api', token, 'salvarProduto', { produto: { codigo: 'TF-007', fora_promocao: true } });
  const c = rodar(S, 'getCatalogo'), p = c.produtos.find(x => x.codigo === 'TF-007'), k = c.combos.find(x => x.nome === 'Sala');
  assert.strictEqual(p.preco, 500); assert.strictEqual(p.desconto, 0);
  assert.strictEqual(k.preco, 765, 'só a luminária tem desconto: 1.000 vira 850, combo 900 vira 765');
  assert.strictEqual(S.lerObjetos_('Produtos').find(x => x.codigo === 'TF-007').fora_promocao, 'sim');
  rodar(S, 'api', token, 'salvarProduto', { produto: { codigo: 'TF-007', fora_promocao: false } });
  assert.strictEqual(rodar(S, 'getCatalogo').produtos.find(x => x.codigo === 'TF-007').desconto, 30);
});
t('preço com promoção arredonda para o real inteiro', () => {
  rodar(S, 'api', token, 'salvarConfig', { config: { promocoes: JSON.stringify({ 'Móveis': 20, 'Tapetes e têxteis': 30 }) } });
  const p = rodar(S, 'getCatalogo').produtos.find(x => x.codigo === 'TF-008');
  assert.strictEqual(p.preco, 152); assert.strictEqual(p.precoAntigo, 217.36);
});
t('desconto próprio do item vale no lugar do da categoria', () => {
  rodar(S, 'api', token, 'salvarProduto', { produto: { codigo: 'TF-009', desconto_proprio: '35' } });
  let c = rodar(S, 'getCatalogo'), p = c.produtos.find(x => x.codigo === 'TF-009');
  assert.strictEqual(p.preco, 195); assert.strictEqual(p.precoAntigo, 300); assert.strictEqual(p.desconto, 35);
  assert.strictEqual(c.promoMax, 35, 'faixa conta o desconto próprio');
  rodar(S, 'api', token, 'salvarProduto', { produto: { codigo: 'TF-009', desconto_proprio: '0' } });
  p = rodar(S, 'getCatalogo').produtos.find(x => x.codigo === 'TF-009'); assert.strictEqual(p.preco, 300); assert.strictEqual(p.desconto, 0);
  rodar(S, 'api', token, 'salvarProduto', { produto: { codigo: 'TF-009', desconto_proprio: '' } });
  p = rodar(S, 'getCatalogo').produtos.find(x => x.codigo === 'TF-009'); assert.strictEqual(p.preco, 240, 'vazio volta para os 20% da categoria');
  assert.throws(() => S.api(token, 'salvarProduto', { produto: { codigo: 'TF-009', desconto_proprio: '95' } }), /0% e 90%/);
  rodar(S, 'api', token, 'salvarProduto', { produto: { codigo: 'TF-009', desconto_proprio: '50', fora_promocao: true } });
  p = rodar(S, 'getCatalogo').produtos.find(x => x.codigo === 'TF-009'); assert.strictEqual(p.preco, 300, 'fora da promoção vence o desconto próprio');
  rodar(S, 'api', token, 'salvarProduto', { produto: { codigo: 'TF-009', desconto_proprio: '', fora_promocao: false } });
});
t('desconto próprio entra na conta do combo', () => {
  rodar(S, 'api', token, 'salvarConfig', { config: { promocoes: JSON.stringify({ 'Móveis': 20, 'Iluminação': 30 }) } });
  rodar(S, 'api', token, 'salvarProduto', { produto: { codigo: 'TF-007', desconto_proprio: 10 } });
  const k = rodar(S, 'getCatalogo').combos.find(x => x.nome === 'Sala');
  assert.strictEqual(k.preco, 720, '500 vira 350 e 500 vira 450: 1.000 vira 800, combo 900 vira 720');
  rodar(S, 'api', token, 'salvarProduto', { produto: { codigo: 'TF-007', desconto_proprio: '' } });
  rodar(S, 'api', token, 'salvarConfig', { config: { promocoes: JSON.stringify({ 'Móveis': 20, 'Tapetes e têxteis': 30 }) } });
});
t('preço original continua guardado na planilha', () => {
  assert.strictEqual(precoPlanilha('TF-001'), 1000);
  rodar(S, 'api', token, 'salvarProduto', { produto: { codigo: 'TF-001', nome: 'Cômoda antiga' } });
  assert.strictEqual(precoPlanilha('TF-001'), 1000, 'salvar o item não grava o preço com desconto');
  const cab = ss.getSheetByName('Produtos').getDataRange().getValues()[0];
  assert.ok(!cab.some(c => /preco_promo|promo_pct|minimo_promo/.test(c)), 'campos calculados não viram coluna');
});
t('painel recebe preço e mínimo com desconto', () => {
  const d = rodar(S, 'api', token, 'carregar', {}).dados; const p = d.produtos.find(x => x.codigo === 'TF-001');
  assert.strictEqual(p.preco_anunciado, 1000); assert.strictEqual(p.preco_promo, 800); assert.strictEqual(p.minimo_promo, 640); assert.strictEqual(p.promo_pct, 20);
});
t('carrinho do site: item e combo com desconto', () => {
  const r = rodar(S, 'fecharCarrinho', { nome: 'Ana', whatsapp: '48999991111', dia: diaSemana, horario: '14:00', itens: [{ codigo: 'TF-001', quantidade: 1 }, { codigo: 'TF-002', quantidade: 1 }], combos: ['C-003'] });
  assert.strictEqual(r.total, 800 + 80 + 160);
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
  assert.strictEqual(p.preco, 1000); assert.strictEqual(p.precoAntigo, 0); assert.strictEqual(c.promoMax, 0);
  assert.strictEqual(c.combos.find(x => x.nome === 'Sala').preco, 900);
});
console.log('\n' + ok + ' ok, ' + falhas + ' falhas');
process.exit(falhas ? 1 : 0);
