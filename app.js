/*
 * Interface do site. Este arquivo só cuida de telas, botões e de salvar os
 * dados no navegador. Quem decide a ordem do sorteio é o sorteio.js.
 */
(function () {
  'use strict';

  const REPO = 'https://github.com/PontesJ/Sorteador-Pontes';
  const SITE_OFICIAL = 'https://pontesj.github.io/Sorteador-Pontes/';
  const CHAVE_SALVAR = 'sorteador-pontes';
  const TITULO_PADRAO = 'Amigo Chocolate';

  const $ = (id) => document.getElementById(id);
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const reais = (v) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const agrupar = (hex) => hex.match(/.{1,4}/g).join(' ');
  const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

  let versao = null; // preenchido por versao.json quando publicado pelo GitHub

  // ---------- estado salvo ----------
  let estado = carregar();

  function carregar() {
    try {
      const salvo = JSON.parse(localStorage.getItem(CHAVE_SALVAR));
      if (salvo && Array.isArray(salvo.participantes)) return salvo;
    } catch (e) { /* começa do zero */ }
    return { titulo: TITULO_PADRAO, valor: 10, exigir: true, participantes: [], sorteio: null };
  }

  function salvar() {
    try { localStorage.setItem(CHAVE_SALVAR, JSON.stringify(estado)); } catch (e) { /* sem armazenamento */ }
  }

  // ---------- janelas de confirmação ----------
  function dialogo({ titulo, mensagem, botoes }) {
    return new Promise((resolve) => {
      const d = $('dialogo');
      $('dialogo-titulo').textContent = titulo || '';
      $('dialogo-msg').innerHTML = mensagem;
      const acoes = $('dialogo-acoes');
      acoes.innerHTML = '';
      for (const b of botoes) {
        const el = document.createElement('button');
        el.className = 'botao ' + (b.classe || '');
        el.textContent = b.texto;
        el.addEventListener('click', () => { d.close(); resolve(b.valor); });
        acoes.append(el);
      }
      d.oncancel = () => resolve(false); // tecla Esc
      d.showModal();
      acoes.lastChild.focus();
    });
  }

  const confirmar = (titulo, mensagem, ok = 'Confirmar', classe = '') => dialogo({
    titulo, mensagem,
    botoes: [{ texto: 'Cancelar', valor: false, classe: 'secundario' }, { texto: ok, valor: true, classe }],
  });
  const avisar = (titulo, mensagem) => dialogo({ titulo, mensagem, botoes: [{ texto: 'OK', valor: true }] });

  // ---------- abas ----------
  document.querySelectorAll('.aba').forEach((botao) => {
    botao.addEventListener('click', () => abrirAba(botao.dataset.aba));
  });

  function abrirAba(nome) {
    document.querySelectorAll('.aba').forEach((b) => b.classList.toggle('ativa', b.dataset.aba === nome));
    document.querySelectorAll('.painel').forEach((p) => p.classList.toggle('ativo', p.id === nome));
    if (nome === 'sorteio') desenharSorteio();
  }

  // ---------- título ----------
  const titulo = $('titulo');
  titulo.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); titulo.blur(); } });
  titulo.addEventListener('input', () => { estado.titulo = titulo.textContent.trim(); salvar(); atualizarTituloAba(); });
  titulo.addEventListener('blur', () => {
    if (!titulo.textContent.trim()) titulo.textContent = TITULO_PADRAO;
    estado.titulo = titulo.textContent.trim();
    salvar();
    atualizarTituloAba();
  });
  function atualizarTituloAba() { document.title = estado.titulo + ' · Sorteador Pontes'; }

  // ---------- participantes ----------
  $('form-novo').addEventListener('submit', (e) => {
    e.preventDefault();
    const nome = Sorteio.normalizarNome($('novo-nome').value);
    if (!nome) return;
    if (estado.participantes.some((p) => p.nome.toLocaleLowerCase('pt-BR') === nome.toLocaleLowerCase('pt-BR'))) {
      avisar('Nome repetido', `Já existe alguém chamado <b>${esc(nome)}</b>. Use um sobrenome ou apelido para diferenciar.`);
      return;
    }
    estado.participantes.push({ nome, dinheiro: false, chocolate: false });
    $('novo-nome').value = '';
    salvar();
    desenharParticipantes();
  });

  $('valor').addEventListener('input', () => { estado.valor = Math.max(0, Number($('valor').value) || 0); salvar(); desenharParticipantes(); });
  $('exigir').addEventListener('change', () => { estado.exigir = $('exigir').checked; salvar(); desenharParticipantes(); });

  $('lista').addEventListener('change', (e) => {
    const i = Number(e.target.dataset.i);
    if (e.target.dataset.campo) {
      estado.participantes[i][e.target.dataset.campo] = e.target.checked;
      salvar();
      desenharParticipantes();
    }
  });
  $('lista').addEventListener('click', async (e) => {
    const botao = e.target.closest('.remover');
    if (!botao) return;
    const i = Number(botao.dataset.i);
    if (await confirmar('Remover participante', `Remover <b>${esc(estado.participantes[i].nome)}</b> da lista?`, 'Remover', 'perigo')) {
      estado.participantes.splice(i, 1);
      salvar();
      desenharParticipantes();
    }
  });

  const completo = (p) => p.dinheiro && p.chocolate;
  const aptos = () => estado.participantes.filter((p) => !estado.exigir || completo(p));

  function desenharParticipantes() {
    const ps = estado.participantes;
    $('lista').innerHTML = ps.map((p, i) => `
      <tr class="${completo(p) ? 'completo' : ''}">
        <td>${esc(p.nome)}</td>
        <td><input type="checkbox" data-i="${i}" data-campo="dinheiro" ${p.dinheiro ? 'checked' : ''} aria-label="${esc(p.nome)} entregou o dinheiro"></td>
        <td><input type="checkbox" data-i="${i}" data-campo="chocolate" ${p.chocolate ? 'checked' : ''} aria-label="${esc(p.nome)} entregou o chocolate"></td>
        <td><button class="remover" data-i="${i}" title="Remover">✕</button></td>
      </tr>`).join('');
    $('lista-vazia').style.display = ps.length ? 'none' : 'block';

    const dinheiro = ps.filter((p) => p.dinheiro).length;
    const chocolate = ps.filter((p) => p.chocolate).length;
    $('resumo').innerHTML = ps.length ? `
      <span>👥 ${ps.length} participantes</span>
      <span>💵 ${dinheiro}/${ps.length} pagaram (${reais(dinheiro * estado.valor)})</span>
      <span>🍫 ${chocolate}/${ps.length} chocolates</span>
      <span>✅ ${ps.filter(completo).length} completos</span>` : '';
    if (estado.sorteio) {
      $('resumo').innerHTML += '<span>🔒 Há um sorteio em andamento com a lista fechada</span>';
    }
  }

  // ---------- backup ----------
  $('exportar').addEventListener('click', () => {
    baixar(JSON.stringify(estado, null, 2), 'sorteio-' + nomeArquivo() + '.json', 'application/json');
  });
  $('importar').addEventListener('change', async (e) => {
    const arquivo = e.target.files[0];
    e.target.value = '';
    if (!arquivo) return;
    let dados;
    try {
      dados = JSON.parse(await arquivo.text());
      if (!Array.isArray(dados.participantes)) throw new Error();
    } catch (err) {
      avisar('Arquivo inválido', 'Esse arquivo não é uma cópia de segurança do sorteador.');
      return;
    }
    if (estado.participantes.length &&
        !(await confirmar('Carregar cópia', 'Isso substitui os dados atuais deste navegador. Continuar?', 'Substituir', 'perigo'))) return;
    estado = dados;
    salvar();
    iniciar();
  });

  // ---------- sorteio ----------
  function mostrarEtapa(...ids) {
    document.querySelectorAll('.etapa').forEach((el) => el.classList.toggle('visivel', ids.includes(el.id)));
  }

  function desenharSorteio() {
    const s = estado.sorteio;
    if (!s) {
      const lista = aptos();
      $('aptos').innerHTML = lista.length ? lista.map((p) => `<li>${esc(p.nome)}</li>`).join('') : '<li>Ninguém ainda</li>';
      const fora = estado.participantes.filter((p) => !lista.includes(p));
      $('pendentes').innerHTML = fora.length
        ? '<b>Ficam de fora</b> (ainda não entregaram tudo): ' + fora.map((p) => {
            const falta = [!p.dinheiro && 'dinheiro', !p.chocolate && 'chocolate'].filter(Boolean).join(' e ');
            return esc(p.nome) + ' <small>(falta ' + falta + ')</small>';
          }).join(', ')
        : '';
      $('fechar').disabled = lista.length < 2;
      mostrarEtapa('etapa-fechar');
      return;
    }
    if (s.fase === 'fechada') {
      $('fechados').innerHTML = s.lista.map((n) => `<li>${esc(n)}</li>`).join('');
      $('codigo-lista').textContent = agrupar(s.codigoLista.slice(0, 16));
      desenharPedacos();
      mostrarEtapa('etapa-semente');
      return;
    }
    // revelando ou fim
    desenharRevelados();
    if (s.fase === 'fim') {
      $('comprovante').textContent = textoComprovante();
      $('whatsapp').href = 'https://wa.me/?text=' + encodeURIComponent(mensagemCompartilhar());
      mostrarEtapa('etapa-revelar', 'etapa-comprovante');
    } else {
      mostrarEtapa('etapa-revelar');
    }
  }

  $('fechar').addEventListener('click', async () => {
    const nomes = aptos().map((p) => p.nome);
    try {
      const lista = Sorteio.listaCanonica(nomes);
      estado.sorteio = {
        fase: 'fechada',
        lista,
        codigoLista: await Sorteio.codigoDaLista(lista),
        valor: estado.valor,
        pedacos: [],
      };
      salvar();
      desenharSorteio();
      desenharParticipantes();
    } catch (err) {
      avisar('Não deu para fechar a lista', esc(err.message));
    }
  });

  $('destravar').addEventListener('click', () => {
    estado.sorteio = null;
    salvar();
    desenharSorteio();
    desenharParticipantes();
  });

  // Semente montada aos poucos: cada pessoa fala um pedaço.
  const sementeAtual = () => Sorteio.normalizarNome((estado.sorteio.pedacos || []).join(' '));

  $('form-semente').addEventListener('submit', (e) => {
    e.preventDefault();
    const pedaco = Sorteio.normalizarNome($('pedaco').value);
    if (!pedaco) return;
    estado.sorteio.pedacos = [...(estado.sorteio.pedacos || []), pedaco];
    $('pedaco').value = '';
    $('pedaco').focus();
    salvar();
    desenharPedacos();
  });
  $('pedacos').addEventListener('click', (e) => {
    const botao = e.target.closest('button');
    if (!botao) return;
    estado.sorteio.pedacos.splice(Number(botao.dataset.i), 1);
    salvar();
    desenharPedacos();
  });

  function desenharPedacos() {
    const pedacos = estado.sorteio.pedacos || [];
    $('pedacos').innerHTML = pedacos.map((p, i) =>
      `<li>${esc(p)} <button data-i="${i}" title="Tirar" aria-label="Tirar ${esc(p)}">✕</button></li>`).join('');
    $('semente-preview').textContent = sementeAtual() || '—';
    $('iniciar').disabled = !sementeAtual();
  }

  $('iniciar').addEventListener('click', async () => {
    const semente = sementeAtual();
    if (!semente) return;
    const ok = await confirmar('Sortear agora?',
      `<p>Semente: <b>${esc(semente)}</b></p><p>Depois de confirmar, a semente e a lista não podem mais mudar.</p>`, 'Sortear!');
    if (!ok) return;
    const r = await Sorteio.sortear(estado.sorteio.lista, semente);
    Object.assign(estado.sorteio, {
      fase: 'revelando',
      semente: r.semente,
      chave: r.chave,
      ordem: r.ordem,
      revelados: 0,
      data: new Date().toISOString(),
      versao: versao && versao.commit,
    });
    salvar();
    faixaParada(['', '', '?', '', ''], 2);
    $('legenda').textContent = 'Clique em "Sortear próximo" para revelar quem escolhe primeiro.';
    desenharSorteio();
  });

  function desenharRevelados() {
    const s = estado.sorteio;
    const n = s.ordem.length;
    $('resultado').innerHTML = s.ordem.slice(0, s.revelados).map((nome, i) =>
      `<li>${esc(nome)}${i === n - 1 ? ' — <b>último!</b>' : ''}</li>`).join('');
    $('proximo').style.display = s.revelados < n ? '' : 'none';
    $('proximo').textContent = s.revelados === n - 2 ? 'Sortear o penúltimo' : 'Sortear próximo';
    if (!girando && s.revelados > 0 && !$('faixa').children.length) {
      faixaParada(['', '', s.ordem[s.revelados - 1], '', ''], 2);
    }
    if (s.revelados === n) {
      const total = n * (s.valor || 0);
      $('final').innerHTML = `🏆 <b>${esc(s.ordem[n - 1])}</b> foi o último sorteado e fica com o chocolate que sobrou` +
        (total ? ` e com todo o dinheiro: <b>${reais(total)}</b>!` : '!');
    } else {
      $('final').innerHTML = '';
    }
  }

  let girando = false;
  $('proximo').addEventListener('click', async () => {
    if (girando) return;
    const s = estado.sorteio;
    const n = s.ordem.length;
    girando = true;
    $('proximo').disabled = true;
    $('legenda').textContent = 'Girando…';

    const escolhido = s.ordem[s.revelados];
    await girarRoleta(s.ordem.slice(s.revelados), escolhido);
    s.revelados++;
    $('legenda').textContent = s.revelados + 'º a escolher o chocolate';

    // Quando sobra só um, ele é o último — revela junto.
    if (s.revelados === n - 1) {
      salvar();
      desenharRevelados();
      await esperar(1800);
      faixaParada(['', '', s.ordem[n - 1], '', ''], 2);
      s.revelados = n;
      s.fase = 'fim';
      $('legenda').textContent = 'Sobrou só um!';
    }
    salvar();
    girando = false;
    $('proximo').disabled = false;
    desenharSorteio();
  });

  // ---------- roleta em faixa ----------
  // Apenas animação: o nome final já foi decidido pela semente. Os nomes que
  // passam e os vizinhos que aparecem em volta são só enfeite.
  const VISIVEIS = 5;
  const CENTRO = 2;

  function alturaItem() {
    return parseFloat(getComputedStyle($('roleta')).getPropertyValue('--item')) || 60;
  }

  function montarFaixa(nomes) {
    $('faixa').innerHTML = nomes.map((n) => `<div class="item">${esc(n)}</div>`).join('');
  }

  function posicionar(indiceNoCentro, transicao) {
    const faixa = $('faixa');
    faixa.style.transition = transicao || 'none';
    faixa.style.transform = `translateY(${-(indiceNoCentro - CENTRO) * alturaItem()}px)`;
  }

  function destacar(indice) {
    const itens = $('faixa').children;
    for (let i = 0; i < itens.length; i++) {
      itens[i].classList.toggle('alvo', i === indice);
      itens[i].classList.toggle('vizinho', Math.abs(i - indice) === 1);
    }
  }

  function faixaParada(nomes, centro) {
    montarFaixa(nomes);
    posicionar(centro);
    destacar(centro);
  }

  // Sequência embaralhada dos nomes, sem repetir o mesmo nome em seguida.
  function sequencia(nomes, tamanho, evitarInicio) {
    const saida = [];
    let anterior = evitarInicio;
    while (saida.length < tamanho) {
      const opcoes = nomes.filter((n) => n !== anterior || nomes.length === 1);
      anterior = opcoes[Math.floor(Math.random() * opcoes.length)];
      saida.push(anterior);
    }
    return saida;
  }

  async function girarRoleta(restantes, final) {
    const outros = restantes.filter((n) => n !== final);
    const voltas = 26 + Math.floor(Math.random() * 6);
    // Antes do sorteado vem um "quase": outro nome que fica logo acima.
    const antes = sequencia(restantes, voltas, null);
    if (outros.length) {
      antes[antes.length - 1] = outros[Math.floor(Math.random() * outros.length)];
      if (antes[antes.length - 2] === antes[antes.length - 1]) antes[antes.length - 2] = final;
    }
    const depois = sequencia(outros.length ? outros : restantes, VISIVEIS, final);
    const nomes = [...antes, final, ...depois];
    const alvo = antes.length;

    montarFaixa(nomes);
    posicionar(CENTRO);
    destacar(-1);
    $('faixa').getBoundingClientRect(); // aplica a posição inicial antes de animar

    const reduzido = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const duracao = reduzido ? 600 : 5200 + Math.random() * 1200;
    // Curva que desacelera devagar no fim e passa um tiquinho do ponto antes de voltar.
    posicionar(alvo, `transform ${duracao}ms cubic-bezier(.12, .72, .2, 1.015)`);
    await esperar(duracao + 80);
    destacar(alvo);
  }

  // ---------- link e comprovante ----------
  function nomeArquivo() {
    return (estado.titulo || 'sorteio').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/gi, '-').toLowerCase();
  }

  // O link leva tudo o que é preciso para refazer a conta, depois do "#".
  // O que vem depois do "#" não é enviado a nenhum servidor: fica só no navegador de quem abre.
  function base64url(texto) {
    const bytes = new TextEncoder().encode(texto);
    let bin = '';
    bytes.forEach((b) => { bin += String.fromCharCode(b); });
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function deBase64url(codigo) {
    const bin = atob(codigo.replace(/-/g, '+').replace(/_/g, '/'));
    return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
  }

  function linkConferir() {
    const s = estado.sorteio;
    const dados = {
      t: estado.titulo,
      d: s.data,
      l: s.lista,
      s: s.semente,
      o: s.ordem.map((n) => s.lista.indexOf(n)),
      r: s.valor || 0,
      c: s.versao || null,
    };
    // Aberto direto do arquivo (file://) não existe endereço para mandar: usa o site oficial.
    const base = /^https?:$/.test(location.protocol) ? location.href.split('#')[0] : SITE_OFICIAL;
    return base + '#v=' + base64url(JSON.stringify(dados));
  }

  function lerLink(texto) {
    const m = /#v=([A-Za-z0-9_-]+)/.exec(texto);
    if (!m) return null;
    try {
      const d = JSON.parse(deBase64url(m[1]));
      if (!Array.isArray(d.l) || typeof d.s !== 'string') return null;
      const lista = d.l.map(String);
      return {
        titulo: String(d.t || 'Sorteio'),
        data: d.d,
        nomes: lista,
        semente: d.s,
        esperado: Array.isArray(d.o) ? d.o.map((i) => lista[i]) : [],
        valor: Number(d.r) || 0,
        commit: typeof d.c === 'string' ? d.c : null,
      };
    } catch (e) {
      return null;
    }
  }

  // Sem emoji de propósito: o WhatsApp no computador às vezes troca emoji vindo de link por "�".
  function mensagemCompartilhar() {
    const s = estado.sorteio;
    return `${estado.titulo}: ${s.ordem[s.ordem.length - 1]} foi o último sorteado!\n` +
      `Confira você mesmo que o sorteio foi honesto: ${linkConferir()}`;
  }

  function textoComprovante() {
    const s = estado.sorteio;
    const n = s.ordem.length;
    const data = new Date(s.data).toLocaleString('pt-BR');
    const linhas = [
      estado.titulo + ' — ' + data,
      'Algoritmo: ' + Sorteio.VERSAO_ALGORITMO,
      'Versão do site: ' + (s.versao ? s.versao + ' (' + REPO + '/commit/' + s.versao + ')' : 'local, não publicada pelo GitHub'),
      '',
      'Participantes (' + n + '):',
      ...s.lista,
      '',
      'Código da lista: ' + s.codigoLista,
      'Semente: ' + s.semente,
      '',
      'Ordem sorteada:',
      ...s.ordem.map((nome, i) => (i + 1) + 'º ' + nome),
      '',
      'Último sorteado (fica com o chocolate que sobrou' + (s.valor ? ' e ' + reais(n * s.valor) : '') + '): ' + s.ordem[n - 1],
      '',
      'Link para conferir: ' + linkConferir(),
    ];
    return linhas.join('\n');
  }

  async function copiar(texto, botao) {
    const original = botao.textContent;
    try {
      await navigator.clipboard.writeText(texto);
      botao.textContent = 'Copiado!';
      setTimeout(() => { botao.textContent = original; }, 1500);
    } catch (e) {
      avisar('Não deu para copiar', `Selecione e copie manualmente:<pre class="comprovante">${esc(texto)}</pre>`);
    }
  }

  $('compartilhar').addEventListener('click', async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: estado.titulo, text: mensagemCompartilhar() });
        return;
      } catch (e) {
        if (e.name === 'AbortError') return;
      }
    }
    copiar(mensagemCompartilhar(), $('compartilhar'));
  });
  $('copiar-link').addEventListener('click', () => copiar(linkConferir(), $('copiar-link')));
  $('copiar').addEventListener('click', () => copiar(textoComprovante(), $('copiar')));
  $('baixar').addEventListener('click', () => baixar(textoComprovante(), 'comprovante-' + nomeArquivo() + '.txt', 'text/plain'));
  $('conferir').addEventListener('click', () => {
    $('v-nomes').value = linkConferir();
    $('v-semente').value = '';
    abrirAba('verificar');
    verificar();
  });
  $('novo').addEventListener('click', async () => {
    const ok = await confirmar('Novo sorteio',
      'Apagar este sorteio e começar outro? <b>Mande o link ou salve o comprovante antes!</b><br>Os participantes continuam na lista.',
      'Apagar sorteio', 'perigo');
    if (!ok) return;
    estado.sorteio = null;
    $('faixa').innerHTML = '';
    salvar();
    desenharSorteio();
    desenharParticipantes();
  });

  function baixar(texto, nome, tipo) {
    const url = URL.createObjectURL(new Blob([texto], { type: tipo + ';charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = nome;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // ---------- verificar ----------
  // Aceita o link, o comprovante inteiro, ou só os nomes + semente.
  function lerComprovante(texto) {
    const linhas = texto.split(/\r?\n/);
    const ini = linhas.findIndex((l) => /^Participantes \(\d+\):/.test(l));
    const sem = linhas.find((l) => l.startsWith('Semente: '));
    if (ini < 0 || !sem) return null;
    const nomes = [];
    for (let i = ini + 1; i < linhas.length && linhas[i].trim(); i++) nomes.push(linhas[i]);
    const ord = linhas.findIndex((l) => l.startsWith('Ordem sorteada:'));
    const esperado = [];
    if (ord >= 0) {
      for (let i = ord + 1; i < linhas.length && linhas[i].trim(); i++) esperado.push(linhas[i].replace(/^\d+º /, ''));
    }
    const cod = linhas.find((l) => l.startsWith('Código da lista: '));
    return {
      nomes,
      semente: sem.slice('Semente: '.length),
      esperado,
      codigo: cod ? cod.slice('Código da lista: '.length).trim() : null,
    };
  }

  async function verificar() {
    const saida = $('v-saida');
    const texto = $('v-nomes').value;
    let nomes = texto.split(/\r?\n/);
    let semente = $('v-semente').value;
    let esperado = [];
    let codigoEsperado = null;
    // Comprovante tem prioridade sobre o link que vem dentro dele (o texto é o que a pessoa vê).
    const info = lerComprovante(texto) || lerLink(texto);
    if (info) {
      ({ nomes, esperado } = info);
      codigoEsperado = info.codigo || null;
      if (!semente.trim()) semente = info.semente;
    }
    try {
      const r = await Sorteio.sortear(nomes, semente);
      const confere = esperado.length
        ? (esperado.length === r.ordem.length && esperado.every((n, i) => Sorteio.normalizarNome(n) === r.ordem[i]))
        : null;
      const falhou = confere === false || (codigoEsperado && codigoEsperado !== r.codigoLista);
      let cabecalho = '';
      if (info && info.titulo) {
        const quando = info.data ? new Date(info.data).toLocaleString('pt-BR') : '';
        cabecalho = `<h2>${esc(info.titulo)}</h2><p class="legenda">${esc(quando)}</p>`;
      }
      let veredito = '';
      if (falhou) veredito = '<p class="veredito"><b>❌ Não confere.</b> Refazendo a conta, a ordem dá diferente da informada. Desconfie!</p>';
      else if (confere) veredito = '<p class="veredito"><b>✅ Confere!</b> Este site refez a conta agora, com a mesma lista e a mesma semente, e deu exatamente a mesma ordem.</p>';
      const ultimo = r.ordem[r.ordem.length - 1];
      const premio = info && info.valor ? ` e ${reais(info.valor * r.ordem.length)}` : '';
      saida.className = falhou ? 'erro' : 'ok';
      saida.innerHTML = cabecalho + veredito +
        `<p>Semente falada na hora: <b>${esc(r.semente)}</b><br>` +
        `Código da lista: <code>${agrupar(r.codigoLista.slice(0, 16))}</code> <small>(compare com a foto tirada no dia)</small></p>` +
        '<p>Ordem calculada:</p><ol>' + r.ordem.map((n) => `<li>${esc(n)}</li>`).join('') + '</ol>' +
        `<p>🏆 Último: <b>${esc(ultimo)}</b> (chocolate que sobrou${premio})</p>` +
        `<p><small>🔎 Só vale se o endereço lá em cima for <b>pontesj.github.io/Sorteador-Pontes</b> ` +
        `(você está em <b>${esc(location.host + location.pathname)}</b>) e o rodapé disser ✅ Versão oficial.</small></p>` +
        (info && info.commit ? `<p><small>Sorteio feito na versão <a href="${REPO}/tree/${esc(info.commit)}" target="_blank" rel="noopener"><code>${esc(info.commit.slice(0, 7))}</code></a> do site.</small></p>` : '');
    } catch (err) {
      saida.className = 'erro';
      saida.textContent = err.message;
    }
  }
  $('v-rodar').addEventListener('click', verificar);

  // Quem abre o link do grupo cai direto na conferência.
  function abrirLinkRecebido() {
    if (!lerLink(location.hash)) return;
    $('v-nomes').value = location.href;
    $('v-semente').value = '';
    $('v-manual').open = false;
    abrirAba('verificar');
    verificar();
  }
  window.addEventListener('hashchange', abrirLinkRecebido);

  // ---------- versão publicada ----------
  async function carregarVersao() {
    const el = $('versao');
    try {
      const resp = await fetch('versao.json', { cache: 'no-store' });
      if (!resp.ok) throw new Error();
      versao = await resp.json();
      const curto = versao.commit.slice(0, 7);
      const data = new Date(versao.data).toLocaleString('pt-BR');
      el.innerHTML = `<span class="oficial">✅ Versão oficial</span>, publicada automaticamente pelo GitHub em ${esc(data)} a partir do código ` +
        `<a href="${REPO}/tree/${esc(versao.commit)}" target="_blank" rel="noopener"><code>${esc(curto)}</code></a> ` +
        `(<a href="${esc(versao.execucao)}" target="_blank" rel="noopener">ver registro da publicação</a>)`;
    } catch (e) {
      el.innerHTML = '<span class="nao-oficial">⚠️ Versão local</span> — este site não foi publicado pelo GitHub, então não serve como prova.';
    }
  }

  // ---------- início ----------
  function iniciar() {
    titulo.textContent = estado.titulo || TITULO_PADRAO;
    atualizarTituloAba();
    $('valor').value = estado.valor;
    $('exigir').checked = estado.exigir;
    desenharParticipantes();
    desenharSorteio();
  }

  iniciar();
  carregarVersao();
  abrirLinkRecebido();
})();
