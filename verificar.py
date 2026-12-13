#!/usr/bin/env python3
"""
Verificador independente do Sorteador Pontes.

Refaz o sorteio com a MESMA conta do sorteio.js, mas escrito em outra
linguagem (Python), sem usar nada do site. Se der a mesma ordem do
comprovante, o sorteio foi honesto.

Uso:
    python verificar.py comprovante.txt
    python verificar.py --semente "abacaxi 42" Ana Bruno Carla

Só usa a biblioteca padrão do Python (nada para instalar).
"""
import hashlib
import re
import sys
import unicodedata

VERSAO_ALGORITMO = "amigo-chocolate-v1"


def normalizar(texto):
    return re.sub(r"\s+", " ", unicodedata.normalize("NFC", texto)).strip()


def lista_canonica(nomes):
    limpos = [normalizar(n) for n in nomes]
    limpos = [n for n in limpos if n]
    if len(set(limpos)) != len(limpos):
        raise SystemExit("Nome repetido na lista.")
    return sorted(limpos)  # ordem por código Unicode, igual ao site


def sha256(dados):
    return hashlib.sha256(dados).digest()


def codigo_da_lista(lista):
    return sha256((VERSAO_ALGORITMO + "|lista|" + "\n".join(lista)).encode("utf-8")).hex()


def sortear(nomes, semente):
    lista = lista_canonica(nomes)
    semente = normalizar(semente)
    chave = sha256((VERSAO_ALGORITMO + "|" + semente + "|" + "\n".join(lista)).encode("utf-8"))

    contador = 0

    def numero_ate(n):
        nonlocal contador
        limite = (2**32 // n) * n
        while True:
            h = sha256(chave + str(contador).encode("ascii"))
            contador += 1
            x = int.from_bytes(h[:4], "big")
            if x < limite:
                return x % n

    ordem = list(lista)
    for i in range(len(ordem) - 1, 0, -1):
        j = numero_ate(i + 1)
        ordem[i], ordem[j] = ordem[j], ordem[i]
    return lista, semente, ordem


def ler_comprovante(caminho):
    with open(caminho, encoding="utf-8") as f:
        linhas = f.read().splitlines()

    def bloco_depois(prefixo):
        for i, linha in enumerate(linhas):
            if linha.startswith(prefixo):
                saida = []
                for l in linhas[i + 1:]:
                    if not l.strip():
                        break
                    saida.append(l)
                return saida
        return []

    nomes = bloco_depois("Participantes (")
    semente = next(l[len("Semente: "):] for l in linhas if l.startswith("Semente: "))
    esperado = [re.sub(r"^\d+º ", "", l) for l in bloco_depois("Ordem sorteada:")]
    codigo = next((l[len("Código da lista: "):].strip() for l in linhas if l.startswith("Código da lista: ")), None)
    return nomes, semente, esperado, codigo


def main(args):
    esperado, codigo_esperado = [], None
    if len(args) >= 2 and args[0] == "--semente":
        semente, nomes = args[1], args[2:]
    elif len(args) == 1:
        nomes, semente, esperado, codigo_esperado = ler_comprovante(args[0])
    else:
        print(__doc__)
        return 2

    lista, semente, ordem = sortear(nomes, semente)
    codigo = codigo_da_lista(lista)
    print("Semente:", semente)
    print("Código da lista:", codigo)
    print("Ordem:")
    for i, nome in enumerate(ordem, 1):
        print(f"  {i}º {nome}")

    if esperado or codigo_esperado:
        ok = [normalizar(n) for n in esperado] == ordem and codigo_esperado in (None, codigo)
        print()
        print("CONFERE com o comprovante." if ok else "NÃO CONFERE com o comprovante!")
        return 0 if ok else 1
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
