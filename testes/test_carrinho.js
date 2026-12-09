/* Testes do carrinho fechado no site (visitas) e da contagem de interessados. */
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
const S = carregarServidor(codigo, amb, ['configurar_', 'definirSenha_', 'hoje_', 'dataMaisDias_', 'janelaVisita_', 'lerConfig_', 'fuso_']);
const ss = amb.SpreadsheetApp.getActiveSpreadsheet();
S.configurar_(ss); S.definirSenha_('senha-teste-123');
const token = rodar(S, 'login', 'Joaquin', 'senha-teste-123').token;
rodar(S, 'api', token, 'importarProdutos', { linhas: [
  { codigo: 'TF-001', nome: 'Mesa', categoria: 'Mesas', qtd_inicial: 1, preco_ideal: 100, preco_minimo: 80, preco_anunciado: 120, publicar: 'sim' },
  { codigo: 'TF-002', nome: 'Cadeira', categoria: 'Cadeiras', qtd_inicial: 4, preco_ideal: 30, preco_minimo: 20, preco_anunciado: 35, publicar: 'sim' },
  { codigo: 'TF-003', nome: 'Luminária', categoria: 'Luminárias', qtd_inicial: 1, preco_ideal: 50, preco_minimo: 40, preco_anunciado: 60, publicar: 'sim' }
] });
rodar(S, 'api', token, 'salvarCombo', { combo: { nome: 'Kit cadeiras', itens: [{ codigo: 'TF-002', quantidade: 2 }], preco_final: 60, publico: true } });
const hoje = S.hoje_();
function diaCom(fds) { for (let i = 1; i < 10; i++) { const d = S.dataMaisDias_(i); const w = new Date(d + 'T12:00:00Z').getUTCDay(); if ((w === 0 || w === 6) === fds) return d; } }
const diaSemana = diaCom(false), diaFds = diaCom(true);
const pedidoBase = { nome: 'Ana Souza', whatsapp: '(48) 99999-1111', dia: diaSemana, horario: '14:00', itens: [{ codigo: 'TF-001', quantidade: 1 }, { codigo: 'TF-002', quantidade: 9 }], combos: [] };

console.log('\nFechar carrinho');
t('janela de visitas: semana 11h às 19h e fim de semana 15h às 19h', () => {
  const cfg = S.lerConfig_();
  assert.deepStrictEqual(S.janelaVisita_(diaSemana, cfg, 'America/Sao_Paulo'), { ini: '11:00', fim: '19:00' });
  assert.deepStrictEqual(S.janelaVisita_(diaFds, cfg, 'America/Sao_Paulo'), { ini: '15:00', fim: '19:00' });
});
let p1;
t('fecha carrinho, grava na aba Pedidos e limita à quantidade disponível', () => {
  p1 = rodar(S, 'fecharCarrinho', pedidoBase);
  assert.ok(/^P-0001$/.test(p1.id), p1.id);
  assert.deepStrictEqual(p1.itens, [{ codigo: 'TF-001', quantidade: 1 }, { codigo: 'TF-002', quantidade: 4 }]);
  assert.strictEqual(p1.total, 120 + 35 * 4);
  const sh = ss.getSheetByName('Pedidos'); assert.ok(sh, 'aba criada sozinha');
  const v = sh.getDataRange().getValues(); assert.strictEqual(v.length, 2); assert.strictEqual(v[1][3], '5548999991111');
});
t('não reserva: produto continua disponível', () => {
  const c = rodar(S, 'getCatalogo'); const m = c.produtos.find(p => p.codigo === 'TF-001');
  assert.strictEqual(m.disponivel, 1); assert.strictEqual(m.situacao, 'disponivel');
});
t('catálogo conta interessados, sem dados pessoais', () => {
  const c = rodar(S, 'getCatalogo');
  assert.deepStrictEqual(c.interesse, { 'TF-001': 1, 'TF-002': 1 });
  assert.ok(!JSON.stringify(c).includes('Ana') && !JSON.stringify(c).includes('99999'), 'sem nome nem telefone no catálogo');
  assert.strictEqual(c.visitas.semana, '11:00-19:00'); assert.strictEqual(c.visitas.fimDeSemana, '15:00-19:00');
});
t('segundo carrinho com combo soma interessados dos itens do combo', () => {
  const r = rodar(S, 'fecharCarrinho', { nome: 'Bia', whatsapp: '48988887777', dia: diaFds, horario: '15:30', itens: [{ codigo: 'TF-001', quantidade: 1 }], combos: ['C-001'] });
  assert.strictEqual(r.total, 120 + 60);
  const c = rodar(S, 'getCatalogo'); assert.deepStrictEqual(c.interesse, { 'TF-001': 2, 'TF-002': 2 });
});
t('recusa horário fora do expediente', () => {
  assert.throws(() => S.fecharCarrinho(Object.assign({}, pedidoBase, { horario: '10:30' })), /horário/);
  assert.throws(() => S.fecharCarrinho(Object.assign({}, pedidoBase, { dia: diaFds, horario: '14:00' })), /horário/);
  assert.throws(() => S.fecharCarrinho(Object.assign({}, pedidoBase, { horario: '19:00' })), /horário/);
});
t('recusa dia passado, nome vazio e WhatsApp inválido', () => {
  assert.throws(() => S.fecharCarrinho(Object.assign({}, pedidoBase, { dia: '2020-01-01' })), /dia/);
  assert.throws(() => S.fecharCarrinho(Object.assign({}, pedidoBase, { nome: ' ' })), /nome/);
  assert.throws(() => S.fecharCarrinho(Object.assign({}, pedidoBase, { whatsapp: '123' })), /WhatsApp/);
});
t('carrinho vazio ou com itens inexistentes é recusado', () => {
  assert.throws(() => S.fecharCarrinho(Object.assign({}, pedidoBase, { itens: [{ codigo: 'TF-999', quantidade: 1 }] })), /não estão mais disponíveis/);
});
t('campo isca de robô não grava nada', () => {
  const antes = ss.getSheetByName('Pedidos').getLastRow();
  rodar(S, 'fecharCarrinho', Object.assign({}, pedidoBase, { site: 'spam' }));
  assert.strictEqual(ss.getSheetByName('Pedidos').getLastRow(), antes);
});
t('no máximo 3 visitas ativas por WhatsApp', () => {
  rodar(S, 'fecharCarrinho', pedidoBase); rodar(S, 'fecharCarrinho', pedidoBase);
  assert.throws(() => S.fecharCarrinho(pedidoBase), /3 visitas/);
});

console.log('\nPainel');
t('painel recebe as visitas com nome e WhatsApp', () => {
  const d = rodar(S, 'api', token, 'carregar').dados;
  assert.strictEqual(d.pedidos.length, 4); assert.strictEqual(d.pedidos[0].nome, 'Ana Souza'); assert.strictEqual(d.hoje, hoje);
  assert.ok(Array.isArray(d.pedidos[0].itens) && d.pedidos[0].itens.length === 2);
});
t('cancelar visita tira o interesse do catálogo', () => {
  rodar(S, 'api', token, 'pedidoStatus', { id: 'P-0002', status: 'Cancelado' });
  const c = rodar(S, 'getCatalogo'); assert.strictEqual(c.interesse['TF-001'], 3); assert.strictEqual(c.interesse['TF-002'], 3);
  const d = rodar(S, 'api', token, 'carregar').dados; assert.strictEqual(d.pedidos.find(p => p.id === 'P-0002').status, 'Cancelado');
});
t('marcar "Veio" também tira do interesse', () => {
  rodar(S, 'api', token, 'pedidoStatus', { id: 'P-0001', status: 'Veio' });
  assert.strictEqual(rodar(S, 'getCatalogo').interesse['TF-001'], 2);
});
t('situação inválida é recusada', () => { assert.throws(() => S.api(token, 'pedidoStatus', { id: 'P-0003', status: 'Xyz' }), /inválida/); });
t('item vendido continua no catálogo como vendido e sem interesse visível no site', () => {
  rodar(S, 'api', token, 'registrarVenda', { itens: [{ codigo: 'TF-001', quantidade: 1 }], status: 'Vendido', valor_total: 120 });
  const c = rodar(S, 'getCatalogo'); assert.strictEqual(c.produtos.find(p => p.codigo === 'TF-001').situacao, 'vendido');
  assert.throws(() => S.fecharCarrinho(Object.assign({}, pedidoBase, { whatsapp: '48977776666', itens: [{ codigo: 'TF-001', quantidade: 1 }] })), /não estão mais disponíveis/);
});
console.log('\nVenda ajustada');
t('valores por item e forma de pagamento ficam gravados', () => {
  const r = rodar(S, 'api', token, 'registrarVenda', { itens: [{ codigo: 'TF-002', quantidade: 2 }, { codigo: 'TF-003', quantidade: 1 }], valoresLinha: { 'TF-002': 50, 'TF-003': 45 }, valor_total: 999,
    status: 'Vendido', comprador: 'Ana', forma_pagamento: 'Crédito à vista', confirmarAbaixoMinimo: true });
  const d = rodar(S, 'api', token, 'carregar').dados; const v = d.vendas.find(x => x.id === r.vendaId);
  assert.strictEqual(v.valor_total, 95, 'total é a soma dos itens'); assert.strictEqual(v.forma_pagamento, 'Crédito'); assert.strictEqual(v.parcelas, 1);
  const linhas = v.itens.reduce((o, l) => (o[l.codigo] = l.valor_linha, o), {}); assert.deepStrictEqual(linhas, { 'TF-002': 50, 'TF-003': 45 });
});
t('forma de pagamento fora da lista não é gravada', () => {
  const r = rodar(S, 'api', token, 'registrarVenda', { itens: [{ codigo: 'TF-002', quantidade: 1 }], status: 'Vendido', forma_pagamento: 'Parcelado 10x' });
  const v = rodar(S, 'api', token, 'carregar').dados.vendas.find(x => x.id === r.vendaId); assert.strictEqual(v.forma_pagamento, '');
});
t('corrigir venda muda a forma de pagamento', () => {
  const v0 = rodar(S, 'api', token, 'carregar').dados.vendas.slice(-1)[0];
  rodar(S, 'api', token, 'atualizarVenda', { id: v0.id, forma_pagamento: 'Pix' });
  assert.strictEqual(rodar(S, 'api', token, 'carregar').dados.vendas.find(x => x.id === v0.id).forma_pagamento, 'Pix');
});
t('planilha antiga sem a coluna ganha a coluna sozinha', () => {
  const sh = ss.getSheetByName('Vendas'); const cab = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
  assert.ok(cab.indexOf('forma_pagamento') >= 0);
});
console.log('\nVisita ligada à venda');
rodar(S, 'api', token, 'importarProdutos', { linhas: [{ codigo: 'TF-004', nome: 'Estante', categoria: 'Estantes', qtd_inicial: 5, preco_ideal: 100, preco_minimo: 80, preco_anunciado: 120, publicar: 'sim' }] });
const novas = rodar(S, 'api', token, 'carregar').dados.pedidos.filter(p => p.status === 'Novo');
t('planilha antiga de visitas (sem a coluna venda_id) continua funcionando', () => {
  assert.ok(novas.length >= 2, 'precisa de duas visitas novas');
  const sh = ss.getSheetByName('Pedidos'); const i = sh.dados[0].indexOf('venda_id'); assert.ok(i >= 0);
  sh.dados.forEach(r => r.splice(i, 1));
  assert.ok(sh.dados[0].indexOf('venda_id') < 0);
});
const S2 = carregarServidor(codigo, amb, ['hoje_']);
let vA;
t('venda registrada a partir da visita marca "veio" e guarda o número da venda', () => {
  vA = rodar(S2, 'api', token, 'registrarVenda', { itens: [{ codigo: 'TF-004', quantidade: 1 }], status: 'Entregue', valor_total: 120, pedido_id: novas[0].id, forma_pagamento: 'Pix' }).vendaId;
  const d = rodar(S2, 'api', token, 'carregar').dados; const p = d.pedidos.find(x => x.id === novas[0].id);
  assert.strictEqual(p.status, 'Veio'); assert.strictEqual(p.venda_id, vA);
  const sh = ss.getSheetByName('Pedidos'); assert.ok(sh.dados[0].indexOf('venda_id') >= 0, 'coluna criada sozinha');
  assert.strictEqual(d.pedidos.length, sh.getLastRow() - 1, 'nenhuma visita duplicada');
});
t('outra venda da mesma visita soma o número, sem perder o primeiro', () => {
  const vB = rodar(S2, 'api', token, 'registrarVenda', { itens: [{ codigo: 'TF-004', quantidade: 2 }], status: 'Entregue', valor_total: 200, pedido_id: novas[0].id, confirmarAbaixoMinimo: true }).vendaId;
  const p = rodar(S2, 'api', token, 'carregar').dados.pedidos.find(x => x.id === novas[0].id);
  assert.strictEqual(p.venda_id, vA + ', ' + vB);
});
t('"Veio, não comprou" é aceito, sai do interesse e mantém nome e itens', () => {
  const antes = rodar(S2, 'getCatalogo').interesse;
  const r = rodar(S2, 'api', token, 'pedidoStatus', { id: novas[1].id, status: 'Sem compra' });
  assert.ok(/não comprou/.test(r.msg), r.msg);
  const p = rodar(S2, 'api', token, 'carregar').dados.pedidos.find(x => x.id === novas[1].id);
  assert.strictEqual(p.status, 'Sem compra'); assert.strictEqual(p.nome, novas[1].nome); assert.deepStrictEqual(p.itens, novas[1].itens);
  const depois = rodar(S2, 'getCatalogo').interesse;
  novas[1].itens.forEach(i => assert.ok((depois[i.codigo] || 0) <= (antes[i.codigo] || 0)));
});
t('venda sem visita não mexe em nenhuma visita', () => {
  const antes = JSON.stringify(rodar(S2, 'api', token, 'carregar').dados.pedidos);
  rodar(S2, 'api', token, 'registrarVenda', { itens: [{ codigo: 'TF-004', quantidade: 1 }], status: 'Vendido', valor_total: 120 });
  const depois = rodar(S2, 'api', token, 'carregar').dados.pedidos;
  assert.deepStrictEqual(depois.map(p => [p.id, p.status, p.venda_id]), JSON.parse(antes).map(p => [p.id, p.status, p.venda_id]));
});
console.log('\nItens fora do site');
t('venda com item do site + itens fora do site soma tudo e cria os produtos já vendidos', () => {
  const antes = rodar(S2, 'api', token, 'carregar').dados.produtos.length;
  const r = rodar(S2, 'api', token, 'registrarVenda', { itens: [{ codigo: 'TF-004', quantidade: 1 }], valoresLinha: { 'TF-004': 110 },
    avulsos: [{ nome: 'Amassadora', valor: 300 }, { nome: 'Utensílios de cozinha', valor: 90, quantidade: 3 }],
    status: 'Entregue', valor_total: 500, valor_recebido: 500, forma_pagamento: 'Pix', comprador: 'Maru', confirmarAbaixoMinimo: true });
  const d = rodar(S2, 'api', token, 'carregar').dados; const v = d.vendas.find(x => x.id === r.vendaId);
  assert.strictEqual(v.valor_total, 500); assert.strictEqual(v.valor_recebido, 500); assert.strictEqual(v.forma_pagamento, 'Pix');
  assert.strictEqual(d.produtos.length, antes + 2);
  const am = d.produtos.find(p => p.nome === 'Amassadora'), ut = d.produtos.find(p => p.nome === 'Utensílios de cozinha');
  assert.ok(am && ut); assert.strictEqual(am.publicar, false); assert.strictEqual(am.categoria, 'Outros'); assert.strictEqual(am.qtd_disponivel, 0);
  assert.strictEqual(ut.qtd_inicial, 3); assert.strictEqual(ut.preco_anunciado, 30);
  assert.ok(/Fora do site/.test(am.observacoes));
  const linhas = v.itens.reduce((o, l) => (o[l.codigo] = [l.quantidade, l.valor_linha], o), {});
  assert.deepStrictEqual(linhas, { 'TF-004': [1, 110], [am.codigo]: [1, 300], [ut.codigo]: [3, 90] });
  const c = rodar(S2, 'getCatalogo'); assert.ok(!c.produtos.some(p => p.nome === 'Amassadora'), 'não aparece no site');
});
t('pedido de confirmação de mínimo não cria produto duplicado', () => {
  rodar(S2, 'api', token, 'importarProdutos', { linhas: [{ codigo: 'TF-005', nome: 'Banco', categoria: 'Bancos', qtd_inicial: 5, preco_ideal: 100, preco_minimo: 80, preco_anunciado: 120, publicar: 'sim' }] });
  const antes = rodar(S2, 'api', token, 'carregar').dados.produtos.length;
  const r1 = rodar(S2, 'api', token, 'registrarVenda', { itens: [{ codigo: 'TF-005', quantidade: 1 }], valoresLinha: { 'TF-005': 10 }, avulsos: [{ nome: 'Colheres', valor: 5 }], status: 'Vendido' });
  assert.strictEqual(r1.ok, false); assert.ok(r1.confirmar);
  assert.strictEqual(rodar(S2, 'api', token, 'carregar').dados.produtos.length, antes, 'nada criado antes de confirmar');
  const r2 = rodar(S2, 'api', token, 'registrarVenda', { itens: [{ codigo: 'TF-005', quantidade: 1 }], valoresLinha: { 'TF-005': 10 }, avulsos: [{ nome: 'Colheres', valor: 5 }], status: 'Vendido', confirmarAbaixoMinimo: true });
  assert.ok(r2.vendaId); assert.strictEqual(rodar(S2, 'api', token, 'carregar').dados.produtos.length, antes + 1);
});
t('venda só com item fora do site funciona; sem nome é ignorado', () => {
  const r = rodar(S2, 'api', token, 'registrarVenda', { itens: [], avulsos: [{ nome: 'Banco de jardim', valor: 80 }, { nome: '  ', valor: 50 }], status: 'Entregue' });
  const v = rodar(S2, 'api', token, 'carregar').dados.vendas.find(x => x.id === r.vendaId);
  assert.strictEqual(v.valor_total, 80); assert.strictEqual(v.itens.length, 1);
  assert.throws(() => S2.api(token, 'registrarVenda', { itens: [], avulsos: [{ nome: '', valor: 5 }] }), /pelo menos um/);
});
t('cancelar venda com item fora do site devolve a unidade', () => {
  const d0 = rodar(S2, 'api', token, 'carregar').dados; const v = d0.vendas.find(x => x.itens.some(l => d0.produtos.find(p => p.codigo === l.codigo && p.nome === 'Banco de jardim')));
  rodar(S2, 'api', token, 'cancelarVenda', { id: v.id, motivo: 'teste' });
  const b = rodar(S2, 'api', token, 'carregar').dados.produtos.find(p => p.nome === 'Banco de jardim'); assert.strictEqual(b.qtd_disponivel, 1);
});
console.log('\nEditar itens de uma venda registrada');
rodar(S2, 'api', token, 'importarProdutos', { linhas: [
  { codigo: 'TF-906', nome: 'Copo facetado pequeno', categoria: 'Utensílios', qtd_inicial: 11, preco_ideal: 3, preco_minimo: 2, preco_anunciado: 3, publicar: 'sim' },
  { codigo: 'TF-907', nome: 'Copo parede dupla pequeno', categoria: 'Utensílios', qtd_inicial: 9, preco_ideal: 3, preco_minimo: 2, preco_anunciado: 3, publicar: 'sim' }] });
let vEd, xic;
const dispDe = c => rodar(S2, 'api', token, 'carregar').dados.produtos.find(p => p.codigo === c).qtd_disponivel;
const linhasDe = id => rodar(S2, 'api', token, 'carregar').dados.vendas.find(v => v.id === id).itens.map(l => l.quantidade + 'x' + l.codigo + '=' + l.valor_linha).sort().join(' ');
t('venda com o copo errado baixa o copo errado (como aconteceu)', () => {
  vEd = rodar(S2, 'api', token, 'registrarVenda', { itens: [{ codigo: 'TF-906', quantidade: 4 }], valoresLinha: { 'TF-906': 12 }, avulsos: [{ nome: 'Xícara', valor: 20, quantidade: 2 }], status: 'Entregue', valor_recebido: 32, forma_pagamento: 'Pix' }).vendaId;
  assert.strictEqual(dispDe('TF-906'), 7); assert.strictEqual(dispDe('TF-907'), 9);
  xic = rodar(S2, 'api', token, 'carregar').dados.produtos.find(p => p.nome === 'Xícara').codigo;
});
const outrasAntes = () => JSON.stringify(rodar(S2, 'api', token, 'carregar').dados.vendas.filter(v => v.id !== vEd).map(v => [v.id, v.itens.map(l => [l.codigo, l.quantidade, l.valor_linha])]));
let snap;
t('editar itens troca o copo: devolve um e baixa o outro, sem mexer nas outras vendas', () => {
  snap = outrasAntes();
  const r = rodar(S2, 'api', token, 'editarItensVenda', { id: vEd, itens: [{ codigo: 'TF-907', quantidade: 4 }, { codigo: xic, quantidade: 2 }], valoresLinha: { 'TF-907': 12, [xic]: 20 }, valor_recebido: 32, forma_pagamento: 'Pix' });
  assert.ok(/atualizada/.test(r.msg));
  assert.strictEqual(dispDe('TF-906'), 11); assert.strictEqual(dispDe('TF-907'), 5); assert.strictEqual(dispDe(xic), 0);
  assert.strictEqual(linhasDe(vEd), ['4xTF-907=12', '2x' + xic + '=20'].sort().join(' '));
  const v = rodar(S2, 'api', token, 'carregar').dados.vendas.find(x => x.id === vEd);
  assert.strictEqual(v.valor_total, 32); assert.strictEqual(v.valor_recebido, 32); assert.strictEqual(v.status, 'Entregue'); assert.strictEqual(v.tipo, 'Combo');
  assert.strictEqual(outrasAntes(), snap, 'outras vendas iguais');
});
t('editar pode pôr item a mais e item fora do site; o total acompanha', () => {
  rodar(S2, 'api', token, 'editarItensVenda', { id: vEd, itens: [{ codigo: 'TF-907', quantidade: 4 }, { codigo: xic, quantidade: 2 }, { codigo: 'TF-906', quantidade: 1 }], avulsos: [{ nome: 'Bule', valor: 15 }], valoresLinha: { 'TF-907': 12, [xic]: 20, 'TF-906': 3 }, valor_recebido: 50 });
  const v = rodar(S2, 'api', token, 'carregar').dados.vendas.find(x => x.id === vEd);
  assert.strictEqual(v.valor_total, 50); assert.strictEqual(v.itens.length, 4); assert.strictEqual(dispDe('TF-906'), 10);
  assert.ok(rodar(S2, 'api', token, 'carregar').dados.produtos.some(p => p.nome === 'Bule' && p.publicar === false));
});
t('editar respeita o estoque, contando as unidades da própria venda', () => {
  assert.throws(() => S2.api(token, 'editarItensVenda', { id: vEd, itens: [{ codigo: 'TF-907', quantidade: 10 }] }), /Estoque insuficiente/);
  rodar(S2, 'api', token, 'editarItensVenda', { id: vEd, itens: [{ codigo: 'TF-907', quantidade: 9 }], valoresLinha: { 'TF-907': 27 }, valor_recebido: 27 });
  assert.strictEqual(dispDe('TF-907'), 0); assert.strictEqual(dispDe(xic), 2, 'xícaras voltam');
});
t('abaixo do mínimo pede confirmação e não muda nada antes', () => {
  const antes = linhasDe(vEd);
  const r = rodar(S2, 'api', token, 'editarItensVenda', { id: vEd, itens: [{ codigo: 'TF-907', quantidade: 9 }], valoresLinha: { 'TF-907': 1 } });
  assert.strictEqual(r.ok, false); assert.ok(r.confirmar); assert.strictEqual(linhasDe(vEd), antes);
});
t('venda cancelada não pode ter itens editados', () => {
  rodar(S2, 'api', token, 'cancelarVenda', { id: vEd, motivo: 'teste' });
  assert.throws(() => S2.api(token, 'editarItensVenda', { id: vEd, itens: [{ codigo: 'TF-907', quantidade: 1 }] }), /cancelada/);
});
console.log('\nHorários de visita editáveis');
const S3 = carregarServidor(codigo, amb, ['hoje_', 'dataMaisDias_', 'janelaVisita_', 'lerConfig_', 'fuso_', 'gradeVisitas_']);
rodar(S3, 'api', token, 'importarProdutos', { linhas: [{ codigo: 'TF-950', nome: 'Vaso', categoria: 'Decoração', qtd_inicial: 50, preco_ideal: 10, preco_minimo: 8, preco_anunciado: 12, publicar: 'sim' }] });
function proxDow(w) { for (let i = 1; i < 12; i++) { const d = S3.dataMaisDias_(i); if (new Date(d + 'T12:00:00Z').getUTCDay() === w) return d; } }
const carrinho = (dia, horario, n) => ({ nome: 'Teste ' + n, whatsapp: '48 9' + String(81000000 + n), dia, horario, itens: [{ codigo: 'TF-950', quantidade: 1 }], combos: [] });
t('sem grade salva, vale o horário antigo (seg a sex 11 às 19, sáb e dom 15 às 19)', () => {
  const g = S3.gradeVisitas_(S3.lerConfig_());
  assert.deepStrictEqual(JSON.parse(JSON.stringify(g)), [{ ini: '15:00', fim: '19:00' }, ...Array(5).fill({ ini: '11:00', fim: '19:00' }), { ini: '15:00', fim: '19:00' }]);
});
t('salvar grade nova: terça fechada, sábado 10h às 14h, quarta até 17h', () => {
  const o = { 0: '', 1: '11:00-19:00', 2: '', 3: '11:00-17:00', 4: '11:00-19:00', 5: '11:00-19:00', 6: '10:00-14:00' };
  rodar(S3, 'api', token, 'salvarConfig', { config: { horarios_visita: JSON.stringify(o), dias_agendamento: '21' } });
  const v = rodar(S3, 'getCatalogo').visitas;
  assert.strictEqual(v.grade[2], null); assert.strictEqual(v.grade[0], null);
  assert.deepStrictEqual(v.grade[6], { ini: '10:00', fim: '14:00' }); assert.strictEqual(v.dias, 21);
});
t('o site recusa dia fechado e horário fora; aceita o horário novo', () => {
  assert.throws(() => S3.fecharCarrinho(carrinho(proxDow(2), '14:00', 1)), /Não teremos visitas nesse dia/);
  assert.throws(() => S3.fecharCarrinho(carrinho(proxDow(3), '17:30', 2)), /11:00 às 17:00/);
  assert.throws(() => S3.fecharCarrinho(carrinho(proxDow(6), '15:00', 3)), /horário/);
  assert.ok(rodar(S3, 'fecharCarrinho', carrinho(proxDow(6), '10:30', 4)).id);
  assert.ok(rodar(S3, 'fecharCarrinho', carrinho(proxDow(3), '16:30', 5)).id);
});
t('datas sem visitas bloqueiam o dia e aparecem para o site; datas passadas somem', () => {
  const qui = proxDow(4);
  rodar(S3, 'api', token, 'salvarConfig', { config: { datas_fechadas: qui + '\n2020-01-01\n' + qui.split('-').reverse().join('/') } });
  const cfg = rodar(S3, 'api', token, 'carregar').dados.config;
  assert.strictEqual(cfg.datas_fechadas, qui);
  assert.deepStrictEqual(rodar(S3, 'getCatalogo').visitas.fechadas, [qui]);
  assert.throws(() => S3.fecharCarrinho(carrinho(qui, '14:00', 6)), /Não teremos visitas nesse dia/);
});
t('horário inválido não é salvo', () => {
  assert.throws(() => S3.api(token, 'salvarConfig', { config: { horarios_visita: JSON.stringify({ 1: '19:00-11:00' }) } }), /segunda/);
});
console.log('\nRegras de preço e canal de venda');
const S4 = carregarServidor(codigo, amb, []);
const salvarP = pr => S4.api(token, 'salvarProduto', { produto: pr });
t('produto no catálogo sem preço anunciado não salva pela ficha', () => {
  assert.throws(() => salvarP({ nome: 'Lote de pratos', categoria: 'Utensílios', qtd_inicial: 1, preco_ideal: 180, preco_minimo: 130, preco_anunciado: 0, publicar: true }), /sem preço o item não aparece/);
  const r = JSON.parse(JSON.stringify(salvarP({ nome: 'Lote de pratos', categoria: 'Utensílios', qtd_inicial: 1, preco_ideal: 180, preco_minimo: 130, preco_anunciado: 0, publicar: false })));
  assert.ok(r.codigo, 'fora do catálogo pode ficar sem preço');
  assert.throws(() => salvarP({ codigo: r.codigo, publicar: true }), /sem preço o item não aparece/);
  salvarP({ codigo: r.codigo, preco_anunciado: 150, publicar: true });
});
t('mínimo acima do anúncio não salva (nem na tabela)', () => {
  rodar(S4, 'api', token, 'importarProdutos', { linhas: [{ codigo: 'TF-960', nome: 'Colheres bailarinas', categoria: 'Utensílios', qtd_inicial: 17, preco_ideal: 3, preco_minimo: 2, preco_anunciado: 3, publicar: 'sim' }] });
  assert.throws(() => salvarP({ codigo: 'TF-960', preco_minimo: 10 }), /mínimo \(R\$ 10,00\) está acima do preço anunciado \(R\$ 3,00\)/);
  assert.throws(() => salvarP({ codigo: 'TF-960', preco_anunciado: 1 }), /acima do preço anunciado/);
  const p = rodar(S4, 'api', token, 'carregar').dados.produtos.find(x => x.codigo === 'TF-960');
  assert.strictEqual(p.preco_minimo, 2); assert.strictEqual(p.preco_anunciado, 3);
});
t('preencher os preços aos poucos pela tabela continua funcionando', () => {
  rodar(S4, 'api', token, 'importarProdutos', { linhas: [{ codigo: 'TF-961', nome: 'Pitcher', categoria: 'Utensílios', qtd_inicial: 2 }] });
  salvarP({ codigo: 'TF-961', preco_ideal: 30 }); salvarP({ codigo: 'TF-961', preco_minimo: 25 }); salvarP({ codigo: 'TF-961', preco_anunciado: 34 });
  assert.ok(rodar(S4, 'getCatalogo').produtos.some(x => x.codigo === 'TF-961'));
});
t('importação recusa a linha com mínimo acima do anúncio e não mexe no produto', () => {
  const r = rodar(S4, 'api', token, 'importarProdutos', { linhas: [{ codigo: 'TF-960', preco_minimo: 10 }, { codigo: 'TF-961', preco_ideal: 32 }] });
  assert.ok(r.erros.some(e => /Linha 2: .*acima do preço anunciado/.test(e)), JSON.stringify(r.erros));
  const d = rodar(S4, 'api', token, 'carregar').dados.produtos;
  assert.strictEqual(d.find(x => x.codigo === 'TF-960').preco_minimo, 2); assert.strictEqual(d.find(x => x.codigo === 'TF-961').preco_ideal, 32);
});
t('canal da venda: sem padrão (o painel não pergunta), histórico continua', () => {
  const v1 = rodar(S4, 'api', token, 'registrarVenda', { itens: [{ codigo: 'TF-960', quantidade: 1 }], status: 'Entregue', valor_total: 3 }).vendaId;
  const v2 = rodar(S4, 'api', token, 'registrarVenda', { itens: [{ codigo: 'TF-960', quantidade: 1 }], status: 'Entregue', valor_total: 3, canal: 'olx' }).vendaId;
  let vs = rodar(S4, 'api', token, 'carregar').dados.vendas;
  assert.strictEqual(vs.find(v => v.id === v1).canal, ''); assert.strictEqual(vs.find(v => v.id === v2).canal, 'OLX');
  rodar(S4, 'api', token, 'atualizarVenda', { id: v1, canal: 'Marketplace' });
  rodar(S4, 'api', token, 'editarItensVenda', { id: v2, itens: [{ codigo: 'TF-960', quantidade: 2 }], valoresLinha: { 'TF-960': 6 }, canal: 'Site' });
  vs = rodar(S4, 'api', token, 'carregar').dados.vendas;
  assert.strictEqual(vs.find(v => v.id === v1).canal, 'Marketplace'); assert.strictEqual(vs.find(v => v.id === v2).canal, 'Site');
});
console.log('\nPreço a combinar, venda direta e quantidade');
t('preço a combinar: salva sem anúncio e aparece no site sem preço', () => {
  const r = JSON.parse(JSON.stringify(salvarP({ nome: 'Lote de louça branca', categoria: 'Utensílios', qtd_inicial: 1, preco_minimo: 0, preco_anunciado: 0, publicar: true, preco_a_combinar: true })));
  const c = rodar(S4, 'getCatalogo').produtos.find(x => x.codigo === r.codigo);
  assert.ok(c, 'aparece no catálogo'); assert.strictEqual(c.aCombinar, true); assert.strictEqual(c.preco, 0);
  global.codComb = r.codigo;
});
t('botão liga e desliga; desligar sem preço trava', () => {
  rodar(S4, 'api', token, 'importarProdutos', { linhas: [{ codigo: 'TF-970', nome: 'Lote de pires', categoria: 'Utensílios', qtd_inicial: 1, publicar: 'não' }] });
  salvarP({ codigo: 'TF-970', preco_a_combinar: true, publicar: true });
  assert.ok(rodar(S4, 'getCatalogo').produtos.some(x => x.codigo === 'TF-970' && x.aCombinar));
  assert.throws(() => salvarP({ codigo: 'TF-970', preco_a_combinar: false }), /sem preço o item não aparece/);
  salvarP({ codigo: 'TF-970', preco_a_combinar: false, preco_anunciado: 40 });
  const c = rodar(S4, 'getCatalogo').produtos.find(x => x.codigo === 'TF-970');
  assert.strictEqual(c.aCombinar, false); assert.strictEqual(c.preco, 40);
});
t('a combinar com preço de referência: site continua sem preço', () => {
  salvarP({ codigo: 'TF-970', preco_a_combinar: 'sim' });
  const c = rodar(S4, 'getCatalogo').produtos.find(x => x.codigo === 'TF-970');
  assert.strictEqual(c.aCombinar, true); assert.strictEqual(c.preco, 0);
});
t('importar planilha com coluna preco_a_combinar', () => {
  const r = rodar(S4, 'api', token, 'importarProdutos', { linhas: [{ codigo: 'TF-971', nome: 'Lote de xícaras', categoria: 'Utensílios', qtd_inicial: 1, publicar: 'sim', preco_a_combinar: 'sim' }] });
  assert.deepStrictEqual(r.erros || [], []);
  assert.ok(!(r.avisos || []).some(a => /TF-971/.test(a)), JSON.stringify(r.avisos));
  assert.ok(rodar(S4, 'getCatalogo').produtos.some(x => x.codigo === 'TF-971' && x.aCombinar));
});
t('carrinho do site com item a combinar: entra no pedido, fica fora do total', () => {
  const S5 = carregarServidor(codigo, amb, ['hoje_', 'dataMaisDias_', 'janelaVisita_', 'lerConfig_', 'fuso_', 'gradeVisitas_']);
  let dia = null, hor = null;
  for (let i = 1; i < 14 && !dia; i++) { const d = S5.dataMaisDias_(i), cfg = S5.lerConfig_(), j = S5.janelaVisita_(d, cfg, S5.fuso_()); if (j) { dia = d; hor = j.ini; } }
  const r = rodar(S5, 'fecharCarrinho', { nome: 'Bia Lima', whatsapp: '48 98877-6655', dia, horario: hor, itens: [{ codigo: 'TF-971', quantidade: 1 }, { codigo: 'TF-961', quantidade: 1 }], combos: [] });
  assert.strictEqual(r.total, 34);
  assert.ok(r.itens.some(i => i.codigo === 'TF-971'));
});
t('venda de item a combinar: valor combinado vira o anunciado (sem desconto)', () => {
  const vid = rodar(S4, 'api', token, 'registrarVenda', { itens: [{ codigo: 'TF-970', quantidade: 1 }], valoresLinha: { 'TF-970': 85 }, status: 'Entregue', valor_total: 85, valor_recebido: 85 }).vendaId;
  const v = rodar(S4, 'api', token, 'carregar').dados.vendas.find(x => x.id === vid);
  assert.strictEqual(v.valor_total, 85);
  assert.strictEqual(v.itens[0].preco_anunciado_un, 85); assert.strictEqual(v.itens[0].valor_linha, 85);
});
t('combo com item a combinar só vai para o site com preço final', () => {
  rodar(S4, 'api', token, 'salvarCombo', { combo: { nome: 'Louça toda', itens: [{ codigo: 'TF-971', quantidade: 1 }, { codigo: 'TF-961', quantidade: 1 }], publico: true } });
  assert.ok(!rodar(S4, 'getCatalogo').combos.some(c => c.nome === 'Louça toda'));
  const id = rodar(S4, 'api', token, 'carregar').dados.combos.find(c => c.nome === 'Louça toda').id;
  rodar(S4, 'api', token, 'salvarCombo', { combo: { id, nome: 'Louça toda', itens: [{ codigo: 'TF-971', quantidade: 1 }, { codigo: 'TF-961', quantidade: 1 }], publico: true, preco_final: 90 } });
  const c = rodar(S4, 'getCatalogo').combos.find(x => x.nome === 'Louça toda');
  assert.ok(c); assert.strictEqual(c.preco, 90); assert.strictEqual(c.precoSeparado, 90);
});
t('ideal é opcional: sem ideal, a venda usa o anunciado como ideal', () => {
  rodar(S4, 'api', token, 'importarProdutos', { linhas: [{ codigo: 'TF-972', nome: 'Garrafa térmica', categoria: 'Utensílios', qtd_inicial: 3, preco_minimo: 20, preco_anunciado: 30, publicar: 'sim' }] });
  const vid = rodar(S4, 'api', token, 'registrarVenda', { itens: [{ codigo: 'TF-972', quantidade: 1 }], status: 'Entregue', valor_total: 30 }).vendaId;
  const v = rodar(S4, 'api', token, 'carregar').dados.vendas.find(x => x.id === vid);
  assert.strictEqual(v.itens[0].preco_ideal_un, 30);
});
t('venda direto no painel, sem visita', () => {
  const r = rodar(S4, 'api', token, 'registrarVenda', { itens: [{ codigo: 'TF-972', quantidade: 2 }], valoresLinha: { 'TF-972': 55 }, status: 'Entregue', tipo: 'Individual', valor_total: 55, valor_recebido: 55, forma_pagamento: 'Pix', canal: 'Presencial', comprador: 'Cliente da loja' });
  const v = rodar(S4, 'api', token, 'carregar').dados.vendas.find(x => x.id === r.vendaId);
  assert.strictEqual(v.status, 'Entregue'); assert.strictEqual(v.pagamento, 'Pago');
  assert.ok(!rodar(S4, 'api', token, 'carregar').dados.pedidos.some(p => String(p.venda_id || '').indexOf(r.vendaId) >= 0));
  assert.strictEqual(rodar(S4, 'api', token, 'carregar').dados.produtos.find(x => x.codigo === 'TF-972').qtd_disponivel, 0);
});
t('quantidade: somar unidades libera no site; não desce abaixo do vendido', () => {
  salvarP({ codigo: 'TF-972', qtd_inicial: 5 });
  const p = rodar(S4, 'api', token, 'carregar').dados.produtos.find(x => x.codigo === 'TF-972');
  assert.strictEqual(p.qtd_disponivel, 2); assert.strictEqual(p.qtd_vendida, 3);
  assert.strictEqual(rodar(S4, 'getCatalogo').produtos.find(x => x.codigo === 'TF-972').disponivel, 2);
  assert.throws(() => salvarP({ codigo: 'TF-972', qtd_inicial: 2 }), /não pode ficar abaixo de 3/);
});
console.log('\nPagamento: parcelas, taxas da maquininha e desconto no Pix');
const S6 = carregarServidor(codigo, amb, ['hoje_', 'calcPagamento_', 'textoPagamentoSite_', 'lerConfig_']);
const venda6 = (extra) => { const r = rodar(S6, 'api', token, 'registrarVenda', Object.assign({ itens: [{ codigo: 'TF-972', quantidade: 1 }], status: 'Entregue', valor_total: 100, valor_recebido: 100 }, extra)); return rodar(S6, 'api', token, 'carregar').dados.vendas.find(x => x.id === r.vendaId); };
t('config de pagamento valida e salva', () => {
  salvarP({ codigo: 'TF-972', qtd_inicial: 20 });
  assert.throws(() => S6.api(token, 'salvarConfig', { config: { desconto_pix: '80' } }), /entre 0% e 50%/);
  assert.throws(() => S6.api(token, 'salvarConfig', { config: { taxas_cartao: JSON.stringify({ debito: 45 }) } }), /débito/);
  rodar(S6, 'api', token, 'salvarConfig', { config: { pagamento_modo: 'desconto_pix', desconto_pix: '5', taxas_cartao: JSON.stringify({ debito: '1,99', credito: { 1: 4.99, 3: 9 }, max_parcelas: 6 }) } });
  const c = rodar(S6, 'api', token, 'carregar').dados.config;
  assert.strictEqual(c.pagamento_modo, 'desconto_pix'); assert.strictEqual(c.desconto_pix, '5');
  const tx = JSON.parse(c.taxas_cartao); assert.strictEqual(tx.debito, 1.99); assert.strictEqual(tx.credito[3], 9); assert.strictEqual(tx.max_parcelas, 6); assert.strictEqual(tx.credito[2], '');
});
t('preço do site vale para tudo: taxa sai do valor', () => {
  const v = venda6({ forma_pagamento: 'Crédito', parcelas: 3 });
  assert.strictEqual(v.forma_pagamento, 'Crédito'); assert.strictEqual(v.parcelas, 3);
  assert.strictEqual(v.valor_cobrado, 100); assert.strictEqual(v.taxa_cartao, 9); assert.strictEqual(v.valor_total, 100);
  const p = venda6({ forma_pagamento: 'Pix', valor_total: 95, valor_recebido: 95 });
  assert.strictEqual(p.taxa_cartao, 0); assert.strictEqual(p.valor_cobrado, 95); assert.strictEqual(p.parcelas, '');
});
t('preço do site é o do Pix: taxa somada para a pessoa', () => {
  rodar(S6, 'api', token, 'salvarConfig', { config: { pagamento_modo: 'repassar_taxa' } });
  const v = venda6({ forma_pagamento: 'Crédito', parcelas: 3 });
  assert.strictEqual(v.valor_cobrado, 109.89); assert.strictEqual(v.taxa_cartao, 9.89); assert.strictEqual(v.valor_total, 100);
  assert.strictEqual(v.pagamento, 'Pago');
  const d = venda6({ forma_pagamento: 'Débito' });
  assert.strictEqual(d.valor_cobrado, 102.03); assert.strictEqual(d.taxa_cartao, 2.03);
});
t('parcela sem taxa cadastrada não inventa taxa', () => {
  const v = venda6({ forma_pagamento: 'credito', parcelas: 5 });
  assert.strictEqual(v.forma_pagamento, 'Crédito'); assert.strictEqual(v.parcelas, 5); assert.strictEqual(v.taxa_cartao, 0); assert.strictEqual(v.valor_cobrado, 100);
});
t('corrigir forma e parcelas recalcula a maquininha', () => {
  const v = venda6({ forma_pagamento: 'Pix' });
  rodar(S6, 'api', token, 'atualizarVenda', { id: v.id, forma_pagamento: 'Crédito', parcelas: 3 });
  let x = rodar(S6, 'api', token, 'carregar').dados.vendas.find(z => z.id === v.id);
  assert.strictEqual(x.parcelas, 3); assert.strictEqual(x.valor_cobrado, 109.89);
  rodar(S6, 'api', token, 'atualizarVenda', { id: v.id, valor_total: 80 });
  x = rodar(S6, 'api', token, 'carregar').dados.vendas.find(z => z.id === v.id);
  assert.strictEqual(x.valor_cobrado, 87.91);
  rodar(S6, 'api', token, 'editarItensVenda', { id: v.id, itens: [{ codigo: 'TF-972', quantidade: 1 }], valoresLinha: { 'TF-972': 50 }, forma_pagamento: 'Pix' });
  x = rodar(S6, 'api', token, 'carregar').dados.vendas.find(z => z.id === v.id);
  assert.strictEqual(x.forma_pagamento, 'Pix'); assert.strictEqual(x.parcelas, ''); assert.strictEqual(x.taxa_cartao, 0); assert.strictEqual(x.valor_cobrado, 50);
});
t('site mostra como dá para pagar', () => {
  assert.strictEqual(rodar(S6, 'getCatalogo').config.pagamento, 'preços no Pix; débito e crédito em até 6x com a taxa da maquininha');
  rodar(S6, 'api', token, 'salvarConfig', { config: { pagamento_modo: 'desconto_pix', desconto_pix: '5' } });
  assert.strictEqual(rodar(S6, 'getCatalogo').config.pagamento, 'Pix com 5% de desconto, débito ou crédito em até 6x');
  rodar(S6, 'api', token, 'salvarConfig', { config: { desconto_pix: '0', taxas_cartao: '' } });
  assert.strictEqual(rodar(S6, 'getCatalogo').config.pagamento, 'Pix, débito ou crédito');
});
t('venda antiga "Crédito à vista" continua legível', () => {
  const r = rodar(S6, 'api', token, 'registrarVenda', { itens: [{ codigo: 'TF-972', quantidade: 1 }], status: 'Entregue', valor_total: 30 });
  const sh = ss.getSheetByName('Vendas'), cab = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
  const linha = sh.getRange(1, 1, sh.getLastRow(), sh.getLastColumn()).getValues().findIndex(l => l[0] === r.vendaId) + 1;
  sh.getRange(linha, cab.indexOf('forma_pagamento') + 1, 1, 1).setValues([['Crédito à vista']]);
  const v = rodar(S6, 'api', token, 'carregar').dados.vendas.find(x => x.id === r.vendaId);
  assert.strictEqual(v.forma_pagamento, 'Crédito'); assert.strictEqual(v.parcelas, 1);
});
console.log('\nMarca da loja, itens por foto e agente de IA');
const S7 = carregarServidor(codigo, amb, ['lerConfig_', 'promptIA_']);
const JPG = 'data:image/jpeg;base64,' + Buffer.from('foto-de-teste').toString('base64');
t('logo e cores vão para o site; título é só o nome da loja', () => {
  rodar(S7, 'api', token, 'salvarLogo', { dataUrl: 'data:image/png;base64,' + Buffer.from('logo').toString('base64'), cor_principal: '#2E5E4E', cor_fundo: '#f3efe6' });
  const c = rodar(S7, 'getCatalogo').config;
  assert.ok(c.logo && c.logo.length >= 5); assert.strictEqual(c.cor_principal, '#2e5e4e'); assert.strictEqual(c.cor_fundo, '#f3efe6');
  assert.strictEqual(c.titulo_catalogo, undefined);
  assert.throws(() => S7.api(token, 'salvarConfig', { config: { cor_principal: 'verde' } }), /#RRGGBB/);
  rodar(S7, 'api', token, 'salvarConfig', { config: { esconder_nome: true } });
  assert.strictEqual(rodar(S7, 'getCatalogo').config.esconder_nome, true);
  rodar(S7, 'api', token, 'salvarLogo', { dataUrl: '' });
  assert.strictEqual(rodar(S7, 'getCatalogo').config.logo, '');
});
t('foto vira item em Revisão, fora do site', () => {
  const r = rodar(S7, 'api', token, 'criarItemFoto', { dataUrl: JPG, nomeArquivo: 'IMG_2041.jpg', semDados: true });
  const p = rodar(S7, 'api', token, 'carregar').dados.produtos.find(x => x.codigo === r.codigo);
  assert.strictEqual(p.revisao, 'Pendente'); assert.strictEqual(p.publicar, false); assert.ok(p.foto); assert.strictEqual(p.nome, 'Item novo (IMG 2041)');
  assert.ok(!rodar(S7, 'getCatalogo').produtos.some(x => x.codigo === r.codigo));
  global.codFoto = r.codigo;
});
t('sem chave, a IA avisa onde configurar', () => {
  assert.throws(() => S7.api(token, 'sugerirComIA', { codigo: global.codFoto, aplicar: true }), /Ajustes > Agente de fotos/);
});
t('chave fica nas propriedades do script, nunca no painel', () => {
  rodar(S7, 'api', token, 'salvarIA', { provedor: 'gemini', chave: 'AIzaSyTESTE_chave_de_teste_1234' });
  assert.strictEqual(amb.estado.props.IA_CHAVE_GEMINI, 'AIzaSyTESTE_chave_de_teste_1234');
  const d = rodar(S7, 'api', token, 'carregar').dados;
  assert.ok(!JSON.stringify(d).includes('AIzaSyTESTE_chave_de_teste_1234'));
  assert.deepStrictEqual([d.ia.provedor, d.ia.configurada, d.ia.final, d.ia.modelo], ['gemini', true, '1234', 'gemini-flash-latest']);
  assert.throws(() => S7.api(token, 'salvarIA', { provedor: 'gemini', chave: 'curta demais' }), /não parece certa/);
});
t('Gemini: lê a foto, preenche o item pendente e respeita as listas', () => {
  amb.estado.iaChamadas = [];
  amb.estado.iaFetch = (url, opts) => ({ codigo: 200, corpo: JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify({ nome: 'Jogo de 6 copos de vidro canelado', descricao: 'Copos de vidro transparente — canelados, sem lascas visíveis.', categoria: 'cristais e vidros', estado: 'Muito bom', quantidade: 6, duvidas: 'Conferir se todos estão sem trincas.' }) }] } }] }) });
  const r = rodar(S7, 'api', token, 'sugerirComIA', { codigo: global.codFoto, aplicar: true, imagens: [JPG], semDados: true });
  assert.strictEqual(r.aplicou, true);
  const ch = amb.estado.iaChamadas[0], corpo = JSON.parse(ch.opts.payload);
  assert.ok(/models\/gemini-flash-latest:generateContent$/.test(ch.url)); assert.strictEqual(ch.opts.headers['x-goog-api-key'], 'AIzaSyTESTE_chave_de_teste_1234');
  assert.strictEqual(corpo.contents[0].parts[0].inline_data.mime_type, 'image/jpeg'); assert.strictEqual(corpo.generationConfig.responseMimeType, 'application/json');
  assert.ok(/Louças e porcelanas/.test(corpo.contents[0].parts[1].text) && /Muito bom/.test(corpo.contents[0].parts[1].text));
  const p = rodar(S7, 'api', token, 'carregar').dados.produtos.find(x => x.codigo === global.codFoto);
  assert.strictEqual(p.nome, 'Jogo de 6 copos de vidro canelado'); assert.strictEqual(p.categoria, 'Cristais e vidros'); assert.strictEqual(p.estado, 'Muito bom');
  assert.strictEqual(p.qtd_inicial, 6); assert.ok(!/—/.test(p.descricao)); assert.ok(/Conferir se todos/.test(p.motivo_revisao)); assert.strictEqual(p.revisao, 'Pendente');
});
t('Claude: mesmo fluxo, lendo a foto salva no Drive', () => {
  rodar(S7, 'api', token, 'salvarIA', { provedor: 'claude', chave: 'sk-ant-api03-TESTE-chave-abcd' });
  amb.estado.iaChamadas = [];
  amb.estado.iaFetch = () => ({ codigo: 200, corpo: JSON.stringify({ content: [{ type: 'text', text: '```json\n{"nome":"Luminária de mesa","descricao":"Base de metal dourado.","categoria":"Luminárias","estado":"Bom","quantidade":1,"duvidas":""}\n```' }] }) });
  const r = rodar(S7, 'api', token, 'sugerirComIA', { codigo: global.codFoto, aplicar: false, semDados: true });
  const ch = amb.estado.iaChamadas[0], corpo = JSON.parse(ch.opts.payload);
  assert.strictEqual(ch.url, 'https://api.anthropic.com/v1/messages'); assert.strictEqual(ch.opts.headers['anthropic-version'], '2023-06-01'); assert.strictEqual(corpo.model, 'claude-haiku-5-5');
  assert.strictEqual(r.sugestao.nome, 'Luminária de mesa'); assert.strictEqual(r.aplicou, false);
});
t('item já publicado: a IA só sugere, não grava', () => {
  const antes = rodar(S7, 'api', token, 'carregar').dados.produtos.find(x => x.codigo === 'TF-972').nome;
  amb.estado.iaFetch = () => ({ codigo: 200, corpo: JSON.stringify({ content: [{ type: 'text', text: '{"nome":"Outro nome","descricao":"x","categoria":"Outros","estado":"Bom","quantidade":3}' }] }) });
  rodar(S7, 'api', token, 'sugerirComIA', { codigo: 'TF-972', aplicar: true, imagens: [JPG], semDados: true });
  assert.strictEqual(rodar(S7, 'api', token, 'carregar').dados.produtos.find(x => x.codigo === 'TF-972').nome, antes);
});
t('erros da IA viram mensagens claras', () => {
  amb.estado.iaFetch = () => ({ codigo: 401, corpo: JSON.stringify({ type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } }) });
  assert.throws(() => S7.api(token, 'sugerirComIA', { codigo: global.codFoto, imagens: [JPG] }), /chave da IA foi recusada/);
  amb.estado.iaFetch = () => ({ codigo: 429, corpo: '{}' });
  assert.throws(() => S7.api(token, 'sugerirComIA', { codigo: global.codFoto, imagens: [JPG] }), /pausa/);
  amb.estado.iaFetch = () => ({ codigo: 404, corpo: '{}' });
  assert.throws(() => S7.api(token, 'sugerirComIA', { codigo: global.codFoto, imagens: [JPG] }), /não está disponível/);
  amb.estado.iaFetch = () => ({ codigo: 200, corpo: JSON.stringify({ content: [{ type: 'text', text: 'não sei' }] }) });
  assert.throws(() => S7.api(token, 'sugerirComIA', { codigo: global.codFoto, imagens: [JPG] }), /fora do formato/);
});
t('testar a chave', () => {
  amb.estado.iaFetch = () => ({ codigo: 200, corpo: JSON.stringify({ content: [{ type: 'text', text: '{"ok": true}' }] }) });
  assert.ok(/Funcionando: Claude/.test(rodar(S7, 'api', token, 'testarIA', {}).msg));
  rodar(S7, 'api', token, 'salvarIA', { provedor: 'claude', apagarChave: true });
  assert.strictEqual(amb.estado.props.IA_CHAVE_CLAUDE, undefined);
  assert.strictEqual(rodar(S7, 'api', token, 'carregar').dados.ia.configurada, false);
});
console.log('\nVendidos no site, abas do site e parcela mínima');
const S8 = carregarServidor(codigo, amb, ['lerConfig_']);
const noSite = c => rodar(S8, 'getCatalogo').produtos.some(x => x.codigo === c);
t('vendidos: regra geral + exceção por item, sem uma apagar a outra', () => {
  rodar(S8, 'api', token, 'importarProdutos', { linhas: [{ codigo: 'TF-980', nome: 'Banco A', categoria: 'Bancos', qtd_inicial: 1, preco_anunciado: 50, publicar: 'sim' }, { codigo: 'TF-981', nome: 'Banco B', categoria: 'Bancos', qtd_inicial: 1, preco_anunciado: 60, publicar: 'sim' }] });
  rodar(S8, 'api', token, 'registrarVenda', { itens: [{ codigo: 'TF-980', quantidade: 1 }], status: 'Entregue', valor_total: 50 });
  rodar(S8, 'api', token, 'registrarVenda', { itens: [{ codigo: 'TF-981', quantidade: 1 }], status: 'Entregue', valor_total: 60 });
  assert.ok(noSite('TF-980') && noSite('TF-981'), 'padrão: vendidos aparecem');
  rodar(S8, 'api', token, 'salvarConfig', { config: { mostrar_vendidos: '' } });
  assert.ok(!noSite('TF-980') && !noSite('TF-981'), 'regra: esconder todos');
  salvarP({ codigo: 'TF-980', site_vendido: 'mostrar' });
  assert.ok(noSite('TF-980') && !noSite('TF-981'), 'exceção: este aparece');
  rodar(S8, 'api', token, 'salvarConfig', { config: { mostrar_vendidos: 'sim' } });
  salvarP({ codigo: 'TF-981', site_vendido: 'esconder' });
  assert.ok(noSite('TF-980') && !noSite('TF-981'), 'regra mostrar + exceção esconder');
  const d = rodar(S8, 'api', token, 'carregar').dados.produtos;
  assert.strictEqual(d.find(x => x.codigo === 'TF-981').site_vendido, 'esconder');
  rodar(S8, 'api', token, 'salvarSiteVendido', { codigos: ['TF-980', 'TF-981'], valor: '' });
  assert.ok(noSite('TF-980') && noSite('TF-981'), 'voltar todos para a regra');
  salvarP({ codigo: 'TF-981', site_vendido: 'qualquer coisa' });
  assert.strictEqual(rodar(S8, 'api', token, 'carregar').dados.produtos.find(x => x.codigo === 'TF-981').site_vendido, '');
});
t('item disponível sempre aparece, mesmo com exceção esconder', () => {
  salvarP({ codigo: 'TF-972', site_vendido: 'esconder' });
  assert.ok(noSite('TF-972'));
});
t('abas do site: nome, itens, só o que está publicado, sem nome repetido', () => {
  rodar(S8, 'api', token, 'salvarConfig', { config: { abas_site: JSON.stringify([{ id: 'natal', nome: '  Natal  ', itens: ['tf-972', 'TF-972', 'TF-981', 'TF-999'] }, { id: 'vazia', nome: 'Só escondidos', itens: ['TF-999'] }, { nome: '' }]) } });
  const c = rodar(S8, 'getCatalogo');
  assert.deepStrictEqual(c.abas, [{ id: 'natal', nome: 'Natal', itens: ['TF-972', 'TF-981'] }]);
  const salvo = JSON.parse(rodar(S8, 'api', token, 'carregar').dados.config.abas_site);
  assert.strictEqual(salvo.length, 2); assert.deepStrictEqual(salvo[0].itens, ['TF-972', 'TF-981', 'TF-999']);
  assert.throws(() => S8.api(token, 'salvarConfig', { config: { abas_site: JSON.stringify([{ nome: 'Natal' }, { nome: 'natal' }]) } }), /Já existe uma aba/);
});
t('aba Combos liga e desliga', () => {
  assert.strictEqual(rodar(S8, 'getCatalogo').abaCombos, rodar(S8, 'getCatalogo').combos.length > 0);
  rodar(S8, 'api', token, 'salvarConfig', { config: { aba_combos: '' } });
  assert.strictEqual(rodar(S8, 'getCatalogo').abaCombos, false);
  rodar(S8, 'api', token, 'salvarConfig', { config: { aba_combos: 'sim' } });
});
t('parcela mínima salva e aparece no site', () => {
  rodar(S8, 'api', token, 'salvarConfig', { config: { pagamento_modo: 'desconto_pix', desconto_pix: '0', taxas_cartao: JSON.stringify({ debito: 1.99, credito: { 1: 4.99, 2: 6, 3: 7 }, max_parcelas: 3, parcela_minima: '100' }) } });
  assert.strictEqual(JSON.parse(rodar(S8, 'api', token, 'carregar').dados.config.taxas_cartao).parcela_minima, 100);
  assert.strictEqual(rodar(S8, 'getCatalogo').config.pagamento, 'Pix, débito ou crédito em até 3x (parcela mínima de R$ 100,00)');
  assert.throws(() => S8.api(token, 'salvarConfig', { config: { taxas_cartao: JSON.stringify({ parcela_minima: -5 }) } }), /parcela mínima/);
});
console.log('\nChatGPT e o jeito fácil (resposta colada de qualquer IA)');
t('ChatGPT: formato da chamada e leitura da resposta', () => {
  rodar(S7, 'api', token, 'salvarIA', { provedor: 'openai', chave: 'sk-proj-TESTE_chave_openai_5678' });
  const r0 = rodar(S7, 'api', token, 'criarItemFoto', { dataUrl: JPG, nomeArquivo: 'cadeira.jpg', semDados: true });
  amb.estado.iaChamadas = [];
  amb.estado.iaFetch = () => ({ codigo: 200, corpo: JSON.stringify({ choices: [{ message: { content: '{"nome":"Cadeira de palha","descricao":"Assento de palhinha.","categoria":"Cadeiras","estado":"Bom","quantidade":2}' } }] }) });
  const r = rodar(S7, 'api', token, 'sugerirComIA', { codigo: r0.codigo, aplicar: true, imagens: [JPG], semDados: true });
  const ch = amb.estado.iaChamadas[0], corpo = JSON.parse(ch.opts.payload);
  assert.strictEqual(ch.url, 'https://api.openai.com/v1/chat/completions'); assert.strictEqual(ch.opts.headers.Authorization, 'Bearer sk-proj-TESTE_chave_openai_5678');
  assert.strictEqual(corpo.model, 'gpt-6-luna'); assert.strictEqual(corpo.messages[0].content[1].type, 'image_url'); assert.ok(/^data:image\/jpeg;base64,/.test(corpo.messages[0].content[1].image_url.url));
  assert.strictEqual(r.sugestao.nome, 'Cadeira de palha'); assert.strictEqual(r.aplicou, true);
  amb.estado.iaFetch = () => ({ codigo: 429, corpo: JSON.stringify({ error: { message: 'You exceeded your current quota, please check your plan and billing details.', type: 'insufficient_quota' } }) });
  assert.throws(() => S7.api(token, 'sugerirComIA', { codigo: r0.codigo, imagens: [JPG] }), /sem crédito/);
  assert.strictEqual(rodar(S7, 'api', token, 'carregar').dados.ia.provedor, 'openai');
});
t('jeito fácil: pedido pronto com os códigos e regras da loja', () => {
  const r = rodar(S7, 'api', token, 'promptManual', { codigos: ['tf-982', 'TF 983'], folhas: 1 });
  assert.ok(/TF-982, TF-983/.test(r.prompt)); assert.ok(/uma folha de fotos/.test(r.prompt)); assert.ok(/Louças e porcelanas/.test(r.prompt)); assert.ok(/"codigo": "TF-982"/.test(r.prompt));
});
t('jeito fácil: resposta colada preenche os itens em Revisão', () => {
  const a = rodar(S7, 'api', token, 'criarItemFoto', { dataUrl: JPG, nomeArquivo: 'a.jpg', semDados: true }).codigo;
  const b = rodar(S7, 'api', token, 'criarItemFoto', { dataUrl: JPG, nomeArquivo: 'b.jpg', semDados: true }).codigo;
  const c = rodar(S7, 'api', token, 'criarItemFoto', { dataUrl: JPG, nomeArquivo: 'c.jpg', semDados: true }).codigo;
  const texto = 'Claro! Aqui está:\n```json\n[\n {"codigo": "' + a.toLowerCase() + '", "nome": "Vaso de cerâmica azul", "descricao": "Vaso — pintado à mão.", "categoria": "Decoração", "estado": "Bom", "quantidade": 1},\n {"codigo": "' + b.replace('-', ' ') + '", "nome": "Jogo de pratos", "descricao": "Seis pratos rasos.", "categoria": "Utensílios", "estado": "Muito bom", "quantidade": 6},\n {"codigo": "TF-002", "nome": "não é pendente"}\n]\n```\nQualquer coisa me avise.';
  const r = rodar(S7, 'api', token, 'aplicarRespostaIA', { texto, codigos: [a, b, c] });
  assert.deepStrictEqual(r.aplicados, [a, b]); assert.deepStrictEqual(r.faltaram, [c]); assert.ok(r.ignorados.includes('TF-002'));
  const ps = r.dados.produtos;
  const pa = ps.find(x => x.codigo === a), pb = ps.find(x => x.codigo === b);
  assert.strictEqual(pa.nome, 'Vaso de cerâmica azul'); assert.ok(!/—/.test(pa.descricao)); assert.strictEqual(pb.qtd_inicial, 6); assert.strictEqual(pb.revisao, 'Pendente');
  assert.notStrictEqual(ps.find(x => x.codigo === 'TF-002').nome, 'não é pendente');
});
t('jeito fácil: texto sem resposta avisa o que fazer', () => {
  assert.throws(() => S7.api(token, 'aplicarRespostaIA', { texto: 'desculpe, não consigo ver as fotos' }), /Copie o bloco inteiro/);
  assert.throws(() => S7.api(token, 'aplicarRespostaIA', { texto: '[{"codigo":"XX-1","nome":"x"}]' }), /nenhum código dos itens em Revisão/);
});

console.log('\nEntrada de itens (Claude) e modo plataforma');
const SE = carregarServidor(codigo, amb, ['importarEntrada_', 'pastaEntrada_', 'entradaAutomatica', 'modoPlataforma_']);
const B = (txt, tipo, nome) => amb.Utilities.newBlob(txt, tipo, nome);
t('lojas não veem as ferramentas da plataforma; o modo é ligado por propriedade', () => {
  const d = rodar(SE, 'api', token, 'carregar', {}).dados;
  assert.strictEqual(d.plataforma, false); assert.ok(d.entrada && /^Entrada de itens - /.test(d.entrada.nome), 'pasta de entrada aparece para todas as lojas'); assert.deepStrictEqual(d.entrada.editores, []);
  assert.throws(() => SE.api(token, 'ligarEntradaAuto', {}), /menu da planilha/);
  amb.estado.props.MODO_PLATAFORMA = 'sim';
  const d2 = rodar(SE, 'api', token, 'carregar', {}).dados;
  assert.strictEqual(d2.plataforma, true); assert.ok(/^Entrada de itens - /.test(d2.entrada.nome), d2.entrada.nome);
  assert.ok(/drive\.google\.com\/drive\/folders\//.test(d2.entrada.url)); assert.strictEqual(d2.entrada.automatica, false);
});
t('cadastro feito pela gente: compartilha a pasta de entrada com o e-mail como editor', () => {
  assert.throws(() => SE.api(token, 'compartilharEntrada', { email: 'sem-arroba' }), /Confira o e-mail/);
  assert.throws(() => SE.api(token, 'compartilharEntrada', {}), /Confira o e-mail/);
  const r = rodar(SE, 'api', token, 'compartilharEntrada', { email: ' Cadastro@Exemplo.com ' });
  assert.ok(/cadastro@exemplo\.com/.test(r.msg)); assert.deepStrictEqual(r.dados.entrada.editores, ['cadastro@exemplo.com']);
  assert.strictEqual(SE.pastaEntrada_().getEditors().length, 1);
});
let entrada;
t('lote do Claude: fotos e JSON viram itens no site, com fotos públicas', () => {
  entrada = SE.pastaEntrada_();
  const f1 = entrada.createFile(B('foto1', 'image/jpeg', 'loja_01.jpg'));
  const f2 = entrada.createFile(B('foto2', 'image/jpeg', 'loja_02.jpg'));
  const f3 = entrada.createFile(B('foto3', 'image/jpeg', 'loja_03.jpg'));
  entrada.createFile(B(JSON.stringify({ itens: [
    { foto: 'loja_01.jpg', fotos_extras: ['loja_02.jpg'], nome: 'Bule de porcelana', descricao: 'Bule branco — com filete dourado.', categoria: 'decoração', estado: 'Bom', quantidade: 1, preco: 180, minimo: 150 },
    { foto: 'loja_03.jpg', nome: 'Pratos rasos', descricao: 'Seis pratos.', quantidade: 6, valores_por_peca: true },
    { foto: 'nao_existe.jpg', nome: 'Sem foto', preco: 50 },
    { nome: '', preco: 10 }
  ] }), 'application/json', 'itens_teste.json'));
  /* JSON recente com foto faltando espera */
  const r0 = rodar(SE, 'api', token, 'importarEntrada', {});
  assert.strictEqual(r0.entradaResultado.importados, 0); assert.strictEqual(r0.entradaResultado.esperando, true); assert.ok(/chegando/.test(r0.msg));
  Object.values(amb.estado.arquivos).filter(a => a.nome === 'itens_teste.json').forEach(a => { a.criado = new Date(Date.now() - 31 * 60 * 1000); });
  const r = rodar(SE, 'api', token, 'importarEntrada', {});
  assert.strictEqual(r.entradaResultado.importados, 3, JSON.stringify(r.entradaResultado));
  const ps = r.dados.produtos, novos = ps.filter(p => /^(Bule de porcelana|Pratos rasos|Sem foto)$/.test(p.nome));
  assert.strictEqual(novos.length, 3, JSON.stringify(novos.map(p => [p.codigo, p.nome])));
  const bule = novos.find(p => p.nome === 'Bule de porcelana'), pratos = novos.find(p => p.nome === 'Pratos rasos'), sem = novos.find(p => p.nome === 'Sem foto');
  assert.strictEqual(bule.publicar, true); assert.strictEqual(bule.revisao, 'OK'); assert.strictEqual(bule.preco_anunciado, 180); assert.strictEqual(bule.preco_minimo, 150);
  assert.ok(!/—/.test(bule.descricao)); assert.strictEqual(bule.foto, f1.getId()); assert.strictEqual(bule.fotos_extras, f2.getId());
  assert.ok(amb.estado.arquivos[f1.getId()].publico && amb.estado.arquivos[f2.getId()].publico, 'fotos públicas');
  assert.notStrictEqual(amb.estado.arquivos[f1.getId()].pai, entrada, 'foto saiu da Entrada');
  assert.strictEqual(pratos.preco_a_combinar, true); assert.strictEqual(pratos.qtd_inicial, 6); assert.strictEqual(pratos.publicar, true);
  assert.strictEqual(sem.publicar, false); assert.strictEqual(sem.revisao, 'Pendente'); assert.ok(/Falta a foto/.test(sem.motivo_revisao));
  assert.ok(r.entradaResultado.erros.some(e => /nao_existe\.jpg/.test(e))); assert.ok(r.entradaResultado.erros.some(e => /sem nome/.test(e)));
  const cods = novos.map(p => p.codigo); assert.strictEqual(new Set(cods).size, 3);
  const proc = Object.values(amb.estado.pastas).find(p => p.pai === entrada && p.nome === 'Processados');
  const nomesProc = Object.values(amb.estado.arquivos).filter(a => a.pai === proc).map(a => a.nome).sort();
  assert.deepStrictEqual(nomesProc, ['itens_teste.json', 'resultado_itens_teste.json']);
  const res = JSON.parse(Object.values(amb.estado.arquivos).find(a => a.nome === 'resultado_itens_teste.json').getBlob().getDataAsString());
  assert.strictEqual(res.cadastrados.length, 3); assert.strictEqual(res.cadastrados.filter(c => c.no_site).length, 2);
  assert.strictEqual(r.dados.entrada.ultima.itens, 3);
});
t('Entrada vazia não faz nada; abrir o painel busca sozinho; dois arquivos não repetem código', () => {
  const r = rodar(SE, 'api', token, 'importarEntrada', {}); assert.ok(/Nada novo/.test(r.msg));
  entrada.createFile(B('[{"nome":"Vaso A","preco":40}]', 'application/json', 'itens_a.json'));
  entrada.createFile(B('[{"nome":"Vaso B","preco":45}]', 'application/json', 'itens_b.json'));
  const d = rodar(SE, 'api', token, 'carregar', {}).dados;
  const a = d.produtos.find(p => p.nome === 'Vaso A'), b = d.produtos.find(p => p.nome === 'Vaso B');
  assert.ok(a && b); assert.notStrictEqual(a.codigo, b.codigo); assert.strictEqual(a.revisao, 'Pendente');
});
t('JSON quebrado vai para Processados com aviso, sem travar', () => {
  entrada.createFile(B('isso não é json', 'application/json', 'itens_ruim.json'));
  SE.entradaAutomatica();
  const res = JSON.parse(Object.values(amb.estado.arquivos).find(a => a.nome === 'resultado_itens_ruim.json').getBlob().getDataAsString());
  assert.ok(/formato esperado/.test(res.avisos[0]));
});
t('JSON que não pode ser movido não é lido duas vezes; foto de outra conta vira cópia', () => {
  const foto = entrada.createFile(B('fx', 'image/jpeg', 'outra_01.jpg')); foto.moveTo = () => { throw new Error('sem permissão'); }; foto.setTrashed = () => { throw new Error('sem permissão'); };
  const j = entrada.createFile(B('[{"foto":"outra_01.jpg","nome":"Relógio de parede","preco":300}]', 'application/json', 'itens_preso.json'));
  j.moveTo = () => { throw new Error('sem permissão'); }; j.setTrashed = () => { throw new Error('sem permissão'); };
  const r1 = rodar(SE, 'api', token, 'importarEntrada', {}); assert.strictEqual(r1.entradaResultado.importados, 1);
  const rel = r1.dados.produtos.find(p => p.nome === 'Relógio de parede');
  assert.notStrictEqual(rel.foto, foto.getId()); assert.ok(amb.estado.arquivos[rel.foto].publico); assert.strictEqual(rel.publicar, true);
  const r2 = rodar(SE, 'api', token, 'importarEntrada', {}); assert.strictEqual(r2.entradaResultado.importados, 0);
  assert.strictEqual(r2.dados.produtos.filter(p => p.nome === 'Relógio de parede').length, 1);
});
t('arquivo itens_....txt também é lido', () => {
  entrada.createFile(B('{"itens":[{"nome":"Espelho oval","preco":220}]}', 'text/plain', 'itens_txt.txt'));
  const r = rodar(SE, 'api', token, 'importarEntrada', {}); assert.strictEqual(r.entradaResultado.importados, 1);
});
t('JSON que virou documento Google ou veio com texto em volta também é lido', () => {
  entrada.createFile(B('{"itens":[{"nome":"Abajur de latão","preco":90}]}', 'application/vnd.google-apps.document', 'itens_doc.json'));
  entrada.createFile(B('Aqui está:\n```json\n[{"nome":"Fruteira de vidro","preco":35}]\n```', 'application/json', 'itens_cerca.json'));
  const r = rodar(SE, 'api', token, 'importarEntrada', {}); assert.strictEqual(r.entradaResultado.importados, 2, JSON.stringify(r.entradaResultado));
  assert.ok(r.dados.produtos.some(p => p.nome === 'Abajur de latão') && r.dados.produtos.some(p => p.nome === 'Fruteira de vidro'));
});
t('busca automática liga um gatilho de 15 minutos, sem duplicar', () => {
  rodar(SE, 'api', token, 'ligarEntradaAuto', {}); const r = rodar(SE, 'api', token, 'ligarEntradaAuto', {});
  const g = amb.estado.gatilhos.filter(x => x.fn === 'entradaAutomatica'); assert.strictEqual(g.length, 1); assert.strictEqual(g[0].minutos, 15);
  assert.strictEqual(r.dados.entrada.automatica, true);
  delete amb.estado.props.MODO_PLATAFORMA;
});
console.log('\nCompartilhar item e combo');
t('link ?p= e ?combo= chegam ao site para abrir o item ou o combo', () => {
  amb.estado.arquivosProjeto = Object.assign({}, amb.estado.arquivosProjeto, { Catalogo: fs.readFileSync(path.join(RAIZ, 'sistema', 'Catalogo.html'), 'utf8') });
  const cmb = rodar(S, 'getCatalogo').combos[0]; assert.ok(cmb && cmb.id, 'combo publicado');
  const h1 = S.doGet({ parameter: { combo: cmb.id } }).getContent();
  assert.ok(h1.indexOf('var COMBO_INICIAL = "' + cmb.id + '";') > 0, 'combo inicial no site');
  assert.ok(h1.indexOf('var PRODUTO_INICIAL = "";') > 0);
  const h2 = S.doGet({ parameter: { p: 'tf-001' } }).getContent();
  assert.ok(h2.indexOf('var PRODUTO_INICIAL = "TF-001";') > 0 && h2.indexOf('var COMBO_INICIAL = "";') > 0);
  const h3 = S.doGet({ parameter: { combo: '</script><b>' } }).getContent();
  assert.ok(h3.indexOf('</script><b>') < 0, 'valor do link não quebra a página');
});
console.log('\n' + ok + ' ok, ' + falhas + ' falhas');
process.exit(falhas ? 1 : 0);
