const fs = require('fs');
const path = require('path');
const RAIZ = path.join(__dirname, '..');
const assert = require('assert');
const { criarAmbienteGAS, carregarServidor } = require('./gas_mock.js');
const codigo = fs.readFileSync(path.join(RAIZ, 'sistema', 'Codigo.gs'), 'utf8');
const INTERNAS = ['configurar_', 'definirSenha_', 'ratear_', 'num_', 'montarCatalogo_', 'carregarBase_', 'dadosAdmin_', 'normalizarWhats_', 'catalogoPublico_', 'moeda_', 'hashSenha_'];

let falhas = 0, ok = 0;
function t(nome, fn) {
  try { fn(); ok++; console.log('  ok  ' + nome); }
  catch (e) { falhas++; console.log('  FALHOU  ' + nome + '\n        ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join('\n        ') : e)); }
}
function semDatas(o, caminho) {
  if (o instanceof Date) throw new Error('Date encontrado em ' + caminho);
  if (Array.isArray(o)) o.forEach((x, i) => semDatas(x, caminho + '[' + i + ']'));
  else if (o && typeof o === 'object') Object.keys(o).forEach(k => semDatas(o[k], caminho + '.' + k));
}
// simula o transporte do google.script.run (sem Date, JSON)
function rodar(S, fn, ...args) {
  const r = S[fn](...JSON.parse(JSON.stringify(args)));
  semDatas(r, fn);
  return JSON.parse(JSON.stringify(r));
}
function lerCsv(caminho) {
  const txt = fs.readFileSync(caminho, 'utf8').replace(/^﻿/, '');
  const linhas = [];
  let campo = '', linha = [], aspas = false;
  for (let i = 0; i < txt.length; i++) {
    const c = txt[i];
    if (aspas) { if (c === '"' && txt[i + 1] === '"') { campo += '"'; i++; } else if (c === '"') aspas = false; else campo += c; }
    else if (c === '"') aspas = true;
    else if (c === ';') { linha.push(campo); campo = ''; }
    else if (c === '\n') { linha.push(campo.replace(/\r$/, '')); linhas.push(linha); linha = []; campo = ''; }
    else campo += c;
  }
  if (campo || linha.length) { linha.push(campo); linhas.push(linha); }
  const cab = linhas.shift();
  return linhas.filter(l => l.some(Boolean)).map(l => { const o = {}; cab.forEach((c, i) => { if (l[i] !== '' && l[i] !== undefined) o[c] = l[i]; }); return o; });
}

const amb = criarAmbienteGAS();
const S = carregarServidor(codigo, amb, INTERNAS);
const ss = amb.SpreadsheetApp.getActiveSpreadsheet();

console.log('\nFunções puras');
t('ratear_ fecha centavos e é proporcional', () => {
  const l = [{ quantidade: 1, preco_anunciado_un: 100 }, { quantidade: 2, preco_anunciado_un: 50 }, { quantidade: 1, preco_anunciado_un: 33.33 }];
  const r = S.ratear_(l, 199.99);
  assert.strictEqual(Math.round(r.reduce((a, b) => a + b, 0) * 100), 19999);
  assert.ok(Math.abs(r[0] - r[1]) < 0.02, 'linhas com mesmo peso recebem o mesmo valor');
  const r2 = S.ratear_([{ quantidade: 3, preco_anunciado_un: 0 }, { quantidade: 1, preco_anunciado_un: 0 }], 100);
  assert.deepStrictEqual(r2, [75, 25]);
});
t('num_ entende formatos brasileiros', () => {
  assert.strictEqual(S.num_('R$ 1.234,56'), 1234.56);
  assert.strictEqual(S.num_('1.500'), 1500);
  assert.strictEqual(S.num_('12.5'), 12.5);
  assert.strictEqual(S.num_(''), 0);
  assert.strictEqual(S.num_('abc'), 0);
});
t('normalizarWhats_ adiciona 55', () => {
  assert.strictEqual(S.normalizarWhats_('(48) 99999-1234'), '5548999991234');
  assert.strictEqual(S.normalizarWhats_('+55 48 99999-1234'), '5548999991234');
});
t('moeda_ formata em reais', () => { assert.strictEqual(S.moeda_(1234.5), '1.234,50'); assert.strictEqual(S.moeda_(0.1 + 0.2), '0,30'); });

console.log('\nConfiguração e acesso');
t('menus não rodam fora da planilha', () => {
  assert.throws(() => S.menuConfigurar(), /getUi/);
  assert.throws(() => S.menuDefinirSenha(), /getUi/);
  assert.throws(() => S.onOpen(), /getUi/);
});
t('login antes da senha avisa como configurar', () => { assert.throws(() => S.login('Jo', 'x'), /Definir senha/); });
S.configurar_(ss);
S.definirSenha_('cafe-especial-2026');
t('configurar_ cria abas e pastas', () => {
  ['Produtos', 'Vendas', 'ItensVenda', 'Combos', 'Config', 'Log'].forEach(n => assert.ok(ss.getSheetByName(n), n));
  assert.ok(!ss.getSheetByName('Página1'), 'aba padrão removida');
  assert.ok(amb.estado.props.PASTA_FOTOS && amb.estado.props.PASTA_BACKUPS);
  S.configurar_(ss);
  assert.strictEqual(ss.getSheetByName('Config').getLastRow(), 1 + 29, 'rodar de novo não duplica config');
});
let token;
t('senha errada é recusada', () => { assert.throws(() => S.login('Jo', 'errada'), /incorreta/); });
t('senha certa gera token', () => { const r = rodar(S, 'login', 'Joaquin', 'cafe-especial-2026'); token = r.token; assert.ok(token && r.usuario === 'Joaquin'); });
t('token adulterado é recusado', () => {
  assert.throws(() => S.api(token + 'x', 'carregar'), /SESSAO_EXPIRADA/);
  assert.throws(() => S.api('', 'carregar'), /SESSAO_EXPIRADA/);
  const [p, s] = token.split('.');
  const falso = Buffer.from(JSON.stringify({ n: 'Hacker', e: Date.now() + 1e9 })).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  assert.throws(() => S.api(falso + '.' + s, 'carregar'), /SESSAO_EXPIRADA/);
});
t('carregar devolve dados sem Date', () => { const r = rodar(S, 'api', token, 'carregar'); assert.strictEqual(r.dados.usuario, 'Joaquin'); assert.strictEqual(r.dados.produtos.length, 0); });

console.log('\nImportação do inventário preliminar');
const linhasCsv = lerCsv(path.join(__dirname, 'dados', 'inventario_exemplo.csv'));
let D;
t('importa os 87 itens do CSV', () => {
  const r = rodar(S, 'api', token, 'importarProdutos', { linhas: linhasCsv });
  D = r.dados;
  assert.strictEqual(D.produtos.length, 87);
  assert.strictEqual(D.produtos.filter(p => p.revisao === 'Pendente').length, 22);
  assert.ok(r.erros.length >= 80 && /Fotos dos produtos/.test(r.erros[0]), 'avisa que as fotos ainda não estão no Drive');
  const p10 = D.produtos.find(p => p.codigo === 'TF-010');
  assert.strictEqual(p10.qtd_inicial, 4);
  assert.strictEqual(p10.qtd_disponivel, 4);
});
t('reimportar o mesmo CSV atualiza em vez de duplicar', () => {
  const r = rodar(S, 'api', token, 'importarProdutos', { linhas: linhasCsv.slice(0, 5) });
  assert.strictEqual(r.dados.produtos.length, 87);
});
t('catálogo vazio enquanto não houver preço', () => {
  const c = rodar(S, 'getCatalogo');
  assert.strictEqual(c.produtos.length, 0);
  assert.strictEqual(c.emPreparacao, true, 'avisa que está em preparação, não esgotado');
});

console.log('\nPreços e catálogo');
function preco(cod, ideal, minimo, anunciado, extra) {
  return rodar(S, 'api', token, 'salvarProduto', { produto: Object.assign({ codigo: cod, preco_ideal: ideal, preco_minimo: minimo, preco_anunciado: anunciado }, extra || {}) });
}
t('salvar preços parciais', () => {
  preco('TF-001', 600, 450, 550, { estado: 'Bom' });
  preco('TF-010', 200, 150, 180, { revisao: 'OK', motivo_revisao: '' });
  preco('TF-002', 900, 700, 850);
  preco('TF-055', 3000, 2400, 2800);
  const r = preco('TF-070', 300, 200, 250); // pendente
  D = r.dados;
  const p = D.produtos.find(x => x.codigo === 'TF-001');
  assert.strictEqual(p.preco_anunciado, 550);
  assert.strictEqual(p.estado, 'Bom');
  assert.strictEqual(p.nome, 'Mesa quadrada de madeira escura', 'edição parcial não apaga outros campos');
});
t('catálogo mostra só itens com preço, publicados e revisados', () => {
  amb.estado.cache = {};
  const c = rodar(S, 'getCatalogo');
  assert.deepStrictEqual(c.produtos.map(p => p.codigo).sort(), ['TF-001', 'TF-002', 'TF-010', 'TF-055']);
  const txt = JSON.stringify(c);
  ['preco_minimo', 'preco_ideal', 'observacoes', 'comprador', 'motivo_revisao', 'valor_recebido', '450', '700'].forEach(proibido => assert.ok(!txt.includes(proibido), 'vazou ' + proibido));
});
t('cache do catálogo é limpo após alteração', () => {
  rodar(S, 'getCatalogo');
  assert.ok(amb.estado.cache.catalogo_v1);
  preco('TF-002', 900, 700, 820);
  assert.ok(!amb.estado.cache.catalogo_v1);
  assert.strictEqual(rodar(S, 'getCatalogo').produtos.find(p => p.codigo === 'TF-002').preco, 820);
});
t('despublicar tira do catálogo', () => {
  rodar(S, 'api', token, 'salvarProduto', { produto: { codigo: 'TF-055', publicar: false } });
  assert.ok(!rodar(S, 'getCatalogo').produtos.some(p => p.codigo === 'TF-055'));
  rodar(S, 'api', token, 'salvarProduto', { produto: { codigo: 'TF-055', publicar: true } });
});

console.log('\nReservas, vendas e estoque');
let vReserva, vVenda, vCombo;
t('reserva 2 de 4 cadeiras', () => {
  const r = rodar(S, 'api', token, 'registrarVenda', { itens: [{ codigo: 'TF-010', quantidade: 2 }], status: 'Reservado', comprador: 'Ana', contato: '48 99999-0000', valor_recebido: 50 });
  vReserva = r.vendaId;
  const p = r.dados.produtos.find(x => x.codigo === 'TF-010');
  assert.strictEqual(p.qtd_reservada, 2); assert.strictEqual(p.qtd_disponivel, 2);
  const v = r.dados.vendas.find(x => x.id === vReserva);
  assert.strictEqual(v.valor_total, 360); assert.strictEqual(v.pagamento, 'Parcial'); assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(v.reservado_ate));
  assert.strictEqual(rodar(S, 'getCatalogo').produtos.find(x => x.codigo === 'TF-010').disponivel, 2);
});
t('não deixa reservar mais do que o disponível', () => {
  assert.throws(() => S.api(token, 'registrarVenda', { itens: [{ codigo: 'TF-010', quantidade: 3 }], status: 'Reservado' }), /Estoque insuficiente/);
});
t('venda abaixo do mínimo pede confirmação', () => {
  const r = rodar(S, 'api', token, 'registrarVenda', { itens: [{ codigo: 'TF-001', quantidade: 1 }], status: 'Vendido', valor_total: 400, comprador: 'Bia' });
  assert.strictEqual(r.ok, false); assert.ok(/abaixo/.test(r.confirmar));
  assert.strictEqual(rodar(S, 'api', token, 'carregar').dados.vendas.length, 1, 'nada gravado sem confirmação');
  const r2 = rodar(S, 'api', token, 'registrarVenda', { itens: [{ codigo: 'TF-001', quantidade: 1 }], status: 'Vendido', valor_total: 400, comprador: 'Bia', confirmarAbaixoMinimo: true });
  vVenda = r2.vendaId;
  const p = r2.dados.produtos.find(x => x.codigo === 'TF-001');
  assert.strictEqual(p.qtd_vendida, 1); assert.strictEqual(p.qtd_disponivel, 0); assert.strictEqual(p.status, 'Vendido');
  const v = r2.dados.vendas.find(x => x.id === vVenda);
  assert.strictEqual(v.retirada, 'Aguardando retirada'); assert.strictEqual(v.pagamento, 'Pendente');
  const noSite = rodar(S, 'getCatalogo').produtos.find(x => x.codigo === 'TF-001');
  assert.ok(noSite, 'vendido continua no catálogo'); assert.strictEqual(noSite.situacao, 'vendido'); assert.strictEqual(noSite.disponivel, 0);
  assert.ok(!('comprador' in noSite) && !('preco_minimo' in noSite), 'sem dados internos');
});
t('combo rateia o valor e desconta todas as unidades', () => {
  const r = rodar(S, 'api', token, 'registrarVenda', { tipo: 'Combo', combo_nome: 'Aparador + 2 cadeiras', itens: [{ codigo: 'TF-002', quantidade: 1 }, { codigo: 'TF-010', quantidade: 2 }], status: 'Vendido', valor_total: 1100, valor_recebido: 1100, comprador: 'Caio' });
  vCombo = r.vendaId;
  const v = r.dados.vendas.find(x => x.id === vCombo);
  assert.strictEqual(v.tipo, 'Combo'); assert.strictEqual(v.pagamento, 'Pago');
  const soma = v.itens.reduce((s, l) => s + l.valor_linha, 0);
  assert.strictEqual(Math.round(soma * 100), 110000);
  const aparador = v.itens.find(l => l.codigo === 'TF-002'), cadeiras = v.itens.find(l => l.codigo === 'TF-010');
  assert.ok(Math.abs(aparador.valor_linha / cadeiras.valor_linha - 820 / 360) < 0.01, 'proporcional ao anunciado');
  const p10 = r.dados.produtos.find(x => x.codigo === 'TF-010');
  assert.strictEqual(p10.qtd_disponivel, 0); assert.strictEqual(p10.qtd_vendida, 2); assert.strictEqual(p10.qtd_reservada, 2);
});
t('cancelar reserva devolve o estoque', () => {
  const r = rodar(S, 'api', token, 'cancelarVenda', { id: vReserva, motivo: 'Desistiu' });
  const p = r.dados.produtos.find(x => x.codigo === 'TF-010');
  assert.strictEqual(p.qtd_reservada, 0); assert.strictEqual(p.qtd_disponivel, 2);
  assert.strictEqual(r.dados.vendas.find(x => x.id === vReserva).motivo_cancelamento, 'Desistiu');
});
t('reativar venda cancelada checa estoque de novo', () => {
  rodar(S, 'api', token, 'registrarVenda', { itens: [{ codigo: 'TF-010', quantidade: 2 }], status: 'Vendido', comprador: 'Duda' });
  assert.throws(() => S.api(token, 'atualizarVenda', { id: vReserva, status: 'Reservado' }), /Estoque insuficiente/);
});
t('corrigir quantidade e valor da venda individual', () => {
  const r0 = rodar(S, 'api', token, 'atualizarVenda', { id: vVenda, valor_total: 500, valor_recebido: 500, status: 'Entregue' });
  const v = r0.dados.vendas.find(x => x.id === vVenda);
  assert.strictEqual(v.valor_total, 500); assert.strictEqual(v.itens[0].valor_linha, 500);
  assert.strictEqual(v.pagamento, 'Pago'); assert.strictEqual(v.retirada, 'Retirado'); assert.ok(v.data_entrega && v.data_venda);
  assert.throws(() => S.api(token, 'atualizarVenda', { id: vVenda, quantidade: 2 }), /Estoque insuficiente/);
});
t('voltar de Vendido para Reservado limpa data de venda', () => {
  const r = rodar(S, 'api', token, 'atualizarVenda', { id: vCombo, status: 'Reservado' });
  const v = r.dados.vendas.find(x => x.id === vCombo);
  assert.strictEqual(v.data_venda, ''); assert.ok(v.reservado_ate);
  rodar(S, 'api', token, 'atualizarVenda', { id: vCombo, status: 'Vendido' });
});
t('não deixa reduzir quantidade abaixo do vendido', () => {
  assert.throws(() => S.api(token, 'salvarProduto', { produto: { codigo: 'TF-010', qtd_inicial: 3 } }), /não pode ficar abaixo/);
});
t('não exclui produto com venda ativa', () => {
  assert.throws(() => S.api(token, 'excluirProduto', { codigo: 'TF-010' }), /ativas/);
});

console.log('\nRevisão e cadastro');
t('cadastro manual gera próximo código', () => {
  const r = rodar(S, 'api', token, 'salvarProduto', { produto: { nome: 'Espelho redondo', categoria: 'Espelhos', qtd_inicial: 1, preco_anunciado: 120 } });
  assert.strictEqual(r.codigo, 'TF-088');
});
t('marcar duplicata remove o item e guarda a foto como extra', () => {
  rodar(S, 'api', token, 'salvarProduto', { produto: { codigo: 'TF-087', foto: 'fotoA' } });
  rodar(S, 'api', token, 'salvarProduto', { produto: { codigo: 'TF-086', foto: 'fotoB' } });
  const r = rodar(S, 'api', token, 'mesclarProdutos', { origem: 'TF-087', destino: 'TF-086', somar: false });
  assert.ok(!r.dados.produtos.some(p => p.codigo === 'TF-087'));
  const d = r.dados.produtos.find(p => p.codigo === 'TF-086');
  assert.strictEqual(d.qtd_inicial, 1); assert.strictEqual(d.fotos_extras, 'fotoA');
});
t('agrupar soma quantidades', () => {
  const r = rodar(S, 'api', token, 'mesclarProdutos', { origem: 'TF-085', destino: 'TF-084', somar: true });
  assert.strictEqual(r.dados.produtos.find(p => p.codigo === 'TF-084').qtd_inicial, 2);
});
t('confirmar item pendente libera para o catálogo', () => {
  rodar(S, 'api', token, 'salvarProduto', { produto: { codigo: 'TF-070', revisao: 'OK', motivo_revisao: '' } });
  assert.ok(rodar(S, 'getCatalogo').produtos.some(p => p.codigo === 'TF-070'));
});
t('foto enviada vira foto principal e pública', () => {
  const png = 'data:image/jpeg;base64,' + Buffer.from('jpegfalso').toString('base64');
  const r = rodar(S, 'api', token, 'salvarFoto', { codigo: 'TF-055', dataUrl: png, modo: 'auto' });
  const p = r.dados.produtos.find(x => x.codigo === 'TF-055');
  assert.strictEqual(p.foto, r.fotoId);
  assert.ok(amb.estado.arquivos[r.fotoId].publico);
  const r2 = rodar(S, 'api', token, 'salvarFoto', { codigo: 'TF-055', dataUrl: png, modo: 'auto' });
  assert.strictEqual(r2.dados.produtos.find(x => x.codigo === 'TF-055').fotos_extras, r2.fotoId, 'segunda foto vira extra');
  const b = rodar(S, 'api', token, 'fotoBase64', { ref: r.fotoId });
  assert.ok(b.dataUrl.startsWith('data:image/jpeg;base64,'));
});
t('importar com foto_arquivo acha a foto na pasta do Drive', () => {
  const pasta = amb.DriveApp.getFolderById(amb.estado.props.PASTA_FOTOS);
  const f = pasta.createFile(amb.Utilities.newBlob('x', 'image/jpeg', 'TF-003.jpg'));
  const r = rodar(S, 'api', token, 'importarProdutos', { linhas: [{ codigo: 'TF-003', foto_arquivo: 'TF-003.jpg' }] });
  assert.strictEqual(r.dados.produtos.find(p => p.codigo === 'TF-003').foto, f.getId());
  assert.ok(f.publico);
});

console.log('\nCombos e configurações');
t('combo público aparece só com estoque suficiente', () => {
  preco('TF-005', 300, 200, 280); preco('TF-006', 300, 200, 260);
  const r = rodar(S, 'api', token, 'salvarCombo', { combo: { nome: 'Dupla de mesas', itens: [{ codigo: 'TF-005', quantidade: 1 }, { codigo: 'TF-006', quantidade: 1 }], preco_final: 480, publico: true } });
  assert.ok(r.comboId);
  let c = rodar(S, 'getCatalogo');
  assert.strictEqual(c.combos.length, 1); assert.strictEqual(c.combos[0].precoSeparado, 540); assert.strictEqual(c.combos[0].preco, 480);
  rodar(S, 'api', token, 'registrarVenda', { itens: [{ codigo: 'TF-005', quantidade: 1 }], status: 'Reservado' });
  c = rodar(S, 'getCatalogo');
  assert.strictEqual(c.combos.length, 0, 'some quando falta item');
});
t('salvar configurações normaliza WhatsApp e Instagram', () => {
  const r = rodar(S, 'api', token, 'salvarConfig', { config: { whatsapp: '(48) 99123-4567', instagram: '@typicafloripa', prefixo_codigo: 'tf' } });
  assert.strictEqual(r.dados.config.whatsapp, '5548991234567');
  assert.strictEqual(r.dados.config.instagram, 'typicafloripa');
  assert.strictEqual(rodar(S, 'getCatalogo').config.whatsapp, '5548991234567');
});
t('trocar a senha derruba sessões antigas', () => {
  S.definirSenha_('outra-senha-forte');
  assert.throws(() => S.api(token, 'carregar'), /SESSAO_EXPIRADA/);
  token = rodar(S, 'login', 'Joaquin', 'outra-senha-forte').token;
  assert.ok(rodar(S, 'api', token, 'carregar').dados);
});
t('backup cria arquivo na pasta Backups', () => {
  const r = rodar(S, 'api', token, 'backup');
  assert.ok(/drive.google.com/.test(r.url));
});
t('ação desconhecida é recusada', () => { assert.throws(() => S.api(token, 'apagarTudo', {}), /desconhecida/); });
t('Log registra quem fez cada operação', () => {
  const log = ss.getSheetByName('Log').dados;
  assert.ok(log.length > 20); assert.ok(log.some(l => l[1] === 'Joaquin' && /venda_/.test(l[2])));
});
t('texto começando com = não vira fórmula', () => {
  rodar(S, 'api', token, 'salvarProduto', { produto: { codigo: 'TF-004', observacoes: '=IMPORTXML("x")' } });
  const sh = ss.getSheetByName('Produtos');
  const cab = sh.dados[0];
  const linha = sh.dados.find(l => l[0] === 'TF-004');
  assert.strictEqual(linha[cab.indexOf('observacoes')], '=IMPORTXML("x")');
});

console.log('\nLoja nova (modelo limpo)');
{
  const amb2 = criarAmbienteGAS();
  const S2 = carregarServidor(codigo, amb2, INTERNAS);
  S2.configurar_(amb2.SpreadsheetApp.getActiveSpreadsheet());
  S2.definirSenha_('senha-nova-123');
  const tk = S2.login('Jo', 'senha-nova-123').token;
  t('loja nova começa vazia, sem nada da Typica', () => {
    const d = rodar(S2, 'api', tk, 'carregar').dados;
    assert.strictEqual(d.produtos.length, 0); assert.strictEqual(d.config.nome_loja, ''); assert.strictEqual(d.config.local_retirada, '');
    assert.ok(!/typica|juvêncio|liquidação/i.test(JSON.stringify(d.config)), 'sem textos da Typica');
    assert.ok(/page=admin/.test(d.urlAdmin));
  });
  t('primeiro código usa as iniciais do nome da loja', () => {
    rodar(S2, 'api', tk, 'salvarConfig', { config: { nome_loja: 'Antiquário da Aurora' } });
    const r = rodar(S2, 'api', tk, 'salvarProduto', { produto: { nome: 'Cadeira', qtd_inicial: 1, preco_anunciado: 50 } });
    assert.strictEqual(r.codigo, 'AA-001');
    rodar(S2, 'api', tk, 'excluirProduto', { codigo: 'AA-001' });
  });
  t('catálogo traz o link da equipe e nada interno', () => {
    const c = rodar(S2, 'getCatalogo');
    assert.ok(/\?page=admin$/.test(c.config.admin));
    assert.strictEqual(c.produtos.length, 0); assert.strictEqual(c.emPreparacao, true);
  });
}

fs.writeFileSync(path.join(require('os').tmpdir(), 'estado_final.json'), JSON.stringify(rodar(S, 'api', token, 'carregar').dados));
console.log(`\n${ok} testes ok, ${falhas} falhas`);
process.exit(falhas ? 1 : 0);
