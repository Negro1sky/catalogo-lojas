/* Instalador ("casca"): baixa o sistema do GitHub, guarda no Drive da loja, atualiza e volta versão. */
const fs = require('fs');
const path = require('path');
const RAIZ = path.join(__dirname, '..');
const vm = require('vm');
const assert = require('assert');
const { criarAmbienteGAS } = require('./gas_mock.js');
const R = RAIZ + '/';
const casca = fs.readFileSync(R + 'casca/Codigo.gs', 'utf8');
const cod = fs.readFileSync(R + 'sistema/Codigo.gs', 'utf8');
const adm = fs.readFileSync(R + 'sistema/Admin.html', 'utf8');
const cat = fs.readFileSync(R + 'sistema/Catalogo.html', 'utf8');
const FONTE = 'https://raw.githubusercontent.com/Negro1sky/catalogo-lojas/';
const VERSAO = /var APP_REVISAO = '([^']+)'/.exec(cod)[1];
let falhas = 0, ok = 0;
function t(nome, fn) { try { fn(); ok++; console.log('  ok  ' + nome); } catch (e) { falhas++; console.log('  FALHOU  ' + nome + '\n        ' + (e && e.stack ? e.stack.split('\n').slice(0, 4).join('\n        ') : e)); } }

const amb = criarAmbienteGAS();
const E = amb.estado;
function publicar(versao, codigo, notas, extra) {
  E.github = E.github || {};
  const ref = 'v' + versao;
  E.github[FONTE + ref + '/sistema/Codigo.gs'] = codigo;
  E.github[FONTE + ref + '/sistema/Admin.html'] = adm;
  E.github[FONTE + ref + '/sistema/Catalogo.html'] = cat;
  const atual = E.lista || { atual: versao, versoes: [] };
  atual.versoes.push(Object.assign({ versao, ref, notas, data: '2026-12-08' }, extra || {}));
  atual.atual = versao; E.lista = atual;
  E.github[FONTE + 'main/versoes.json'] = JSON.stringify(atual);
}
/* Cada execução do Apps Script começa do zero: casca carregada de novo, tudo global. */
function execucao() {
  const g = { console, Buffer };
  ['Utilities', 'SpreadsheetApp', 'DriveApp', 'PropertiesService', 'CacheService', 'LockService', 'ScriptApp', 'UrlFetchApp', 'MimeType', 'HtmlService', 'Session'].forEach(n => { g[n] = amb[n]; });
  const ctx = vm.createContext(g);
  vm.runInContext(casca, ctx, { filename: 'Codigo.gs' });
  return ctx;
}
const js = x => JSON.parse(JSON.stringify(x));

console.log('\nInstalador');
publicar(VERSAO, cod, 'Primeira versão com instalador.');
E.contextoUi = true;
let C = execucao(), token;
t('casca não traz o sistema: só baixa quando precisa', () => {
  assert.ok(casca.length < 20000, 'casca pequena: ' + casca.length);
  assert.strictEqual(E.props.SISTEMA_ATUAL, undefined);
});
t('menu Configurar baixa a versão mais nova, guarda no Drive e configura a planilha', () => {
  E.respostaPrompt = 'Antiquário Aurora';
  C.menuConfigurar();
  const cfg = amb.SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Config').getDataRange().getValues();
  const val = k => (cfg.find(r => r[0] === k) || [])[1];
  assert.strictEqual(val('nome_loja'), 'Antiquário Aurora'); assert.strictEqual(val('prefixo_codigo'), 'AA');
  const at = JSON.parse(E.props.SISTEMA_ATUAL);
  assert.strictEqual(at.versao, VERSAO); assert.strictEqual(at.origem, 'primeira vez');
  const pasta = Object.values(E.pastas).find(p => p.nome === 'Sistema (não mexer)');
  assert.ok(pasta && pasta.pai && pasta.pai.nome === 'Catálogo - arquivos do sistema');
  const nomes = Object.values(E.arquivos).filter(a => a.pai === pasta).map(a => a.nome).sort();
  assert.deepStrictEqual(nomes, ['v' + VERSAO + ' - Admin.html.txt', 'v' + VERSAO + ' - Catalogo.html.txt', 'v' + VERSAO + ' - Codigo.gs.txt']);
  assert.strictEqual(E.props.SPREADSHEET_ID, amb.SpreadsheetApp.getActiveSpreadsheet().getId());
  assert.ok(amb.SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Produtos'), 'abas criadas');
  assert.strictEqual(E.props.PASTA_RAIZ, pasta.pai.id, 'sistema usa a mesma pasta raiz');
});
t('senha, login e painel funcionam pela casca', () => {
  E.respostaPrompt = 'senha-da-loja-1';
  C = execucao(); C.menuDefinirSenha();
  C = execucao(); token = js(C.login('Loja', 'senha-da-loja-1')).token; assert.ok(token);
  const d = js(C.api(token, 'carregar', {})).dados;
  assert.strictEqual(d.versao, VERSAO); assert.strictEqual(d.sistema.modo, 'casca'); assert.strictEqual(d.sistema.instalada, VERSAO);
  assert.ok(d.planilhaNome);
});
t('site e painel saem do Drive da loja (não dos arquivos do projeto)', () => {
  C = execucao();
  const site = C.doGet({ parameter: {} });
  assert.ok(/var DADOS_INICIAIS = \{/.test(site.getContent()), 'catálogo montado com dados');
  const painel = C.doGet({ parameter: { page: 'admin' } });
  assert.ok(painel.getContent().indexOf('VERSAO_PAINEL') > 0); assert.ok(/Painel · v/.test(painel.titulo));
});
t('próximas execuções usam o cache, sem internet', () => {
  const antes = E.githubChamadas;
  C = execucao(); C.api(token, 'carregar', {}); C.doGet({ parameter: {} });
  assert.strictEqual(E.githubChamadas, antes);
});
t('sem cache e sem GitHub, carrega do Drive da loja', () => {
  Object.keys(E.cache).filter(k => /^sis:/.test(k)).forEach(k => delete E.cache[k]);
  const gh = E.github; E.github = {};
  C = execucao(); const d = js(C.api(token, 'carregar', {})).dados; assert.strictEqual(d.versao, VERSAO);
  assert.ok(Object.keys(E.cache).some(k => /^sis:.*:codigo:n$/.test(k)), 'voltou para o cache');
  E.github = gh;
});
const NOVA = VERSAO.replace(/\d+$/, n => String(+n + 1));
const codNovo = cod.replace("var APP_REVISAO = '" + VERSAO + "'", "var APP_REVISAO = '" + NOVA + "'").replace("var APP_VERSAO = '" + VERSAO + "'", "var APP_VERSAO = '" + NOVA + "'");
t('painel vê que tem versão nova, com as novidades', () => {
  publicar(NOVA, codNovo, 'Cartão de vendidos mais claro.');
  C = execucao(); const s = js(C.api(token, 'sistemaVersao', {})).sistema;
  assert.strictEqual(s.instalada, VERSAO); assert.strictEqual(s.disponivel, NOVA);
  assert.deepStrictEqual(s.novidades.map(v => v.versao), [NOVA]); assert.ok(/vendidos/.test(s.novidades[0].notas));
});
t('atualizar pelo painel troca o sistema na hora, sem mexer nos dados', () => {
  const antes = js(execucao().api(token, 'carregar', {})).dados.produtos.length;
  C = execucao(); const r = js(C.api(token, 'atualizarSistema', {}));
  assert.ok(/instalada/.test(r.msg)); assert.strictEqual(r.sistema.atualizado, NOVA);
  C = execucao(); const d = js(C.api(token, 'carregar', {})).dados;
  assert.strictEqual(d.versao, NOVA); assert.strictEqual(d.sistema.anterior, VERSAO); assert.strictEqual(d.produtos.length, antes);
  assert.ok(execucao().login('Loja', 'senha-da-loja-1').token, 'senha continua');
});
t('voltar para a versão anterior', () => {
  C = execucao(); js(C.api(token, 'voltarSistema', {}));
  C = execucao(); assert.strictEqual(js(C.api(token, 'carregar', {})).dados.versao, VERSAO);
  C = execucao(); js(C.api(token, 'atualizarSistema', {}));
  C = execucao(); assert.strictEqual(js(C.api(token, 'carregar', {})).dados.versao, NOVA);
});
t('download errado não troca nada', () => {
  const RUIM = NOVA.replace(/\d+$/, n => String(+n + 1));
  publicar(RUIM, codNovo, 'versão quebrada');
  C = execucao(); assert.throws(() => C.api(token, 'atualizarSistema', {}), /não é da versão/);
  E.github[FONTE + 'v' + RUIM + '/sistema/Codigo.gs'] = codNovo.replace("'" + NOVA + "'", "'" + RUIM + "'").replace("'" + NOVA + "'", "'" + RUIM + "'") + '\nfunction quebrado( {';
  C = execucao(); assert.throws(() => C.api(token, 'atualizarSistema', {}));
  C = execucao(); assert.strictEqual(js(C.api(token, 'carregar', {})).dados.versao, NOVA);
  delete E.github[FONTE + 'main/versoes.json'];
  C = execucao(); assert.throws(() => C.api(token, 'sistemaVersao', {}), /Não consegui ver as versões/);
  assert.strictEqual(js(execucao().api(token, 'carregar', {})).dados.versao, NOVA, 'sem GitHub o site segue');
  E.lista.versoes.pop(); E.lista.atual = NOVA; E.github[FONTE + 'main/versoes.json'] = JSON.stringify(E.lista);
});
t('versão que exige instalador mais novo é recusada', () => {
  const X = '9.0.0';
  publicar(X, cod.replace(/var APP_REVISAO = '[^']+'/, "var APP_REVISAO = '9.0.0'"), 'grande', { casca_minima: '2.0' });
  C = execucao(); assert.throws(() => C.api(token, 'atualizarSistema', {}), /instalador mais novo/);
  E.lista.versoes.pop(); E.lista.atual = NOVA; E.github[FONTE + 'main/versoes.json'] = JSON.stringify(E.lista);
});
t('executar só deixa chamar funções públicas', () => {
  C = execucao();
  assert.ok(js(C.executar('getCatalogo', [])).produtos);
  assert.throws(() => C.executar('configurar_', []), /indisponível/);
  assert.throws(() => C.executar('api);x(', []), /indisponível/);
});
t('gatilho da Entrada e carrinho do site passam pela casca', () => {
  E.props.MODO_PLATAFORMA = 'sim';
  C = execucao(); js(C.api(token, 'carregar', {}));
  C = execucao(); C.entradaAutomatica();
  C = execucao(); const r = js(C.getCatalogo()); assert.ok(Array.isArray(r.produtos));
  delete E.props.MODO_PLATAFORMA;
});
t('diagnóstico não acusa as funções da casca como estranhas', () => {
  C = execucao(); const dg = js(C.api(token, 'diagnostico', {}));
  assert.deepStrictEqual(dg.extras, [], 'extras: ' + dg.extras); assert.deepStrictEqual(dg.trocadas, []);
  const log = amb.SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Log').getDataRange().getValues().map(r => String(r[3]));
  const ult = log.filter(x => /^v\d/.test(x)).pop() || JSON.stringify(log.slice(-3));
  assert.ok(/^v/.test(ult) && !/OUTRAS_FUNCOES/.test(ult), ult);
});
console.log('\n' + ok + ' ok, ' + falhas + ' falhas');
process.exit(falhas ? 1 : 0);
