/**
 * ============================================================
 *  CATÁLOGO PARA LOJAS · Inventário, vendas, combos e site público
 *  Google Apps Script + Google Sheets + Google Drive
 *
 *  Dois jeitos de instalar:
 *    A) Com o instalador (recomendado): o projeto tem só o Codigo.gs da pasta
 *       "casca" do repositório. Ele baixa este arquivo, o Admin.html e o
 *       Catalogo.html para o Drive da loja e atualiza pelo menu
 *       Catálogo > Atualizar o sistema.
 *    B) Colando os arquivos: Code.gs (este), Admin.html e Catalogo.html.
 *
 *  Primeiro uso:
 *    1. Na planilha: menu Catálogo > 1. Configurar sistema
 *    2. Menu Catálogo > 2. Definir senha do painel
 *    3. No editor: Implantar > Nova implantação > App da Web
 *       Executar como: Eu | Quem pode acessar: Qualquer pessoa
 *
 *  Catálogo público: URL do app
 *  Painel:           URL do app + ?page=admin (ou o link "Acesso da equipe" no rodapé do catálogo)
 * ============================================================
 */

var APP_VERSAO = '2.1.0'; /* versão que o painel confere (só muda quando o painel também muda) */
var APP_REVISAO = '2.1.0'; /* revisão deste arquivo, aparece no título do painel */
/* Planilha fixa (opcional). Vazio: usa a planilha onde o projeto está (propriedade SPREADSHEET_ID). */
var ID_PLANILHA = '';
/* Funções que o site e o painel chamam direto (o instalador só deixa chamar estas). */
var FUNCOES_PUBLICAS = ['getCatalogo', 'login', 'api', 'fecharCarrinho'];
/* Funções deste arquivo. Se o projeto tiver outras, o diagnóstico avisa (código de outro arquivo pode atrapalhar). */
var FUNCOES_DO_SISTEMA = 'aba_,abasSite_,adicionarObjetos_,api,aplicarCamposProduto_,aplicarPagamento_,aplicarRespostaIA_,aplicarSugestao_,apresentacaoIA_,arquivoDeDataUrl_,assinar_,ativo_,atualizarSistemaAcao_,atualizarVenda_,backupAutomatico,backup_,blobFoto_,bytesHex_,cabecalho_,calcPagamento_,canalVenda_,carregarBase_,carregarInventarioInicial_,catalogoPublico_,celula_,chamarIA_,chaveAssinatura_,checarEstoque_,codigoIA_,conferirPrecoImportado_,configurar_,criarItemFoto_,criarToken_,daListaOuTexto_,dadosAdmin_,dataMaisDias_,datasFechadas_,definirSenha_,diagnostico_,doGet,editarItensVenda_,entradaAutomatica,erroIA_,escolherDaLista_,excluirCombo_,excluirLinhas_,excluirProduto_,executarAcao_,fecharCarrinho,formaPagamento_,formatarWhats_,fotoBase64_,fuso_,garantirAba_,garantirColunas_,gerarPdf_,getCatalogo,gradeVisitas_,hashSenha_,hoje_,htmlDoSistema_,iaConfig_,iaStatus_,importarEntradaAcao_,importarEntrada_,importarProdutos_,infoSistema_,interessePorProduto_,intervaloHoras_,itemDaEntrada_,janelaVisita_,jsonSeguro_,lerConfig_,lerJsonIA_,lerListaIA_,lerObjetos_,ligarEntradaAuto_,ligarGatilhoEntrada_,ligarVendaAVisita_,limparTextoIA_,limpar_,linhaDe_,listaConfig_,listaFotos_,login,mapaFotosDrive_,menuAtivarBackupDiario,menuAtivarEntrada,menuBackup,menuBuscarEntrada,menuConfigurar,menuDefinirSenha,menuLinks,menuPlataforma,mesclarProdutos_,modoPagamento_,modoPlataforma_,moeda_,montarBase_,montarCatalogo_,normStatus_,normalizarAvulsos_,normalizarItens_,normalizarPedido_,normalizarSugestao_,normalizarWhats_,num_,onOpen,parcelasVenda_,parseDataCliente_,pastaEntrada_,pastaRaiz_,pasta_,pedidoStatus_,pedidosAtivos_,prepararItensVenda_,problemasPreco_,promptIA_,promptManualAcao_,promptManual_,provedorIA_,proximoCodigo_,proximoId_,r2_,ratear_,registrarLog_,registrarVenda_,regrasIA_,resposta_,salvarArquivo_,salvarCombo_,salvarConfig_,salvarFoto_,salvarIA_,salvarLogo_,salvarObjeto_,salvarProduto_,salvarSiteVendido_,somas_,ss_,statusEntrada_,statusPagamento_,statusProduto_,statusRetirada_,subpasta_,sugerirComIA_,taxasCartao_,testarIA_,textoJsonEntrada_,textoPagamentoSite_,tornarPublico_,urlApp_,urlCatalogo_,vendidosNoSite_,verdadeiro_,verificarToken_,voltarSistemaAcao_';

var ABA = {
  PRODUTOS: 'Produtos',
  VENDAS: 'Vendas',
  ITENS: 'ItensVenda',
  COMBOS: 'Combos',
  CONFIG: 'Config',
  LOG: 'Log',
  PEDIDOS: 'Pedidos'
};

var COLUNAS = {
  Produtos: ['codigo', 'nome', 'categoria', 'descricao', 'estado', 'qtd_inicial', 'preco_ideal', 'preco_minimo', 'preco_anunciado',
    'foto', 'fotos_extras', 'foto_origem', 'publicar', 'revisao', 'motivo_revisao', 'observacoes', 'criado_em', 'atualizado_em', 'preco_a_combinar', 'site_vendido'],
  Vendas: ['id', 'data', 'tipo', 'combo_nome', 'status', 'comprador', 'contato', 'valor_total', 'valor_recebido', 'reservado_ate',
    'data_venda', 'data_entrega', 'observacoes', 'motivo_cancelamento', 'registrado_por', 'atualizado_em', 'forma_pagamento', 'canal', 'parcelas', 'valor_cobrado', 'taxa_cartao'],
  ItensVenda: ['venda_id', 'codigo', 'quantidade', 'preco_ideal_un', 'preco_minimo_un', 'preco_anunciado_un', 'valor_linha'],
  Combos: ['id', 'nome', 'descricao', 'itens', 'preco_final', 'publico', 'criado_em', 'atualizado_em'],
  Config: ['chave', 'valor', 'descricao'],
  Log: ['data', 'usuario', 'acao', 'detalhe'],
  Pedidos: ['id', 'criado_em', 'nome', 'whatsapp', 'dia', 'horario', 'itens', 'combos', 'total', 'observacao', 'status', 'atualizado_em', 'venda_id']
};

var FORMATOS = {
  Produtos: { texto: ['codigo', 'foto', 'fotos_extras', 'foto_origem', 'estado'], dinheiro: ['preco_ideal', 'preco_minimo', 'preco_anunciado'], data: ['criado_em', 'atualizado_em'] },
  Vendas: { texto: ['id', 'contato', 'reservado_ate', 'forma_pagamento', 'canal'], dinheiro: ['valor_total', 'valor_recebido', 'valor_cobrado', 'taxa_cartao'], data: ['data', 'data_venda', 'data_entrega', 'atualizado_em'] },
  ItensVenda: { texto: ['venda_id', 'codigo'], dinheiro: ['preco_ideal_un', 'preco_minimo_un', 'preco_anunciado_un', 'valor_linha'] },
  Combos: { texto: ['id', 'itens'], dinheiro: ['preco_final'], data: ['criado_em', 'atualizado_em'] },
  Config: { texto: ['chave', 'valor'] },
  Log: { data: ['data'] },
  Pedidos: { texto: ['id', 'whatsapp', 'dia', 'horario', 'itens', 'combos', 'venda_id'], dinheiro: ['total'], data: ['criado_em', 'atualizado_em'] }
};

var CONFIG_PADRAO = [
  ['nome_loja', 'Typica Floripa', 'Nome que aparece no catálogo e nas artes.'],
  ['whatsapp', '', 'WhatsApp que recebe os pedidos, com DDI e DDD, só números. Ex.: 5548999999999'],
  ['instagram', '', 'Perfil do Instagram, sem @.'],
  ['subtitulo_catalogo', 'Móveis, equipamentos e objetos com preço especial. Retirada no local.', 'Texto curto abaixo do título.'],
  ['local_retirada', 'Rua Juvêncio Costa, 98 - Trindade, Florianópolis', 'Endereço e horários de retirada.'],
  ['rodape_catalogo', 'Itens usados, vendidos no estado em que se encontram. Retirada combinada pelo WhatsApp.', 'Aviso no fim do catálogo.'],
  ['prefixo_codigo', 'TF', 'Prefixo dos códigos novos (ex.: TF gera TF-001).'],
  ['categorias', 'Mesas\nCadeiras\nPoltronas e sofás\nBancos\nLuminárias\nQuadros\nEspelhos\nPlantas e vasos\nPrateleiras e estantes\nEquipamentos de cozinha\nEquipamentos de cafeteria\nEletrodomésticos\nUtensílios\nDecoração\nOutros', 'Uma categoria por linha, na ordem do catálogo.'],
  ['estados', 'Como novo\nMuito bom\nBom\nRegular\nPrecisa de reparo', 'Estados de conservação, um por linha.'],
  ['validade_reserva_dias', '3', 'Dias padrão de validade de uma reserva.'],
  ['url_catalogo', '', 'Deixe em branco para usar o link do app. Preencha só se usar um link encurtado.'],
  ['horario_semana', '11:00-19:00', 'Horário de visitas de segunda a sexta, no formato 11:00-19:00.'],
  ['horario_fim_de_semana', '15:00-19:00', 'Horário de visitas no sábado e no domingo, no formato 15:00-19:00.'],
  ['dias_agendamento', '14', 'Quantos dias à frente a pessoa pode escolher para a visita.'],
  ['horarios_visita', '', 'Horário de visitas de cada dia da semana. Edite pelo painel, em Ajustes > Horários de visita.'],
  ['datas_fechadas', '', 'Datas sem visitas, uma por linha (aaaa-mm-dd). Edite pelo painel, em Ajustes > Horários de visita.'],
  ['pagamento_modo', 'desconto_pix', 'desconto_pix: o preço do site vale para tudo e o Pix pode ter desconto. repassar_taxa: o preço do site é o do Pix e no cartão soma a taxa da maquininha. Edite pelo painel, em Ajustes > Pagamento e taxas.'],
  ['desconto_pix', '0', 'Desconto no Pix, em %. Edite pelo painel, em Ajustes > Pagamento e taxas.'],
  ['taxas_cartao', '', 'Taxas da maquininha em % e parcelamento máximo. Edite pelo painel, em Ajustes > Pagamento e taxas.'],
  ['logo', '', 'Logo da loja (arquivo no Drive). Troque pelo painel, em Ajustes > Marca da loja.'],
  ['cor_principal', '', 'Cor principal do site (botões e destaques), no formato #RRGGBB. Vazio usa o padrão.'],
  ['cor_fundo', '', 'Cor de fundo do site, no formato #RRGGBB. O site deixa o fundo sempre claro.'],
  ['esconder_nome', '', 'sim = no topo do site aparece só a logo, sem o nome escrito.'],
  ['ia_provedor', 'gemini', 'IA que lê as fotos no jeito automático: gemini, openai (ChatGPT) ou claude. A chave fica guardada nas propriedades do script, nunca na planilha.'],
  ['ia_modelo', '', 'Modelo da IA. Deixe vazio para usar o padrão.'],
  ['mostrar_vendidos', 'sim', 'sim = itens vendidos ou reservados continuam no site com a marca Vendido ou Reservado. Dá para mudar item por item no painel.'],
  ['abas_site', '', 'Abas criadas no painel (nome e itens de cada uma). Edite pelo painel, em Inventário > Abas do site.'],
  ['aba_combos', 'sim', 'sim = o site mostra a aba Combos quando houver combo publicado.']
];

var STATUS_PEDIDO = ['Novo', 'Veio', 'Sem compra', 'Cancelado'];
var NOME_STATUS_PEDIDO = { 'Novo': 'vai vir', 'Veio': 'veio', 'Sem compra': 'veio e não comprou', 'Cancelado': 'cancelada' };
var FORMAS_PAGAMENTO = ['Pix', 'Débito', 'Crédito']; /* crédito guarda o número de parcelas */
var CANAIS_VENDA = ['Site', 'OLX', 'Marketplace', 'Presencial'];

/** Cria na aba as colunas novas que o sistema passou a usar, sem mexer no que já existe. */
function garantirColunas_(nome) {
  var cab = cabecalho_(nome);
  if (COLUNAS[nome].some(function (c) { return cab.indexOf(c) < 0; })) garantirAba_(ss_(), nome, COLUNAS[nome]);
}

function canalVenda_(v, padrao) {
  var t = String(v || '').trim().toLowerCase();
  for (var i = 0; i < CANAIS_VENDA.length; i++) if (CANAIS_VENDA[i].toLowerCase() === t) return CANAIS_VENDA[i];
  return padrao === undefined ? '' : padrao;
}

/**
 * Regras de preço de um produto (preços são sempre POR UNIDADE).
 * erros: não deixam salvar. avisos: só avisam.
 */
function problemasPreco_(p, campos) {
  var a = num_(p.preco_anunciado), m = num_(p.preco_minimo), i = num_(p.preco_ideal), erros = [], avisos = [];
  var cod = p.codigo ? p.codigo + ': ' : '';
  /* "no catálogo sem preço" só trava quando a mudança mexe no anúncio, no "mostrar no catálogo" ou no "valores por peça" (dá para ir preenchendo os preços aos poucos) */
  var mexeu = !campos || ['preco_anunciado', 'publicar', 'preco_a_combinar'].some(function (k) { return Object.prototype.hasOwnProperty.call(campos, k); });
  if (p.publicar && !(a > 0) && !p.preco_a_combinar) (mexeu ? erros : avisos).push(cod + '"Mostrar no site" está marcado, mas sem preço o item não aparece. Coloque o preço, marque "Valores por peça" ou desmarque "Mostrar no site".');
  if (a > 0 && m > a) erros.push(cod + 'o mínimo (R$ ' + moeda_(m) + ') está acima do preço anunciado (R$ ' + moeda_(a) + '). Os preços são por unidade.');
  if (m > 0 && i > 0 && i < m) avisos.push(cod + 'o ideal (R$ ' + moeda_(i) + ') está abaixo do mínimo (R$ ' + moeda_(m) + ').');
  return { erros: erros, avisos: avisos };
}

function vendidosNoSite_(cfg) { return verdadeiro_(cfg && cfg.mostrar_vendidos !== undefined ? cfg.mostrar_vendidos : 'sim'); }

/** Abas do site criadas no painel: [{ id, nome, itens: [códigos] }]. */
function abasSite_(cfg) {
  var a = [];
  try { a = JSON.parse(String((cfg && cfg.abas_site) || '') || '[]'); } catch (e) { a = []; }
  if (!Array.isArray(a)) return [];
  var ids = {};
  return a.map(function (x, i) {
    var id = String((x && x.id) || '').replace(/[^A-Za-z0-9_\-]/g, '').slice(0, 20) || ('A' + (i + 1));
    while (ids[id]) id += 'x';
    ids[id] = 1;
    var vistos = {}, itens = (Array.isArray(x && x.itens) ? x.itens : []).map(function (c) { return String(c || '').trim().toUpperCase(); })
      .filter(function (c) { if (!c || vistos[c]) return false; vistos[c] = 1; return true; }).slice(0, 500);
    return { id: id, nome: String((x && x.nome) || '').replace(/\s+/g, ' ').trim().slice(0, 40), itens: itens };
  }).filter(function (x) { return x.nome; }).slice(0, 30);
}

/** Vários itens de uma vez: o que acontece com eles no site quando esgotam ('' segue a regra geral). */
function salvarSiteVendido_(usuario, d) {
  var base = carregarBase_();
  var valor = d.valor === 'mostrar' || d.valor === 'esconder' ? d.valor : '';
  var cods = (Array.isArray(d.codigos) ? d.codigos : []).map(function (c) { return String(c || '').trim().toUpperCase(); });
  var n = 0;
  cods.forEach(function (c) { var p = base.mapa[c]; if (p && p.site_vendido !== valor) { p.site_vendido = valor; p.atualizado_em = new Date(); salvarObjeto_(ABA.PRODUTOS, p); n++; } });
  registrarLog_(usuario, 'site_vendido', n + ' itens: ' + (valor || 'regra geral'));
  return resposta_(usuario, n ? n + (n === 1 ? ' item voltou' : ' itens voltaram') + ' para a regra geral.' : 'Nada para mudar.');
}

function formaPagamento_(v) {
  var t = String(v || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (t === 'pix') return 'Pix';
  if (t === 'debito') return 'Débito';
  if (/^credito/.test(t)) return 'Crédito'; /* aceita o antigo "Crédito à vista" */
  return '';
}

/* ---------- Pagamento: desconto no Pix e taxas da maquininha ---------- */
function taxasCartao_(cfg) {
  var o = {};
  try { o = JSON.parse(String((cfg && cfg.taxas_cartao) || '') || '{}') || {}; } catch (e) { o = {}; }
  var cred = {};
  for (var n = 1; n <= 12; n++) {
    var x = o.credito ? o.credito[n] : undefined;
    cred[n] = (x === '' || x === null || x === undefined || !isFinite(num_(x))) ? null : Math.min(30, Math.max(0, num_(x)));
  }
  var deb = (o.debito === '' || o.debito === null || o.debito === undefined) ? null : Math.min(30, Math.max(0, num_(o.debito)));
  return { debito: deb, credito: cred, max_parcelas: Math.min(12, Math.max(1, Math.round(num_(o.max_parcelas)) || 1)), parcela_minima: Math.max(0, r2_(num_(o.parcela_minima))) };
}
function modoPagamento_(cfg) { return String((cfg && cfg.pagamento_modo) || '') === 'repassar_taxa' ? 'repassar_taxa' : 'desconto_pix'; }
function parcelasVenda_(forma, v) { return forma === 'Crédito' ? Math.min(12, Math.max(1, Math.round(num_(v)) || 1)) : ''; }
/** Quanto passa na maquininha e quanto fica de taxa, para uma venda de "valor". */
function calcPagamento_(cfg, forma, parcelas, valor) {
  valor = r2_(valor);
  var t = taxasCartao_(cfg), pct = 0;
  if (forma === 'Débito') pct = t.debito || 0;
  else if (forma === 'Crédito') pct = t.credito[parcelas || 1] || 0;
  pct = pct / 100;
  if (!forma || forma === 'Pix' || !(pct > 0) || !(valor > 0)) return { cobrado: valor, taxa: 0, pct: 0 };
  if (modoPagamento_(cfg) === 'repassar_taxa') {
    var cobrado = r2_(valor / (1 - pct)); /* a pessoa paga a taxa e você recebe o valor cheio */
    return { cobrado: cobrado, taxa: r2_(cobrado - valor), pct: pct };
  }
  return { cobrado: valor, taxa: r2_(valor * pct), pct: pct };
}
function aplicarPagamento_(v, cfg) {
  v.forma_pagamento = formaPagamento_(v.forma_pagamento);
  v.parcelas = parcelasVenda_(v.forma_pagamento, v.parcelas);
  var c = calcPagamento_(cfg, v.forma_pagamento, v.parcelas, v.valor_total);
  v.valor_cobrado = v.forma_pagamento ? c.cobrado : '';
  v.taxa_cartao = v.forma_pagamento ? c.taxa : '';
}
/** Frase curta para o site: como dá para pagar. */
function textoPagamentoSite_(cfg) {
  var t = taxasCartao_(cfg), desc = Math.max(0, num_(cfg.desconto_pix)), modo = modoPagamento_(cfg);
  var cred = t.max_parcelas > 1 ? 'crédito em até ' + t.max_parcelas + 'x' + (t.parcela_minima > 0 ? ' (parcela mínima de R$ ' + moeda_(t.parcela_minima) + ')' : '') : 'crédito';
  if (modo === 'repassar_taxa') return 'preços no Pix; débito e ' + cred + ' com a taxa da maquininha';
  return (desc > 0 ? 'Pix com ' + String(desc).replace('.', ',') + '% de desconto' : 'Pix') + ', débito ou ' + cred;
}


var STATUS_VENDA = ['Reservado', 'Vendido', 'Entregue', 'Cancelado'];
var CAMPOS_PRODUTO = ['nome', 'categoria', 'descricao', 'estado', 'qtd_inicial', 'preco_ideal', 'preco_minimo', 'preco_anunciado',
  'foto', 'fotos_extras', 'foto_origem', 'publicar', 'revisao', 'motivo_revisao', 'observacoes', 'preco_a_combinar', 'site_vendido'];
var CHAVE_CACHE_CATALOGO = 'catalogo_v1';
var PASTAS = { FOTOS: 'Fotos dos produtos', AMBIENTES: 'Fotos dos ambientes', DIVULGACAO: 'Divulgação', BACKUPS: 'Backups', MARCA: 'Marca da loja' };

/* ============================================================
 *  MENU DA PLANILHA (só funciona com a planilha aberta)
 * ============================================================ */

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
    .addToUi();
}

function menuConfigurar() {
  var ui = SpreadsheetApp.getUi();
  configurar_(SpreadsheetApp.getActiveSpreadsheet());
  ui.alert('Sistema configurado',
    'Abas e pastas do Drive criadas.\n\nPróximo passo: menu Catálogo > 2. Definir senha do painel.', ui.ButtonSet.OK);
}

function menuDefinirSenha() {
  var ui = SpreadsheetApp.getUi();
  var r = ui.prompt('Senha do painel',
    'Digite a nova senha de administrador (mínimo 8 caracteres). Compartilhe só com quem vai administrar.\nAo trocar a senha, todas as sessões abertas são encerradas.',
    ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  var s = r.getResponseText();
  if (!s || s.length < 8) { ui.alert('A senha precisa ter pelo menos 8 caracteres.'); return; }
  if (!PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID')) configurar_(SpreadsheetApp.getActiveSpreadsheet());
  definirSenha_(s);
  ui.alert('Senha definida.');
}

function menuLinks() {
  var ui = SpreadsheetApp.getUi();
  var url = urlApp_();
  if (!url) {
    ui.alert('Ainda não implantado', 'No editor do Apps Script: Implantar > Nova implantação > App da Web. Depois volte aqui.', ui.ButtonSet.OK);
    return;
  }
  var html = '<div style="font:14px/1.6 Arial,sans-serif">' +
    '<p><b>Catálogo público</b><br><a href="' + url + '" target="_blank">' + url + '</a></p>' +
    '<p><b>Painel administrativo</b><br><a href="' + url + '?page=admin" target="_blank">' + url + '?page=admin</a></p>' +
    '<p style="color:#666">Se o link terminar em /dev, use o link /exec que aparece em Implantar > Gerenciar implantações.</p></div>';
  ui.showModalDialog(HtmlService.createHtmlOutput(html).setWidth(560).setHeight(260), 'Links do sistema');
}

function menuBackup() {
  var ui = SpreadsheetApp.getUi();
  var url = backup_('manual');
  ui.alert('Backup feito', 'Arquivo salvo na pasta Backups:\n' + url, ui.ButtonSet.OK);
}

function menuAtivarBackupDiario() {
  var ui = SpreadsheetApp.getUi();
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'backupAutomatico') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('backupAutomatico').timeBased().everyDays(1).atHour(3).create();
  ui.alert('Backup diário ativado', 'Todo dia, por volta das 3h, uma cópia em Excel vai para a pasta Backups.', ui.ButtonSet.OK);
}

/* ============================================================
 *  PLATAFORMA E ENTRADA DE ITENS
 *  Ferramentas de cadastro em massa (fotos em lote, IA, importação) só aparecem
 *  com o modo plataforma ligado, pelo menu da planilha. A Entrada é uma pasta do
 *  Drive onde o Claude deixa as fotos e um itens_....json; o sistema busca a pasta
 *  a cada 15 minutos e quando alguém abre o painel.
 * ============================================================ */

function modoPlataforma_() { return PropertiesService.getScriptProperties().getProperty('MODO_PLATAFORMA') === 'sim'; }

function menuPlataforma() {
  var ui = SpreadsheetApp.getUi(), props = PropertiesService.getScriptProperties(), liga = !modoPlataforma_();
  if (liga) props.setProperty('MODO_PLATAFORMA', 'sim'); else props.deleteProperty('MODO_PLATAFORMA');
  ui.alert(liga ? 'Ferramentas da plataforma ligadas' : 'Ferramentas da plataforma desligadas',
    liga ? 'No painel aparecem: adicionar com fotos, agente de IA, importação e a Entrada de itens (para o Claude). Atualize o painel.'
      : 'O painel mostra só o cadastro de item um por um. A Entrada de itens continua funcionando.', ui.ButtonSet.OK);
}
function menuAtivarEntrada() {
  var ui = SpreadsheetApp.getUi();
  ligarGatilhoEntrada_();
  ui.alert('Entrada de itens ligada', 'A cada 15 minutos o sistema olha a pasta "' + pastaEntrada_().getName() + '" no Drive e cadastra o que o Claude deixou lá.', ui.ButtonSet.OK);
}
function menuBuscarEntrada() {
  var ui = SpreadsheetApp.getUi(), r = importarEntrada_('menu');
  ui.alert('Entrada de itens', r.arquivos ? r.importados + ' itens cadastrados a partir de ' + r.arquivos + ' arquivo(s).' + (r.erros.length ? '\n\nAvisos:\n' + r.erros.slice(0, 10).join('\n') : '') : 'Nada novo na pasta de Entrada.', ui.ButtonSet.OK);
}
function ligarGatilhoEntrada_() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'entradaAutomatica') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('entradaAutomatica').timeBased().everyMinutes(15).create();
  pastaEntrada_();
}
function ligarEntradaAuto_(usuario) {
  if (!modoPlataforma_()) throw new Error('Ligue as ferramentas da plataforma pelo menu da planilha.');
  ligarGatilhoEntrada_();
  registrarLog_(usuario, 'entrada_automatica', 'ligada');
  return resposta_(usuario, 'Busca automática ligada: a cada 15 minutos.');
}
/** Chamado pelo gatilho de 15 minutos. */
function entradaAutomatica() { importarEntrada_('automático'); }

function pastaEntrada_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('PASTA_ENTRADA');
  if (id) { try { var f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (e) { } }
  var nova = pastaRaiz_().createFolder('Entrada de itens - ' + (String(lerConfig_().nome_loja || '').trim() || 'loja'));
  props.setProperty('PASTA_ENTRADA', nova.getId());
  return nova;
}
/** Texto do arquivo de itens. Aceita JSON puro, texto com o JSON no meio e documento Google (se o envio converteu). */
function textoJsonEntrada_(f) {
  var mime = '', txt = '';
  try { mime = String(f.getMimeType() || ''); } catch (e) { }
  if (mime === 'application/vnd.google-apps.document') {
    var r = UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + f.getId() + '/export?mimeType=text%2Fplain', { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
    txt = r.getResponseCode() === 200 ? r.getContentText() : '';
  } else txt = f.getBlob().getDataAsString();
  txt = String(txt || '').replace(/^\uFEFF/, '').replace(/[\u201C\u201D]/g, '"');
  var i = txt.search(/[\[{]/), j = Math.max(txt.lastIndexOf('}'), txt.lastIndexOf(']'));
  return i >= 0 && j > i ? txt.slice(i, j + 1) : txt;
}
function daListaOuTexto_(v, lista, max) { var t = String(v || '').trim().slice(0, max); return lista.length ? (escolherDaLista_(t, lista) || t) : t; }
function subpasta_(pai, nome) { var it = pai.getFoldersByName(nome); return it.hasNext() ? it.next() : pai.createFolder(nome); }

function statusEntrada_() {
  var p = pastaEntrada_(), u = null, auto = false;
  try { u = JSON.parse(PropertiesService.getScriptProperties().getProperty('ULTIMA_ENTRADA') || 'null'); } catch (e) { }
  try { auto = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'entradaAutomatica'; }); } catch (e2) { }
  return { id: p.getId(), nome: p.getName(), url: 'https://drive.google.com/drive/folders/' + p.getId(), ultima: u, automatica: auto };
}

function importarEntradaAcao_(usuario) {
  var r = importarEntrada_('painel, ' + usuario);
  var msg = r.ocupado ? 'A Entrada já está sendo lida. Tente de novo em alguns segundos.' : (r.importados ? r.importados + (r.importados === 1 ? ' item chegou' : ' itens chegaram') + ' pela Entrada.' + (r.erros.length ? ' Com ' + r.erros.length + (r.erros.length === 1 ? ' aviso.' : ' avisos.') : '') : (r.esperando ? 'Tem um lote chegando, mas faltam fotos na pasta. Espero até 30 minutos por elas.' : 'Nada novo na pasta de Entrada.'));
  return resposta_(usuario, msg, { entradaResultado: r });
}

/** Lê os itens_....json da pasta Entrada, cadastra os itens e move tudo para Entrada/Processados. */
function importarEntrada_(origem) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { importados: 0, arquivos: 0, erros: [], ocupado: true };
  try {
    var props = PropertiesService.getScriptProperties(), feitos = [];
    try { feitos = JSON.parse(props.getProperty('ENTRADA_LIDOS') || '[]'); } catch (eL) { feitos = []; }
    var pasta = pastaEntrada_(), jsons = [], porNome = {}, it = pasta.getFiles();
    while (it.hasNext()) {
      var f = it.next(), n = String(f.getName() || ''), mime = '';
      try { mime = String(f.getMimeType() || ''); } catch (eT) { }
      var docGoogle = mime === 'application/vnd.google-apps.document';
      if (/\.json$/i.test(n) || (/^itens/i.test(n) && (/\.txt$/i.test(n) || docGoogle)) || mime === 'application/json') { if (feitos.indexOf(f.getId()) < 0) jsons.push(f); }
      else porNome[n.trim().toLowerCase()] = f;
    }
    if (!jsons.length) return { importados: 0, arquivos: 0, erros: [] };
    garantirColunas_(ABA.PRODUTOS);
    var base = carregarBase_(), fotos = pasta_('FOTOS'), proc = subpasta_(pasta, 'Processados');
    var total = 0, lidos = 0, erros = [], esperando = false, agora = new Date();
    jsons.sort(function (a, b) { return String(a.getName()).localeCompare(String(b.getName())); });
    jsons.forEach(function (arq) {
      var j = null; try { j = JSON.parse(textoJsonEntrada_(arq)); } catch (e) { }
      var lista = Array.isArray(j) ? j : (j && Array.isArray(j.itens) ? j.itens : null);
      /* fotos ainda subindo: espera até 30 minutos antes de cadastrar sem elas */
      if (lista && arq.getDateCreated && (agora - arq.getDateCreated()) < 30 * 60 * 1000) {
        var faltam = lista.some(function (x) { return x && [x.foto].concat(Array.isArray(x.fotos_extras) ? x.fotos_extras : []).filter(Boolean).some(function (r) { return !porNome[String(r).trim().toLowerCase()]; }); });
        if (faltam) { esperando = true; return; }
      }
      var res = { arquivo: arq.getName(), origem: origem, quando: agora.toISOString(), cadastrados: [], avisos: [] }, novos = [];
      if (!lista) res.avisos.push('O arquivo não tem a lista "itens" no formato esperado.');
      else lista.slice(0, 300).forEach(function (x, i) {
        try {
          var p = itemDaEntrada_(base, x, porNome, fotos, novos, res.avisos, i + 1);
          res.cadastrados.push({ codigo: p.codigo, nome: p.nome, no_site: !!(p.publicar && p.revisao !== 'Pendente') });
        } catch (e) { res.avisos.push('Item ' + (i + 1) + ': ' + e.message); }
      });
      if (novos.length) { adicionarObjetos_(ABA.PRODUTOS, novos); base.produtos = base.produtos.concat(novos); }
      total += novos.length; lidos++;
      erros = erros.concat(res.avisos.map(function (a) { return arq.getName() + ': ' + a; }));
      feitos.push(arq.getId());
      try { arq.moveTo(proc); } catch (eM) { try { arq.setTrashed(true); } catch (eX) { } }
      proc.createFile(Utilities.newBlob(JSON.stringify(res, null, 1), 'application/json', 'resultado_' + arq.getName()));
    });
    if (lidos) {
      props.setProperty('ENTRADA_LIDOS', JSON.stringify(feitos.slice(-150)));
      CacheService.getScriptCache().remove(CHAVE_CACHE_CATALOGO);
      registrarLog_('Entrada', 'entrada_importada', total + ' itens (' + origem + ')');
      props.setProperty('ULTIMA_ENTRADA', JSON.stringify({ quando: agora.toISOString(), itens: total, origem: origem, avisos: erros.slice(0, 5) }));
    }
    return { importados: total, arquivos: lidos, erros: erros, esperando: esperando };
  } finally { lock.releaseLock(); }
}

function itemDaEntrada_(base, x, porNome, pastaFotos, novos, avisos, n) {
  if (!x || typeof x !== 'object') throw new Error('item vazio.');
  var nome = String(x.nome || '').replace(/\s+/g, ' ').trim();
  if (!nome) throw new Error('sem nome.');
  var ids = [], faltou = [], semLink = [];
  [x.foto].concat(Array.isArray(x.fotos_extras) ? x.fotos_extras : []).filter(Boolean).forEach(function (ref) {
    var k = String(ref).trim().toLowerCase(), f = porNome[k];
    if (!f) { faltou.push(String(ref)); return; }
    var usar = f;
    /* arquivo de outra conta (pasta compartilhada): se não der para mover, usa uma cópia do dono do sistema */
    try { f.moveTo(pastaFotos); } catch (e) { try { usar = f.makeCopy(f.getName(), pastaFotos); try { f.setTrashed(true); } catch (e2) { } } catch (e3) { usar = f; } }
    if (!tornarPublico_(usar)) semLink.push(String(ref));
    ids.push(usar.getId()); delete porNome[k];
  });
  if (semLink.length) avisos.push('Item ' + n + ' (' + String(x.nome || '').trim() + '): não consegui deixar a foto pública (' + semLink.join(', ') + '). Sem isso ela não aparece no site.');
  if (faltou.length) avisos.push('Item ' + n + ' (' + nome + '): foto não encontrada na Entrada: ' + faltou.join(', ') + '.');
  var preco = r2_(Math.max(0, num_(x.preco !== undefined ? x.preco : x.preco_anunciado)));
  var porPeca = verdadeiro_(x.valores_por_peca !== undefined ? x.valores_por_peca : x.preco_a_combinar);
  var querSite = x.publicar === undefined ? true : verdadeiro_(x.publicar);
  var agora = new Date();
  var novo = { codigo: proximoCodigo_(base, novos), qtd_inicial: 1, publicar: false, revisao: 'Pendente', criado_em: agora, atualizado_em: agora };
  aplicarCamposProduto_(novo, {
    nome: nome.slice(0, 120), descricao: limparTextoIA_(x.descricao, 600), categoria: daListaOuTexto_(x.categoria, listaConfig_(base.config.categorias), 60), estado: daListaOuTexto_(x.estado, listaConfig_(base.config.estados), 40),
    qtd_inicial: Math.max(1, Math.round(num_(x.quantidade)) || 1), preco_anunciado: preco, preco_minimo: x.minimo !== undefined ? x.minimo : 0, preco_ideal: x.ideal !== undefined ? x.ideal : 0,
    preco_a_combinar: porPeca, foto: ids[0] || '', fotos_extras: ids.slice(1).join(','), observacoes: String(x.observacoes || '').slice(0, 500)
  });
  var pronto = querSite && (preco > 0 || porPeca) && ids.length > 0;
  var pr = problemasPreco_(Object.assign({}, novo, { publicar: pronto }));
  if (pr.erros.length) { pronto = false; avisos.push('Item ' + n + ' (' + nome + '): ' + pr.erros.join(' ')); }
  novo.publicar = pronto; novo.revisao = pronto ? 'OK' : 'Pendente';
  novo.motivo_revisao = pronto ? '' : 'Chegou pela Entrada. ' + (!(preco > 0 || porPeca) ? 'Falta o preço. ' : '') + (!ids.length ? 'Falta a foto. ' : '') + (pr.erros.length ? pr.erros.join(' ') : '');
  novos.push(novo);
  return novo;
}

/** Chamado pelo gatilho diário. Ignora chamadas repetidas em menos de 12 horas. */
function backupAutomatico() {
  var ultimo = Number(PropertiesService.getScriptProperties().getProperty('ULTIMO_BACKUP') || 0);
  if (Date.now() - ultimo < 12 * 3600 * 1000) return;
  backup_('automático');
}

/* ============================================================
 *  CONFIGURAÇÃO INICIAL
 * ============================================================ */

function configurar_(ss) {
  var props = PropertiesService.getScriptProperties();
  props.setProperty('SPREADSHEET_ID', ss.getId());
  _cache.ss = ss;
  try { ss.setSpreadsheetTimeZone('America/Sao_Paulo'); } catch (e) { }
  Object.keys(COLUNAS).forEach(function (nome) { garantirAba_(ss, nome, COLUNAS[nome]); });
  var cfgSh = ss.getSheetByName(ABA.CONFIG);
  var existentes = {};
  lerObjetos_(ABA.CONFIG).forEach(function (r) { existentes[String(r.chave).trim()] = true; });
  var novos = CONFIG_PADRAO.filter(function (c) { return !existentes[c[0]]; })
    .map(function (c) { return { chave: c[0], valor: c[1], descricao: c[2] }; });
  adicionarObjetos_(ABA.CONFIG, novos);
  cfgSh.setColumnWidth(1, 180); cfgSh.setColumnWidth(2, 420); cfgSh.setColumnWidth(3, 420);
  if (!props.getProperty('TOKEN_SECRET')) props.setProperty('TOKEN_SECRET', Utilities.getUuid() + Utilities.getUuid());
  if (!props.getProperty('SALT')) props.setProperty('SALT', Utilities.getUuid());
  Object.keys(PASTAS).forEach(function (k) { pasta_(k); });
  var padrao = ss.getSheetByName('Página1') || ss.getSheetByName('Sheet1') || ss.getSheetByName('Planilha1');
  if (padrao && padrao.getLastRow() === 0 && ss.getSheets().length > 1) { try { ss.deleteSheet(padrao); } catch (e) { } }
}

function garantirAba_(ss, nome, colunas) {
  var sh = ss.getSheetByName(nome);
  if (!sh) sh = ss.insertSheet(nome);
  var lc = sh.getLastColumn();
  var cab = lc ? sh.getRange(1, 1, 1, lc).getValues()[0].map(function (c) { return String(c).trim(); }) : [];
  var faltando = colunas.filter(function (c) { return cab.indexOf(c) < 0; });
  if (faltando.length) {
    sh.getRange(1, cab.length + 1, 1, faltando.length).setValues([faltando]);
    cab = cab.concat(faltando);
  }
  sh.setFrozenRows(1);
  sh.getRange(1, 1, 1, cab.length).setFontWeight('bold').setBackground('#f1ede8');
  var f = FORMATOS[nome] || {};
  var linhas = Math.max(1, sh.getMaxRows() - 1);
  function fmt(lista, formato) {
    (lista || []).forEach(function (c) {
      var i = cab.indexOf(c);
      if (i >= 0) sh.getRange(2, i + 1, linhas, 1).setNumberFormat(formato);
    });
  }
  fmt(f.texto, '@');
  fmt(f.dinheiro, '"R$" #,##0.00');
  fmt(f.data, 'dd/MM/yyyy HH:mm');
  delete _cache.cab[nome];
  delete _cache.abas[nome];
  return sh;
}

function definirSenha_(senha) {
  var props = PropertiesService.getScriptProperties();
  if (!props.getProperty('SALT')) props.setProperty('SALT', Utilities.getUuid());
  if (!props.getProperty('TOKEN_SECRET')) props.setProperty('TOKEN_SECRET', Utilities.getUuid() + Utilities.getUuid());
  props.setProperty('ADMIN_HASH', hashSenha_(senha, props.getProperty('SALT')));
}

/* ============================================================
 *  WEB APP
 * ============================================================ */

function doGet(e) {
  var p = (e && e.parameter) || {};
  var caminho = String((e && e.pathInfo) || '').toLowerCase();
  if (p.page === 'admin' || p.admin !== undefined || caminho === 'admin' || caminho === 'painel') {
    var srcA = htmlDoSistema_('Admin');
    var adm = (srcA ? HtmlService.createHtmlOutput(srcA) : HtmlService.createHtmlOutputFromFile('Admin'))
      .setTitle('Painel · v' + APP_REVISAO)
      .addMetaTag('viewport', 'width=device-width, initial-scale=1');
    try { var cfgA = lerConfig_(); if (cfgA.logo) adm.setFaviconUrl('https://drive.google.com/thumbnail?id=' + encodeURIComponent(cfgA.logo) + '&sz=w64'); } catch (eF) { }
    return adm;
  }
  var dados;
  try {
    dados = catalogoPublico_();
  } catch (err) {
    dados = { erro: 'Catálogo indisponível no momento. Tente de novo em instantes.', produtos: [], combos: [], categorias: [], config: {} };
  }
  var srcC = htmlDoSistema_('Catalogo');
  var t = srcC ? HtmlService.createTemplate(srcC) : HtmlService.createTemplateFromFile('Catalogo');
  t.dadosJson = jsonSeguro_(dados);
  t.produtoInicial = jsonSeguro_(String(p.p || p.produto || '').toUpperCase().slice(0, 30));
  var nome = (dados.config && dados.config.nome_loja) || 'Catálogo';
  var saida = t.evaluate()
    .setTitle(nome)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
  /* ícone da aba com a logo (se o Apps Script recusar o endereço, fica o ícone padrão) */
  try { if (dados.config && dados.config.logo) saida.setFaviconUrl('https://drive.google.com/thumbnail?id=' + encodeURIComponent(dados.config.logo) + '&sz=w64'); } catch (eF) { }
  return saida;
}

/** HTML vindo do instalador (Drive da loja). Sem instalador, usa os arquivos do projeto. */
function htmlDoSistema_(nome) {
  try { if (typeof FONTE_HTML_ === 'function') return FONTE_HTML_(nome) || null; } catch (e) { }
  return null;
}
/** Versão do sistema e do instalador. verificar=true consulta se há versão nova (internet). */
function infoSistema_(verificar) {
  if (typeof cascaInfo_ !== 'function') return { modo: 'colado', instalada: APP_REVISAO };
  var r = cascaInfo_(!!verificar);
  r.instalada = r.instalada || APP_REVISAO;
  return r;
}
function atualizarSistemaAcao_(usuario) {
  if (typeof cascaAtualizar_ !== 'function') throw new Error('Este sistema foi instalado colando os arquivos. Para atualizar pelo painel, troque o código pelo instalador.');
  var r = cascaAtualizar_('painel, ' + usuario);
  try { registrarLog_(usuario, 'sistema_atualizado', r.versao); } catch (e) { }
  return { ok: true, msg: 'Versão ' + r.versao + ' instalada. Abra o painel de novo para usar a versão nova.', sistema: { atualizado: r.versao, notas: r.notas } };
}
function voltarSistemaAcao_(usuario) {
  if (typeof cascaVoltar_ !== 'function') throw new Error('Este sistema foi instalado colando os arquivos.');
  var v = cascaVoltar_();
  try { registrarLog_(usuario, 'sistema_voltou', v); } catch (e) { }
  return { ok: true, msg: 'O sistema voltou para a versão ' + v + '. Abra o painel de novo.', sistema: { atualizado: v } };
}

/** Público: dados do catálogo (só campos permitidos). */
function getCatalogo() {
  return catalogoPublico_();
}

/** Público: login do painel. Devolve um token de sessão de 30 dias. */
function login(nome, senha) {
  var props = PropertiesService.getScriptProperties();
  var hash = props.getProperty('ADMIN_HASH');
  if (!hash) throw new Error('A senha do painel ainda não foi definida. Na planilha, use o menu Catálogo > 2. Definir senha do painel.');
  var cache = CacheService.getScriptCache();
  var falhas = Number(cache.get('login_falhas') || 0);
  if (falhas >= 20) throw new Error('Muitas tentativas erradas. Aguarde 15 minutos.');
  if (hashSenha_(String(senha || ''), props.getProperty('SALT')) !== hash) {
    cache.put('login_falhas', String(falhas + 1), 900);
    Utilities.sleep(800);
    throw new Error('Senha incorreta.');
  }
  var n = String(nome || '').replace(/\s+/g, ' ').trim().slice(0, 40) || 'Admin';
  registrarLog_(n, 'login', '');
  return { token: criarToken_(n), usuario: n };
}

/** Público: todas as operações do painel passam por aqui e exigem token válido. */
function api(token, acao, dados) { /* marca-1.2.3 */
  var usuario = verificarToken_(token);
  dados = dados || {};
  var semTrava = { carregar: 1, fotoBase64: 1, gerarPdf: 1, salvarArquivo: 1, backup: 1, verificar: 1, diagnostico: 1, erroCliente: 1 };
  try {
    if (semTrava[acao]) return executarAcao_(usuario, acao, dados);
    var trava = LockService.getScriptLock();
    if (!trava.tryLock(25000)) throw new Error('O sistema está ocupado com outra operação. Tente de novo em alguns segundos.');
    try {
      var r = executarAcao_(usuario, acao, dados);
      CacheService.getScriptCache().remove(CHAVE_CACHE_CATALOGO);
      return r;
    } finally {
      trava.releaseLock();
    }
  } catch (err) {
    if (acao !== 'carregar') registrarLog_(usuario, 'erro', acao + ': ' + String((err && err.message) || err));
    throw err;
  }
}

function executarAcao_(usuario, acao, d) { /* marca-1.2.3 */
  switch (acao) {
    case 'verificar': return { ok: true, usuario: usuario };
    case 'diagnostico': return diagnostico_(usuario);
    case 'erroCliente': registrarLog_(usuario, 'erro_no_painel', String((d && d.msg) || '').slice(0, 400)); return { ok: true };
    case 'carregar': try { importarEntrada_('painel'); } catch (eE) { } return { ok: true, dados: dadosAdmin_(usuario) };
    case 'importarEntrada': return importarEntradaAcao_(usuario);
    case 'ligarEntradaAuto': return ligarEntradaAuto_(usuario);
    case 'salvarProduto': return salvarProduto_(usuario, d);
    case 'excluirProduto': return excluirProduto_(usuario, d);
    case 'mesclarProdutos': return mesclarProdutos_(usuario, d);
    case 'salvarFoto': return salvarFoto_(usuario, d);
    case 'criarItemFoto': return criarItemFoto_(usuario, d);
    case 'sugerirComIA': return sugerirComIA_(usuario, d);
    case 'salvarIA': return salvarIA_(usuario, d);
    case 'testarIA': return testarIA_(usuario, d);
    case 'promptManual': return promptManualAcao_(usuario, d);
    case 'aplicarRespostaIA': return aplicarRespostaIA_(usuario, d);
    case 'salvarLogo': return salvarLogo_(usuario, d);
    case 'salvarSiteVendido': return salvarSiteVendido_(usuario, d);
    case 'registrarVenda': return registrarVenda_(usuario, d);
    case 'atualizarVenda': return atualizarVenda_(usuario, d);
    case 'editarItensVenda': return editarItensVenda_(usuario, d);
    case 'cancelarVenda': return atualizarVenda_(usuario, { id: d.id, status: 'Cancelado', motivo: d.motivo });
    case 'salvarCombo': return salvarCombo_(usuario, d);
    case 'excluirCombo': return excluirCombo_(usuario, d);
    case 'pedidoStatus': return pedidoStatus_(usuario, d);
    case 'salvarConfig': return salvarConfig_(usuario, d);
    case 'importarProdutos': return importarProdutos_(usuario, d);
    case 'carregarInventarioInicial': return carregarInventarioInicial_(usuario);
    case 'fotoBase64': return fotoBase64_(d);
    case 'salvarArquivo': return salvarArquivo_(usuario, d);
    case 'gerarPdf': return gerarPdf_(usuario);
    case 'backup': return { ok: true, msg: 'Backup salvo na pasta Backups do Drive.', url: backup_('painel, ' + usuario) };
    case 'sistemaVersao': return { ok: true, sistema: infoSistema_(true) };
    case 'atualizarSistema': return atualizarSistemaAcao_(usuario);
    case 'voltarSistema': return voltarSistemaAcao_(usuario);
    default: throw new Error('Ação desconhecida: ' + acao);
  }
}

function resposta_(usuario, msg, extra) { /* marca-1.2.3 */
  SpreadsheetApp.flush();
  var r = { ok: true, msg: msg, dados: dadosAdmin_(usuario) };
  if (extra) Object.keys(extra).forEach(function (k) { r[k] = extra[k]; });
  return r;
}

/* ============================================================
 *  AUTENTICAÇÃO
 * ============================================================ */

function hashSenha_(senha, salt) {
  var atual = String(salt || '') + '|' + senha;
  for (var i = 0; i < 300; i++) {
    atual = bytesHex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, atual + '|' + senha, Utilities.Charset.UTF_8));
  }
  return atual;
}

function bytesHex_(bytes) {
  return bytes.map(function (b) { var v = (b + 256) % 256; return (v < 16 ? '0' : '') + v.toString(16); }).join('');
}

function chaveAssinatura_() {
  var props = PropertiesService.getScriptProperties();
  return String(props.getProperty('TOKEN_SECRET') || '') + '|' + String(props.getProperty('ADMIN_HASH') || '');
}

function assinar_(texto) {
  var bytes = Utilities.computeHmacSha256Signature(texto, chaveAssinatura_());
  return Utilities.base64EncodeWebSafe(bytes).replace(/=+$/, '');
}

function criarToken_(nome) {
  var payload = JSON.stringify({ n: nome, e: Date.now() + 30 * 24 * 3600 * 1000 });
  var p64 = Utilities.base64EncodeWebSafe(payload, Utilities.Charset.UTF_8).replace(/=+$/, '');
  return p64 + '.' + assinar_(p64);
}

function verificarToken_(token) {
  if (!token || typeof token !== 'string' || token.indexOf('.') < 1) throw new Error('SESSAO_EXPIRADA');
  if (!PropertiesService.getScriptProperties().getProperty('ADMIN_HASH')) throw new Error('SESSAO_EXPIRADA');
  var partes = token.split('.');
  if (partes.length !== 2 || assinar_(partes[0]) !== partes[1]) throw new Error('SESSAO_EXPIRADA');
  var p64 = partes[0];
  while (p64.length % 4) p64 += '=';
  var payload;
  try {
    payload = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(p64)).getDataAsString('UTF-8'));
  } catch (e) { throw new Error('SESSAO_EXPIRADA'); }
  if (!payload || !payload.e || payload.e < Date.now()) throw new Error('SESSAO_EXPIRADA');
  return String(payload.n || 'Admin');
}

/* ============================================================
 *  PLANILHA: LEITURA E ESCRITA
 * ============================================================ */

var _cache = { ss: null, abas: {}, cab: {} };

function ss_() { /* marca-1.2.3 */
  if (_cache.ss) return _cache.ss;
  if (ID_PLANILHA) { try { _cache.ss = SpreadsheetApp.openById(ID_PLANILHA); return _cache.ss; } catch (e) { } }
  var id = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  if (id) {
    _cache.ss = SpreadsheetApp.openById(id);
  } else {
    var ativa = null;
    try { ativa = SpreadsheetApp.getActiveSpreadsheet(); } catch (e) { }
    if (!ativa) throw new Error('Sistema ainda não configurado. Abra a planilha e use o menu Catálogo > 1. Configurar sistema.');
    _cache.ss = ativa;
  }
  return _cache.ss;
}

function aba_(nome) {
  if (_cache.abas[nome]) return _cache.abas[nome];
  var sh = ss_().getSheetByName(nome);
  if (!sh) throw new Error('Aba "' + nome + '" não encontrada. Rode o menu Catálogo > 1. Configurar sistema.');
  _cache.abas[nome] = sh;
  return sh;
}

function fuso_() {
  try { return ss_().getSpreadsheetTimeZone() || 'America/Sao_Paulo'; } catch (e) { return 'America/Sao_Paulo'; }
}

function cabecalho_(nome) {
  if (!_cache.cab[nome]) {
    var sh = aba_(nome);
    var lc = sh.getLastColumn();
    _cache.cab[nome] = lc ? sh.getRange(1, 1, 1, lc).getValues()[0].map(function (c) { return String(c).trim(); }) : [];
  }
  return _cache.cab[nome];
}

function lerObjetos_(nome) {
  var sh = aba_(nome);
  var ul = sh.getLastRow(), uc = sh.getLastColumn();
  if (ul < 1 || uc < 1) return [];
  var valores = sh.getRange(1, 1, ul, uc).getValues();
  var cab = valores[0].map(function (c) { return String(c).trim(); });
  _cache.cab[nome] = cab;
  var out = [];
  for (var i = 1; i < valores.length; i++) {
    var r = valores[i];
    var vazio = true;
    for (var j = 0; j < r.length; j++) { if (r[j] !== '' && r[j] !== null) { vazio = false; break; } }
    if (vazio) continue;
    var o = { _linha: i + 1, _raw: r };
    for (var k = 0; k < cab.length; k++) { if (cab[k]) o[cab[k]] = r[k]; }
    out.push(o);
  }
  return out;
}

function celula_(v) {
  if (v === null || v === undefined) return '';
  if (typeof v === 'string' && /^[=]/.test(v)) return "'" + v;
  return v;
}

function linhaDe_(nome, obj) {
  var cab = cabecalho_(nome);
  return cab.map(function (c, j) {
    if (c && Object.prototype.hasOwnProperty.call(obj, c)) return celula_(obj[c]);
    return obj._raw ? obj._raw[j] : '';
  });
}

function salvarObjeto_(nome, obj) {
  var linha = linhaDe_(nome, obj);
  aba_(nome).getRange(obj._linha, 1, 1, linha.length).setValues([linha]);
}

function adicionarObjetos_(nome, objs) {
  if (!objs || !objs.length) return;
  var sh = aba_(nome);
  var linhas = objs.map(function (o) { return linhaDe_(nome, o); });
  var inicio = sh.getLastRow() + 1;
  sh.getRange(inicio, 1, linhas.length, linhas[0].length).setValues(linhas);
  objs.forEach(function (o, i) { o._linha = inicio + i; });
}

function excluirLinhas_(nome, linhas) {
  var sh = aba_(nome);
  linhas.slice().sort(function (a, b) { return b - a; }).forEach(function (l) {
    if (sh.getMaxRows() - sh.getFrozenRows() <= 1) sh.getRange(l, 1, 1, sh.getLastColumn()).clearContent();
    else sh.deleteRow(l);
  });
}

function registrarLog_(usuario, acao, detalhe) {
  try { aba_(ABA.LOG).appendRow([new Date(), usuario, acao, String(detalhe || '').slice(0, 500)]); } catch (e) { }
}

function lerConfig_() {
  var cfg = {};
  CONFIG_PADRAO.forEach(function (c) { cfg[c[0]] = c[1]; });
  try {
    lerObjetos_(ABA.CONFIG).forEach(function (r) {
      var k = String(r.chave || '').trim();
      if (k) cfg[k] = String(r.valor === null || r.valor === undefined ? '' : r.valor);
    });
  } catch (e) { }
  return cfg;
}

function carregarBase_() {
  var produtos = lerObjetos_(ABA.PRODUTOS).filter(function (p) { return String(p.codigo || '').trim() !== ''; });
  var vendas = lerObjetos_(ABA.VENDAS).filter(function (v) { return String(v.id || '').trim() !== ''; });
  var itens = lerObjetos_(ABA.ITENS).filter(function (i) { return String(i.venda_id || '').trim() !== ''; });
  var combos = lerObjetos_(ABA.COMBOS).filter(function (c) { return String(c.id || '').trim() !== ''; });
  var base = montarBase_(produtos, vendas, itens, combos, lerConfig_());
  var pedidos = [];
  try { pedidos = lerObjetos_(ABA.PEDIDOS).filter(function (r) { return String(r.id || '').trim() !== ''; }); } catch (e) { }
  base.pedidos = pedidos.map(normalizarPedido_);
  return base;
}

/* ============================================================
 *  CARRINHO E VISITAS
 * ============================================================ */

function normalizarPedido_(r) {
  function lista(v) { try { var a = typeof v === 'string' ? JSON.parse(v || '[]') : v; return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  var dia = r.dia instanceof Date ? Utilities.formatDate(r.dia, fuso_(), 'yyyy-MM-dd') : String(r.dia || '').trim().slice(0, 10);
  var st = String(r.status || '').trim();
  return {
    id: String(r.id).trim(), criado_em: r.criado_em, nome: String(r.nome || ''), whatsapp: String(r.whatsapp || '').replace(/\D/g, ''),
    dia: dia, horario: String(r.horario || '').trim().slice(0, 5), itens: normalizarItens_(lista(r.itens)),
    combos: lista(r.combos).map(function (c) { return String(c && c.id || c || '').trim(); }).filter(Boolean),
    total: r2_(r.total), observacao: String(r.observacao || ''), status: STATUS_PEDIDO.indexOf(st) >= 0 ? st : 'Novo', atualizado_em: r.atualizado_em,
    venda_id: String(r.venda_id || '').trim()
  };
}

function hoje_(tz) { return Utilities.formatDate(new Date(), tz || fuso_(), 'yyyy-MM-dd'); }

/** Janela de visitas do dia (dia no formato yyyy-MM-dd). Devolve { ini: 'HH:mm', fim: 'HH:mm' } ou null. */
/** Lê um intervalo "11:00-19:00" (aceita "11-19", "11h às 19h"). Devolve { ini, fim } ou null. */
function intervaloHoras_(txt) {
  var m = /(\d{1,2})(?:[:h](\d{2}))?\s*h?\s*(?:-|–|a|as|às|ate|até)\s*(\d{1,2})(?:[:h](\d{2}))?/i.exec(String(txt || ''));
  if (!m) return null;
  function hm(h, mm) { return ('0' + Number(h)).slice(-2) + ':' + ('0' + Number(mm || 0)).slice(-2); }
  var j = { ini: hm(m[1], m[2]), fim: hm(m[3], m[4]) };
  if (j.ini >= j.fim || j.fim > '24:00') return null;
  return j;
}

/** Horário de visitas de cada dia (0 = domingo ... 6 = sábado). null = sem visitas nesse dia. */
function gradeVisitas_(cfg) {
  var g = null;
  try { var o = JSON.parse(String(cfg.horarios_visita || '')); if (o && typeof o === 'object') g = o; } catch (e) { }
  var out = [];
  for (var d = 0; d < 7; d++) {
    if (g) out.push(intervaloHoras_(g[d] || g[String(d)] || ''));
    else out.push(intervaloHoras_(d === 0 || d === 6 ? cfg.horario_fim_de_semana : cfg.horario_semana));
  }
  return out;
}

/** Datas sem visitas (aaaa-mm-dd), em ordem. Aceita também dd/mm/aaaa. */
function datasFechadas_(cfg) {
  var vistas = {};
  String(cfg.datas_fechadas || '').split(/[\n,;]+/).forEach(function (x) {
    x = x.trim(); var m;
    if ((m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(x))) vistas[x] = 1;
    else if ((m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(x))) vistas[m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2)] = 1;
  });
  return Object.keys(vistas).sort();
}

function janelaVisita_(dia, cfg, tz) {
  var md = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dia || ''));
  if (!md) return null;
  if (datasFechadas_(cfg).indexOf(dia) >= 0) return null;
  var dow = new Date(Date.UTC(+md[1], +md[2] - 1, +md[3])).getUTCDay();
  return gradeVisitas_(cfg)[dow];
}

/** Pedidos que ainda contam como interesse: não cancelados, sem visita registrada e com dia de hoje em diante. */
function pedidosAtivos_(base, tz) {
  var hoje = hoje_(tz);
  return (base.pedidos || []).filter(function (p) { return p.status === 'Novo' && p.dia >= hoje; });
}

/** Quantas pessoas diferentes têm cada produto num carrinho fechado e ativo. */
function interessePorProduto_(base, tz) {
  var cont = {};
  pedidosAtivos_(base, tz).forEach(function (p) {
    var cods = {};
    p.itens.forEach(function (it) { cods[it.codigo] = 1; });
    p.combos.forEach(function (id) { var c = base.comboPorId[id]; if (c) c.lista.forEach(function (it) { cods[it.codigo] = 1; }); });
    Object.keys(cods).forEach(function (k) { cont[k] = (cont[k] || 0) + 1; });
  });
  return cont;
}

/** Público: a pessoa fecha o carrinho e avisa o dia e o horário em que pretende vir. Não reserva nada. */
function fecharCarrinho(d) {
  d = d || {};
  if (String(d.site || '').trim()) return { ok: true, id: '', msg: 'Recebido.' };
  var nome = String(d.nome || '').replace(/\s+/g, ' ').trim().slice(0, 60);
  if (nome.length < 2) throw new Error('Escreva o seu nome.');
  var whats = normalizarWhats_(d.whatsapp);
  if (whats.length < 12 || whats.length > 13) throw new Error('Confira o WhatsApp, com DDD. Ex.: 48 99999-9999');
  var cache = CacheService.getScriptCache();
  var recentes = Number(cache.get('carrinhos_recentes') || 0);
  if (recentes >= 40) throw new Error('Muitos pedidos ao mesmo tempo. Tente de novo em alguns minutos.');
  var trava = LockService.getScriptLock();
  if (!trava.tryLock(20000)) throw new Error('O sistema está ocupado. Tente de novo em alguns segundos.');
  try {
    var tz = fuso_();
    var base = carregarBase_();
    var cfg = base.config;
    var dia = String(d.dia || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dia)) throw new Error('Escolha o dia da visita.');
    var hoje = hoje_(tz);
    var limite = dataMaisDias_(Math.max(1, num_(cfg.dias_agendamento) || 14), tz);
    if (dia < hoje || dia > limite) throw new Error('Escolha um dia entre hoje e ' + limite.split('-').reverse().join('/') + '.');
    var horario = String(d.horario || '').trim();
    var jan = janelaVisita_(dia, cfg, tz);
    if (!jan) throw new Error('Não teremos visitas nesse dia. Escolha outro dia.');
    if (!/^\d{2}:\d{2}$/.test(horario) || horario < jan.ini || horario >= jan.fim) throw new Error('Escolha um horário dentro do horário de visitas desse dia (' + jan.ini + ' às ' + jan.fim + ').');
    var itens = [], fora = [], total = 0;
    normalizarItens_(d.itens || []).forEach(function (it) {
      var p = base.mapa[it.codigo];
      if (!p || !p.publicar || p.revisao === 'Pendente' || !(p.preco_anunciado > 0 || p.preco_a_combinar) || p.qtd_disponivel <= 0) { fora.push(it.codigo); return; }
      var q = Math.min(it.quantidade, p.qtd_disponivel);
      itens.push({ codigo: p.codigo, quantidade: q });
      total += p.preco_a_combinar ? 0 : p.preco_anunciado * q;
    });
    var combos = [];
    (Array.isArray(d.combos) ? d.combos : []).forEach(function (id) {
      var c = base.comboPorId[String(id || '').trim()];
      var ok = c && c.publico && c.lista.length && c.lista.every(function (it) { var p = base.mapa[it.codigo]; return p && p.qtd_disponivel >= it.quantidade; });
      if (!ok) { fora.push(String(id)); return; }
      if (combos.indexOf(c.id) < 0) {
        combos.push(c.id);
        total += c.preco_final > 0 ? c.preco_final : c.lista.reduce(function (s, it) { var q = base.mapa[it.codigo]; return s + (q.preco_a_combinar ? 0 : q.preco_anunciado) * it.quantidade; }, 0);
      }
    });
    if (!itens.length && !combos.length) throw new Error('Os itens do seu carrinho não estão mais disponíveis. Atualize a página.');
    var mesmos = pedidosAtivos_(base, tz).filter(function (p) { return p.whatsapp === whats; });
    if (mesmos.length >= 3) throw new Error('Este WhatsApp já tem 3 visitas marcadas. Fale com a gente para mudar.');
    if (!ss_().getSheetByName(ABA.PEDIDOS)) garantirAba_(ss_(), ABA.PEDIDOS, COLUNAS.Pedidos);
    var agora = new Date();
    var obj = {
      id: proximoId_(base.pedidos, 'P', 4), criado_em: agora, nome: nome, whatsapp: whats, dia: dia, horario: horario,
      itens: JSON.stringify(itens), combos: JSON.stringify(combos), total: r2_(total),
      observacao: String(d.observacao || '').trim().slice(0, 300), status: 'Novo', atualizado_em: agora
    };
    adicionarObjetos_(ABA.PEDIDOS, [obj]);
    registrarLog_('Site', 'carrinho_fechado', obj.id + ' ' + nome + ' ' + dia + ' ' + horario);
    cache.put('carrinhos_recentes', String(recentes + 1), 600);
    cache.remove(CHAVE_CACHE_CATALOGO);
    return { ok: true, id: obj.id, dia: dia, horario: horario, total: obj.total, itens: itens, combos: combos, fora: fora };
  } finally {
    trava.releaseLock();
  }
}

/** Marca a visita como "veio" e guarda o número da venda feita a partir dela. */
function ligarVendaAVisita_(pedidoId, vendaId) {
  try {
    garantirColunas_(ABA.PEDIDOS);
    var r = lerObjetos_(ABA.PEDIDOS).filter(function (x) { return String(x.id || '').trim() === pedidoId; })[0];
    if (!r) return;
    var atuais = String(r.venda_id || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean);
    if (atuais.indexOf(vendaId) < 0) atuais.push(vendaId);
    r.venda_id = atuais.join(', '); r.status = 'Veio'; r.atualizado_em = new Date();
    salvarObjeto_(ABA.PEDIDOS, r);
  } catch (e) { }
}

function pedidoStatus_(usuario, d) {
  var st = String(d.status || '').trim();
  if (STATUS_PEDIDO.indexOf(st) < 0) throw new Error('Situação inválida.');
  garantirColunas_(ABA.PEDIDOS);
  var lista = lerObjetos_(ABA.PEDIDOS);
  var r = lista.filter(function (x) { return String(x.id || '').trim() === String(d.id || '').trim(); })[0];
  if (!r) throw new Error('Visita ' + d.id + ' não encontrada.');
  r.status = st; r.atualizado_em = new Date();
  salvarObjeto_(ABA.PEDIDOS, r);
  registrarLog_(usuario, 'visita_' + st.toLowerCase().replace(/\s+/g, '_'), r.id + ' ' + r.nome);
  CacheService.getScriptCache().remove(CHAVE_CACHE_CATALOGO);
  return resposta_(usuario, 'Visita de ' + r.nome + ': ' + NOME_STATUS_PEDIDO[st] + '.');
}

/* ============================================================
 *  REGRAS DE NEGÓCIO (funções puras)
 * ============================================================ */

function num_(v) {
  if (typeof v === 'number') return isFinite(v) ? v : 0;
  if (v === null || v === undefined || v === true || v === false) return 0;
  var s = String(v).trim().replace(/R\$/gi, '').replace(/\s/g, '');
  if (!s) return 0;
  if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  var n = parseFloat(s);
  return isFinite(n) ? n : 0;
}

function r2_(n) { return Math.round(num_(n) * 100) / 100; }

function verdadeiro_(v) {
  if (v === true) return true;
  if (v === false || v === null || v === undefined) return false;
  return /^(true|verdadeiro|sim|s|1|x|yes|y|ok)$/i.test(String(v).trim());
}

function normStatus_(s) {
  var t = String(s || '').trim().toLowerCase();
  for (var i = 0; i < STATUS_VENDA.length; i++) { if (STATUS_VENDA[i].toLowerCase() === t) return STATUS_VENDA[i]; }
  return String(s || '').trim();
}

function ativo_(status) { return status === 'Reservado' || status === 'Vendido' || status === 'Entregue'; }

function listaFotos_(v) {
  if (Array.isArray(v)) return v.map(String).filter(Boolean);
  return String(v || '').split(/[,\n]/).map(function (s) { return s.trim(); }).filter(Boolean);
}

function montarBase_(produtos, vendas, itens, combos, config) {
  var mapa = {};
  produtos.forEach(function (p) {
    p.codigo = String(p.codigo).trim().toUpperCase();
    p.nome = String(p.nome == null ? '' : p.nome);
    p.qtd_inicial = Math.max(0, Math.round(num_(p.qtd_inicial)));
    p.preco_ideal = r2_(p.preco_ideal);
    p.preco_minimo = r2_(p.preco_minimo);
    p.preco_anunciado = r2_(p.preco_anunciado);
    p.publicar = (p.publicar === '' || p.publicar === null || p.publicar === undefined) ? true : verdadeiro_(p.publicar);
    p.preco_a_combinar = (p.preco_a_combinar === '' || p.preco_a_combinar === null || p.preco_a_combinar === undefined) ? false : verdadeiro_(p.preco_a_combinar);
  p.site_vendido = String(p.site_vendido || '').trim().toLowerCase(); if (p.site_vendido !== 'mostrar' && p.site_vendido !== 'esconder') p.site_vendido = '';
    p.revisao = /pend/i.test(String(p.revisao || '')) ? 'Pendente' : 'OK';
    p.qtd_reservada = 0; p.qtd_vendida = 0; p.qtd_entregue = 0; p.valor_vendido = 0;
    mapa[p.codigo] = p;
  });
  var vendaPorId = {};
  vendas.forEach(function (v) {
    v.id = String(v.id).trim();
    v.status = normStatus_(v.status);
    v.tipo = String(v.tipo || '') || 'Individual';
    v.valor_total = r2_(v.valor_total);
    v.valor_recebido = r2_(v.valor_recebido);
    var formaBruta = String(v.forma_pagamento || '');
    v.forma_pagamento = formaPagamento_(formaBruta);
    v.parcelas = v.forma_pagamento === 'Crédito' ? (Math.round(num_(v.parcelas)) || 1) : '';
    v.valor_cobrado = (v.valor_cobrado === '' || v.valor_cobrado === null || v.valor_cobrado === undefined) ? '' : r2_(v.valor_cobrado);
    v.taxa_cartao = (v.taxa_cartao === '' || v.taxa_cartao === null || v.taxa_cartao === undefined) ? '' : r2_(v.taxa_cartao);
    v.itens = [];
    vendaPorId[v.id] = v;
  });
  itens.forEach(function (it) {
    it.venda_id = String(it.venda_id).trim();
    it.codigo = String(it.codigo).trim().toUpperCase();
    it.quantidade = Math.max(0, Math.round(num_(it.quantidade)));
    it.preco_ideal_un = r2_(it.preco_ideal_un);
    it.preco_minimo_un = r2_(it.preco_minimo_un);
    it.preco_anunciado_un = r2_(it.preco_anunciado_un);
    it.valor_linha = r2_(it.valor_linha);
    var v = vendaPorId[it.venda_id];
    if (!v) return;
    v.itens.push(it);
    var p = mapa[it.codigo];
    if (!p) return;
    if (v.status === 'Reservado') p.qtd_reservada += it.quantidade;
    else if (v.status === 'Vendido' || v.status === 'Entregue') {
      p.qtd_vendida += it.quantidade;
      p.valor_vendido = r2_(p.valor_vendido + it.valor_linha);
      if (v.status === 'Entregue') p.qtd_entregue += it.quantidade;
    }
  });
  produtos.forEach(function (p) {
    p.qtd_disponivel = Math.max(0, p.qtd_inicial - p.qtd_reservada - p.qtd_vendida);
    p.status = statusProduto_(p);
  });
  var comboPorId = {};
  combos.forEach(function (c) {
    c.id = String(c.id).trim();
    c.lista = normalizarItens_(c.itens);
    c.preco_final = r2_(c.preco_final);
    c.publico = verdadeiro_(c.publico);
    comboPorId[c.id] = c;
  });
  return { produtos: produtos, mapa: mapa, vendas: vendas, vendaPorId: vendaPorId, itens: itens, combos: combos, comboPorId: comboPorId, config: config };
}

function statusProduto_(p) {
  if (p.qtd_disponivel > 0) return 'Disponível';
  if (p.qtd_reservada > 0) return 'Reservado';
  if (p.qtd_vendida > 0) return p.qtd_entregue >= p.qtd_vendida ? 'Entregue' : 'Vendido';
  return 'Sem estoque';
}

function statusPagamento_(v) {
  if (v.status === 'Cancelado') return '-';
  if (v.valor_recebido <= 0) return 'Pendente';
  if (v.valor_recebido + 0.004 >= v.valor_total) return 'Pago';
  return 'Parcial';
}

function statusRetirada_(v) {
  if (v.status === 'Vendido') return 'Aguardando retirada';
  if (v.status === 'Entregue') return 'Retirado';
  if (v.status === 'Reservado') return 'Reservado';
  return '-';
}

function normalizarItens_(lista) {
  if (typeof lista === 'string') { try { lista = JSON.parse(lista || '[]'); } catch (e) { lista = []; } }
  var acc = {}, ordem = [];
  (Array.isArray(lista) ? lista : []).forEach(function (it) {
    var cod = String((it && it.codigo) || '').trim().toUpperCase();
    var q = Math.round(num_(it && it.quantidade));
    if (!cod || q <= 0) return;
    if (!acc[cod]) { acc[cod] = 0; ordem.push(cod); }
    acc[cod] += q;
  });
  return ordem.map(function (c) { return { codigo: c, quantidade: acc[c] }; });
}

/** Distribui o valor total entre as linhas, proporcional ao preço anunciado (centavos exatos). */
function ratear_(linhas, total) {
  var pesos = linhas.map(function (l) {
    return (l.preco_anunciado_un || l.preco_ideal_un || l.preco_minimo_un || 0) * l.quantidade;
  });
  var soma = pesos.reduce(function (a, b) { return a + b; }, 0);
  if (soma <= 0) { pesos = linhas.map(function (l) { return l.quantidade || 1; }); soma = pesos.reduce(function (a, b) { return a + b; }, 0); }
  var totC = Math.round(num_(total) * 100);
  var exatos = pesos.map(function (w) { return totC * w / soma; });
  var base = exatos.map(function (x) { return Math.floor(x + 1e-9); });
  var resto = totC - base.reduce(function (a, b) { return a + b; }, 0);
  var ordem = exatos.map(function (x, i) { return { i: i, f: x - base[i] }; })
    .sort(function (a, b) { return (b.f - a.f) || (a.i - b.i); });
  for (var k = 0; k < resto; k++) base[ordem[k % ordem.length].i] += 1;
  return base.map(function (c) { return c / 100; });
}

function somas_(linhas) {
  var s = { ideal: 0, minimo: 0, anunciado: 0 };
  linhas.forEach(function (l) {
    s.ideal += l.preco_ideal_un * l.quantidade;
    s.minimo += l.preco_minimo_un * l.quantidade;
    s.anunciado += l.preco_anunciado_un * l.quantidade;
  });
  s.ideal = r2_(s.ideal); s.minimo = r2_(s.minimo); s.anunciado = r2_(s.anunciado);
  return s;
}

/**
 * Monta as linhas de uma venda a partir do que veio do painel: itens do inventário, itens fora do site
 * (viram produtos novos, já vendidos) e valores combinados por linha. Não grava nada: quem chama decide.
 * vendaAtual: na edição, as unidades dessa venda contam como disponíveis e os preços de referência dela são mantidos.
 */
function prepararItensVenda_(base, d, vendaId, vendaAtual) {
  var itens = normalizarItens_(d.itens);
  var avulsos = normalizarAvulsos_(d.avulsos);
  if (!itens.length && !avulsos.length) throw new Error('Selecione pelo menos um produto.');
  if (itens.length) checarEstoque_(base, itens, vendaAtual ? vendaAtual.id : null);
  var antigas = {};
  if (vendaAtual) vendaAtual.itens.forEach(function (l) { antigas[l.codigo] = l; });
  var agoraP = new Date(), novosProdutos = [];
  avulsos.forEach(function (a) {
    var un = r2_(a.valor / a.quantidade);
    var np = { codigo: proximoCodigo_(base, novosProdutos), qtd_inicial: a.quantidade, publicar: false, revisao: 'OK', criado_em: agoraP, atualizado_em: agoraP };
    aplicarCamposProduto_(np, { nome: a.nome, categoria: 'Outros', descricao: '', estado: '', preco_ideal: un, preco_minimo: un, preco_anunciado: un,
      foto: '', fotos_extras: '', foto_origem: '', motivo_revisao: '', observacoes: 'Fora do site. Criado na venda ' + vendaId + '.' });
    np.publicar = false; np.revisao = 'OK';
    novosProdutos.push(np);
    itens.push({ codigo: np.codigo, quantidade: a.quantidade, avulso: true, valor: a.valor });
  });
  var vl = d.valoresLinha && typeof d.valoresLinha === 'object' ? d.valoresLinha : {};
  var linhas = itens.map(function (it) {
    if (it.avulso) {
      var np = novosProdutos.filter(function (x) { return x.codigo === it.codigo; })[0];
      vl[it.codigo] = it.valor;
      return { codigo: it.codigo, quantidade: it.quantidade, preco_ideal_un: np.preco_ideal, preco_minimo_un: np.preco_minimo, preco_anunciado_un: np.preco_anunciado };
    }
    var ant = antigas[it.codigo], p = base.mapa[it.codigo];
    var ref = ant || { preco_ideal_un: p.preco_ideal > 0 ? p.preco_ideal : p.preco_anunciado, preco_minimo_un: p.preco_minimo, preco_anunciado_un: p.preco_anunciado };
    return { codigo: it.codigo, quantidade: it.quantidade, preco_ideal_un: ref.preco_ideal_un, preco_minimo_un: ref.preco_minimo_un, preco_anunciado_un: ref.preco_anunciado_un };
  });
  var s = somas_(linhas);
  var valor = (d.valor_total === '' || d.valor_total === null || d.valor_total === undefined) ? s.anunciado : r2_(d.valor_total);
  /* Valores combinados item a item: quando vêm para todos os itens, valem eles, e o total é a soma. */
  var porLinha = linhas.every(function (l) { var x = vl[l.codigo]; return x !== undefined && x !== null && x !== '' && num_(x) >= 0; });
  if (porLinha) valor = r2_(linhas.reduce(function (t, l) { return t + r2_(vl[l.codigo]); }, 0));
  if (valor < 0) throw new Error('Valor inválido.');
  var aloc = porLinha ? linhas.map(function (l) { return r2_(vl[l.codigo]); }) : ratear_(linhas, valor);
  /* Item com "valores por peça": o valor fechado vira o preço anunciado da linha (não conta como desconto). */
  var mudouRef = false;
  linhas.forEach(function (l, i) {
    var p = base.mapa[l.codigo];
    if (!p || !p.preco_a_combinar || !(l.quantidade > 0)) return;
    var un = r2_(aloc[i] / l.quantidade);
    l.preco_anunciado_un = un; l.preco_ideal_un = un; mudouRef = true;
  });
  if (mudouRef) s = somas_(linhas);
  return { itens: itens, linhas: linhas, novosProdutos: novosProdutos, s: s, valor: valor, aloc: aloc };
}

/** Troca os itens de uma venda já registrada (tirar, pôr, mudar quantidade e valores), sem cancelar e refazer. */
function editarItensVenda_(usuario, d) {
  garantirColunas_(ABA.VENDAS);
  var base = carregarBase_();
  var tz = fuso_();
  var id = String(d.id || '').trim();
  var v = base.vendaPorId[id];
  if (!v) throw new Error('Venda ' + id + ' não encontrada.');
  if (v.status === 'Cancelado') throw new Error('Essa venda está cancelada. Reative antes de mexer nos itens.');
  var status = d.status ? normStatus_(d.status) : v.status;
  if (['Reservado', 'Vendido', 'Entregue'].indexOf(status) < 0) throw new Error('Status inválido.');
  var prep = prepararItensVenda_(base, d, id, v);
  if (prep.valor + 0.004 < prep.s.minimo && !d.confirmarAbaixoMinimo) {
    return { ok: false, confirmar: 'O valor de R$ ' + moeda_(prep.valor) + ' está abaixo da soma dos preços mínimos (R$ ' + moeda_(prep.s.minimo) + '). Salvar mesmo assim?' };
  }
  var antes = v.itens.map(function (l) { return l.quantidade + 'x ' + l.codigo; }).join(', ') + ' R$ ' + moeda_(v.valor_total);
  if (prep.novosProdutos.length) {
    adicionarObjetos_(ABA.PRODUTOS, prep.novosProdutos);
    prep.novosProdutos.forEach(function (np) { registrarLog_(usuario, 'produto_criado', np.codigo + ' ' + np.nome + ' (fora do site, venda ' + id + ')'); });
  }
  excluirLinhas_(ABA.ITENS, v.itens.map(function (l) { return l._linha; }));
  adicionarObjetos_(ABA.ITENS, prep.linhas.map(function (l, i) {
    return { venda_id: id, codigo: l.codigo, quantidade: l.quantidade, preco_ideal_un: l.preco_ideal_un, preco_minimo_un: l.preco_minimo_un, preco_anunciado_un: l.preco_anunciado_un, valor_linha: prep.aloc[i] };
  }));
  var agora = new Date();
  v.tipo = prep.itens.length > 1 ? 'Combo' : 'Individual';
  if (Object.prototype.hasOwnProperty.call(d, 'combo_nome')) v.combo_nome = v.tipo === 'Combo' ? (String(d.combo_nome || '').trim() || v.combo_nome || 'Combo') : '';
  else if (v.tipo === 'Combo' && !v.combo_nome) v.combo_nome = 'Venda de ' + prep.itens.length + ' itens';
  v.valor_total = prep.valor;
  ['comprador', 'contato', 'observacoes'].forEach(function (c) {
    if (Object.prototype.hasOwnProperty.call(d, c)) v[c] = String(d[c] === null || d[c] === undefined ? '' : d[c]).trim();
  });
  if (Object.prototype.hasOwnProperty.call(d, 'forma_pagamento')) v.forma_pagamento = formaPagamento_(d.forma_pagamento);
  if (Object.prototype.hasOwnProperty.call(d, 'parcelas')) v.parcelas = d.parcelas;
  aplicarPagamento_(v, base.config);
  if (Object.prototype.hasOwnProperty.call(d, 'canal')) v.canal = canalVenda_(d.canal, v.canal || '');
  if (Object.prototype.hasOwnProperty.call(d, 'valor_recebido')) v.valor_recebido = r2_(Math.max(0, num_(d.valor_recebido)));
  if (v.valor_recebido > v.valor_total) v.valor_recebido = v.valor_total;
  if (status !== v.status) {
    if ((status === 'Vendido' || status === 'Entregue') && !v.data_venda) v.data_venda = agora;
    if (status === 'Entregue' && !v.data_entrega) v.data_entrega = agora;
    if (status === 'Vendido') v.data_entrega = '';
    if (status === 'Reservado') { v.data_venda = ''; v.data_entrega = ''; }
    v.status = status;
  }
  if (status === 'Reservado') v.reservado_ate = String(d.reservado_ate || v.reservado_ate || '').slice(0, 10) || dataMaisDias_(base.config.validade_reserva_dias || 3, tz);
  else v.reservado_ate = '';
  v.atualizado_em = agora;
  salvarObjeto_(ABA.VENDAS, v);
  registrarLog_(usuario, 'venda_itens_editados', id + ' antes: ' + antes + ' | depois: ' + prep.itens.map(function (i) { return i.quantidade + 'x ' + i.codigo; }).join(', ') + ' R$ ' + moeda_(prep.valor));
  CacheService.getScriptCache().remove(CHAVE_CACHE_CATALOGO);
  return resposta_(usuario, id + ' atualizada com os itens novos.', { vendaId: id });
}

/** Garante que existe estoque. Se vendaIdIgnorar vier, as unidades dessa venda voltam ao disponível para o cálculo. */
function checarEstoque_(base, itens, vendaIdIgnorar) {
  var precisa = {};
  itens.forEach(function (it) { precisa[it.codigo] = (precisa[it.codigo] || 0) + it.quantidade; });
  Object.keys(precisa).forEach(function (cod) {
    var p = base.mapa[cod];
    if (!p) throw new Error('Produto ' + cod + ' não encontrado.');
    var disp = p.qtd_disponivel;
    if (vendaIdIgnorar) {
      var v = base.vendaPorId[vendaIdIgnorar];
      if (v && ativo_(v.status)) v.itens.forEach(function (l) { if (l.codigo === cod) disp += l.quantidade; });
    }
    if (precisa[cod] > disp) {
      throw new Error('Estoque insuficiente para ' + cod + ' (' + p.nome + '): disponível ' + disp + ', pedido ' + precisa[cod] + '.');
    }
  });
}

/** Itens vendidos que não estão no site: [{ nome, valor, quantidade }]. */
function normalizarAvulsos_(lista) {
  if (!Array.isArray(lista)) return [];
  return lista.map(function (a) {
    var nome = String((a && a.nome) || '').replace(/\s+/g, ' ').trim().slice(0, 80);
    var q = Math.max(1, Math.min(999, Math.round(num_(a && a.quantidade) || 1)));
    var valor = r2_(Math.max(0, num_(a && a.valor)));
    return { nome: nome, quantidade: q, valor: valor };
  }).filter(function (a) { return a.nome; }).slice(0, 30);
}

function proximoCodigo_(base, extras) {
  var pref = String(base.config.prefixo_codigo || 'TF').toUpperCase().replace(/[^A-Z0-9]/g, '') || 'TF';
  var re = new RegExp('^' + pref + '-(\\d+)$');
  var max = 0;
  base.produtos.concat(extras || []).forEach(function (p) {
    var m = re.exec(String(p.codigo || ''));
    if (m) max = Math.max(max, parseInt(m[1], 10));
  });
  return pref + '-' + String(max + 1).padStart(3, '0');
}

function proximoId_(lista, prefixo, digitos) {
  var max = 0;
  var re = new RegExp('^' + prefixo + '-(\\d+)$');
  lista.forEach(function (o) { var m = re.exec(String(o.id || '')); if (m) max = Math.max(max, parseInt(m[1], 10)); });
  return prefixo + '-' + String(max + 1).padStart(digitos, '0');
}

function normalizarWhats_(v) {
  var d = String(v || '').replace(/\D/g, '');
  if (d.length === 10 || d.length === 11) d = '55' + d;
  return d;
}

function dataMaisDias_(dias, tz) {
  var d = new Date(Date.now() + Math.max(0, num_(dias)) * 24 * 3600 * 1000);
  return Utilities.formatDate(d, tz, 'yyyy-MM-dd');
}

function parseDataCliente_(s, tz) {
  var t = String(s || '').trim();
  if (!t) return '';
  var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(t);
  if (!m) return '';
  return Utilities.parseDate(m[1] + '-' + m[2] + '-' + m[3] + ' 12:00', tz, 'yyyy-MM-dd HH:mm');
}

/** Converte para objeto simples que pode ir ao navegador (sem Date, sem campos internos). */
function limpar_(o, tz) {
  if (o instanceof Date) return isNaN(o.getTime()) ? '' : Utilities.formatDate(o, tz, "yyyy-MM-dd'T'HH:mm:ss");
  if (Array.isArray(o)) return o.map(function (x) { return limpar_(x, tz); });
  if (o && typeof o === 'object') {
    var r = {};
    Object.keys(o).forEach(function (k) { if (k.charAt(0) !== '_') r[k] = limpar_(o[k], tz); });
    return r;
  }
  return o;
}

function dadosAdmin_(usuario, base) {
  base = base || carregarBase_();
  var tz = fuso_();
  return {
    usuario: usuario,
    versao: APP_VERSAO,
    config: base.config,
    produtos: base.produtos.map(function (p) { return limpar_(p, tz); }),
    vendas: base.vendas.map(function (v) {
      var o = limpar_(v, tz);
      o.pagamento = statusPagamento_(v);
      o.retirada = statusRetirada_(v);
      return o;
    }),
    combos: base.combos.map(function (c) { return limpar_(c, tz); }),
    pedidos: (base.pedidos || []).map(function (p) { return limpar_(p, tz); }),
    hoje: hoje_(tz),
    urlCatalogo: urlCatalogo_(base.config),
    urlPlanilha: ss_().getUrl(),
    urlAdmin: urlApp_() ? urlApp_() + '?page=admin' : '',
    qtdInventarioInicial: INVENTARIO_INICIAL.length,
    ia: iaStatus_(base.config),
    plataforma: modoPlataforma_(),
    sistema: infoSistema_(false),
    planilhaNome: (function () { try { return ss_().getName(); } catch (e) { return ''; } })(),
    entrada: modoPlataforma_() ? statusEntrada_() : null,
    agora: Utilities.formatDate(new Date(), tz, "yyyy-MM-dd'T'HH:mm:ss")
  };
}

function urlApp_() {
  try { return ScriptApp.getService().getUrl() || ''; } catch (e) { return ''; }
}

function urlCatalogo_(cfg) {
  return String((cfg && cfg.url_catalogo) || '').trim() || urlApp_();
}

/* ============================================================
 *  CATÁLOGO PÚBLICO
 * ============================================================ */

function catalogoPublico_() {
  var cache = CacheService.getScriptCache();
  var c = cache.get(CHAVE_CACHE_CATALOGO);
  if (c) { try { return JSON.parse(c); } catch (e) { } }
  var base = carregarBase_();
  var out = montarCatalogo_(base, urlCatalogo_(base.config), fuso_(), urlApp_(), { incluirVendidos: true });
  var s = JSON.stringify(out);
  if (s.length < 95000) { try { cache.put(CHAVE_CACHE_CATALOGO, s, 60); } catch (e) { } }
  return out;
}

/** Só campos públicos. Nunca inclui preço mínimo, preço ideal, compradores, vendas ou observações.
 *  Com incluirVendidos, itens que já tiveram venda ou reserva e acabaram continuam no site com a marca Vendido ou Reservado. */
function montarCatalogo_(base, url, tz, urlApp, opcoes) {
  var incluirVendidos = !!(opcoes && opcoes.incluirVendidos);
  var cfg = base.config;
  var ordemCat = String(cfg.categorias || '').split(/\n|\|/).map(function (s) { return s.trim(); }).filter(Boolean);
  function posCat(c) { var i = ordemCat.indexOf(c); return i < 0 ? 999 : i; }
  var regraVendidos = vendidosNoSite_(cfg);
  var produtos = base.produtos
    .filter(function (p) {
      if (!(p.publicar && p.revisao !== 'Pendente' && (p.preco_anunciado > 0 || p.preco_a_combinar))) return false;
      if (p.qtd_disponivel > 0) return true;
      /* esgotado: aparece com a marca Vendido/Reservado conforme a regra geral, ou a exceção do próprio item */
      return incluirVendidos && (p.qtd_vendida > 0 || p.qtd_reservada > 0) && (p.site_vendido === 'mostrar' || (p.site_vendido !== 'esconder' && regraVendidos));
    })
    .map(function (p) {
      return {
        situacao: p.qtd_disponivel > 0 ? 'disponivel' : (p.qtd_reservada > 0 ? 'reservado' : 'vendido'),
        codigo: p.codigo,
        nome: String(p.nome || ''),
        categoria: String(p.categoria || '') || 'Outros',
        descricao: String(p.descricao || ''),
        estado: String(p.estado || ''),
        preco: p.preco_a_combinar ? 0 : p.preco_anunciado,
        aCombinar: !!p.preco_a_combinar,
        disponivel: p.qtd_disponivel,
        foto: String(p.foto || ''),
        fotos: listaFotos_(p.fotos_extras)
      };
    })
    .sort(function (a, b) {
      return (posCat(a.categoria) - posCat(b.categoria)) || ((a.disponivel > 0 ? 0 : 1) - (b.disponivel > 0 ? 0 : 1)) || (a.codigo < b.codigo ? -1 : a.codigo > b.codigo ? 1 : 0);
    });
  var pub = {};
  produtos.forEach(function (p) { pub[p.codigo] = p; });
  var combos = base.combos.filter(function (c) { return c.publico && c.lista.length; }).map(function (c) {
    var ok = c.lista.every(function (it) { return pub[it.codigo] && pub[it.codigo].disponivel >= it.quantidade; });
    var acabou = c.lista.every(function (it) { return pub[it.codigo] && pub[it.codigo].disponivel === 0; });
    if (!ok && !acabou) return null;
    var situacao = ok ? 'disponivel' : (c.lista.some(function (it) { return pub[it.codigo].situacao === 'reservado'; }) ? 'reservado' : 'vendido');
    // Combo com item "a combinar" só aparece se tiver preço final próprio.
    var temCombinar = c.lista.some(function (it) { return pub[it.codigo].aCombinar; });
    if (temCombinar && !(c.preco_final > 0)) return null;
    var separado = temCombinar ? c.preco_final : r2_(c.lista.reduce(function (s, it) { return s + pub[it.codigo].preco * it.quantidade; }, 0));
    return {
      id: c.id, nome: String(c.nome || ''), descricao: String(c.descricao || ''), situacao: situacao,
      preco: c.preco_final > 0 ? c.preco_final : separado, precoSeparado: separado,
      itens: c.lista.map(function (it) { return { codigo: it.codigo, quantidade: it.quantidade, nome: pub[it.codigo].nome, foto: pub[it.codigo].foto }; })
    };
  }).filter(Boolean).sort(function (a, b) { return (a.situacao === 'disponivel' ? 0 : 1) - (b.situacao === 'disponivel' ? 0 : 1); });
  var categorias = [];
  produtos.forEach(function (p) { if (categorias.indexOf(p.categoria) < 0) categorias.push(p.categoria); });
  // Catálogo vazio só conta como esgotado quando todas as unidades acabaram de verdade.
  var emPreparacao = !(base.produtos.length && base.produtos.every(function (p) { return p.qtd_disponivel === 0; }));
  return {
    emPreparacao: emPreparacao,
    config: {
      nome_loja: cfg.nome_loja || '', whatsapp: normalizarWhats_(cfg.whatsapp), instagram: String(cfg.instagram || '').replace(/^@/, ''),
      subtitulo_catalogo: cfg.subtitulo_catalogo || '',
      logo: String(cfg.logo || ''), cor_principal: String(cfg.cor_principal || ''), cor_fundo: String(cfg.cor_fundo || ''), esconder_nome: verdadeiro_(cfg.esconder_nome),
      local_retirada: cfg.local_retirada || '', rodape_catalogo: cfg.rodape_catalogo || '', url: url || '',
      admin: urlApp ? urlApp + '?page=admin' : '', pagamento: textoPagamentoSite_(cfg)
    },
    produtos: produtos,
    combos: combos,
    abaCombos: verdadeiro_(cfg.aba_combos === undefined ? 'sim' : cfg.aba_combos) && combos.length > 0,
    abas: abasSite_(cfg).map(function (a) { return { id: a.id, nome: a.nome, itens: a.itens.filter(function (c) { return pub[c]; }) }; }).filter(function (a) { return a.itens.length; }),
    categorias: categorias,
    interesse: incluirVendidos ? interessePorProduto_(base, tz || fuso_()) : {},
    visitas: { semana: String(cfg.horario_semana || ''), fimDeSemana: String(cfg.horario_fim_de_semana || ''), dias: Math.max(1, num_(cfg.dias_agendamento) || 14), hoje: hoje_(tz || fuso_()),
      grade: gradeVisitas_(cfg), fechadas: datasFechadas_(cfg).filter(function (x) { return x >= hoje_(tz || fuso_()); }) },
    atualizado: Utilities.formatDate(new Date(), tz || 'America/Sao_Paulo', "dd/MM/yyyy 'às' HH:mm")
  };
}

function jsonSeguro_(obj) {
  return JSON.stringify(obj).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
}

/* ============================================================
 *  PRODUTOS
 * ============================================================ */

/** Na importação: mínimo acima do anúncio recusa a linha; sem preço anunciado só avisa (o item fica fora do site até ter preço). */
function conferirPrecoImportado_(p, avisos, i) {
  var pr = problemasPreco_(p, {});
  if (pr.erros.length) return pr.erros.join(' ').replace(/^[^:]*: /, '');
  if (p.publicar && !(num_(p.preco_anunciado) > 0) && !p.preco_a_combinar && p.preco_ideal > 0) avisos.push('Linha ' + (i + 2) + ': ' + (p.codigo || p.nome) + ' está sem preço anunciado e só aparece no site depois de ter preço.');
  return '';
}

function aplicarCamposProduto_(alvo, origem) {
  CAMPOS_PRODUTO.forEach(function (c) {
    if (!Object.prototype.hasOwnProperty.call(origem, c)) return;
    var v = origem[c];
    if (c === 'qtd_inicial') v = Math.max(0, Math.round(num_(v)));
    else if (c === 'preco_a_combinar') v = (v === '' || v === null || v === undefined) ? false : verdadeiro_(v);
    else if (c === 'site_vendido') { v = String(v || '').trim().toLowerCase(); v = v === 'mostrar' || v === 'esconder' ? v : ''; }
    else if (c.indexOf('preco_') === 0) v = r2_(Math.max(0, num_(v)));
    else if (c === 'publicar') v = (v === '' || v === null || v === undefined) ? true : verdadeiro_(v);
    else if (c === 'revisao') v = /pend/i.test(String(v || '')) ? 'Pendente' : 'OK';
    else if (c === 'fotos_extras') v = listaFotos_(v).join(',');
    else v = String(v === null || v === undefined ? '' : v).trim();
    alvo[c] = v;
  });
}

function salvarProduto_(usuario, d) {
  garantirColunas_(ABA.PRODUTOS);
  var base = carregarBase_();
  var e = d.produto || {};
  var cod = String(e.codigo || '').trim().toUpperCase();
  var p = cod ? base.mapa[cod] : null;
  var agora = new Date();
  if (p) {
    aplicarCamposProduto_(p, e);
    var comprometido = p.qtd_reservada + p.qtd_vendida;
    if (p.qtd_inicial < comprometido) {
      throw new Error('A quantidade de ' + cod + ' não pode ficar abaixo de ' + comprometido + ' (unidades já reservadas ou vendidas).');
    }
    if (!String(p.nome).trim()) throw new Error('O nome do produto é obrigatório.');
    var prob = problemasPreco_(p, e);
    if (prob.erros.length) throw new Error(prob.erros.join(' '));
    p.atualizado_em = agora;
    salvarObjeto_(ABA.PRODUTOS, p);
    registrarLog_(usuario, 'produto_editado', cod + ' ' + JSON.stringify(e).slice(0, 300));
    return resposta_(usuario, 'Produto ' + cod + ' salvo.', { codigo: cod });
  }
  if (cod && !/^[A-Z0-9][A-Z0-9_.\-]{0,29}$/.test(cod)) throw new Error('Código inválido. Use letras, números e hífen.');
  var novo = { codigo: cod || proximoCodigo_(base), qtd_inicial: 1, publicar: true, revisao: 'OK', criado_em: agora, atualizado_em: agora };
  aplicarCamposProduto_(novo, e);
  if (!novo.nome) throw new Error('O nome do produto é obrigatório.');
  var probN = problemasPreco_(novo);
  if (probN.erros.length) throw new Error(probN.erros.join(' '));
  adicionarObjetos_(ABA.PRODUTOS, [novo]);
  registrarLog_(usuario, 'produto_criado', novo.codigo + ' ' + novo.nome);
  return resposta_(usuario, 'Produto ' + novo.codigo + ' criado.', { codigo: novo.codigo });
}

function excluirProduto_(usuario, d) {
  var base = carregarBase_();
  var cod = String(d.codigo || '').trim().toUpperCase();
  var p = base.mapa[cod];
  if (!p) throw new Error('Produto ' + cod + ' não encontrado.');
  var temAtivas = base.itens.some(function (it) {
    var v = base.vendaPorId[it.venda_id];
    return it.codigo === cod && v && ativo_(v.status);
  });
  if (temAtivas) throw new Error('Este produto tem reservas ou vendas ativas. Para tirar do site, desmarque "Mostrar no site".');
  excluirLinhas_(ABA.PRODUTOS, [p._linha]);
  registrarLog_(usuario, 'produto_excluido', cod + ' ' + p.nome);
  return resposta_(usuario, 'Produto ' + cod + ' excluído.');
}

/** Junta um item em outro. somar=true soma as quantidades (unidades diferentes); false = era foto repetida da mesma peça. */
function mesclarProdutos_(usuario, d) {
  var base = carregarBase_();
  var o = base.mapa[String(d.origem || '').trim().toUpperCase()];
  var de = base.mapa[String(d.destino || '').trim().toUpperCase()];
  if (!o || !de) throw new Error('Escolha os dois produtos.');
  if (o.codigo === de.codigo) throw new Error('Escolha produtos diferentes.');
  var temVendas = base.itens.some(function (it) { var v = base.vendaPorId[it.venda_id]; return it.codigo === o.codigo && v && ativo_(v.status); });
  if (temVendas) throw new Error(o.codigo + ' tem reservas ou vendas ativas e não pode ser removido.');
  if (verdadeiro_(d.somar)) de.qtd_inicial = de.qtd_inicial + o.qtd_inicial;
  var extras = listaFotos_(de.fotos_extras);
  [o.foto].concat(listaFotos_(o.fotos_extras)).forEach(function (f) {
    if (f && f !== de.foto && extras.indexOf(f) < 0) extras.push(f);
  });
  if (!de.foto && extras.length) de.foto = extras.shift();
  de.fotos_extras = extras.join(',');
  if (o.foto_origem && String(de.foto_origem).indexOf(String(o.foto_origem)) < 0) {
    de.foto_origem = [de.foto_origem, o.foto_origem].filter(Boolean).join(' | ');
  }
  de.atualizado_em = new Date();
  salvarObjeto_(ABA.PRODUTOS, de);
  excluirLinhas_(ABA.PRODUTOS, [o._linha]);
  registrarLog_(usuario, verdadeiro_(d.somar) ? 'produtos_agrupados' : 'duplicata_removida', o.codigo + ' -> ' + de.codigo);
  return resposta_(usuario, verdadeiro_(d.somar)
    ? o.codigo + ' agrupado em ' + de.codigo + ' (' + de.qtd_inicial + ' unidades).'
    : o.codigo + ' removido como duplicata de ' + de.codigo + '.');
}

/* ============================================================
 *  FOTOS E ARQUIVOS NO DRIVE
 * ============================================================ */

function pasta_(tipo) {
  var props = PropertiesService.getScriptProperties();
  var chave = 'PASTA_' + tipo;
  var id = props.getProperty(chave);
  if (id) { try { var f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (e) { } }
  var nova = pastaRaiz_().createFolder(PASTAS[tipo] || tipo);
  props.setProperty(chave, nova.getId());
  return nova;
}

function pastaRaiz_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('PASTA_RAIZ');
  if (id) { try { var f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (e) { } }
  var pai;
  try {
    var it = DriveApp.getFileById(ss_().getId()).getParents();
    pai = it.hasNext() ? it.next() : DriveApp.getRootFolder();
  } catch (e) { pai = DriveApp.getRootFolder(); }
  var nova = pai.createFolder('Catálogo - arquivos do sistema');
  props.setProperty('PASTA_RAIZ', nova.getId());
  return nova;
}

function tornarPublico_(arquivo) {
  try { arquivo.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); return true; } catch (e) { return false; }
}

function arquivoDeDataUrl_(dataUrl, nome, pasta, publico) {
  var m = /^data:([^;,]+);base64,(.+)$/.exec(String(dataUrl || ''));
  if (!m) throw new Error('Arquivo inválido.');
  var blob = Utilities.newBlob(Utilities.base64Decode(m[2]), m[1], nome);
  var arq = pasta.createFile(blob);
  var compartilhado = publico ? tornarPublico_(arq) : false;
  return { arquivo: arq, compartilhado: compartilhado };
}

function salvarFoto_(usuario, d) {
  var base = carregarBase_();
  var cod = String(d.codigo || '').trim().toUpperCase();
  var p = base.mapa[cod];
  if (!p) throw new Error('Produto ' + cod + ' não encontrado.');
  var stamp = Utilities.formatDate(new Date(), fuso_(), 'yyyyMMdd-HHmmss');
  var r = arquivoDeDataUrl_(d.dataUrl, cod + '_' + stamp + '.jpg', pasta_('FOTOS'), true);
  var id = r.arquivo.getId();
  var modo = d.modo || 'auto';
  if (modo === 'extra' || (modo === 'auto' && p.foto)) {
    var ex = listaFotos_(p.fotos_extras); ex.push(id); p.fotos_extras = ex.join(',');
  } else {
    p.foto = id;
  }
  p.atualizado_em = new Date();
  salvarObjeto_(ABA.PRODUTOS, p);
  registrarLog_(usuario, 'foto_adicionada', cod + ' ' + id);
  return resposta_(usuario, 'Foto salva em ' + cod + '.', {
    fotoId: id,
    aviso: r.compartilhado ? '' : 'Não consegui deixar a foto pública no Drive. Sem isso ela não aparece no catálogo. Verifique as permissões de compartilhamento da conta.'
  });
}

function blobFoto_(ref, largura) {
  ref = String(ref || '').trim();
  if (!ref) return null;
  if (/^https?:/i.test(ref)) {
    var r0 = UrlFetchApp.fetch(ref, { muteHttpExceptions: true });
    return r0.getResponseCode() === 200 ? r0.getBlob() : null;
  }
  try {
    var r = UrlFetchApp.fetch('https://drive.google.com/thumbnail?id=' + encodeURIComponent(ref) + '&sz=w' + (largura || 1200), {
      muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }
    });
    if (r.getResponseCode() === 200) {
      var b = r.getBlob();
      if (/^image\//.test(b.getContentType() || '')) return b;
    }
  } catch (e) { }
  try { return DriveApp.getFileById(ref).getBlob(); } catch (e2) { return null; }
}

function fotoBase64_(d) {
  var blob = blobFoto_(d.ref, d.largura || 1400);
  if (!blob) throw new Error('Não consegui abrir essa foto.');
  return { ok: true, dataUrl: 'data:' + (blob.getContentType() || 'image/jpeg') + ';base64,' + Utilities.base64Encode(blob.getBytes()) };
}

function salvarArquivo_(usuario, d) {
  var pasta = pasta_(d.pasta === 'BACKUPS' ? 'BACKUPS' : 'DIVULGACAO');
  var nome = String(d.nome || 'arquivo').replace(/[\\\/:*?"<>|]/g, '-').slice(0, 120);
  var r = arquivoDeDataUrl_(d.dataUrl, nome, pasta, verdadeiro_(d.publico));
  registrarLog_(usuario, 'arquivo_salvo', nome);
  return { ok: true, msg: 'Arquivo salvo no Drive.', url: r.arquivo.getUrl(), id: r.arquivo.getId() };
}

/* ============================================================
 *  MARCA DA LOJA
 * ============================================================ */

function salvarLogo_(usuario, d) {
  var id = '';
  if (d && d.dataUrl) {
    var r = arquivoDeDataUrl_(d.dataUrl, 'logo_' + Utilities.formatDate(new Date(), fuso_(), 'yyyyMMdd-HHmmss') + (/^data:image\/png/.test(d.dataUrl) ? '.png' : '.jpg'), pasta_('MARCA'), true);
    if (!r.compartilhado) throw new Error('Não consegui deixar a logo pública no Drive. Sem isso ela não aparece no site.');
    id = r.arquivo.getId();
  }
  var cfg = { logo: id };
  if (d && d.cor_principal !== undefined) cfg.cor_principal = d.cor_principal;
  if (d && d.cor_fundo !== undefined) cfg.cor_fundo = d.cor_fundo;
  salvarConfig_(usuario, { config: cfg });
  return resposta_(usuario, id ? 'Logo salva.' : 'Logo removida.', { logo: id });
}

/* ============================================================
 *  ITENS POR FOTO E AGENTE DE IA
 *  Cada foto vira um item em Revisão (fora do site). A IA olha a foto e
 *  sugere nome, descrição, categoria, estado e quantidade. A chave da IA
 *  fica nas propriedades do script, nunca na planilha nem no painel.
 * ============================================================ */

var IA_PADRAO = { gemini: 'gemini-flash-latest', openai: 'gpt-6-luna', claude: 'claude-haiku-5-5' };
var IA_NOMES = { gemini: 'Gemini', openai: 'ChatGPT', claude: 'Claude' };
function provedorIA_(v) { v = String(v || '').trim().toLowerCase(); return v === 'claude' || v === 'openai' ? v : 'gemini'; }

function iaConfig_(cfg) {
  var prov = provedorIA_(cfg && cfg.ia_provedor);
  var chave = PropertiesService.getScriptProperties().getProperty('IA_CHAVE_' + prov.toUpperCase()) || '';
  return { provedor: prov, chave: chave, modelo: String((cfg && cfg.ia_modelo) || '').trim() || IA_PADRAO[prov] };
}
function iaStatus_(cfg) {
  var c = iaConfig_(cfg);
  return { provedor: c.provedor, configurada: !!c.chave, final: c.chave ? c.chave.slice(-4) : '', modelo: c.modelo, padrao: IA_PADRAO[c.provedor] };
}

function salvarIA_(usuario, d) {
  var prov = provedorIA_(d.provedor);
  var props = PropertiesService.getScriptProperties();
  var chave = String(d.chave || '').trim();
  if (d.apagarChave) props.deleteProperty('IA_CHAVE_' + prov.toUpperCase());
  else if (chave) {
    if (!/^[A-Za-z0-9_\-.]{20,300}$/.test(chave)) throw new Error('Essa chave não parece certa. Copie de novo, sem espaços.');
    props.setProperty('IA_CHAVE_' + prov.toUpperCase(), chave);
  }
  salvarConfig_(usuario, { config: { ia_provedor: prov, ia_modelo: String(d.modelo || '').trim() } });
  registrarLog_(usuario, 'ia_configurada', prov + (chave ? ' (chave nova)' : '') + (d.apagarChave ? ' (chave apagada)' : ''));
  return resposta_(usuario, d.apagarChave ? 'Chave apagada.' : 'Agente de fotos salvo.');
}

function testarIA_(usuario, d) {
  var ia = iaConfig_(lerConfig_());
  var txt = chamarIA_(ia, [], 'Responda só com este JSON: {"ok": true}');
  var j = lerJsonIA_(txt);
  if (!j || j.ok !== true) throw new Error('A IA respondeu, mas de um jeito inesperado: ' + String(txt).slice(0, 120));
  return { ok: true, msg: 'Funcionando: ' + IA_NOMES[ia.provedor] + ' (' + ia.modelo + ') respondeu.' };
}

function chamarIA_(ia, imagens, prompt) {
  if (!ia.chave) throw new Error('O agente de fotos ainda não tem chave. Configure em Ajustes > Agente de fotos (IA).');
  var resp;
  if (ia.provedor === 'claude') {
    var content = imagens.map(function (im) { return { type: 'image', source: { type: 'base64', media_type: im.mime, data: im.dados } }; });
    content.push({ type: 'text', text: prompt });
    resp = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', {
      method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      headers: { 'x-api-key': ia.chave, 'anthropic-version': '2023-06-01' },
      payload: JSON.stringify({ model: ia.modelo, max_tokens: 900, messages: [{ role: 'user', content: content }] })
    });
  } else if (ia.provedor === 'openai') {
    var cont = [{ type: 'text', text: prompt }].concat(imagens.map(function (im) { return { type: 'image_url', image_url: { url: 'data:' + im.mime + ';base64,' + im.dados } }; }));
    resp = UrlFetchApp.fetch('https://api.openai.com/v1/chat/completions', {
      method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      headers: { Authorization: 'Bearer ' + ia.chave },
      payload: JSON.stringify({ model: ia.modelo, messages: [{ role: 'user', content: cont }], max_completion_tokens: 2000 })
    });
  } else {
    var parts = imagens.map(function (im) { return { inline_data: { mime_type: im.mime, data: im.dados } }; });
    parts.push({ text: prompt });
    resp = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(ia.modelo) + ':generateContent', {
      method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      headers: { 'x-goog-api-key': ia.chave },
      payload: JSON.stringify({ contents: [{ parts: parts }], generationConfig: { responseMimeType: 'application/json', temperature: 0.4 } })
    });
  }
  var cod = resp.getResponseCode(), bruto = resp.getContentText(), j = null;
  try { j = JSON.parse(bruto); } catch (e) { }
  if (cod !== 200) throw new Error(erroIA_(ia, cod, j));
  var out = '';
  if (ia.provedor === 'claude') out = ((j && j.content) || []).filter(function (c) { return c.type === 'text'; }).map(function (c) { return c.text; }).join('');
  else if (ia.provedor === 'openai') {
    var msg = ((((j && j.choices) || [])[0] || {}).message || {}).content;
    out = Array.isArray(msg) ? msg.map(function (c) { return c.text || ''; }).join('') : String(msg || '');
  } else {
    var cand = ((j && j.candidates) || [])[0] || {};
    out = (((cand.content || {}).parts) || []).filter(function (p) { return p.text && !p.thought; }).map(function (p) { return p.text; }).join('');
    if (!out && cand.finishReason) throw new Error('A IA não quis descrever essa foto (' + cand.finishReason + '). Preencha à mão.');
  }
  if (!out) throw new Error('A IA não devolveu texto. Tente de novo.');
  return out;
}

function erroIA_(ia, cod, j) {
  var msg = String((j && j.error && j.error.message) || '');
  if (/billing|credit|balance|insufficient_quota|current quota/i.test(msg)) return 'A conta da IA está sem crédito ou sem cobrança ativada. Coloque crédito na conta (Billing) e tente de novo.';
  if (cod === 401 || cod === 403 || /api key|api_key|x-api-key|authentication|permission|incorrect.*key/i.test(msg)) return 'A chave da IA foi recusada. Confira em Ajustes > Agente de fotos (IA).';
  if (cod === 429 || /quota|rate limit|resource_exhausted/i.test(msg)) return 'A IA pediu uma pausa (limite de uso). Espere um pouco e tente de novo.';
  if (cod === 404) return 'O modelo "' + ia.modelo + '" não está disponível. Em Ajustes > Agente de fotos, deixe o campo Modelo vazio para usar o padrão.';
  if (cod >= 500 || cod === 529) return 'O serviço da IA está instável agora. Tente de novo em alguns minutos.';
  return 'A IA respondeu com erro ' + cod + (msg ? ': ' + msg.slice(0, 160) : '.');
}

function lerJsonIA_(texto) {
  var t = String(texto || '').replace(/```(json)?/gi, '');
  var i = t.indexOf('{'), f = t.lastIndexOf('}');
  if (i < 0 || f <= i) return null;
  try { return JSON.parse(t.slice(i, f + 1)); } catch (e) { return null; }
}

function listaConfig_(v) { return String(v || '').split(/\n|\|/).map(function (x) { return x.trim(); }).filter(Boolean); }

function regrasIA_(cfg) {
  var cats = listaConfig_(cfg.categorias), ests = listaConfig_(cfg.estados);
  return [
    '- nome: curto e claro, como numa vitrine, até 60 caracteres. Ex.: "Cadeira de madeira com assento de palha".',
    '- descricao: 1 a 3 frases em português do Brasil: o que é, material, cor, estilo e marcas de uso visíveis. Medidas só se aparecerem na foto.',
    '- Não invente marca, época, autor ou material. Sem certeza, use "parece" ou deixe de fora.',
    (cats.length ? '- categoria: exatamente uma destas: ' + cats.join('; ') + '.' : '- categoria: uma palavra que agrupe o item.'),
    (ests.length ? '- estado: exatamente um destes, pelo que dá para ver: ' + ests.join('; ') + '.' : '- estado: como novo, bom, regular ou precisa de reparo.'),
    '- quantidade: quantas unidades IGUAIS estão à venda (ex.: 6 copos iguais = 6). Lote de peças diferentes vendido junto = 1.',
    '- duvidas: o que o dono precisa conferir (ex.: "confirmar se a lâmpada funciona"). Vazio se não houver.',
    '- Não use travessão nem emojis.'
  ];
}
function apresentacaoIA_(cfg) {
  var loja = String(cfg.nome_loja || '').trim(), sub = String(cfg.subtitulo_catalogo || '').trim();
  return 'Você ajuda a cadastrar itens à venda no catálogo online de uma loja' + (loja ? ' chamada ' + loja : '') + (sub ? ' (' + sub + ')' : '') + '.';
}
function promptIA_(cfg, nFotos) {
  return [apresentacaoIA_(cfg),
    (nFotos > 1 ? 'As fotos são do MESMO item, de ângulos diferentes.' : 'A foto mostra um item (ou um lote de peças vendido junto).'),
    'Responda só com um JSON, sem nenhum texto fora dele, neste formato:',
    '{"nome": "", "descricao": "", "categoria": "", "estado": "", "quantidade": 1, "duvidas": ""}',
    'Regras:'].concat(regrasIA_(cfg)).join('\n');
}
/** Pedido pronto para colar no ChatGPT, Claude, Gemini... junto com a folha de fotos. */
function promptManual_(cfg, codigos, nFolhas) {
  return [apresentacaoIA_(cfg),
    'Vou mandar ' + (nFolhas > 1 ? nFolhas + ' folhas' : 'uma folha') + ' de fotos. Cada foto tem um código escrito em cima (ex.: ' + codigos[0] + '). Cada código é um item diferente.',
    'Os códigos são: ' + codigos.join(', ') + '.',
    'Para CADA código, olhe a foto e responda com um único bloco de código JSON, sem texto antes ou depois, neste formato:',
    '[{"codigo": "' + codigos[0] + '", "nome": "", "descricao": "", "categoria": "", "estado": "", "quantidade": 1, "duvidas": ""}]',
    'Use exatamente os códigos da lista. Se não der para ver um item, coloque o código com "duvidas": "foto não ficou clara".',
    'Regras:'].concat(regrasIA_(cfg)).join('\n');
}

function limparTextoIA_(v, max) {
  return String(v == null ? '' : v).replace(/\s*[—–]\s*/g, ', ').replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '').replace(/\s+/g, ' ').trim().slice(0, max);
}
function escolherDaLista_(v, lista) {
  var t = String(v || '').trim().toLowerCase(); if (!t) return '';
  for (var i = 0; i < lista.length; i++) if (lista[i].toLowerCase() === t) return lista[i];
  for (var k = 0; k < lista.length; k++) if (lista[k].toLowerCase().indexOf(t) >= 0 || t.indexOf(lista[k].toLowerCase()) >= 0) return lista[k];
  return '';
}

function normalizarSugestao_(j, cfg) {
  return {
    nome: limparTextoIA_(j.nome, 80), descricao: limparTextoIA_(j.descricao, 600),
    categoria: escolherDaLista_(j.categoria, listaConfig_(cfg.categorias)) || limparTextoIA_(j.categoria, 40),
    estado: escolherDaLista_(j.estado, listaConfig_(cfg.estados)),
    quantidade: Math.min(999, Math.max(1, Math.round(num_(j.quantidade)) || 1)),
    duvidas: limparTextoIA_(j.duvidas, 300)
  };
}
function aplicarSugestao_(p, sug) {
  if (sug.nome) p.nome = sug.nome;
  if (sug.descricao) p.descricao = sug.descricao;
  if (sug.categoria) p.categoria = sug.categoria;
  if (sug.estado) p.estado = sug.estado;
  if (sug.quantidade > 1 && p.qtd_inicial <= 1 && !(p.qtd_vendida + p.qtd_reservada > 0)) p.qtd_inicial = sug.quantidade;
  p.motivo_revisao = ('Sugerido pela IA. Confira. ' + sug.duvidas).trim();
  p.atualizado_em = new Date();
  salvarObjeto_(ABA.PRODUTOS, p);
}
function codigoIA_(c) { return String(c || '').trim().toUpperCase().replace(/[\s_]+/g, '-'); }
/** Lê a resposta colada (uma lista em JSON, com ou sem bloco de código). */
function lerListaIA_(texto) {
  var t = String(texto || '').replace(/```[a-z]*/gi, '');
  var i = t.indexOf('['), f = t.lastIndexOf(']');
  if (i >= 0 && f > i) { try { var a = JSON.parse(t.slice(i, f + 1)); if (Array.isArray(a)) return a; } catch (e) { } }
  var objs = [];
  (t.match(/\{[^{}]*\}/g) || []).forEach(function (x) { try { objs.push(JSON.parse(x)); } catch (e2) { } });
  return objs;
}
function promptManualAcao_(usuario, d) {
  var cfg = lerConfig_();
  var cods = (Array.isArray(d.codigos) ? d.codigos : []).map(codigoIA_).filter(Boolean).slice(0, 60);
  if (!cods.length) throw new Error('Nenhum item para preencher.');
  return { ok: true, prompt: promptManual_(cfg, cods, Math.max(1, Math.round(num_(d.folhas)) || 1)) };
}
/** Aplica a resposta que a pessoa trouxe da IA dela. Só mexe em itens que estão em Revisão. */
function aplicarRespostaIA_(usuario, d) {
  var base = carregarBase_(), cfg = base.config;
  var lista = lerListaIA_(d.texto);
  if (!lista.length) throw new Error('Não achei a resposta da IA no texto colado. Copie o bloco inteiro que a IA mandou (com os colchetes [ ]) e cole de novo.');
  var aplicados = [], ignorados = [], esperados = (Array.isArray(d.codigos) ? d.codigos : []).map(codigoIA_);
  lista.forEach(function (j) {
    if (!j || typeof j !== 'object') return;
    var cod = codigoIA_(j.codigo), p = base.mapa[cod];
    if (!p || p.revisao !== 'Pendente' || aplicados.indexOf(cod) >= 0) { if (cod) ignorados.push(cod); return; }
    aplicarSugestao_(p, normalizarSugestao_(j, cfg)); aplicados.push(cod);
  });
  var faltaram = esperados.filter(function (c) { return aplicados.indexOf(c) < 0; });
  registrarLog_(usuario, 'ia_resposta_colada', aplicados.length + ' itens');
  if (!aplicados.length) throw new Error('A resposta não tinha nenhum código dos itens em Revisão' + (ignorados.length ? ' (veio: ' + ignorados.slice(0, 5).join(', ') + ')' : '') + '.');
  return resposta_(usuario, aplicados.length + (aplicados.length === 1 ? ' item preenchido.' : ' itens preenchidos.'), { aplicados: aplicados, ignorados: ignorados, faltaram: faltaram });
}

/** Cria um item em Revisão a partir de uma foto. */
function criarItemFoto_(usuario, d) {
  garantirColunas_(ABA.PRODUTOS);
  var base = carregarBase_();
  var cod = proximoCodigo_(base);
  var r = arquivoDeDataUrl_(d.dataUrl, cod + '_' + Utilities.formatDate(new Date(), fuso_(), 'yyyyMMdd-HHmmss') + '.jpg', pasta_('FOTOS'), true);
  var arq = String(d.nomeArquivo || '').replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[_\-]+/g, ' ').trim().slice(0, 40);
  var agora = new Date();
  var novo = { codigo: cod, qtd_inicial: 1, publicar: false, revisao: 'Pendente', criado_em: agora, atualizado_em: agora };
  aplicarCamposProduto_(novo, { nome: 'Item novo' + (arq ? ' (' + arq + ')' : ''), categoria: '', descricao: '', estado: '', foto: r.arquivo.getId(),
    motivo_revisao: 'Adicionado por foto. Confira nome, descrição, quantidade e preço.' });
  novo.publicar = false; novo.revisao = 'Pendente';
  adicionarObjetos_(ABA.PRODUTOS, [novo]);
  registrarLog_(usuario, 'produto_criado', cod + ' por foto');
  var extra = { codigo: cod };
  if (!r.compartilhado) extra.aviso = 'Não consegui deixar a foto pública no Drive. Sem isso ela não aparece no site.';
  if (d.semDados) { SpreadsheetApp.flush(); return { ok: true, msg: cod + ' criado.', codigo: cod, aviso: extra.aviso || '' }; }
  return resposta_(usuario, cod + ' criado.', extra);
}

/** A IA olha as fotos do item e sugere os dados. aplicar=true grava direto (só em itens pendentes de revisão). */
function sugerirComIA_(usuario, d) {
  var base = carregarBase_();
  var cod = String(d.codigo || '').trim().toUpperCase();
  var p = base.mapa[cod];
  if (!p) throw new Error('Produto ' + cod + ' não encontrado.');
  var imagens = [];
  (Array.isArray(d.imagens) ? d.imagens : []).slice(0, 3).forEach(function (u) {
    var m = /^data:(image\/[a-z+]+);base64,(.+)$/.exec(String(u || ''));
    if (m) imagens.push({ mime: m[1], dados: m[2] });
  });
  if (!imagens.length) {
    [p.foto].concat(listaFotos_(p.fotos_extras)).filter(Boolean).slice(0, 3).forEach(function (ref) {
      var b = blobFoto_(ref, 1024);
      if (b) imagens.push({ mime: b.getContentType() || 'image/jpeg', dados: Utilities.base64Encode(b.getBytes()) });
    });
  }
  if (!imagens.length) throw new Error(cod + ' não tem foto para a IA olhar.');
  var cfg = base.config;
  var j = lerJsonIA_(chamarIA_(iaConfig_(cfg), imagens, promptIA_(cfg, imagens.length)));
  if (!j) throw new Error('A IA respondeu fora do formato. Tente de novo.');
  var sug = normalizarSugestao_(j, cfg);
  var aplicou = false;
  if (d.aplicar && p.revisao === 'Pendente') { aplicarSugestao_(p, sug); aplicou = true; }
  registrarLog_(usuario, 'ia_sugestao', cod + (aplicou ? ' (aplicada)' : ''));
  if (d.semDados) { SpreadsheetApp.flush(); return { ok: true, msg: 'IA preencheu ' + cod + '.', codigo: cod, sugestao: sug, aplicou: aplicou }; }
  return resposta_(usuario, aplicou ? 'IA preencheu ' + cod + '.' : 'Sugestão pronta.', { codigo: cod, sugestao: sug, aplicou: aplicou });
}

/* ============================================================
 *  VENDAS E RESERVAS
 * ============================================================ */

function registrarVenda_(usuario, d) {
  garantirColunas_(ABA.VENDAS);
  var base = carregarBase_();
  var tz = fuso_();
  var status = normStatus_(d.status || 'Vendido');
  if (['Reservado', 'Vendido', 'Entregue'].indexOf(status) < 0) throw new Error('Status inválido.');
  var vendaId = proximoId_(base.vendas, 'V', 4);
  var prep = prepararItensVenda_(base, d, vendaId, null);
  var itens = prep.itens, linhas = prep.linhas, novosProdutos = prep.novosProdutos, s = prep.s, valor = prep.valor;
  if (valor + 0.004 < s.minimo && !d.confirmarAbaixoMinimo) {
    return { ok: false, confirmar: 'O valor de R$ ' + moeda_(valor) + ' está abaixo da soma dos preços mínimos (R$ ' + moeda_(s.minimo) + '). Confirmar a venda mesmo assim?' };
  }
  var aloc = prep.aloc;
  var agora = new Date();
  var tipo = d.tipo === 'Combo' || itens.length > 1 ? 'Combo' : 'Individual';
  var forma = formaPagamento_(d.forma_pagamento);
  if (novosProdutos.length) {
    adicionarObjetos_(ABA.PRODUTOS, novosProdutos);
    novosProdutos.forEach(function (np) { registrarLog_(usuario, 'produto_criado', np.codigo + ' ' + np.nome + ' (fora do site, venda ' + vendaId + ')'); });
  }
  var venda = {
    id: vendaId, data: agora, tipo: tipo,
    combo_nome: tipo === 'Combo' ? String(d.combo_nome || 'Combo').trim() : '',
    status: status, comprador: String(d.comprador || '').trim(), contato: String(d.contato || '').trim(),
    valor_total: valor, valor_recebido: r2_(Math.min(valor, Math.max(0, num_(d.valor_recebido)))),
    reservado_ate: status === 'Reservado' ? (String(d.reservado_ate || '').slice(0, 10) || dataMaisDias_(base.config.validade_reserva_dias || 3, tz)) : '',
    data_venda: status === 'Reservado' ? '' : agora,
    data_entrega: status === 'Entregue' ? agora : '',
    observacoes: String(d.observacoes || '').trim(), motivo_cancelamento: '',
    registrado_por: usuario, atualizado_em: agora, forma_pagamento: forma, canal: canalVenda_(d.canal, ''), /* o painel não pergunta mais onde vendeu; a coluna fica só com o histórico */
    parcelas: d.parcelas
  };
  aplicarPagamento_(venda, base.config);
  adicionarObjetos_(ABA.VENDAS, [venda]);
  adicionarObjetos_(ABA.ITENS, linhas.map(function (l, i) {
    return { venda_id: venda.id, codigo: l.codigo, quantidade: l.quantidade, preco_ideal_un: l.preco_ideal_un, preco_minimo_un: l.preco_minimo_un, preco_anunciado_un: l.preco_anunciado_un, valor_linha: aloc[i] };
  }));
  registrarLog_(usuario, 'venda_' + status.toLowerCase(), venda.id + ' ' + itens.map(function (i) { return i.quantidade + 'x ' + i.codigo; }).join(', ') + ' R$ ' + moeda_(valor));
  if (d.pedido_id) ligarVendaAVisita_(String(d.pedido_id), venda.id);
  var rotulo = status === 'Reservado' ? 'Reserva ' : 'Venda ';
  return resposta_(usuario, rotulo + venda.id + ' registrada.', { vendaId: venda.id });
}

function atualizarVenda_(usuario, d) {
  garantirColunas_(ABA.VENDAS);
  var base = carregarBase_();
  var tz = fuso_();
  var id = String(d.id || '').trim();
  var v = base.vendaPorId[id];
  if (!v) throw new Error('Venda ' + id + ' não encontrada.');
  var linhas = v.itens;
  var statusNovo = d.status ? normStatus_(d.status) : v.status;
  if (STATUS_VENDA.indexOf(statusNovo) < 0) throw new Error('Status inválido.');
  var qtdNova = null;
  if (d.quantidade !== undefined && d.quantidade !== null && d.quantidade !== '' && linhas.length === 1) {
    var q = Math.round(num_(d.quantidade));
    if (q < 1) throw new Error('Quantidade inválida.');
    if (q !== linhas[0].quantidade) qtdNova = q;
  }
  if (statusNovo !== 'Cancelado') {
    checarEstoque_(base, linhas.map(function (l) { return { codigo: l.codigo, quantidade: qtdNova !== null ? qtdNova : l.quantidade }; }), id);
  }
  var valorNovo = (d.valor_total !== undefined && d.valor_total !== null && d.valor_total !== '') ? r2_(d.valor_total) : v.valor_total;
  if (valorNovo < 0) throw new Error('Valor inválido.');
  var mudouValor = Math.abs(valorNovo - v.valor_total) > 0.004;
  if (mudouValor || qtdNova !== null) {
    var calc = linhas.map(function (l) {
      return { codigo: l.codigo, quantidade: qtdNova !== null ? qtdNova : l.quantidade, preco_ideal_un: l.preco_ideal_un, preco_minimo_un: l.preco_minimo_un, preco_anunciado_un: l.preco_anunciado_un };
    });
    var minimo = somas_(calc).minimo;
    if (statusNovo !== 'Cancelado' && valorNovo + 0.004 < minimo && !d.confirmarAbaixoMinimo) {
      return { ok: false, confirmar: 'O valor de R$ ' + moeda_(valorNovo) + ' está abaixo da soma dos preços mínimos (R$ ' + moeda_(minimo) + '). Confirmar mesmo assim?' };
    }
    var aloc = ratear_(calc, valorNovo);
    linhas.forEach(function (l, i) {
      l.quantidade = calc[i].quantidade;
      l.valor_linha = aloc[i];
      salvarObjeto_(ABA.ITENS, l);
    });
    v.valor_total = valorNovo;
  }
  ['comprador', 'contato', 'observacoes', 'combo_nome'].forEach(function (c) {
    if (Object.prototype.hasOwnProperty.call(d, c)) v[c] = String(d[c] === null || d[c] === undefined ? '' : d[c]).trim();
  });
  if (Object.prototype.hasOwnProperty.call(d, 'forma_pagamento')) v.forma_pagamento = formaPagamento_(d.forma_pagamento);
  if (Object.prototype.hasOwnProperty.call(d, 'parcelas')) v.parcelas = d.parcelas;
  if (mudouValor || qtdNova !== null || ['forma_pagamento', 'parcelas'].some(function (k) { return Object.prototype.hasOwnProperty.call(d, k); })) aplicarPagamento_(v, base.config);
  if (Object.prototype.hasOwnProperty.call(d, 'canal')) v.canal = canalVenda_(d.canal, v.canal || '');
  if (Object.prototype.hasOwnProperty.call(d, 'valor_recebido')) v.valor_recebido = r2_(Math.max(0, num_(d.valor_recebido)));
  if (v.valor_recebido > v.valor_total) v.valor_recebido = v.valor_total;
  if (Object.prototype.hasOwnProperty.call(d, 'reservado_ate')) v.reservado_ate = String(d.reservado_ate || '').slice(0, 10);
  if (d.data_venda) { var dv = parseDataCliente_(d.data_venda, tz); if (dv) v.data_venda = dv; }
  var agora = new Date();
  if (statusNovo !== v.status) {
    if ((statusNovo === 'Vendido' || statusNovo === 'Entregue') && !v.data_venda) v.data_venda = agora;
    if (statusNovo === 'Entregue' && !v.data_entrega) v.data_entrega = agora;
    if (statusNovo === 'Vendido') v.data_entrega = '';
    if (statusNovo === 'Reservado') {
      v.data_venda = ''; v.data_entrega = '';
      if (!v.reservado_ate) v.reservado_ate = dataMaisDias_(base.config.validade_reserva_dias || 3, tz);
    }
    if (statusNovo === 'Cancelado') v.motivo_cancelamento = String(d.motivo || '').trim();
    if (v.status === 'Cancelado') v.motivo_cancelamento = '';
  }
  var anterior = v.status;
  v.status = statusNovo;
  v.atualizado_em = agora;
  salvarObjeto_(ABA.VENDAS, v);
  registrarLog_(usuario, 'venda_atualizada', id + ' ' + anterior + ' -> ' + statusNovo + (mudouValor ? ' valor R$ ' + moeda_(valorNovo) : ''));
  var msg = statusNovo === 'Cancelado' && anterior !== 'Cancelado'
    ? id + ' cancelada. As unidades voltaram para o estoque.'
    : id + ' atualizada.';
  return resposta_(usuario, msg);
}

function moeda_(n) {
  var v = r2_(n).toFixed(2).split('.');
  return v[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ',' + v[1];
}

/* ============================================================
 *  COMBOS
 * ============================================================ */

function salvarCombo_(usuario, d) { /* marca-1.2.3 */
  var base = carregarBase_();
  var c = d.combo || {};
  var lista = normalizarItens_(c.itens);
  if (!lista.length) throw new Error('Adicione pelo menos um produto ao combo.');
  lista.forEach(function (it) { if (!base.mapa[it.codigo]) throw new Error('Produto ' + it.codigo + ' não encontrado.'); });
  var nome = String(c.nome || '').trim();
  if (!nome) throw new Error('Dê um nome ao combo.');
  var existente = c.id ? base.comboPorId[String(c.id).trim()] : null;
  var agora = new Date();
  var obj = existente || { id: proximoId_(base.combos, 'C', 3), criado_em: agora };
  obj.nome = nome;
  obj.descricao = String(c.descricao || '').trim();
  obj.itens = JSON.stringify(lista);
  obj.preco_final = r2_(Math.max(0, num_(c.preco_final)));
  obj.publico = verdadeiro_(c.publico);
  obj.atualizado_em = agora;
  if (existente) salvarObjeto_(ABA.COMBOS, obj); else adicionarObjetos_(ABA.COMBOS, [obj]);
  SpreadsheetApp.flush();
  var gravado = lerObjetos_(ABA.COMBOS).some(function (r) { return String(r.id || '').trim() === obj.id && String(r.nome || '').trim() === nome; });
  if (!gravado) throw new Error('O combo ' + obj.id + ' não ficou gravado na planilha "' + ss_().getName() + '".');
  registrarLog_(usuario, 'combo_salvo', obj.id + ' ' + nome);
  return resposta_(usuario, 'Combo "' + nome + '" salvo na planilha como ' + obj.id + '.', { comboId: obj.id });
}

/** Roda quando o painel abre. Grava uma linha no Log da planilha oficial e devolve o que encontrou. */
function diagnostico_(usuario) {
  var ss = ss_();
  var prop = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID') || '';
  var nossas = { api: api, executarAcao_: executarAcao_, salvarCombo_: salvarCombo_, ss_: ss_, resposta_: resposta_ };
  var trocadas = Object.keys(nossas).filter(function (k) { return String(nossas[k]).indexOf('marca-1.2.3') < 0; });
  var extras = [];
  try {
    var g = (function () { return this; })() || {};
    var conhecidas = FUNCOES_DO_SISTEMA.split(',');
    extras = Object.keys(g).filter(function (k) {
      try { return typeof g[k] === 'function' && /^[a-z]/.test(k) && !/^(casca|executar$|menuAtualizarSistema$|menuVoltarVersao$)/.test(k) && conhecidas.indexOf(k) < 0; } catch (e) { return false; }
    }).slice(0, 20);
  } catch (e) { }
  var texto = 'v' + APP_VERSAO + ' planilha=' + ss.getId() + (prop && prop !== ss.getId() ? ' propriedade=' + prop : '') +
    (trocadas.length ? ' SUBSTITUIDAS=' + trocadas.join(',') : '') + (extras.length ? ' OUTRAS_FUNCOES=' + extras.join(',') : '');
  registrarLog_(usuario, 'painel_aberto', texto);
  if (ID_PLANILHA && ss.getId() !== ID_PLANILHA) {
    try { SpreadsheetApp.openById(ID_PLANILHA).getSheetByName(ABA.LOG).appendRow([new Date(), usuario, 'painel_aberto', texto]); } catch (e) { }
  }
  SpreadsheetApp.flush();
  return { ok: true, versao: APP_VERSAO, planilha: ss.getName(), planilhaId: ss.getId(), trocadas: trocadas, extras: extras };
}

function excluirCombo_(usuario, d) {
  var base = carregarBase_();
  var c = base.comboPorId[String(d.id || '').trim()];
  if (!c) throw new Error('Combo não encontrado.');
  excluirLinhas_(ABA.COMBOS, [c._linha]);
  registrarLog_(usuario, 'combo_excluido', c.id + ' ' + c.nome);
  return resposta_(usuario, 'Combo excluído.');
}

/* ============================================================
 *  CONFIGURAÇÕES
 * ============================================================ */

function salvarConfig_(usuario, d) {
  var entrada = d.config || {};
  var linhas = lerObjetos_(ABA.CONFIG);
  var porChave = {};
  linhas.forEach(function (l) { porChave[String(l.chave).trim()] = l; });
  var novos = [];
  CONFIG_PADRAO.forEach(function (def) {
    var k = def[0];
    if (!Object.prototype.hasOwnProperty.call(entrada, k)) return;
    var v = String(entrada[k] === null || entrada[k] === undefined ? '' : entrada[k]).trim();
    if (k === 'whatsapp') v = normalizarWhats_(v);
    if (k === 'instagram') v = v.replace(/^@/, '').replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/\/.*$/, '');
    if (k === 'prefixo_codigo') v = v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) || 'TF';
    if (k === 'validade_reserva_dias') v = String(Math.max(0, Math.round(num_(v))) || 3);
    if (k === 'dias_agendamento') v = String(Math.min(60, Math.max(1, Math.round(num_(v)) || 14)));
    if (k === 'horarios_visita') {
      var bruto = entrada[k], o = {};
      if (typeof bruto === 'string') { try { bruto = JSON.parse(bruto || '{}'); } catch (e) { throw new Error('Horário de visitas inválido.'); } }
      for (var dia = 0; dia < 7; dia++) {
        var t = bruto && (bruto[dia] !== undefined ? bruto[dia] : bruto[String(dia)]);
        if (!t) { o[dia] = ''; continue; }
        var j = intervaloHoras_(t);
        if (!j) throw new Error('Confira o horário de ' + ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'][dia] + ': a abertura tem que ser antes do fechamento.');
        o[dia] = j.ini + '-' + j.fim;
      }
      v = JSON.stringify(o);
    }
    if (k === 'cor_principal' || k === 'cor_fundo') { v = v.toLowerCase(); if (v && !/^#[0-9a-f]{6}$/.test(v)) throw new Error('Cor inválida: use o formato #RRGGBB.'); }
    if (k === 'esconder_nome' || k === 'mostrar_vendidos' || k === 'aba_combos') v = verdadeiro_(v) ? 'sim' : '';
    if (k === 'abas_site') {
      var brutoAbas = entrada[k];
      if (typeof brutoAbas === 'string') { try { brutoAbas = JSON.parse(brutoAbas || '[]'); } catch (eA) { throw new Error('Abas do site inválidas.'); } }
      var abas = abasSite_({ abas_site: JSON.stringify(brutoAbas || []) });
      var nomesAb = {}; abas.forEach(function (a) { var kk = a.nome.toLowerCase(); if (nomesAb[kk]) throw new Error('Já existe uma aba chamada "' + a.nome + '".'); nomesAb[kk] = 1; });
      v = JSON.stringify(abas);
      if (v.length > 45000) throw new Error('As abas ficaram grandes demais. Tire alguns itens ou junte abas.');
    }
    if (k === 'logo' && v && !/^[A-Za-z0-9_\-]{5,}$/.test(v)) throw new Error('Logo inválida.');
    if (k === 'ia_provedor') v = provedorIA_(v);
    if (k === 'ia_modelo') { v = v.replace(/^models\//, ''); if (v && !/^[A-Za-z0-9._\-]{2,80}$/.test(v)) throw new Error('Nome de modelo inválido.'); }
    if (k === 'pagamento_modo') v = v === 'repassar_taxa' ? 'repassar_taxa' : 'desconto_pix';
    if (k === 'desconto_pix') { var dp = num_(String(v).replace(',', '.')); if (!(dp >= 0) || dp > 50) throw new Error('O desconto no Pix tem que ficar entre 0% e 50%.'); v = String(r2_(dp)); }
    if (k === 'taxas_cartao') {
      var tx = entrada[k];
      if (typeof tx === 'string') { try { tx = JSON.parse(tx || '{}'); } catch (e2) { throw new Error('Taxas da maquininha inválidas.'); } }
      tx = tx || {};
      function pctOk(x, nome) { if (x === '' || x === null || x === undefined) return ''; var n = num_(String(x).replace(',', '.')); if (!(n >= 0) || n >= 30) throw new Error('Confira a taxa de ' + nome + ': use um número entre 0 e 30 (%).'); return r2_(n); }
      var pm = num_(String(tx.parcela_minima === undefined ? '' : tx.parcela_minima).replace(',', '.'));
      if (!(pm >= 0) || pm > 100000) throw new Error('Confira a parcela mínima.');
      var limpo = { debito: pctOk(tx.debito, 'débito'), credito: {}, max_parcelas: Math.min(12, Math.max(1, Math.round(num_(tx.max_parcelas)) || 1)), parcela_minima: r2_(pm) };
      for (var np = 1; np <= 12; np++) limpo.credito[np] = pctOk(tx.credito ? tx.credito[np] : '', np === 1 ? 'crédito à vista' : 'crédito em ' + np + 'x');
      v = JSON.stringify(limpo);
    }
    if (k === 'datas_fechadas') v = datasFechadas_({ datas_fechadas: entrada[k] }).filter(function (x) { return x >= hoje_(fuso_()); }).join('\n');
    if (porChave[k]) { porChave[k].valor = v; salvarObjeto_(ABA.CONFIG, porChave[k]); }
    else novos.push({ chave: k, valor: v, descricao: def[2] });
  });
  adicionarObjetos_(ABA.CONFIG, novos);
  registrarLog_(usuario, 'config_salva', Object.keys(entrada).join(', '));
  return resposta_(usuario, 'Configurações salvas.');
}

/* ============================================================
 *  INVENTÁRIO INICIAL (identificado nas 64 fotos)
 *  Carregado com um clique pelo painel. Só roda com o inventário vazio,
 *  para nunca sobrescrever o que já foi editado.
 * ============================================================ */

function carregarInventarioInicial_(usuario) {
  var base = carregarBase_();
  if (base.produtos.length) throw new Error('O inventário já tem produtos. A carga inicial só funciona com ele vazio.');
  var agora = new Date();
  var novos = INVENTARIO_INICIAL.map(function (ent) {
    var p = { codigo: ent.codigo, qtd_inicial: 1, publicar: true, revisao: 'OK', criado_em: agora, atualizado_em: agora };
    aplicarCamposProduto_(p, ent);
    return p;
  });
  adicionarObjetos_(ABA.PRODUTOS, novos);
  registrarLog_(usuario, 'carga_inicial', novos.length + ' produtos');
  return resposta_(usuario, novos.length + ' itens carregados. Agora envie as fotos.');
}

var INVENTARIO_INICIAL = [
  {"codigo": "TF-001", "nome": "Mesa quadrada de madeira escura", "categoria": "Mesas", "descricao": "Mesa quadrada de madeira escura com pés retos, para 4 lugares. Vai bem em cozinha, copa ou cantinho de café.", "qtd_inicial": 1, "foto_origem": "F13 (WhatsApp Image 2026-11-27 at 15.43.59 (1).jpeg)", "revisao": "OK"},
  {"codigo": "TF-002", "nome": "Aparador turquesa entalhado", "categoria": "Mesas", "descricao": "Aparador de madeira pintado em turquesa, com entalhes na saia e na travessa inferior e pés torneados. Peça com muita personalidade para hall ou sala.", "qtd_inicial": 1, "foto_origem": "F15 (WhatsApp Image 2026-11-27 at 15.43.59 (3).jpeg)", "revisao": "OK"},
  {"codigo": "TF-003", "nome": "Mesa bistrô redonda de metal cinza", "categoria": "Mesas", "descricao": "Mesa redonda de metal cinza com tampo perfurado em desenho circular e estrutura articulada. Boa para varanda e área externa.", "qtd_inicial": 1, "foto_origem": "F26 (WhatsApp Image 2026-11-27 at 15.44.02 (1).jpeg)", "revisao": "OK"},
  {"codigo": "TF-004", "nome": "Mesa baixa de ripas com pés brancos", "categoria": "Mesas", "descricao": "Mesa baixa quadrada com tampo de ripas de madeira e pés brancos torneados. Funciona como mesa de centro ou de apoio.", "qtd_inicial": 1, "foto_origem": "F29 (WhatsApp Image 2026-11-27 at 15.44.03.jpeg)", "revisao": "OK"},
  {"codigo": "TF-005", "nome": "Mesa bistrô redonda metálica", "categoria": "Mesas", "descricao": "Mesa bistrô redonda com tampo metálico, coluna central e base de três pés. Clássica de café.", "qtd_inicial": 1, "foto_origem": "F31 (WhatsApp Image 2026-11-27 at 15.44.03 (2).jpeg)", "revisao": "OK"},
  {"codigo": "TF-006", "nome": "Mesa quadrada de ripas com base em cruz", "categoria": "Mesas", "descricao": "Mesa quadrada com tampo de ripas de madeira e base de madeira em cruz. Visual rústico.", "qtd_inicial": 1, "foto_origem": "F33 (WhatsApp Image 2026-11-27 at 15.44.04.jpeg)", "revisao": "OK"},
  {"codigo": "TF-007", "nome": "Mesa redonda com tampo de pedra", "categoria": "Mesas", "descricao": "Mesa redonda com tampo de pedra clara com veios e pé central de madeira com três apoios.", "qtd_inicial": 1, "foto_origem": "F40 (WhatsApp Image 2026-11-27 at 15.44.05 (3).jpeg)", "revisao": "OK"},
  {"codigo": "TF-008", "nome": "Mesa redonda turquesa", "categoria": "Mesas", "descricao": "Mesa redonda pintada em turquesa brilhante, com pé central e quatro apoios curvos.", "qtd_inicial": 1, "foto_origem": "F41 (WhatsApp Image 2026-11-27 at 15.44.06.jpeg)", "revisao": "OK"},
  {"codigo": "TF-009", "nome": "Mesa quadrada de tábuas com pé torneado", "categoria": "Mesas", "descricao": "Mesa quadrada com tampo de tábuas de madeira e pé central torneado escuro sobre base redonda.", "qtd_inicial": 1, "foto_origem": "F61 (WhatsApp Image 2026-11-27 at 15.44.11 (1).jpeg)", "revisao": "OK"},
  {"codigo": "TF-010", "nome": "Cadeira estofada bege", "categoria": "Cadeiras", "descricao": "Cadeira com assento e encosto estofados em tecido bege e pés de madeira.", "qtd_inicial": 4, "foto_origem": "F13 (WhatsApp Image 2026-11-27 at 15.43.59 (1).jpeg)", "revisao": "OK"},
  {"codigo": "TF-011", "nome": "Cadeira de palhinha com medalhão", "categoria": "Cadeiras", "descricao": "Cadeira de madeira escura com encosto oval em palhinha, assento estofado listrado e pés curvos.", "qtd_inicial": 1, "foto_origem": "F07 (WhatsApp Image 2026-11-27 at 15.43.57 (1).jpeg)", "revisao": "OK"},
  {"codigo": "TF-012", "nome": "Cadeira rústica azul com coração", "categoria": "Cadeiras", "descricao": "Cadeira rústica de madeira com pintura azul e branca desgastada, encosto com recorte de coração e assento de ripas.", "qtd_inicial": 1, "foto_origem": "F14 (WhatsApp Image 2026-11-27 at 15.43.59 (2).jpeg)", "revisao": "OK"},
  {"codigo": "TF-013", "nome": "Cadeira de espaldar alto entalhada", "categoria": "Cadeiras", "descricao": "Cadeira de espaldar alto em madeira escura torneada, com assento e encosto estofados em tecido vermelho e creme.", "qtd_inicial": 1, "foto_origem": "F19 (WhatsApp Image 2026-11-27 at 15.44.00 (3).jpeg)", "revisao": "OK"},
  {"codigo": "TF-014", "nome": "Cadeira metálica com trançado bege", "categoria": "Cadeiras", "descricao": "Cadeira com estrutura metálica tubular e assento e encosto em trançado bege. Leve, boa para área externa.", "qtd_inicial": 1, "foto_origem": "F20 (WhatsApp Image 2026-11-27 at 15.44.00 (4).jpeg)", "revisao": "OK"},
  {"codigo": "TF-015", "nome": "Cadeira cinza vazada", "categoria": "Cadeiras", "descricao": "Cadeira cinza de plástico com desenho vazado orgânico. Moderna e fácil de limpar.", "qtd_inicial": 1, "foto_origem": "F21 (WhatsApp Image 2026-11-27 at 15.44.01.jpeg)", "revisao": "OK"},
  {"codigo": "TF-016", "nome": "Cadeira branca com base cromada", "categoria": "Cadeiras", "descricao": "Cadeira com assento e encosto estofados em branco e base metálica cromada.", "qtd_inicial": 1, "foto_origem": "F24 (WhatsApp Image 2026-11-27 at 15.44.01 (3).jpeg)", "revisao": "OK"},
  {"codigo": "TF-017", "nome": "Cadeira transparente com base metálica", "categoria": "Cadeiras", "descricao": "Cadeira com concha transparente e base metálica tubular. Leve no visual, combina com qualquer ambiente.", "qtd_inicial": 1, "foto_origem": "F25 (WhatsApp Image 2026-11-27 at 15.44.02.jpeg)", "revisao": "OK"},
  {"codigo": "TF-018", "nome": "Poltrona de madeira curvada", "categoria": "Poltronas e sofás", "descricao": "Poltrona de madeira escura com encosto alto e braços largos curvados. Acompanha almofada vermelha.", "qtd_inicial": 1, "foto_origem": "F45 (WhatsApp Image 2026-11-27 at 15.44.07 (1).jpeg)", "revisao": "OK"},
  {"codigo": "TF-019", "nome": "Cadeira giratória de madeira com braços", "categoria": "Cadeiras", "descricao": "Cadeira giratória de madeira com braços curvos e base de quatro pés, estilo escritório antigo. Acompanha almofada listrada.", "qtd_inicial": 1, "foto_origem": "F48 (WhatsApp Image 2026-11-27 at 15.44.08.jpeg)", "revisao": "OK"},
  {"codigo": "TF-020", "nome": "Poltrona de veludo azul", "categoria": "Poltronas e sofás", "descricao": "Poltrona com encosto em formato de asas, capitonê e tecido aveludado azul com textura floral. Tecido com desgaste visível.", "qtd_inicial": 1, "foto_origem": "F56 (WhatsApp Image 2026-11-27 at 15.44.10.jpeg)", "revisao": "OK"},
  {"codigo": "TF-021", "nome": "Cadeira turquesa", "categoria": "Cadeiras", "descricao": "Cadeira com concha turquesa e pés metálicos na mesma cor. Alegre e prática.", "qtd_inicial": 1, "foto_origem": "F58 (WhatsApp Image 2026-11-27 at 15.44.10 (2).jpeg)", "revisao": "OK"},
  {"codigo": "TF-022", "nome": "Cadeira amarela estilo Eames", "categoria": "Cadeiras", "descricao": "Cadeira com concha amarela com braços e pés de madeira com travas metálicas, estilo Eames.", "qtd_inicial": 1, "foto_origem": "F59 (WhatsApp Image 2026-11-27 at 15.44.10 (3).jpeg)", "revisao": "OK"},
  {"codigo": "TF-023", "nome": "Cadeira dobrável de madeira escura", "categoria": "Cadeiras", "descricao": "Cadeira dobrável de madeira escura com assento de ripas.", "qtd_inicial": 1, "foto_origem": "F05 (WhatsApp Image 2026-11-27 at 15.34.23 (3).jpeg)", "revisao": "Pendente", "motivo_revisao": "Aparece só parcialmente (F05, com a planta em cima) e há outras parecidas ao fundo da F20 e da F29. Confirmar quantidade e tirar uma foto individual."},
  {"codigo": "TF-024", "nome": "Banqueta alta com assento estofado", "categoria": "Bancos", "descricao": "Banqueta alta com assento redondo estofado marrom, aro metálico, encosto baixo de metal e pés de madeira.", "qtd_inicial": 1, "foto_origem": "F60 (WhatsApp Image 2026-11-27 at 15.44.11.jpeg)", "revisao": "OK"},
  {"codigo": "TF-025", "nome": "Banqueta alta de madeira com encosto", "categoria": "Bancos", "descricao": "Banqueta alta de madeira com assento redondo e encosto de palitos.", "qtd_inicial": 1, "foto_origem": "F62 (WhatsApp Image 2026-11-27 at 15.44.11 (2).jpeg)", "revisao": "OK"},
  {"codigo": "TF-026", "nome": "Pendente cônico vermelho", "categoria": "Luminárias", "descricao": "Luminária pendente em formato cônico, cor vinho por fora e interior claro.", "qtd_inicial": 1, "foto_origem": "F06 (WhatsApp Image 2026-11-27 at 15.43.57.jpeg)", "revisao": "OK"},
  {"codigo": "TF-027", "nome": "Pendente sino amarelo", "categoria": "Luminárias", "descricao": "Luminária pendente em formato de sino, amarela, com fio na mesma cor.", "qtd_inicial": 1, "foto_origem": "F09 (WhatsApp Image 2026-11-27 at 15.43.58.jpeg)", "revisao": "OK"},
  {"codigo": "TF-028", "nome": "Pendente de corda com dois globos âmbar", "categoria": "Luminárias", "descricao": "Luminária pendente com cordas de sisal e dois globos de vidro âmbar com desenho trabalhado.", "qtd_inicial": 1, "foto_origem": "F11 (WhatsApp Image 2026-11-27 at 15.43.58 (2).jpeg)", "revisao": "OK"},
  {"codigo": "TF-029", "nome": "Pendente quadrado de madeira e palhinha", "categoria": "Luminárias", "descricao": "Luminária pendente quadrada com estrutura de madeira e laterais em palhinha.", "qtd_inicial": 1, "foto_origem": "F23 (WhatsApp Image 2026-11-27 at 15.44.01 (2).jpeg)", "revisao": "OK"},
  {"codigo": "TF-030", "nome": "Pendente de corda com tulipa laranja", "categoria": "Luminárias", "descricao": "Luminária pendente com corda e cúpula de vidro em formato de tulipa, degradê branco e laranja.", "qtd_inicial": 1, "foto_origem": "F27 (WhatsApp Image 2026-11-27 at 15.44.02 (2).jpeg)", "revisao": "OK"},
  {"codigo": "TF-031", "nome": "Pendente estilo Tiffany verde", "categoria": "Luminárias", "descricao": "Luminária pendente estilo Tiffany com vidros verdes e translúcidos texturizados.", "qtd_inicial": 1, "foto_origem": "F32 (WhatsApp Image 2026-11-27 at 15.44.03 (3).jpeg)", "revisao": "OK"},
  {"codigo": "TF-032", "nome": "Luminária de chão dourada estilo lampião", "categoria": "Luminárias", "descricao": "Luminária de piso em metal dourado no estilo lampião antigo, com cúpula metálica.", "qtd_inicial": 1, "foto_origem": "F39 (WhatsApp Image 2026-11-27 at 15.44.05 (2).jpeg)", "revisao": "OK"},
  {"codigo": "TF-033", "nome": "Pendente metálico com cúpulas de vidro", "categoria": "Luminárias", "descricao": "Luminária pendente em metal prateado trabalhado, com cúpulas de vidro fosco e corda.", "qtd_inicial": 1, "foto_origem": "F42 (WhatsApp Image 2026-11-27 at 15.44.06 (1).jpeg)", "revisao": "OK"},
  {"codigo": "TF-034", "nome": "Pendente cônico azul-claro", "categoria": "Luminárias", "descricao": "Luminária pendente cônica azul-claro com soquete metálico aparente.", "qtd_inicial": 1, "foto_origem": "F44 (WhatsApp Image 2026-11-27 at 15.44.07.jpeg)", "revisao": "OK"},
  {"codigo": "TF-035", "nome": "Lustre de pingentes em camadas", "categoria": "Luminárias", "descricao": "Lustre com pingentes transparentes facetados em camadas e acabamento cromado.", "qtd_inicial": 1, "foto_origem": "F50 (WhatsApp Image 2026-11-27 at 15.44.08 (2).jpeg)", "revisao": "OK"},
  {"codigo": "TF-036", "nome": "Pendente de corda com tulipa âmbar", "categoria": "Luminárias", "descricao": "Luminária pendente com corda e cúpula de vidro âmbar fosco em formato de tulipa.", "qtd_inicial": 1, "foto_origem": "F53 (WhatsApp Image 2026-11-27 at 15.44.09 (1).jpeg)", "revisao": "OK"},
  {"codigo": "TF-037", "nome": "Pendente estilo Tiffany âmbar", "categoria": "Luminárias", "descricao": "Luminária pendente estilo Tiffany com vidros âmbar e translúcidos texturizados.", "qtd_inicial": 1, "foto_origem": "F54 (WhatsApp Image 2026-11-27 at 15.44.09 (2).jpeg)", "revisao": "OK"},
  {"codigo": "TF-038", "nome": "Pendente domo vermelho grande", "categoria": "Luminárias", "descricao": "Luminária pendente grande em formato de domo, vermelha, estilo industrial.", "qtd_inicial": 1, "foto_origem": "F55 (WhatsApp Image 2026-11-27 at 15.44.09 (3).jpeg)", "revisao": "OK"},
  {"codigo": "TF-039", "nome": "Pintura casarão com palmeira", "categoria": "Quadros", "descricao": "Pintura sobre tela com casarão, árvores e palmeira. Assinada.", "qtd_inicial": 1, "foto_origem": "F08 (WhatsApp Image 2026-11-27 at 15.43.57 (2).jpeg)", "revisao": "OK"},
  {"codigo": "TF-040", "nome": "Pintura praia com pedras", "categoria": "Quadros", "descricao": "Pintura sobre tela de paisagem de praia com pedras e vegetação. Assinada.", "qtd_inicial": 1, "foto_origem": "F08 (WhatsApp Image 2026-11-27 at 15.43.57 (2).jpeg)", "revisao": "OK"},
  {"codigo": "TF-041", "nome": "Pintura arcos à beira d'água", "categoria": "Quadros", "descricao": "Pintura sobre tela com construção em arcos à beira d'água. Assinada.", "qtd_inicial": 1, "foto_origem": "F08 (WhatsApp Image 2026-11-27 at 15.43.57 (2).jpeg)", "revisao": "OK"},
  {"codigo": "TF-042", "nome": "Relógio de parede colorido", "categoria": "Decoração", "descricao": "Relógio de parede retangular com blocos coloridos em vermelho, amarelo, azul e preto.", "qtd_inicial": 1, "foto_origem": "F06 (WhatsApp Image 2026-11-27 at 15.43.57.jpeg)", "revisao": "OK"},
  {"codigo": "TF-043", "nome": "Prato decorativo octogonal com pássaro", "categoria": "Decoração", "descricao": "Prato decorativo branco octogonal com pássaro e flores, borda com filete dourado.", "qtd_inicial": 1, "foto_origem": "F16 (WhatsApp Image 2026-11-27 at 15.44.00.jpeg)", "revisao": "OK"},
  {"codigo": "TF-044", "nome": "Prato decorativo com dois pássaros", "categoria": "Decoração", "descricao": "Prato decorativo branco com dois pássaros sobre galho florido e filete dourado na borda.", "qtd_inicial": 1, "foto_origem": "F51 (WhatsApp Image 2026-11-27 at 15.44.08 (3).jpeg)", "revisao": "OK"},
  {"codigo": "TF-045", "nome": "Prato decorativo com borda dourada vazada", "categoria": "Decoração", "descricao": "Prato decorativo com borda vazada dourada e cena romântica pintada no centro.", "qtd_inicial": 1, "foto_origem": "F64 (WhatsApp Image 2026-11-27 at 15.44.11 (4).jpeg)", "revisao": "OK"},
  {"codigo": "TF-046", "nome": "Prato azul e branco 1971", "categoria": "Decoração", "descricao": "Prato decorativo azul e branco com paisagem de inverno, árvore e lebre. Datado de 1971 na borda.", "qtd_inicial": 1, "foto_origem": "F34 (WhatsApp Image 2026-11-27 at 15.44.04 (1).jpeg)", "revisao": "OK", "observacoes": "Conferir a marca no verso: pratos comemorativos datados podem ter valor de coleção."},
  {"codigo": "TF-047", "nome": "Prato azul e branco 1969", "categoria": "Decoração", "descricao": "Prato decorativo azul e branco com cena de fazenda no inverno e aves. Datado de 1969 na borda.", "qtd_inicial": 1, "foto_origem": "F63 (WhatsApp Image 2026-11-27 at 15.44.11 (3).jpeg)", "revisao": "OK", "observacoes": "Conferir a marca no verso: pratos comemorativos datados podem ter valor de coleção."},
  {"codigo": "TF-048", "nome": "Prato azul Old Homestead in Winter", "categoria": "Decoração", "descricao": "Prato decorativo azul e branco com casa de campo na neve (legenda Old Homestead in Winter).", "qtd_inicial": 1, "foto_origem": "F36 (WhatsApp Image 2026-11-27 at 15.44.04 (3).jpeg)", "revisao": "OK"},
  {"codigo": "TF-049", "nome": "Trepadeira em vaso preto", "categoria": "Plantas e vasos", "descricao": "Planta trepadeira em vaso plástico preto.", "qtd_inicial": 1, "foto_origem": "F01 (WhatsApp Image 2026-11-27 at 15.34.22.jpeg)", "revisao": "Pendente", "motivo_revisao": "A planta sobe pelo tronco: confirmar se ela sai inteira com o vaso."},
  {"codigo": "TF-050", "nome": "Planta florida no cesto de vime", "categoria": "Plantas e vasos", "descricao": "Planta com flores amarelas plantada em cesto de vime.", "qtd_inicial": 1, "foto_origem": "F02 (WhatsApp Image 2026-11-27 at 15.34.23.jpeg)", "revisao": "OK"},
  {"codigo": "TF-051", "nome": "Begônia maculata em vaso pendente", "categoria": "Plantas e vasos", "descricao": "Begônia de folhas com bolinhas brancas em vaso pendurado.", "qtd_inicial": 1, "foto_origem": "F03 (WhatsApp Image 2026-11-27 at 15.34.23 (1).jpeg)", "revisao": "OK"},
  {"codigo": "TF-052", "nome": "Planta pendente em vaso marrom", "categoria": "Plantas e vasos", "descricao": "Planta pendente em vaso marrom suspenso.", "qtd_inicial": 1, "foto_origem": "F04 (WhatsApp Image 2026-11-27 at 15.34.23 (2).jpeg)", "revisao": "OK"},
  {"codigo": "TF-053", "nome": "Planta alta em vaso preto", "categoria": "Plantas e vasos", "descricao": "Planta alta de folhas estreitas em vaso plástico preto.", "qtd_inicial": 1, "foto_origem": "F05 (WhatsApp Image 2026-11-27 at 15.34.23 (3).jpeg)", "revisao": "OK"},
  {"codigo": "TF-054", "nome": "Fogão industrial 6 bocas", "categoria": "Equipamentos de cozinha", "descricao": "Fogão industrial de 6 bocas com estrutura metálica e prateleira inferior.", "qtd_inicial": 1, "foto_origem": "F35 (WhatsApp Image 2026-11-27 at 15.44.04 (2).jpeg)", "revisao": "OK"},
  {"codigo": "TF-055", "nome": "Forno turbo Progás PRP-004 (analógico)", "categoria": "Equipamentos de cozinha", "descricao": "Forno turbo Progás com câmara de inox, ventoinha, grades laterais e controles de temperatura e tempo.", "qtd_inicial": 1, "foto_origem": "F37 (WhatsApp Image 2026-11-27 at 15.44.05.jpeg)", "revisao": "OK"},
  {"codigo": "TF-056", "nome": "Forno turbo Progás PRP-004 Plus (digital)", "categoria": "Equipamentos de cozinha", "descricao": "Forno turbo Progás com painel digital de temperatura e porta de vidro.", "qtd_inicial": 1, "foto_origem": "F52 (WhatsApp Image 2026-11-27 at 15.44.09.jpeg)", "revisao": "OK"},
  {"codigo": "TF-057", "nome": "Freezer horizontal Consul", "categoria": "Equipamentos de cozinha", "descricao": "Freezer horizontal Consul de uma tampa, com trava a chave. Tem marcas de uso na lateral.", "qtd_inicial": 1, "foto_origem": "F43 (WhatsApp Image 2026-11-27 at 15.44.06 (2).jpeg) | também: F57", "revisao": "OK", "observacoes": "Confirmado: F43, F57 e o freezer ao fundo da F46 são o mesmo aparelho."},
  {"codigo": "TF-058", "nome": "Bancada de inox com prateleira", "categoria": "Equipamentos de cozinha", "descricao": "Mesa de trabalho em inox com prateleira inferior.", "qtd_inicial": 1, "foto_origem": "F46 (WhatsApp Image 2026-11-27 at 15.44.07 (2).jpeg)", "revisao": "OK"},
  {"codigo": "TF-059", "nome": "Balança eletrônica Interbras", "categoria": "Equipamentos de cozinha", "descricao": "Balança eletrônica comercial Interbras com visor de peso, preço e total e teclado numérico. Prato com desgaste na pintura.", "qtd_inicial": 1, "foto_origem": "F17 (WhatsApp Image 2026-11-27 at 15.44.00 (1).jpeg)", "revisao": "OK"},
  {"codigo": "TF-060", "nome": "Balança Hario para café", "categoria": "Equipamentos de cafeteria", "descricao": "Balança digital Hario com timer e tara, capacidade de 2 kg segundo a etiqueta. Ideal para métodos filtrados.", "qtd_inicial": 1, "foto_origem": "F18 (WhatsApp Image 2026-11-27 at 15.44.00 (2).jpeg)", "revisao": "OK"},
  {"codigo": "TF-061", "nome": "Máquina de gelo de bancada", "categoria": "Equipamentos de cafeteria", "descricao": "Máquina de fazer gelo de bancada com tampa transparente e pá.", "qtd_inicial": 1, "foto_origem": "F10 (WhatsApp Image 2026-11-27 at 15.43.58 (1).jpeg)", "revisao": "OK"},
  {"codigo": "TF-062", "nome": "Chaleira elétrica de inox", "categoria": "Equipamentos de cafeteria", "descricao": "Chaleira elétrica de inox com alça preta e base.", "qtd_inicial": 1, "foto_origem": "F49 (WhatsApp Image 2026-11-27 at 15.44.08 (1).jpeg)", "revisao": "OK"},
  {"codigo": "TF-063", "nome": "Geladeira Midea duas portas", "categoria": "Eletrodomésticos", "descricao": "Geladeira Midea branca de duas portas.", "qtd_inicial": 1, "foto_origem": "F38 (WhatsApp Image 2026-11-27 at 15.44.05 (1).jpeg)", "revisao": "OK"},
  {"codigo": "TF-064", "nome": "Refrigerador vertical Consul", "categoria": "Eletrodomésticos", "descricao": "Refrigerador vertical Consul branco de uma porta.", "qtd_inicial": 1, "foto_origem": "F38 (WhatsApp Image 2026-11-27 at 15.44.05 (1).jpeg)", "revisao": "Pendente", "motivo_revisao": "Confirmar se é freezer ou geladeira (está ao lado da Midea na F38)."},
  {"codigo": "TF-065", "nome": "Geladeira retrô turquesa Consul", "categoria": "Eletrodomésticos", "descricao": "Geladeira Consul antiga de uma porta na cor turquesa, com adesivo decorativo.", "qtd_inicial": 1, "foto_origem": "F47 (WhatsApp Image 2026-11-27 at 15.44.07 (3).jpeg)", "revisao": "OK"},
  {"codigo": "TF-066", "nome": "Micro-ondas branco", "categoria": "Eletrodomésticos", "descricao": "Forno micro-ondas branco com painel digital.", "qtd_inicial": 1, "foto_origem": "F12 (WhatsApp Image 2026-11-27 at 15.43.59.jpeg)", "revisao": "OK"},
  {"codigo": "TF-067", "nome": "Batedeira Mondial Prática 400W", "categoria": "Eletrodomésticos", "descricao": "Batedeira Mondial Prática 400W vermelha, com base.", "qtd_inicial": 1, "foto_origem": "F22 (WhatsApp Image 2026-11-27 at 15.44.01 (1).jpeg)", "revisao": "Pendente", "motivo_revisao": "A tigela não aparece na foto: confirmar se acompanha."},
  {"codigo": "TF-068", "nome": "Grill sanduicheira Philco", "categoria": "Eletrodomésticos", "descricao": "Grill e sanduicheira elétrica Philco com tampa em metal escovado.", "qtd_inicial": 1, "foto_origem": "F28 (WhatsApp Image 2026-11-27 at 15.44.02 (3).jpeg)", "revisao": "OK"},
  {"codigo": "TF-069", "nome": "Liquidificador com copo de vidro", "categoria": "Eletrodomésticos", "descricao": "Liquidificador com copo de vidro e base preta.", "qtd_inicial": 1, "foto_origem": "F30 (WhatsApp Image 2026-11-27 at 15.44.03 (1).jpeg)", "revisao": "OK"},
  {"codigo": "TF-070", "nome": "Lote de panelas e frigideiras", "categoria": "Utensílios", "descricao": "Lote de panelas e frigideiras.", "qtd_inicial": 1, "foto_origem": "F35 (WhatsApp Image 2026-11-27 at 15.44.04 (2).jpeg)", "revisao": "Pendente", "motivo_revisao": "Aparece embaixo do fogão (F35). Confirmar se entra na venda, se vai em lote e quantas peças."},
  {"codigo": "TF-071", "nome": "Taças e copos do bar", "categoria": "Utensílios", "descricao": "Taças e copos de vidro.", "qtd_inicial": 1, "foto_origem": "F44 (WhatsApp Image 2026-11-27 at 15.44.07.jpeg)", "revisao": "Pendente", "motivo_revisao": "Aparecem ao fundo da F44. Confirmar se entram na venda e quantidades."},
  {"codigo": "TF-072", "nome": "Estante de aço", "categoria": "Prateleiras e estantes", "descricao": "Estante de aço com prateleiras.", "qtd_inicial": 1, "foto_origem": "F38 (WhatsApp Image 2026-11-27 at 15.44.05 (1).jpeg)", "revisao": "Pendente", "motivo_revisao": "Aparece cheia de mantimentos ao lado da geladeira (F38). Confirmar se está à venda e tirar foto vazia."},
  {"codigo": "TF-073", "nome": "Mesa de centro turquesa", "categoria": "Mesas", "descricao": "Mesa de centro baixa pintada em turquesa.", "qtd_inicial": 1, "foto_origem": "F19 (WhatsApp Image 2026-11-27 at 15.44.00 (3).jpeg)", "revisao": "Pendente", "motivo_revisao": "Aparece só ao fundo (F19, F41 e F60 a F62). Tirar foto individual."},
  {"codigo": "TF-074", "nome": "Tapete kilim", "categoria": "Decoração", "descricao": "Tapete estilo kilim com desenhos geométricos coloridos.", "qtd_inicial": 1, "foto_origem": "F60 (WhatsApp Image 2026-11-27 at 15.44.11.jpeg)", "revisao": "Pendente", "motivo_revisao": "Há pelo menos 3 tapetes kilim diferentes ao fundo (F19, F41, F60 a F62). Confirmar quantos e fotografar cada um aberto."},
  {"codigo": "TF-075", "nome": "Tapete claro estampado", "categoria": "Decoração", "descricao": "Tapete claro com estampa geométrica.", "qtd_inicial": 1, "foto_origem": "F40 (WhatsApp Image 2026-11-27 at 15.44.05 (3).jpeg)", "revisao": "Pendente", "motivo_revisao": "Aparece ao fundo (F14, F24, F40). Confirmar se está à venda e tirar foto aberto."},
  {"codigo": "TF-076", "nome": "Cadeira concha com base giratória", "categoria": "Cadeiras", "descricao": "Cadeira de concha com base metálica giratória.", "qtd_inicial": 1, "foto_origem": "F19 (WhatsApp Image 2026-11-27 at 15.44.00 (3).jpeg)", "revisao": "Pendente", "motivo_revisao": "Mesma cadeira que aparece ao fundo da F24 (confirmado). Aguardando foto melhor para confirmar cor e estado."},
  {"codigo": "TF-077", "nome": "Estátua de Buda", "categoria": "Decoração", "descricao": "Estátua decorativa de Buda.", "qtd_inicial": 1, "foto_origem": "F14 (WhatsApp Image 2026-11-27 at 15.43.59 (2).jpeg)", "revisao": "Pendente", "motivo_revisao": "Aparece só ao fundo da F14. Confirmar se está à venda e tirar foto."},
  {"codigo": "TF-078", "nome": "Pendente verde", "categoria": "Luminárias", "descricao": "Luminária pendente verde.", "qtd_inicial": 1, "foto_origem": "F55 (WhatsApp Image 2026-11-27 at 15.44.09 (3).jpeg)", "revisao": "Pendente", "motivo_revisao": "Aparece só ao fundo da F55. Tirar foto individual."},
  {"codigo": "TF-079", "nome": "Quadros pequenos de paisagem", "categoria": "Quadros", "descricao": "Pinturas pequenas de paisagem com mar.", "qtd_inicial": 2, "foto_origem": "F11 (WhatsApp Image 2026-11-27 at 15.43.58 (2).jpeg) | também: F11", "revisao": "Pendente", "motivo_revisao": "Duas telas pequenas na parede vermelha da F11, diferentes das três da F08. Confirmar e fotografar de frente."},
  {"codigo": "TF-080", "nome": "Quadro colorido com barcos", "categoria": "Quadros", "descricao": "Quadro colorido com barcos e casas, moldura clara.", "qtd_inicial": 1, "foto_origem": "F27 (WhatsApp Image 2026-11-27 at 15.44.02 (2).jpeg)", "revisao": "Pendente", "motivo_revisao": "Aparece ao fundo da F27. Tirar foto de frente."},
  {"codigo": "TF-081", "nome": "Fotografia preto e branco emoldurada", "categoria": "Quadros", "descricao": "Fotografia em preto e branco com moldura escura.", "qtd_inicial": 1, "foto_origem": "F27 (WhatsApp Image 2026-11-27 at 15.44.02 (2).jpeg)", "revisao": "Pendente", "motivo_revisao": "Aparece ao fundo da F27. Tirar foto de frente."},
  {"codigo": "TF-082", "nome": "Outros quadros e fotos emoldurados", "categoria": "Quadros", "descricao": "Quadros e fotos emoldurados diversos.", "qtd_inicial": 1, "foto_origem": "F50 (WhatsApp Image 2026-11-27 at 15.44.08 (2).jpeg)", "revisao": "Pendente", "motivo_revisao": "Há vários quadros ao fundo da F09, F13, F39 e F50. Confirmar quais estão à venda e fotografar cada um."},
  {"codigo": "TF-083", "nome": "Caixa de som de parede", "categoria": "Eletrodomésticos", "descricao": "Caixa de som preta instalada na parede.", "qtd_inicial": 1, "foto_origem": "F27 (WhatsApp Image 2026-11-27 at 15.44.02 (2).jpeg)", "revisao": "Pendente", "motivo_revisao": "Aparece no canto da F27. Confirmar se está à venda, quantas são e se há amplificador."},
  {"codigo": "TF-084", "nome": "Mesa carretel de madeira", "categoria": "Mesas", "descricao": "Carretel de madeira usado como mesa.", "qtd_inicial": 1, "foto_origem": "F02 (WhatsApp Image 2026-11-27 at 15.34.23.jpeg)", "revisao": "Pendente", "motivo_revisao": "Aparece embaixo da planta na F02. Confirmar se está à venda e tirar foto sem a planta."},
  {"codigo": "TF-085", "nome": "Lanterna decorativa", "categoria": "Luminárias", "descricao": "Lanterna decorativa de metal e vidro.", "qtd_inicial": 1, "foto_origem": "F02 (WhatsApp Image 2026-11-27 at 15.34.23.jpeg)", "revisao": "Pendente", "motivo_revisao": "Aparece pendurada no poste da F02. Confirmar se está à venda."},
  {"codigo": "TF-086", "nome": "Banqueta preta com base cromada", "categoria": "Bancos", "descricao": "Banqueta com assento preto e base cromada.", "qtd_inicial": 1, "foto_origem": "F46 (WhatsApp Image 2026-11-27 at 15.44.07 (2).jpeg)", "revisao": "Pendente", "motivo_revisao": "Aparece ao fundo da F46. Tirar foto individual."},
  {"codigo": "TF-087", "nome": "Cadeira de vime", "categoria": "Cadeiras", "descricao": "Cadeira de vime.", "qtd_inicial": 1, "foto_origem": "F01 (WhatsApp Image 2026-11-27 at 15.34.22.jpeg)", "revisao": "Pendente", "motivo_revisao": "Aparece cortada na borda da F01. Tirar foto individual."}
];

/* ============================================================
 *  IMPORTAÇÃO
 * ============================================================ */

function importarProdutos_(usuario, d) {
  var linhas = Array.isArray(d.linhas) ? d.linhas : [];
  if (!linhas.length) throw new Error('Nenhuma linha para importar.');
  if (linhas.length > 3000) throw new Error('Arquivo grande demais (máximo 3000 linhas por vez).');
  garantirColunas_(ABA.PRODUTOS);
  var base = carregarBase_();
  var novos = [], atualizados = 0, erros = [], fotos = null;
  var agora = new Date();
  linhas.forEach(function (ent, i) {
    try {
      var e = {};
      Object.keys(ent || {}).forEach(function (k) { e[k] = ent[k]; });
      if (e.foto_arquivo) {
        if (!fotos) fotos = mapaFotosDrive_();
        var achada = fotos[String(e.foto_arquivo).trim().toLowerCase()];
        if (achada) {
          e.foto = achada.id;
          if (!achada.publica) { try { tornarPublico_(DriveApp.getFileById(achada.id)); achada.publica = true; } catch (x) { } }
        } else {
          erros.push('Linha ' + (i + 2) + ': foto "' + e.foto_arquivo + '" não está na pasta Fotos dos produtos (pode enviar depois em Fotos em lote).');
        }
      }
      delete e.foto_arquivo;
      var cod = String(e.codigo || '').trim().toUpperCase();
      var p = cod ? (base.mapa[cod] || novos.filter(function (n) { return n.codigo === cod; })[0]) : null;
      if (p) {
        var antes = {}; CAMPOS_PRODUTO.forEach(function (c) { antes[c] = p[c]; });
        aplicarCamposProduto_(p, e);
        var pr = conferirPrecoImportado_(p, erros, i);
        if (pr) { CAMPOS_PRODUTO.forEach(function (c) { p[c] = antes[c]; }); throw new Error(pr); }
        if (p._linha) {
          if (p.qtd_inicial < (p.qtd_reservada || 0) + (p.qtd_vendida || 0)) throw new Error('quantidade abaixo do já reservado ou vendido.');
          p.atualizado_em = agora;
          salvarObjeto_(ABA.PRODUTOS, p);
        }
        atualizados++;
      } else {
        if (cod && !/^[A-Z0-9][A-Z0-9_.\-]{0,29}$/.test(cod)) throw new Error('código inválido.');
        var novo = { codigo: cod || proximoCodigo_(base, novos), qtd_inicial: 1, publicar: true, revisao: 'OK', criado_em: agora, atualizado_em: agora };
        aplicarCamposProduto_(novo, e);
        if (!novo.nome) throw new Error('sem nome.');
        var prN = conferirPrecoImportado_(novo, erros, i);
        if (prN) throw new Error(prN);
        novos.push(novo);
      }
    } catch (err) {
      erros.push('Linha ' + (i + 2) + ': ' + err.message);
    }
  });
  adicionarObjetos_(ABA.PRODUTOS, novos);
  registrarLog_(usuario, 'importacao', novos.length + ' criados, ' + atualizados + ' atualizados, ' + erros.length + ' avisos');
  return resposta_(usuario, novos.length + ' produtos criados e ' + atualizados + ' atualizados.', { erros: erros.slice(0, 80) });
}

function mapaFotosDrive_() {
  var mapa = {};
  var it = pasta_('FOTOS').getFiles();
  while (it.hasNext()) {
    var f = it.next();
    var nome = f.getName().toLowerCase();
    var info = { id: f.getId(), publica: false };
    mapa[nome] = info;
    var semExt = nome.replace(/\.[a-z0-9]+$/, '');
    if (!mapa[semExt]) mapa[semExt] = info;
  }
  return mapa;
}

/* ============================================================
 *  PDF DO CATÁLOGO
 * ============================================================ */

function gerarPdf_(usuario) {
  var base = carregarBase_();
  var tz = fuso_();
  var cat = montarCatalogo_(base, urlCatalogo_(base.config), tz);
  if (!cat.produtos.length) throw new Error('Não há produtos disponíveis e publicados para o catálogo.');
  var cfg = cat.config;
  var dataTxt = Utilities.formatDate(new Date(), tz, 'dd/MM/yyyy');
  var titulo = cfg.nome_loja || 'Catálogo';
  var doc = DocumentApp.create(titulo + ' ' + dataTxt);
  var body = doc.getBody();
  body.setMarginTop(36).setMarginBottom(36).setMarginLeft(42).setMarginRight(42);
  function par(alvo, texto, tam, negrito, cor) {
    var p = alvo.appendParagraph(texto);
    p.editAsText().setFontFamily('Arial').setFontSize(tam).setBold(!!negrito).setForegroundColor(cor || '#222222');
    p.setSpacingAfter(2).setSpacingBefore(0);
    return p;
  }
  var p0 = body.getParagraphs()[0];
  p0.setText(titulo);
  p0.editAsText().setFontFamily('Arial').setFontSize(24).setBold(true).setForegroundColor('#1b1918');
  if (cfg.logo) {
    try {
      var bl = blobFoto_(cfg.logo, 400);
      if (bl) { var img = body.insertImage(0, bl), alt = 64; img.setWidth(Math.round(img.getWidth() * alt / img.getHeight())).setHeight(alt); }
    } catch (eL) { }
  }
  if (cfg.subtitulo_catalogo) par(body, cfg.subtitulo_catalogo, 11, false, '#555555');
  var contato = [];
  if (cfg.whatsapp) contato.push('WhatsApp ' + formatarWhats_(cfg.whatsapp));
  if (cfg.instagram) contato.push('@' + cfg.instagram);
  if (cfg.local_retirada) contato.push('Retirada: ' + cfg.local_retirada);
  if (contato.length) par(body, contato.join('  ·  '), 10, false, '#555555');
  par(body, 'Atualizado em ' + dataTxt + ' · ' + cat.produtos.length + ' itens disponíveis. Peça pelo código.', 9, false, '#888888');
  if (cfg.url) par(body, 'Catálogo sempre atualizado: ' + cfg.url, 9, false, '#888888');

  if (cat.combos.length) {
    par(body, 'Combos', 16, true, '#1b1918').setSpacingBefore(14);
    cat.combos.forEach(function (c) {
      par(body, c.nome + ' · R$ ' + moeda_(c.preco) + (c.precoSeparado > c.preco ? '  (separado R$ ' + moeda_(c.precoSeparado) + ')' : ''), 11, true);
      par(body, c.itens.map(function (i) { return i.quantidade + 'x ' + i.nome + ' (' + i.codigo + ')'; }).join(' · '), 9, false, '#555555');
    });
  }

  cat.categorias.forEach(function (nomeCat) {
    var itens = cat.produtos.filter(function (p) { return p.categoria === nomeCat; });
    if (!itens.length) return;
    par(body, nomeCat, 16, true, '#1b1918').setSpacingBefore(16);
    var grade = [];
    for (var i = 0; i < itens.length; i += 2) grade.push(['', '']);
    var t = body.appendTable(grade);
    t.setBorderWidth(0);
    itens.forEach(function (p, i) {
      var cel = t.getCell(Math.floor(i / 2), i % 2);
      cel.setPaddingTop(6).setPaddingBottom(12).setPaddingLeft(0).setPaddingRight(12);
      var primeiro = cel.getChild(0).asParagraph();
      var blob = null;
      try { blob = blobFoto_(p.foto, 500); } catch (e) { blob = null; }
      if (blob) {
        try {
          var img = primeiro.appendInlineImage(blob);
          var w = img.getWidth(), h = img.getHeight(), W = 220;
          var H = Math.round(h * W / w);
          if (H > 220) { H = 220; W = Math.round(w * H / h); }
          img.setWidth(W).setHeight(H);
        } catch (e2) { }
      }
      par(cel, p.codigo + '  ' + p.nome, 11, true);
      if (p.descricao) par(cel, p.descricao, 9, false, '#555555');
      var linha = [];
      if (p.estado) linha.push('Estado: ' + p.estado);
      linha.push(p.disponivel > 1 ? p.disponivel + ' unidades' : '1 unidade');
      par(cel, linha.join(' · '), 9, false, '#555555');
      par(cel, p.aCombinar ? 'Valores por peça' : 'R$ ' + moeda_(p.preco) + (p.disponivel > 1 ? ' cada' : ''), 13, true, '#1b1918');
    });
  });
  if (cfg.rodape_catalogo) par(body, cfg.rodape_catalogo, 9, false, '#888888').setSpacingBefore(18);
  doc.saveAndClose();
  var nomePdf = titulo + ' ' + dataTxt.replace(/\//g, '-') + '.pdf';
  var pdf = DriveApp.getFileById(doc.getId()).getAs(MimeType.PDF).setName(nomePdf);
  var arq = pasta_('DIVULGACAO').createFile(pdf);
  tornarPublico_(arq);
  try { DriveApp.getFileById(doc.getId()).setTrashed(true); } catch (e) { }
  registrarLog_(usuario, 'pdf_gerado', nomePdf);
  return { ok: true, msg: 'PDF gerado com ' + cat.produtos.length + ' itens.', url: arq.getUrl(), download: 'https://drive.google.com/uc?export=download&id=' + arq.getId() };
}

function formatarWhats_(d) {
  d = String(d || '');
  var m = /^55(\d{2})(\d{4,5})(\d{4})$/.exec(d);
  return m ? '(' + m[1] + ') ' + m[2] + '-' + m[3] : d;
}

/* ============================================================
 *  BACKUP
 * ============================================================ */

function backup_(rotulo) {
  var ss = ss_();
  var tz = fuso_();
  var nome = 'Backup ' + ss.getName() + ' ' + Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd HH-mm') + (rotulo ? ' (' + rotulo + ')' : '');
  var url;
  try {
    var r = UrlFetchApp.fetch('https://docs.google.com/spreadsheets/d/' + ss.getId() + '/export?format=xlsx', {
      headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true
    });
    if (r.getResponseCode() !== 200) throw new Error('export ' + r.getResponseCode());
    url = pasta_('BACKUPS').createFile(r.getBlob().setName(nome + '.xlsx')).getUrl();
  } catch (e) {
    url = DriveApp.getFileById(ss.getId()).makeCopy(nome, pasta_('BACKUPS')).getUrl();
  }
  PropertiesService.getScriptProperties().setProperty('ULTIMO_BACKUP', String(Date.now()));
  registrarLog_('sistema', 'backup', nome);
  return url;
}
