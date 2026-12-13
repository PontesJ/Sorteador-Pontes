/*
 * Núcleo do sorteio. É SÓ este arquivo que decide a ordem.
 *
 * Ideia geral (explicada para leigos no AUDITORIA.md):
 *   1. A lista de participantes é "fechada" e colocada em ordem alfabética
 *      (assim a ordem em que os nomes foram digitados não influencia nada).
 *   2. As pessoas presentes digitam a SEMENTE na hora (palavras/números
 *      quaisquer). Ninguém sabe a semente antes, nem quem organiza.
 *   3. Lista + semente passam pelo SHA-256 (um "liquidificador" matemático
 *      público). O resultado embaralha a lista com o algoritmo Fisher-Yates.
 *   4. Mesma lista + mesma semente = mesmo resultado, sempre, em qualquer
 *      computador. Por isso qualquer um pode refazer e conferir.
 *
 * O arquivo verificar.py faz exatamente a mesma conta, escrito em outra
 * linguagem, para conferência independente.
 */
(function (global) {
  'use strict';

  const VERSAO_ALGORITMO = 'amigo-chocolate-v1';

  // Limpa espaços extras e padroniza acentos (NFC) para que "José" digitado
  // de jeitos diferentes vire sempre o mesmo texto.
  function normalizarNome(nome) {
    return String(nome).normalize('NFC').replace(/\s+/g, ' ').trim();
  }

  // Ordena por código Unicode (igual ao sorted() do Python), sem depender
  // do idioma do computador.
  function compararCodigo(a, b) {
    const ca = Array.from(a, (c) => c.codePointAt(0));
    const cb = Array.from(b, (c) => c.codePointAt(0));
    for (let i = 0; i < Math.min(ca.length, cb.length); i++) {
      if (ca[i] !== cb[i]) return ca[i] - cb[i];
    }
    return ca.length - cb.length;
  }

  function listaCanonica(nomes) {
    const limpos = nomes.map(normalizarNome).filter((n) => n.length > 0);
    const repetidos = limpos.filter((n, i) => limpos.indexOf(n) !== i);
    if (repetidos.length) {
      throw new Error('Nome repetido: ' + repetidos[0] + '. Use nomes diferentes (ex.: "Ana B." e "Ana C.").');
    }
    return limpos.sort(compararCodigo);
  }

  const utf8 = (texto) => new TextEncoder().encode(texto);

  async function sha256(bytes) {
    return new Uint8Array(await global.crypto.subtle.digest('SHA-256', bytes));
  }

  function hex(bytes) {
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }

  // "Código da lista": impressão digital da lista fechada. Mostrado ANTES da
  // semente, para todos verem que a lista não muda depois.
  async function codigoDaLista(nomes) {
    const lista = listaCanonica(nomes);
    return hex(await sha256(utf8(VERSAO_ALGORITMO + '|lista|' + lista.join('\n'))));
  }

  // Gerador de números a partir da chave: SHA-256(chave + contador).
  function criarGerador(chave) {
    let contador = 0;
    return async function numeroAte(n) {
      // Devolve um inteiro uniforme entre 0 e n-1 (descarta valores que
      // causariam viés, o chamado "rejection sampling").
      const limite = Math.floor(0x100000000 / n) * n;
      for (;;) {
        const entrada = new Uint8Array([...chave, ...utf8(String(contador++))]);
        const h = await sha256(entrada);
        const x = ((h[0] << 24) >>> 0) + (h[1] << 16) + (h[2] << 8) + h[3];
        if (x < limite) return x % n;
      }
    };
  }

  /**
   * Faz o sorteio. Devolve a ordem: o 1º escolhe primeiro; o ÚLTIMO fica
   * com o chocolate que sobrar e com todo o dinheiro.
   */
  async function sortear(nomes, semente) {
    const lista = listaCanonica(nomes);
    const sementeLimpa = normalizarNome(semente); // mesmas regras: espaços extras não contam
    if (lista.length < 2) throw new Error('São necessários pelo menos 2 participantes.');
    if (!sementeLimpa) throw new Error('A semente não pode ficar vazia.');

    const material = VERSAO_ALGORITMO + '|' + sementeLimpa + '|' + lista.join('\n');
    const chave = await sha256(utf8(material));
    const numeroAte = criarGerador(chave);

    // Embaralhamento Fisher-Yates.
    const ordem = lista.slice();
    for (let i = ordem.length - 1; i > 0; i--) {
      const j = await numeroAte(i + 1);
      [ordem[i], ordem[j]] = [ordem[j], ordem[i]];
    }

    return {
      algoritmo: VERSAO_ALGORITMO,
      lista,
      semente: sementeLimpa,
      codigoLista: await codigoDaLista(lista),
      chave: hex(chave),
      ordem,
    };
  }

  global.Sorteio = { VERSAO_ALGORITMO, normalizarNome, listaCanonica, codigoDaLista, sortear };
})(typeof window !== 'undefined' ? window : globalThis);
