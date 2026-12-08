/* Simulação mínima dos serviços do Google Apps Script para testar Code.gs fora do Google (Node e navegador). */
(function (raiz) {
  // ---------- SHA-256 / HMAC em JS puro ----------
  function utf8(str) {
    const out = [];
    for (let i = 0; i < str.length; i++) {
      let c = str.charCodeAt(i);
      if (c >= 0xd800 && c <= 0xdbff && i + 1 < str.length) { c = 0x10000 + ((c - 0xd800) << 10) + (str.charCodeAt(++i) - 0xdc00); }
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
      else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
      else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    }
    return out;
  }
  function deUtf8(bytes) {
    let s = '', i = 0;
    const b = bytes.map(x => (x + 256) % 256);
    while (i < b.length) {
      const c = b[i++];
      if (c < 0x80) s += String.fromCharCode(c);
      else if (c < 0xe0) s += String.fromCharCode(((c & 31) << 6) | (b[i++] & 63));
      else if (c < 0xf0) s += String.fromCharCode(((c & 15) << 12) | ((b[i++] & 63) << 6) | (b[i++] & 63));
      else { let cp = ((c & 7) << 18) | ((b[i++] & 63) << 12) | ((b[i++] & 63) << 6) | (b[i++] & 63); cp -= 0x10000; s += String.fromCharCode(0xd800 + (cp >> 10), 0xdc00 + (cp & 1023)); }
    }
    return s;
  }
  const K = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
  function sha256(bytes) {
    const b = bytes.map(x => (x + 256) % 256);
    const l = b.length * 8;
    b.push(0x80);
    while (b.length % 64 !== 56) b.push(0);
    for (let i = 7; i >= 0; i--) b.push(i >= 4 ? 0 : (l >>> (i * 8)) & 255);
    let h = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    const w = new Array(64);
    for (let o = 0; o < b.length; o += 64) {
      for (let i = 0; i < 16; i++) w[i] = (b[o + 4 * i] << 24) | (b[o + 4 * i + 1] << 16) | (b[o + 4 * i + 2] << 8) | b[o + 4 * i + 3];
      for (let i = 16; i < 64; i++) {
        const s0 = ((w[i - 15] >>> 7) | (w[i - 15] << 25)) ^ ((w[i - 15] >>> 18) | (w[i - 15] << 14)) ^ (w[i - 15] >>> 3);
        const s1 = ((w[i - 2] >>> 17) | (w[i - 2] << 15)) ^ ((w[i - 2] >>> 19) | (w[i - 2] << 13)) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
      }
      let [a, bb, c, d, e, f, g, hh] = h;
      for (let i = 0; i < 64; i++) {
        const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
        const ch = (e & f) ^ (~e & g);
        const t1 = (hh + S1 + ch + K[i] + w[i]) | 0;
        const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
        const mj = (a & bb) ^ (a & c) ^ (bb & c);
        const t2 = (S0 + mj) | 0;
        hh = g; g = f; f = e; e = (d + t1) | 0; d = c; c = bb; bb = a; a = (t1 + t2) | 0;
      }
      h = [h[0] + a, h[1] + bb, h[2] + c, h[3] + d, h[4] + e, h[5] + f, h[6] + g, h[7] + hh].map(x => x | 0);
    }
    const out = [];
    h.forEach(x => out.push((x >>> 24) & 255, (x >>> 16) & 255, (x >>> 8) & 255, x & 255));
    return out;
  }
  function hmac(msg, key) {
    let k = key.length > 64 ? sha256(key) : key.slice();
    while (k.length < 64) k.push(0);
    const ipad = k.map(x => ((x + 256) % 256) ^ 0x36), opad = k.map(x => ((x + 256) % 256) ^ 0x5c);
    return sha256(opad.concat(sha256(ipad.concat(msg))));
  }
  const assinado = arr => arr.map(x => { x = (x + 256) % 256; return x > 127 ? x - 256 : x; });
  const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  function b64enc(bytes, web) {
    const b = bytes.map(x => (x + 256) % 256);
    let s = '';
    for (let i = 0; i < b.length; i += 3) {
      const n = (b[i] << 16) | ((b[i + 1] || 0) << 8) | (b[i + 2] || 0);
      s += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + (i + 1 < b.length ? B64[(n >> 6) & 63] : '=') + (i + 2 < b.length ? B64[n & 63] : '=');
    }
    return web ? s.replace(/\+/g, '-').replace(/\//g, '_') : s;
  }
  function b64dec(s) {
    s = String(s).replace(/-/g, '+').replace(/_/g, '/').replace(/[^A-Za-z0-9+/]/g, '');
    const out = [];
    for (let i = 0; i < s.length; i += 4) {
      const n = (B64.indexOf(s[i]) << 18) | (B64.indexOf(s[i + 1]) << 12) | ((B64.indexOf(s[i + 2]) & 63) << 6) | (B64.indexOf(s[i + 3]) & 63);
      out.push((n >> 16) & 255);
      if (s[i + 2] !== undefined && s[i + 2] !== '=') out.push((n >> 8) & 255);
      if (s[i + 3] !== undefined && s[i + 3] !== '=') out.push(n & 255);
    }
    return assinado(out);
  }

  function criarAmbienteGAS(opcoes) {
    opcoes = opcoes || {};
    const estado = { props: {}, cache: {}, planilhas: {}, arquivos: {}, pastas: {}, seq: 1, contextoUi: !!opcoes.contextoUi, log: [] };
    const novoId = p => p + (estado.seq++).toString(36) + 'x' + Math.random().toString(36).slice(2, 8);

    // ---------- Blob ----------
    function Blob(bytes, tipo, nome) { this._b = bytes; this._t = tipo || 'application/octet-stream'; this._n = nome || ''; }
    Blob.prototype.getBytes = function () { return this._b.slice(); };
    Blob.prototype.getContentType = function () { return this._t; };
    Blob.prototype.getName = function () { return this._n; };
    Blob.prototype.setName = function (n) { this._n = n; return this; };
    Blob.prototype.getDataAsString = function () { return deUtf8(this._b); };
    Blob.prototype.getAs = function (t) { return new Blob(this._b, t, this._n); };

    // ---------- Utilities ----------
    function partesData(d, tz) {
      const f = new Intl.DateTimeFormat('en-GB', { timeZone: tz || 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
      const o = {};
      f.formatToParts(d).forEach(p => { o[p.type] = p.value; });
      if (o.hour === '24') o.hour = '00';
      return o;
    }
    const Utilities = {
      DigestAlgorithm: { SHA_256: 'SHA_256' },
      Charset: { UTF_8: 'UTF-8' },
      computeDigest(alg, valor) { return assinado(sha256(typeof valor === 'string' ? utf8(valor) : valor)); },
      computeHmacSha256Signature(valor, chave) { return assinado(hmac(utf8(valor), utf8(chave))); },
      base64Encode(v) { return b64enc(typeof v === 'string' ? utf8(v) : v, false); },
      base64EncodeWebSafe(v) { return b64enc(typeof v === 'string' ? utf8(v) : v, true); },
      base64Decode(s) { return b64dec(s); },
      base64DecodeWebSafe(s) { return b64dec(s); },
      newBlob(dados, tipo, nome) { return new Blob(typeof dados === 'string' ? assinado(utf8(dados)) : dados, tipo, nome); },
      getUuid() { return 'u' + Math.random().toString(16).slice(2) + Math.random().toString(16).slice(2); },
      sleep() { },
      formatDate(d, tz, padrao) {
        const o = partesData(d, tz);
        let out = '', i = 0;
        while (i < padrao.length) {
          const ch = padrao[i];
          if (ch === "'") { const j = padrao.indexOf("'", i + 1); out += padrao.slice(i + 1, j); i = j + 1; continue; }
          const m = /^(yyyy|MM|dd|HH|mm|ss)/.exec(padrao.slice(i));
          if (m) { out += { yyyy: o.year, MM: o.month, dd: o.day, HH: o.hour, mm: o.minute, ss: o.second }[m[1]]; i += m[1].length; continue; }
          out += ch; i++;
        }
        return out;
      },
      parseDate(s, tz, padrao) {
        const m = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})$/.exec(s);
        if (!m) throw new Error('parseDate mock: formato não suportado ' + s);
        return new Date(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:00-03:00`);
      }
    };

    // ---------- Planilha ----------
    const ehData = v => Object.prototype.toString.call(v) === '[object Date]';
    function copiar(v) { return ehData(v) ? new Date(v.getTime()) : v; }
    function Range(sh, r, c, nr, nc) { this.sh = sh; this.r = r; this.c = c; this.nr = nr || 1; this.nc = nc || 1; }
    Range.prototype.getValues = function () {
      const out = [];
      for (let i = 0; i < this.nr; i++) {
        const linha = [];
        for (let j = 0; j < this.nc; j++) { const row = this.sh.dados[this.r - 1 + i] || []; const v = row[this.c - 1 + j]; linha.push(v === undefined ? '' : copiar(v)); }
        out.push(linha);
      }
      return out;
    };
    Range.prototype.setValues = function (vals) {
      if (vals.length !== this.nr || vals.some(l => l.length !== this.nc)) throw new Error('setValues: dimensões erradas ' + vals.length + 'x' + (vals[0] || []).length + ' vs ' + this.nr + 'x' + this.nc);
      for (let i = 0; i < this.nr; i++) {
        const idx = this.r - 1 + i;
        while (this.sh.dados.length <= idx) this.sh.dados.push([]);
        for (let j = 0; j < this.nc; j++) {
          let v = vals[i][j];
          if (v === null || v === undefined) v = '';
          if (Array.isArray(v) || (v && typeof v === 'object' && !ehData(v))) throw new Error('setValues: valor inválido na célula (objeto/array)');
          if (typeof v === 'string' && v.charAt(0) === "'") v = v.slice(1);
          this.sh.dados[idx][this.c - 1 + j] = copiar(v);
        }
      }
      if (this.sh.dados.length > this.sh.maxRows) this.sh.maxRows = this.sh.dados.length;
      return this;
    };
    ['setNumberFormat', 'setFontWeight', 'setBackground'].forEach(m => { Range.prototype[m] = function () { return this; }; });
    Range.prototype.clearContent = function () { for (let i = 0; i < this.nr; i++) { const row = this.sh.dados[this.r - 1 + i]; if (row) for (let j = 0; j < this.nc; j++) row[this.c - 1 + j] = ''; } return this; };
    function Sheet(nome) { this.nome = nome; this.dados = []; this.maxRows = 1000; this.frozen = 0; }
    Sheet.prototype.getName = function () { return this.nome; };
    Sheet.prototype.getLastRow = function () { for (let i = this.dados.length - 1; i >= 0; i--) { if ((this.dados[i] || []).some(v => v !== '' && v !== undefined && v !== null)) return i + 1; } return 0; };
    Sheet.prototype.getLastColumn = function () { let m = 0; this.dados.forEach(r => { for (let j = (r || []).length - 1; j >= 0; j--) { if (r[j] !== '' && r[j] !== undefined && r[j] !== null) { m = Math.max(m, j + 1); break; } } }); return m; };
    Sheet.prototype.getRange = function (r, c, nr, nc) { if (r < 1 || c < 1) throw new Error('getRange inválido'); return new Range(this, r, c, nr, nc); };
    Sheet.prototype.getDataRange = function () { return new Range(this, 1, 1, Math.max(1, this.getLastRow()), Math.max(1, this.getLastColumn())); };
    Sheet.prototype.getMaxRows = function () { return this.maxRows; };
    Sheet.prototype.getFrozenRows = function () { return this.frozen; };
    Sheet.prototype.setFrozenRows = function (n) { this.frozen = n; };
    Sheet.prototype.setColumnWidth = function () { };
    Sheet.prototype.deleteRow = function (r) { this.dados.splice(r - 1, 1); this.maxRows--; };
    Sheet.prototype.appendRow = function (row) { const r = this.getLastRow() + 1; this.getRange(r, 1, 1, row.length).setValues([row]); };
    function Planilha(nome) { this.id = novoId('ss'); this.nome = nome; this.abas = []; this.tz = 'America/Sao_Paulo'; estado.planilhas[this.id] = this; this.abas.push(new Sheet('Página1')); }
    Planilha.prototype.getId = function () { return this.id; };
    Planilha.prototype.getName = function () { return this.nome; };
    Planilha.prototype.getUrl = function () { return 'https://docs.google.com/spreadsheets/d/' + this.id + '/edit'; };
    Planilha.prototype.getSheetByName = function (n) { return this.abas.find(a => a.nome === n) || null; };
    Planilha.prototype.insertSheet = function (n) { const s = new Sheet(n); this.abas.push(s); return s; };
    Planilha.prototype.getSheets = function () { return this.abas.slice(); };
    Planilha.prototype.deleteSheet = function (s) { this.abas = this.abas.filter(a => a !== s); };
    Planilha.prototype.setSpreadsheetTimeZone = function (t) { this.tz = t; };
    Planilha.prototype.getSpreadsheetTimeZone = function () { return this.tz; };
    const ativa = new Planilha('Liquidação Typica');
    estado.planilha = ativa;
    // arquivo do Drive correspondente à planilha
    const SpreadsheetApp = {
      openById(id) { const p = estado.planilhas[id]; if (!p) throw new Error('planilha inexistente'); return p; },
      getActiveSpreadsheet() { return ativa; },
      flush() { },
      getUi() {
        if (!estado.contextoUi) throw new Error('Cannot call SpreadsheetApp.getUi() from this context.');
        return {
          alert() { }, prompt() { return { getSelectedButton: () => 'OK', getResponseText: () => estado.respostaPrompt || '' }; },
          Button: { OK: 'OK' }, ButtonSet: { OK: 'OK', OK_CANCEL: 'OK_CANCEL' }, showModalDialog() { },
          createMenu() { const m = { addItem: () => m, addSeparator: () => m, addToUi: () => m }; return m; }
        };
      }
    };

    // ---------- Drive ----------
    function Arquivo(blob, pai) { this.id = novoId('f'); this.blob = blob; this.nome = blob.getName(); this.pai = pai; this.publico = false; this.lixo = false; this.criado = new Date(); estado.arquivos[this.id] = this; }
    Arquivo.prototype.moveTo = function (p) { this.pai = p; return this; };
    Arquivo.prototype.getDateCreated = function () { return this.criado; };
    Arquivo.prototype.getMimeType = function () { return this.blob.getContentType(); };
    Arquivo.prototype.getId = function () { return this.id; };
    Arquivo.prototype.getName = function () { return this.nome; };
    Arquivo.prototype.getUrl = function () { return 'https://drive.google.com/file/d/' + this.id + '/view'; };
    Arquivo.prototype.setSharing = function () { if (opcoes.bloquearCompartilhamento) throw new Error('bloqueado'); this.publico = true; };
    Arquivo.prototype.getBlob = function () { return this.blob; };
    Arquivo.prototype.getAs = function (t) { return new Blob(this.blob.getBytes(), t, this.nome); };
    Arquivo.prototype.setTrashed = function (v) { this.lixo = v; };
    Arquivo.prototype.makeCopy = function (n, pasta) { const a = new Arquivo(new Blob(this.blob.getBytes(), this.blob.getContentType(), n), pasta); a.nome = n; return a; };
    Arquivo.prototype.getParents = function () { const p = this.pai; let usado = false; return { hasNext: () => !!p && !usado, next: () => { usado = true; return p; } }; };
    function Pasta(nome, pai) { this.id = novoId('d'); this.nome = nome; this.pai = pai; this.lixo = false; estado.pastas[this.id] = this; }
    Pasta.prototype.getId = function () { return this.id; };
    Pasta.prototype.getName = function () { return this.nome; };
    Pasta.prototype.isTrashed = function () { return this.lixo; };
    Pasta.prototype.createFolder = function (n) { return new Pasta(n, this); };
    Pasta.prototype.addEditor = function (e) { this.editores = this.editores || []; if (this.editores.indexOf(e) < 0) this.editores.push(e); return this; };
    Pasta.prototype.getEditors = function () { return (this.editores || []).map(e => ({ getEmail: () => e })); };
    Pasta.prototype.createFile = function (blob) { return new Arquivo(blob, this); };
    Pasta.prototype.getUrl = function () { return 'https://drive.google.com/drive/folders/' + this.id; };
    Pasta.prototype.getFolders = function () { const l = Object.values(estado.pastas).filter(p => p.pai === this && !p.lixo); let i = 0; return { hasNext: () => i < l.length, next: () => l[i++] }; };
    Pasta.prototype.getFoldersByName = function (n) { const l = Object.values(estado.pastas).filter(p => p.pai === this && !p.lixo && p.nome === n); let i = 0; return { hasNext: () => i < l.length, next: () => l[i++] }; };
    Pasta.prototype.getFiles = function () { const l = Object.values(estado.arquivos).filter(a => a.pai === this && !a.lixo); let i = 0; return { hasNext: () => i < l.length, next: () => l[i++] }; };
    const raizDrive = new Pasta('Meu Drive', null);
    const arqPlanilha = new Arquivo(new Blob([], 'application/vnd.google-apps.spreadsheet', ativa.nome), raizDrive);
    estado.arquivos[ativa.id] = arqPlanilha; arqPlanilha.id = ativa.id;
    const DriveApp = {
      Access: { ANYONE_WITH_LINK: 'ANYONE_WITH_LINK' }, Permission: { VIEW: 'VIEW' },
      getFolderById(id) { const p = estado.pastas[id]; if (!p) throw new Error('pasta inexistente'); return p; },
      getFileById(id) { const a = estado.arquivos[id]; if (!a) throw new Error('arquivo inexistente ' + id); return a; },
      getRootFolder() { return raizDrive; }
    };

    const PropertiesService = { getScriptProperties() { return { getProperty: k => (k in estado.props ? estado.props[k] : null), setProperty: (k, v) => { estado.props[k] = String(v); }, deleteProperty: k => { delete estado.props[k]; } }; } };
    const CacheService = { getScriptCache() { return {
      get: k => (k in estado.cache ? estado.cache[k] : null),
      put: (k, v) => { if (String(v).length > 100000) throw new Error('cache grande'); estado.cache[k] = v; },
      putAll: (o) => { Object.keys(o).forEach(k => { if (Buffer.byteLength(String(o[k])) > 100000) throw new Error('cache grande: ' + k); }); Object.assign(estado.cache, o); },
      getAll: ks => { const r = {}; ks.forEach(k => { if (k in estado.cache) r[k] = estado.cache[k]; }); return r; },
      remove: k => { delete estado.cache[k]; } }; } };
    const LockService = { getScriptLock() { return { tryLock: () => true, waitLock: () => true, releaseLock: () => { } }; } };
    const ScriptApp = { getService: () => ({ getUrl: () => 'https://script.google.com/macros/s/TESTE/exec' }), getOAuthToken: () => 'token', getProjectTriggers: () => (estado.gatilhos || []).slice(), deleteTrigger(g) { estado.gatilhos = (estado.gatilhos || []).filter(x => x !== g); }, newTrigger(fn) { const g = { fn, getHandlerFunction: () => fn }; const t = { timeBased: () => t, everyDays: d => { g.dias = d; return t; }, everyMinutes: m => { g.minutos = m; return t; }, atHour: () => t, create: () => { (estado.gatilhos = estado.gatilhos || []).push(g); return g; } }; return t; } };
    const UrlFetchApp = {
      fetch(url, opts) {
        if (/api\.anthropic\.com|api\.openai\.com|generativelanguage\.googleapis\.com/.test(url)) {
          estado.iaChamadas = (estado.iaChamadas || []).concat([{ url, opts }]);
          const r = estado.iaFetch ? estado.iaFetch(url, opts) : { codigo: 500, corpo: '{}' };
          return { getResponseCode: () => r.codigo, getContentText: () => r.corpo };
        }
        if (/raw\.githubusercontent\.com/.test(url)) {
          estado.githubChamadas = (estado.githubChamadas || 0) + 1;
          const c = (estado.github || {})[url];
          return { getResponseCode: () => (c === undefined ? 404 : 200), getContentText: () => (c === undefined ? '404: Not Found' : c) };
        }
        const ex = /www\.googleapis\.com\/drive\/v3\/files\/([^/]+)\/export/.exec(url);
        if (ex && estado.arquivos[ex[1]]) { const a = estado.arquivos[ex[1]]; return { getResponseCode: () => 200, getContentText: () => '\uFEFF' + a.getBlob().getDataAsString() }; }
        const m = /thumbnail\?id=([^&]+)/.exec(url);
        if (m && estado.arquivos[decodeURIComponent(m[1])]) { const a = estado.arquivos[decodeURIComponent(m[1])]; return { getResponseCode: () => 200, getBlob: () => a.getBlob() }; }
        return { getResponseCode: () => 404, getBlob: () => new Blob([], 'text/plain') };
      }
    };
    const MimeType = { PDF: 'application/pdf' };
    function Saida(c) { this.conteudo = c || ''; this.titulo = ''; }
    ['setWidth', 'setHeight', 'addMetaTag', 'setFaviconUrl', 'setXFrameOptionsMode'].forEach(m => { Saida.prototype[m] = function () { return this; }; });
    Saida.prototype.setTitle = function (t) { this.titulo = t; return this; };
    Saida.prototype.getContent = function () { return this.conteudo; };
    function Modelo(src) { this.src = src; }
    Modelo.prototype.evaluate = function () { const self = this; return new Saida(this.src.replace(/<\?!=\s*([A-Za-z0-9_]+)\s*\?>/g, (m, n) => String(self[n]))); };
    const doProjeto = n => { const s = (estado.arquivosProjeto || {})[n]; if (s === undefined) throw new Error('Nenhum arquivo HTML com o nome "' + n + '" foi encontrado.'); return s; };
    const HtmlService = { createHtmlOutput: c => new Saida(c), createTemplate: s => new Modelo(s), createHtmlOutputFromFile: n => new Saida(doProjeto(n)), createTemplateFromFile: n => new Modelo(doProjeto(n)) };
    return { estado, Utilities, SpreadsheetApp, DriveApp, PropertiesService, CacheService, LockService, ScriptApp, UrlFetchApp, MimeType, HtmlService, Session: { getActiveUser: () => ({ getEmail: () => '' }) } };
  }

  const NOMES = ['Utilities', 'SpreadsheetApp', 'DriveApp', 'PropertiesService', 'CacheService', 'LockService', 'ScriptApp', 'UrlFetchApp', 'MimeType', 'HtmlService', 'Session'];
  const FUNCOES_PUBLICAS = ['login', 'api', 'getCatalogo', 'fecharCarrinho', 'backupAutomatico', 'onOpen', 'menuConfigurar', 'menuDefinirSenha', 'menuLinks', 'menuBackup', 'menuAtivarBackupDiario', 'doGet'];
  /** Carrega o código do Code.gs num escopo isolado e devolve as funções (públicas e internas, para teste). */
  function carregarServidor(codigo, amb, internas) {
    const nomes = FUNCOES_PUBLICAS.concat(internas || []);
    const corpo = codigo + '\n;return {' + nomes.map(n => `${n}: (typeof ${n} === 'function' ? ${n} : undefined)`).join(',') + '};';
    const fn = new Function(...NOMES, corpo);
    return fn(...NOMES.map(n => amb[n]));
  }
  const api = { criarAmbienteGAS, carregarServidor, FUNCOES_PUBLICAS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else raiz.GASMock = api;
})(typeof window !== 'undefined' ? window : globalThis);
