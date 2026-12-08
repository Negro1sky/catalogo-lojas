#!/usr/bin/env python3
"""Publica uma versão nova do sistema.

Uso:  python3 ferramentas/publicar.py 2.2.1 "O que mudou, em uma ou duas frases."
      [--casca-minima 1.0]

O que faz, nesta ordem (para no primeiro erro):
  1. Coloca o número da versão em sistema/Codigo.gs e sistema/Admin.html.
  2. Refaz a lista FUNCOES_DO_SISTEMA.
  3. Confere se não entrou travessão (—) em textos novos e roda os testes.
  4. Commit do código (o "ref" da versão é esse commit, que nunca muda).
  5. Acrescenta a versão em versoes.json e faz outro commit.
Depois, rode:  git push origin main
O rodapé dos commits vem da variável COMMIT_RODAPE (opcional).
"""
import json, os, re, subprocess, sys, datetime

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
COD = os.path.join(RAIZ, 'sistema', 'Codigo.gs')
ADM = os.path.join(RAIZ, 'sistema', 'Admin.html')
VER = os.path.join(RAIZ, 'versoes.json')


def git(*args):
    return subprocess.run(['git', '-C', RAIZ] + list(args), check=True, capture_output=True, text=True).stdout.strip()


def commit(msg):
    rodape = os.environ.get('COMMIT_RODAPE', '').strip()
    git('add', '-A')
    git('commit', '-q', '-m', msg + ('\n\n' + rodape if rodape else ''))
    return git('rev-parse', 'HEAD')


def trocar(texto, padrao, novo, arquivo):
    n = len(re.findall(padrao, texto, flags=re.M))
    if n != 1:
        sys.exit('ERRO: esperava 1 ocorrência de %r em %s, achei %d.' % (padrao, arquivo, n))
    return re.sub(padrao, novo, texto, flags=re.M)


def main():
    args = sys.argv[1:]
    casca = '1.0'
    if '--casca-minima' in args:
        i = args.index('--casca-minima'); casca = args[i + 1]; del args[i:i + 2]
    if len(args) != 2 or not re.fullmatch(r'\d+\.\d+\.\d+', args[0]):
        sys.exit(__doc__)
    versao, notas = args[0], args[1].strip()
    if '—' in notas:
        sys.exit('ERRO: as notas têm travessão (—). Use vírgula ou ponto.')
    lista = json.load(open(VER, encoding='utf-8'))
    if any(v['versao'] == versao for v in lista['versoes']):
        sys.exit('ERRO: a versão %s já foi publicada. Use um número novo.' % versao)

    c = open(COD, encoding='utf-8').read()
    c = trocar(c, r"^var APP_VERSAO = '[^']*';", "var APP_VERSAO = '%s';" % versao, 'Codigo.gs')
    c = trocar(c, r"^var APP_REVISAO = '[^']*';", "var APP_REVISAO = '%s';" % versao, 'Codigo.gs')
    nomes = sorted(set(re.findall(r'^function\s+([A-Za-z0-9_]+)\s*\(', c, re.M)))
    c = trocar(c, r"^var FUNCOES_DO_SISTEMA = '[^']*';", "var FUNCOES_DO_SISTEMA = '%s';" % ','.join(nomes), 'Codigo.gs')
    open(COD, 'w', encoding='utf-8').write(c)
    a = open(ADM, encoding='utf-8').read()
    a = trocar(a, r"^var VERSAO_PAINEL = '[^']*';", "var VERSAO_PAINEL = '%s';" % versao, 'Admin.html')
    a = trocar(a, r"^var VERSAO_SERVIDOR = '[^']*';", "var VERSAO_SERVIDOR = '%s';" % versao, 'Admin.html')
    a = trocar(a, r"Painel versão \d+\.\d+\.\d+", "Painel versão %s" % versao, 'Admin.html')
    open(ADM, 'w', encoding='utf-8').write(a)

    novos = [l for l in git('diff', '-U0', '--', 'sistema').split('\n') if l.startswith('+') and not l.startswith('+++') and '—' in l]
    if novos:
        sys.exit('ERRO: linha nova com travessão (—):\n' + '\n'.join(novos[:5]))
    print('Rodando os testes...')
    r = subprocess.run(['bash', os.path.join(RAIZ, 'testes', 'rodar.sh')])
    if r.returncode:
        sys.exit('ERRO: testes falharam. Nada foi publicado (os arquivos ficaram com a versão nova, sem commit).')

    ref = commit('Versão %s: %s' % (versao, notas))
    lista['versoes'].append({'versao': versao, 'ref': ref, 'data': datetime.date.today().isoformat(), 'casca_minima': casca, 'notas': notas})
    lista['atual'] = versao
    open(VER, 'w', encoding='utf-8').write(json.dumps(lista, ensure_ascii=False, indent=2) + '\n')
    commit('Publica a versão %s' % versao)
    print('Pronto. Versão %s aponta para %s.\nAgora: git -C %s push origin main' % (versao, ref, RAIZ))


if __name__ == '__main__':
    main()
