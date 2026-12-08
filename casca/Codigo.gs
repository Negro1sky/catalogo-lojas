/* ============================================================
 *  CATÁLOGO PARA LOJAS: instalador e atualizador
 *
 *  Este é o único arquivo de código do projeto. O sistema (servidor, painel
 *  e site) fica guardado no Google Drive da própria loja, na pasta
 *  "Catálogo - arquivos do sistema/Sistema (não mexer)", e é trocado por uma
 *  versão nova só quando alguém da loja pede:
 *    - na planilha: menu Catálogo > Atualizar o sistema
 *    - no painel: Ajustes > Sistema > Atualizar
 *
 *  A atualização só BAIXA código. Nenhum dado da loja (itens, vendas,
 *  clientes, senhas) sai daqui. O código baixado é público e pode ser lido em
 *  https://github.com/Negro1sky/catalogo-lojas
 *
 *  Instalação (uma vez só):
 *    1. Cole este arquivo como o único .gs do projeto e salve.
 *    2. Na planilha: Catálogo > 1. Configurar sistema, depois 2. Definir senha.
 *    3. No editor: Implantar > Nova implantação > App da Web
 *       Executar como: Eu | Quem pode acessar: Qualquer pessoa
 *  Depois disso não é preciso colar código de novo.
 * ============================================================ */

var CASCA_VERSAO = '1.0';
var CASCA_FONTE = 'https://raw.githubusercontent.com/Negro1sky/catalogo-lojas/';
var CASCA_ARQUIVOS = { codigo: 'Codigo.gs', admin: 'Admin.html', catalogo: 'Catalogo.html' };
/* Funções do sistema que esta casca expõe (site, painel, menu e gatilhos). */
var CASCA_ENTRADAS = ['doGet', 'getCatalogo', 'login', 'api', 'fecharCarrinho', 'menuConfigurar', 'menuDefinirSenha', 'menuLinks', 'menuBackup',
  'menuAtivarBackupDiario', 'menuPlataforma', 'menuAtivarEntrada', 'menuBuscarEntrada', 'backupAutomatico', 'entradaAutomatica', 'FUNCOES_PUBLICAS'];
var CASCA_PEDACO = 40000;
var CASCA_MEM = {};

/* ---------------- Site e painel ---------------- */
function doGet(e) { return cascaNucleo_().doGet(e); }
function getCatalogo() { return cascaNucleo_().getCatalogo(); }
function login(nome, senha) { return cascaNucleo_().login(nome, senha); }
function api(token, acao, dados) { return cascaNucleo_().api(token, acao, dados); }
function fecharCarrinho(d) { return cascaNucleo_().fecharCarrinho(d); }
/** Para funções públicas que versões futuras criarem, sem precisar trocar esta casca. */
function executar(nome, args) {
  var N = cascaNucleo_(), pub = N.FUNCOES_PUBLICAS || [];
  if (pub.indexOf(nome) < 0) throw new Error('Função indisponível: ' + nome);
  var f = N.__fn(nome);
  if (typeof f !== 'function') throw new Error('Função indisponível: ' + nome);
  return f.apply(null, args || []);
}

/* ---------------- Menu da planilha ---------------- */
function onOpen() {
  SpreadsheetApp.getUi().createMenu('Catálogo')
    .addItem('1. Configurar sistema', 'menuConfigurar')
    .addItem('2. Definir senha do painel', 'menuDefinirSenha')
    .addSeparator()
    .addItem('Ver links do catálogo e do painel', 'menuLinks')
    .addItem('Fazer backup agora', 'menuBackup')
    .addItem('Ativar backup diário automático', 'menuAtivarBackupDiario')
    .addSeparator()
    .addItem('Ferramentas da plataforma: ligar ou desligar', 'menuPlataforma')
    .addItem('Entrada de itens: buscar a cada 15 minutos', 'menuAtivarEntrada')
    .addItem('Entrada de itens: buscar agora', 'menuBuscarEntrada')
    .addSeparator()
    .addItem('Atualizar o sistema', 'menuAtualizarSistema')
    .addItem('Voltar para a versão anterior', 'menuVoltarVersao')
    .addToUi();
}
function menuConfigurar() { cascaMenu_('menuConfigurar'); }
function menuDefinirSenha() { cascaMenu_('menuDefinirSenha'); }
function menuLinks() { cascaMenu_('menuLinks'); }
function menuBackup() { cascaMenu_('menuBackup'); }
function menuAtivarBackupDiario() { cascaMenu_('menuAtivarBackupDiario'); }
function menuPlataforma() { cascaMenu_('menuPlataforma'); }
function menuAtivarEntrada() { cascaMenu_('menuAtivarEntrada'); }
function menuBuscarEntrada() { cascaMenu_('menuBuscarEntrada'); }

function menuAtualizarSistema() {
  var ui = SpreadsheetApp.getUi();
  cascaFixarPlanilha_();
  var info;
  try { info = cascaInfo_(true); } catch (e) { ui.alert('Atualizar o sistema', e.message, ui.ButtonSet.OK); return; }
  if (info.instalada && cascaComparar_(info.disponivel, info.instalada) <= 0) {
    ui.alert('Sistema em dia', 'A versão instalada (' + info.instalada + ') é a mais nova.', ui.ButtonSet.OK);
    return;
  }
  var notas = (info.novidades || []).map(function (v) { return v.versao + ': ' + v.notas; }).join('\n');
  var resp = ui.alert('Atualizar para a versão ' + info.disponivel + '?',
    'Instalada agora: ' + (info.instalada || 'nenhuma') + '\n\n' + (notas ? 'Novidades:\n' + notas + '\n\n' : '') +
    'Os dados da loja não mudam. Se algo der errado, use Catálogo > Voltar para a versão anterior.', ui.ButtonSet.OK_CANCEL);
  if (resp !== ui.Button.OK) return;
  var r = cascaInstalar_(info.disponivel, 'menu');
  ui.alert('Pronto', 'Versão ' + r.versao + ' instalada. O site e o painel já usam a versão nova. Se o painel estiver aberto, feche e abra de novo.', ui.ButtonSet.OK);
}
function menuVoltarVersao() {
  var ui = SpreadsheetApp.getUi();
  var ant = cascaLer_('SISTEMA_ANTERIOR');
  if (!ant) { ui.alert('Voltar versão', 'Não há versão anterior guardada.', ui.ButtonSet.OK); return; }
  var resp = ui.alert('Voltar para a versão ' + ant.versao + '?', 'Instalada agora: ' + ((cascaLer_('SISTEMA_ATUAL') || {}).versao || '?') + '. Os dados da loja não mudam.', ui.ButtonSet.OK_CANCEL);
  if (resp !== ui.Button.OK) return;
  var v = cascaVoltar_();
  ui.alert('Pronto', 'O sistema voltou para a versão ' + v + '.', ui.ButtonSet.OK);
}

/* ---------------- Gatilhos ---------------- */
function backupAutomatico() { return cascaNucleo_().backupAutomatico(); }
function entradaAutomatica() { return cascaNucleo_().entradaAutomatica(); }

/* ---------------- Carregar o sistema ---------------- */
function cascaMenu_(nome) {
  cascaFixarPlanilha_();
  return cascaNucleo_()[nome]();
}
/** Planilha da loja = a planilha onde este projeto está (só dá para saber quando roda pelo menu). */
function cascaFixarPlanilha_() {
  try { var ss = SpreadsheetApp.getActiveSpreadsheet(); if (ss) PropertiesService.getScriptProperties().setProperty('SPREADSHEET_ID', ss.getId()); } catch (e) { }
}
function cascaNucleo_() {
  if (CASCA_MEM.nucleo) return CASCA_MEM.nucleo;
  var src = cascaArquivo_('codigo');
  var fim = '\n;return {' + CASCA_ENTRADAS.map(function (n) { return JSON.stringify(n) + ': typeof ' + n + ' !== "undefined" ? ' + n + ' : undefined'; }).join(',') +
    ', __fn: function (n) { if (!/^[A-Za-z][A-Za-z0-9]*$/.test(n)) return undefined; try { return eval(n); } catch (e) { return undefined; } } };';
  CASCA_MEM.nucleo = new Function(src + fim)();
  return CASCA_MEM.nucleo;
}
/** HTML do painel e do site, pedido pelo sistema na hora de montar a página. */
function FONTE_HTML_(nome) {
  var tipo = { Admin: 'admin', Catalogo: 'catalogo' }[nome];
  return tipo ? cascaArquivo_(tipo) : null;
}
function cascaArquivo_(tipo) {
  if (CASCA_MEM[tipo]) return CASCA_MEM[tipo];
  var at = cascaLer_('SISTEMA_ATUAL');
  if (!at) { cascaInstalar_(null, 'primeira vez'); at = cascaLer_('SISTEMA_ATUAL'); }
  var txt = cascaLerCache_(at.versao, tipo);
  if (txt === null) {
    txt = DriveApp.getFileById(at.ids[tipo]).getBlob().getDataAsString('UTF-8');
    cascaGravarCache_(at.versao, tipo, txt);
  }
  CASCA_MEM[tipo] = txt;
  return txt;
}
function cascaLer_(chave) {
  try { return JSON.parse(PropertiesService.getScriptProperties().getProperty(chave) || 'null'); } catch (e) { return null; }
}
function cascaGravarCache_(versao, tipo, txt) {
  var obj = {}, n = Math.ceil(txt.length / CASCA_PEDACO), base = 'sis:' + versao + ':' + tipo + ':';
  for (var i = 0; i < n; i++) obj[base + i] = txt.substr(i * CASCA_PEDACO, CASCA_PEDACO);
  obj[base + 'n'] = String(n);
  try { CacheService.getScriptCache().putAll(obj, 21600); } catch (e) { }
}
function cascaLerCache_(versao, tipo) {
  var c = CacheService.getScriptCache(), base = 'sis:' + versao + ':' + tipo + ':';
  var n = Number(c.get(base + 'n') || 0);
  if (!n) return null;
  var ks = [];
  for (var i = 0; i < n; i++) ks.push(base + i);
  var m = c.getAll(ks), partes = [];
  for (var j = 0; j < n; j++) { if (m[ks[j]] === null || m[ks[j]] === undefined) return null; partes.push(m[ks[j]]); }
  return partes.join('');
}

/* ---------------- Versões ---------------- */
function cascaComparar_(a, b) {
  var x = String(a || '0').split('.'), y = String(b || '0').split('.');
  for (var i = 0; i < Math.max(x.length, y.length); i++) { var d = (Number(x[i]) || 0) - (Number(y[i]) || 0); if (d) return d > 0 ? 1 : -1; }
  return 0;
}
function cascaVersoes_() {
  var r = UrlFetchApp.fetch(CASCA_FONTE + 'main/versoes.json', { muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw new Error('Não consegui ver as versões agora (erro ' + r.getResponseCode() + '). Tente de novo em alguns minutos.');
  var l = JSON.parse(r.getContentText());
  if (!l || !l.atual || !Array.isArray(l.versoes)) throw new Error('Lista de versões em formato inesperado.');
  return l;
}
/** Para o painel: versão instalada e, se pedir, a mais nova disponível. */
function cascaInfo_(verificar) {
  var at = cascaLer_('SISTEMA_ATUAL') || {}, ant = cascaLer_('SISTEMA_ANTERIOR');
  var r = { modo: 'casca', casca: CASCA_VERSAO, instalada: at.versao || '', instaladaEm: at.quando || '', anterior: ant ? ant.versao : '', fonte: CASCA_FONTE.replace('raw.githubusercontent.com', 'github.com') };
  if (verificar) {
    var l = cascaVersoes_();
    r.disponivel = l.atual;
    r.novidades = l.versoes.filter(function (v) { return cascaComparar_(v.versao, r.instalada) > 0 && cascaComparar_(v.versao, l.atual) <= 0; })
      .sort(function (a, b) { return cascaComparar_(a.versao, b.versao); }).map(function (v) { return { versao: v.versao, notas: v.notas || '', data: v.data || '' }; });
  }
  return r;
}
function cascaPasta_() {
  var props = PropertiesService.getScriptProperties(), raiz = null, id = props.getProperty('PASTA_RAIZ');
  if (id) { try { raiz = DriveApp.getFolderById(id); if (raiz.isTrashed()) raiz = null; } catch (e) { raiz = null; } }
  if (!raiz) {
    var pai = DriveApp.getRootFolder();
    try { var ss = SpreadsheetApp.getActiveSpreadsheet(); if (ss) { var it = DriveApp.getFileById(ss.getId()).getParents(); if (it.hasNext()) pai = it.next(); } } catch (e2) { }
    raiz = pai.createFolder('Catálogo - arquivos do sistema');
    props.setProperty('PASTA_RAIZ', raiz.getId());
  }
  var sub = raiz.getFoldersByName('Sistema (não mexer)');
  return sub.hasNext() ? sub.next() : raiz.createFolder('Sistema (não mexer)');
}
/** Baixa uma versão (a mais nova se versao vier vazia), confere e guarda no Drive da loja. */
function cascaInstalar_(versao, origem) {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var l = cascaVersoes_(), alvo = null;
    versao = versao || l.atual;
    l.versoes.forEach(function (v) { if (v.versao === versao) alvo = v; });
    if (!alvo) throw new Error('A versão ' + versao + ' não está na lista.');
    if (alvo.casca_minima && cascaComparar_(alvo.casca_minima, CASCA_VERSAO) > 0) throw new Error('A versão ' + versao + ' precisa de um instalador mais novo (' + alvo.casca_minima + '). Fale com quem instalou o sistema.');
    var txt = {};
    Object.keys(CASCA_ARQUIVOS).forEach(function (k) {
      var r = UrlFetchApp.fetch(CASCA_FONTE + alvo.ref + '/sistema/' + CASCA_ARQUIVOS[k], { muteHttpExceptions: true });
      if (r.getResponseCode() !== 200) throw new Error('Não consegui baixar ' + CASCA_ARQUIVOS[k] + ' (erro ' + r.getResponseCode() + '). Nada foi trocado.');
      txt[k] = r.getContentText('UTF-8');
    });
    if (txt.codigo.indexOf("var APP_REVISAO = '" + alvo.versao + "'") < 0) throw new Error('O código baixado não é da versão ' + alvo.versao + '. Nada foi trocado.');
    new Function(txt.codigo); /* só confere se o código é válido, sem rodar */
    if (txt.admin.indexOf('VERSAO_PAINEL') < 0 || txt.catalogo.indexOf('</html>') < 0) throw new Error('Arquivos do painel incompletos. Nada foi trocado.');
    var pasta = cascaPasta_(), ids = {};
    Object.keys(txt).forEach(function (k) {
      ids[k] = pasta.createFile(Utilities.newBlob(txt[k], 'text/plain', 'v' + alvo.versao + ' - ' + CASCA_ARQUIVOS[k] + '.txt')).getId();
    });
    var props = PropertiesService.getScriptProperties(), antes = props.getProperty('SISTEMA_ATUAL');
    if (antes) props.setProperty('SISTEMA_ANTERIOR', antes);
    props.setProperty('SISTEMA_ATUAL', JSON.stringify({ versao: alvo.versao, ids: ids, quando: new Date().toISOString(), origem: origem || '', notas: alvo.notas || '' }));
    CASCA_MEM = {};
    return { versao: alvo.versao, notas: alvo.notas || '' };
  } finally { lock.releaseLock(); }
}
function cascaVoltar_() {
  var props = PropertiesService.getScriptProperties(), ant = props.getProperty('SISTEMA_ANTERIOR'), at = props.getProperty('SISTEMA_ATUAL');
  if (!ant) throw new Error('Não há versão anterior guardada.');
  props.setProperty('SISTEMA_ATUAL', ant);
  if (at) props.setProperty('SISTEMA_ANTERIOR', at);
  CASCA_MEM = {};
  return JSON.parse(ant).versao;
}
/* Usado pelo painel (Ajustes > Sistema). */
function cascaAtualizar_(origem) { return cascaInstalar_(null, origem); }

/* Nunca roda. Só avisa ao Google quais permissões o sistema usa
 * (planilha, Drive, documentos para o PDF, internet, gatilhos e janelas da planilha). */
function cascaPermissoes_() {
  SpreadsheetApp.openById('x'); SpreadsheetApp.getUi(); DriveApp.getRootFolder(); DocumentApp.create('x');
  UrlFetchApp.fetch('https://x'); ScriptApp.newTrigger('x'); ScriptApp.getOAuthToken(); HtmlService.createHtmlOutput('');
}
