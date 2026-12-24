/*
 * Interface do site. Este arquivo só cuida de telas, botões e de salvar os
 * dados no navegador. Quem decide a ordem do sorteio é o sorteio.js.
 */
(function () {
  'use strict';

  const REPO = 'https://github.com/PontesJ/Sorteador-Pontes';
  const SITE_OFICIAL = 'https://pontesj.github.io/Sorteador-Pontes/';
  const CHAVE_SALVAR = 'sorteador-pontes';
  const TITULO = 'Amigo Chocolate';

  const $ = (id) => document.getElementById(id);
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const reais = (v) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const agrupar = (hex) => hex.match(/.{1,4}/g).join(' ');
  const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

  // Divisão do dinheiro em %, do 1º ao 3º lugar. O 1º lugar é o ÚLTIMO sorteado.
  const PREMIOS_PADRAO = [50, 25, 25];
  const PREMIOS_ANTIGOS = [100]; // sorteios feitos antes de existir a divisão: tudo para o último
  const POSICOES = ['último sorteado', 'penúltimo', 'antepenúltimo'];
  const MEDALHAS = ['🏆', '🥈', '🥉'];

  let versao = null; // preenchido por versao.json quando publicado pelo GitHub

  // ---------- estado salvo ----------
  let estado = carregar();

  function carregar() {
    try {
      const salvo = JSON.parse(localStorage.getItem(CHAVE_SALVAR));
      if (salvo && Array.isArray(salvo.participantes)) return salvo;
    } catch (e) { /* começa do zero */ }
    return { valor: 10, premios: PREMIOS_PADRAO.slice(), participantes: [], sorteio: null };
  }

  function salvar() {
    try { localStorage.setItem(CHAVE_SALVAR, JSON.stringify(estado)); } catch (e) { /* sem armazenamento */ }
  }

  // ---------- divisão do dinheiro ----------
  const porcento = (v) => v.toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + '%';
  const somaPremios = (premios) => Math.round(premios.reduce((s, p) => s + p, 0) * 100) / 100;
  const premiosValidos = (premios) => Array.isArray(premios) && premios.length > 0 && premios.length <= POSICOES.length &&
    premios.every((p) => typeof p === 'number' && p >= 0 && p <= 100) && somaPremios(premios) === 100;

  // Calcula em centavos quanto cada lugar ganha. O 1º lugar fica com o que sobra da
  // divisão: centavos quebrados e a parte de lugares que não existem (menos de 3 pessoas).
  function dividirDinheiro(premios, valor, n) {
    const total = Math.round(n * (valor || 0) * 100);
    const partes = premios.slice(0, n);
    const centavos = partes.map((p) => Math.floor(total * p / 100 + 1e-6));
    const resto = (lista, tudo) => tudo - lista.slice(1).reduce((s, v) => s + v, 0);
    centavos[0] = resto(centavos, total);
    partes[0] = resto(partes, 100);
    return partes.map((p, i) => ({ lugar: i + 1, posicao: POSICOES[i], pct: p, reais: centavos[i] / 100 }))
      .filter((p) => p.reais > 0);
  }

  // Prêmios de uma ordem já sorteada, com o nome de quem ganhou.
  const ganhadores = (ordem, premios, valor) => dividirDinheiro(premios, valor, ordem.length)
    .map((p) => ({ ...p, nome: ordem[ordem.length - p.lugar] }));
  const ganhadoresDoSorteio = () => {
    const s = estado.sorteio;
    return ganhadores(s.ordem, s.premios || PREMIOS_ANTIGOS, s.valor);
  };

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

  const confirmar = (titulo, mensagem, ok = 'Confirmar', classe = '', voltar = 'Cancelar') => dialogo({
    titulo, mensagem,
    botoes: [{ texto: voltar, valor: false, classe: 'secundario' }, { texto: ok, valor: true, classe }],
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


  // ---------- participantes ----------
  // Avisa e devolve true se outra pessoa (que não seja "exceto") já tem esse nome.
  function nomeRepetido(nome, exceto) {
    const igual = (p) => p !== exceto && p.nome.toLocaleLowerCase('pt-BR') === nome.toLocaleLowerCase('pt-BR');
    if (!estado.participantes.some(igual)) return false;
    avisar('Nome repetido', `Já existe alguém chamado <b>${esc(nome)}</b>. Use um sobrenome ou apelido para diferenciar.`);
    return true;
  }

  // Edição do nome na própria linha: quem está sendo editado e o texto digitado até agora.
  let edicao = null; // { pessoa, texto }

  function editarNome(pessoa) {
    edicao = { pessoa, texto: pessoa.nome };
    desenharParticipantes();
    $('editar-nome').focus();
    $('editar-nome').select();
  }
  function cancelarEdicao() {
    edicao = null;
    desenharParticipantes();
  }
  $('lista').addEventListener('input', (e) => { if (e.target.id === 'editar-nome') edicao.texto = e.target.value; });
  $('lista').addEventListener('keydown', (e) => { if (e.target.id === 'editar-nome' && e.key === 'Escape') cancelarEdicao(); });
  $('lista').addEventListener('submit', (e) => {
    e.preventDefault();
    const nome = Sorteio.normalizarNome(edicao.texto);
    if (!nome || nomeRepetido(nome, edicao.pessoa)) return;
    edicao.pessoa.nome = nome;
    salvar();
    cancelarEdicao();
  });

  $('form-novo').addEventListener('submit', (e) => {
    e.preventDefault();
    const nome = Sorteio.normalizarNome($('novo-nome').value);
    if (!nome) return;
    if (nomeRepetido(nome)) return;
    estado.participantes.push({ nome, dinheiro: false, chocolate: false });
    $('novo-nome').value = '';
    salvar();
    desenharParticipantes();
  });

  $('valor').addEventListener('input', () => { estado.valor = Math.max(0, Number($('valor').value) || 0); salvar(); desenharParticipantes(); });

  $('premios').addEventListener('input', (e) => {
    const i = Number(e.target.dataset.premio);
    estado.premios[i] = Math.min(100, Math.max(0, Number(e.target.value) || 0));
    salvar();
    desenharPremios();
  });
  // Ao sair do campo, mostra o número que ficou valendo (ex.: 150 vira 100).
  $('premios').addEventListener('change', (e) => { e.target.value = estado.premios[Number(e.target.dataset.premio)]; });

  function desenharPremios() {
    const prontos = aptos().length;
    const n = prontos || estado.participantes.length;
    const divisao = dividirDinheiro(estado.premios, estado.valor, n);
    document.querySelectorAll('[data-premio-reais]').forEach((el) => {
      const p = divisao.find((d) => d.lugar === Number(el.dataset.premioReais) + 1);
      el.textContent = n && p ? reais(p.reais) : '';
    });
    const soma = somaPremios(estado.premios);
    const certo = soma === 100;
    $('premios-soma').classList.toggle('errado', !certo);
    $('premios-soma').textContent = !certo
      ? `A soma está em ${porcento(soma)}. Precisa dar 100% para fechar a lista.`
      : !n || !estado.valor ? 'Soma: 100%.'
        : `Soma: 100%. Valores para ${n} ${prontos ? (n === 1 ? 'pessoa que já entregou tudo' : 'pessoas que já entregaram tudo') : (n === 1 ? 'pessoa' : 'pessoas, se todos entregarem')}.`;
    // Sem mostrar R$ enquanto a divisão não fecha.
    if (!certo) document.querySelectorAll('[data-premio-reais]').forEach((el) => { el.textContent = ''; });
  }

  $('lista').addEventListener('change', (e) => {
    const i = Number(e.target.dataset.i);
    if (e.target.dataset.campo) {
      estado.participantes[i][e.target.dataset.campo] = e.target.checked;
      salvar();
      desenharParticipantes();
    }
  });
  $('lista').addEventListener('click', async (e) => {
    if (e.target.closest('.cancelar-edicao')) { cancelarEdicao(); return; }
    const editar = e.target.closest('.editar');
    if (editar) { editarNome(estado.participantes[Number(editar.dataset.i)]); return; }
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
  const aptos = () => estado.participantes.filter(completo);

  function desenharParticipantes() {
    // Ordem alfabética na tela (só visual; o sorteio usa a própria ordem dele).
    estado.participantes.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR', { sensitivity: 'base' }));
    const ps = estado.participantes;
    $('lista').innerHTML = ps.map((p, i) => edicao && edicao.pessoa === p ? `
      <tr><td colspan="4">
        <form class="form-editar">
          <input id="editar-nome" type="text" value="${esc(edicao.texto)}" aria-label="Novo nome de ${esc(p.nome)}" autocomplete="off" maxlength="60">
          <button type="submit" class="botao">Salvar</button>
          <button type="button" class="botao secundario cancelar-edicao">Cancelar</button>
        </form>
      </td></tr>` : `
      <tr class="${completo(p) ? 'completo' : ''}">
        <td><button type="button" class="editar" data-i="${i}" title="Editar nome">${esc(p.nome)} <span aria-hidden="true">✏️</span></button></td>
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
      $('resumo').innerHTML += '<span>🔒 Lista fechada: nomes, valor e divisão do dinheiro só mudam no próximo sorteio</span>';
    }
    desenharPremios();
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
      const divisaoOk = premiosValidos(estado.premios);
      if (!divisaoOk) {
        $('pendentes').innerHTML += (fora.length ? '<br>' : '') +
          `<b>A divisão do dinheiro soma ${porcento(somaPremios(estado.premios))}.</b> Ajuste na aba Participantes para dar 100%.`;
      }
      $('fechar').disabled = lista.length < 2 || !divisaoOk;
      mostrarEtapa('etapa-fechar');
      return;
    }
    if (s.fase === 'fechada') {
      $('fechados').innerHTML = s.lista.map((n) => `<li>${esc(n)}</li>`).join('');
      $('codigo-lista').textContent = agrupar(s.codigoLista.slice(0, 16));
      const divisao = dividirDinheiro(s.premios || PREMIOS_ANTIGOS, s.valor, s.lista.length);
      $('divisao').innerHTML = divisao.map((p) =>
        `<li>${MEDALHAS[p.lugar - 1]} ${p.lugar}º lugar (${p.posicao}): <b>${reais(p.reais)}</b> · ${porcento(p.pct)}</li>`).join('');
      $('divisao-titulo').hidden = !divisao.length;
      desenharPedacos();
      mostrarEtapa('etapa-semente');
      return;
    }
    // revelando ou fim
    desenharRevelados();
    if (s.fase === 'fim') {
      $('comprovante').textContent = textoComprovante();
      desenharQr();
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
        premios: estado.premios.slice(),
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
    $('semente-preview').textContent = sementeAtual() || '(vazia)';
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
    $('legenda').textContent = 'Clique em "Sortear próximo" para revelar quem escolhe primeiro.';
    desenharSorteio();
  });

  function desenharRevelados() {
    const s = estado.sorteio;
    const n = s.ordem.length;
    const premiados = ganhadoresDoSorteio();
    $('resultado').innerHTML = s.ordem.slice(0, s.revelados).map((nome, i) => {
      const p = premiados.find((g) => g.lugar === n - i);
      return `<li>${esc(nome)}${i === n - 1 ? ' <b>(último!)</b>' : ''}${p ? ` <span class="premio">${MEDALHAS[p.lugar - 1]} ${reais(p.reais)}</span>` : ''}</li>`;
    }).join('');
    $('proximo').style.display = s.revelados < n ? '' : 'none';
    $('cancelar').hidden = s.fase === 'fim'; // no fim existe o "Novo sorteio"
    $('proximo').textContent = s.revelados === n - 2 ? 'Sortear o penúltimo'
      : s.revelados === n - 3 ? 'Sortear o antepenúltimo' : 'Sortear próximo';
    if (!girando) {
      if (s.revelados === 0) {
        roda = { nomes: ['?'], pos: 0 };
        desenharRoda(false);
      } else {
        mostrarParado(s.ordem.slice(s.revelados - 1), s.ordem[s.revelados - 1]);
      }
    }
    if (s.revelados === n) {
      $('final').innerHTML = `<p>🎅 <b>${esc(s.ordem[n - 1])}</b> foi o último sorteado e fica com o chocolate que sobrou!</p>` +
        (premiados.length ? '<ul class="podio">' + premiados.map((p) =>
          `<li><span>${MEDALHAS[p.lugar - 1]} ${p.lugar}º lugar</span> <span class="quem">${esc(p.nome)}</span> <b>${reais(p.reais)}</b></li>`).join('') + '</ul>' : '');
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
    const cancelado = () => estado.sorteio !== s; // cancelaram no meio do giro
    await prepararAudio(); // o navegador só libera som depois de um clique

    const escolhido = s.ordem[s.revelados];
    if (cancelado()) return;
    await girarRoleta(s.ordem.slice(s.revelados), escolhido);
    if (cancelado()) return;
    fanfarra(false);
    confete(false);
    s.revelados++;
    const premio = ganhadoresDoSorteio().find((p) => p.lugar === n - s.revelados + 1);
    $('legenda').textContent = s.revelados + 'º a escolher o chocolate' + (premio ? ` e ganha ${reais(premio.reais)}!` : '');

    // Quando sobra só um, ele é o último, então revela junto.
    if (s.revelados === n - 1) {
      salvar();
      desenharRevelados();
      await esperar(1800);
      if (cancelado()) return;
      s.revelados = n;
      s.fase = 'fim';
      mostrarParado([s.ordem[n - 1]], s.ordem[n - 1]);
      fanfarra(true);
      confete(true);
      $('legenda').textContent = 'Sobrou só um!';
    }
    salvar();
    girando = false;
    $('proximo').disabled = false;
    desenharSorteio();
  });

  // ---------- roleta ----------
  // Apenas animação: o nome final já foi decidido pela semente.
  // A roleta é uma roda com cada nome UMA vez só, em ordem alfabética:
  // ninguém aparece repetido, nem quando sobram poucos.
  const CENTRO = 2; // posição do meio entre os 5 visíveis
  const DESLOCAMENTOS = [-2, -1, 0, 1, 2, 3]; // 5 visíveis + 1 entrando por baixo
  let roda = { nomes: ['?'], pos: 0 };

  function alturaItem() {
    return parseFloat(getComputedStyle($('roleta')).getPropertyValue('--item')) || 60;
  }

  function desenharRoda(parada) {
    const faixa = $('faixa');
    if (faixa.children.length !== DESLOCAMENTOS.length) {
      faixa.innerHTML = '<div class="item"></div>'.repeat(DESLOCAMENTOS.length);
    }
    const { nomes, pos } = roda;
    const m = nomes.length;
    const base = Math.floor(pos);
    const frac = pos - base;
    const h = alturaItem();
    const centro = Math.round(pos);
    // Mostra no máximo m posições (as mais perto do meio), então nenhum nome aparece duas vezes.
    const visiveis = new Set(DESLOCAMENTOS.slice().sort((a, b) => Math.abs(a - frac) - Math.abs(b - frac)).slice(0, m));
    Array.from(faixa.children).forEach((el, i) => {
      const k = DESLOCAMENTOS[i];
      el.textContent = nomes[(((base + k) % m) + m) % m];
      el.style.transform = `translateY(${(CENTRO + k - frac) * h}px)`;
      el.style.visibility = visiveis.has(k) ? 'visible' : 'hidden';
      el.classList.toggle('alvo', parada && base + k === centro);
      el.classList.toggle('vizinho', parada && Math.abs(base + k - centro) === 1);
    });
  }

  // Mostra a roda parada no nome indicado, só com quem ainda estava no sorteio naquela hora.
  function mostrarParado(restantes, nome) {
    const nomes = estado.sorteio.lista.filter((n) => restantes.includes(n));
    roda = { nomes, pos: nomes.indexOf(nome) };
    desenharRoda(true);
  }

  function animar(duracao, passo, parar) {
    return new Promise((resolve) => {
      const inicio = performance.now();
      function quadro(agora) {
        if (parar()) { resolve(); return; }
        const t = Math.min(1, (agora - inicio) / duracao);
        passo(t);
        if (t < 1) requestAnimationFrame(quadro); else resolve();
      }
      requestAnimationFrame(quadro);
    });
  }

  // Finais de suspense, sorteados só para a animação (não mudam o resultado,
  // que já está decidido). Cada um é uma lista de trechos: para onde a roda
  // vai (em relação ao nome sorteado), em quanto tempo e com qual curva.
  const desacelerar = (u) => 1 - Math.pow(1 - u, 4);
  const suave = (u) => u * u * (3 - 2 * u);
  const quaseParando = (u) => desacelerar(u * 0.85) / desacelerar(0.85); // termina ainda andando devagar
  const FINAIS = [
    // Passa um pouquinho do ponto e assenta.
    { nome: 'normal', peso: 4, trechos: [[0.25, 1, desacelerar], [0, 0.7, suave]] },
    // Quase não chega: vai se arrastando e passa raspando para o nome sorteado.
    { nome: 'arrastando', peso: 2, trechos: [[-0.42, 1, quaseParando], [0, 1.2, suave]] },
    // Quase vai para o próximo: chega a passar do meio e escorrega de volta.
    { nome: 'escorrega', peso: 2, trechos: [[0.56, 1, desacelerar], [0, 1.1, suave]] },
  ];

  function sortearFinal() {
    const total = FINAIS.reduce((s, f) => s + f.peso, 0);
    let x = Math.random() * total;
    return FINAIS.find((f) => (x -= f.peso) < 0) || FINAIS[0];
  }

  async function girarRoleta(restantes, final) {
    const s = estado.sorteio;
    const cancelado = () => estado.sorteio !== s;
    const nomes = s.lista.filter((n) => restantes.includes(n));
    const m = nomes.length;
    const inicio = Math.floor(Math.random() * m);
    const voltas = m === 1 ? 0 : Math.max(3, Math.ceil(30 / m));
    const destino = inicio + voltas * m + ((nomes.indexOf(final) - inicio + m) % m);
    const reduzido = matchMedia('(prefers-reduced-motion: reduce)').matches;
    // Duração do giro principal; os trechos seguintes são em segundos.
    const principal = reduzido ? 600 : 4800 + Math.random() * 1000;
    const efeito = m > 1 && !reduzido ? sortearFinal() : { trechos: [[0, 1, desacelerar]] };

    roda = { nomes, pos: inicio };
    let ultimo = inicio;
    let de = inicio;
    for (let i = 0; i < efeito.trechos.length; i++) {
      const [alvo, tempo, curva] = efeito.trechos[i];
      const para = destino + alvo;
      const origem = de;
      const ms = i === 0 ? principal * tempo : tempo * 1000;
      await animar(ms, (t) => {
        roda.pos = origem + (para - origem) * curva(t);
        desenharRoda(false);
        const atual = Math.round(roda.pos);
        if (atual !== ultimo) { ultimo = atual; tique(); }
      }, cancelado);
      if (cancelado()) return;
      de = para;
    }
    roda.pos = destino;
    desenharRoda(true);
  }

  // ---------- som ----------
  // Gerado na hora pelo navegador (Web Audio), sem baixar nenhum arquivo.
  let audio = null;
  const somLigado = () => estado.som !== false;

  function contextoAudio() {
    const Contexto = window.AudioContext || window.webkitAudioContext;
    if (!Contexto) return null;
    if (!audio) audio = new Contexto();
    if (audio.state !== 'running') audio.resume().catch(() => {});
    return audio;
  }

  // Espera o áudio ligar de verdade. Enquanto ele está ligando o relógio dele fica
  // parado, e tudo o que for agendado toca junto, de uma vez só.
  async function prepararAudio() {
    if (!somLigado()) return;
    const ctx = contextoAudio();
    if (ctx && ctx.state !== 'running') await Promise.race([ctx.resume().catch(() => {}), esperar(500)]);
  }

  function nota(freq, inicio, duracao, volume, tipo) {
    const ctx = contextoAudio();
    if (!ctx) return;
    const t = ctx.currentTime + inicio;
    const osc = ctx.createOscillator();
    const ganho = ctx.createGain();
    osc.type = tipo || 'triangle';
    osc.frequency.setValueAtTime(freq, t);
    ganho.gain.setValueAtTime(0.0001, t);
    ganho.gain.exponentialRampToValueAtTime(volume, t + 0.004); // entrada suave, sem estalo
    ganho.gain.exponentialRampToValueAtTime(0.0001, t + duracao);
    osc.connect(ganho).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + duracao + 0.02);
  }

  // Um clique curto por nome. No começo passam dezenas de nomes por segundo, então
  // há um intervalo mínimo: um clique sempre termina antes de o próximo começar.
  const INTERVALO_TIQUE = 0.085;
  let ultimoTique = -1;
  function tique() {
    if (!somLigado()) return;
    const ctx = contextoAudio();
    if (!ctx || ctx.state !== 'running' || ctx.currentTime - ultimoTique < INTERVALO_TIQUE) return;
    ultimoTique = ctx.currentTime;
    nota(1100, 0, 0.045, 0.25, 'triangle');
  }

  function fanfarra(grande) {
    if (!somLigado()) return;
    if (!grande) {
      [659, 784, 1047].forEach((f, i) => nota(f, i * 0.11, 0.22, 0.2));
      return;
    }
    // Refrão de "Jingle Bells" (domínio público): [frequência, tempos].
    const mi = 659, sol = 784, do_ = 523, re = 587;
    const refrao = [[mi, 1], [mi, 1], [mi, 2], [mi, 1], [mi, 1], [mi, 2], [mi, 1], [sol, 1], [do_, 1.5], [re, 0.5], [mi, 4]];
    let t = 0;
    for (const [f, tempos] of refrao) {
      nota(f, t, tempos * 0.19 + 0.1, 0.2);
      nota(f * 2, t, 0.12, 0.06, 'sine'); // brilho de sininho
      t += tempos * 0.19;
    }
  }

  function desenharBotaoSom() {
    $('som').textContent = somLigado() ? '🔊 Som ligado' : '🔇 Som desligado';
  }
  $('som').addEventListener('click', async () => {
    estado.som = !somLigado();
    salvar();
    desenharBotaoSom();
    await prepararAudio();
    tique();
  });

  // ---------- confete ----------
  const CORES_CONFETE = ['#c62839', '#e8b84b', '#1f7a4d', '#ffffff', '#8fd3b0', '#f4d58d'];
  let particulas = [];
  let confeteRodando = false;

  function confete(grande) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const caixa = $('roleta').getBoundingClientRect();
    const rajadas = grande ? 3 : 1;
    for (let r = 0; r < rajadas; r++) {
      const x = grande ? innerWidth * (0.2 + 0.3 * r) : caixa.left + caixa.width / 2;
      const y = grande ? innerHeight * 0.35 : caixa.top + caixa.height / 2;
      for (let i = 0; i < (grande ? 90 : 120); i++) {
        const angulo = Math.random() * Math.PI * 2;
        const forca = 4 + Math.random() * 9;
        particulas.push({
          x, y,
          vx: Math.cos(angulo) * forca,
          vy: Math.sin(angulo) * forca - 6,
          tam: 6 + Math.random() * 6,
          cor: CORES_CONFETE[Math.floor(Math.random() * CORES_CONFETE.length)],
          giro: Math.random() * Math.PI,
          vgiro: (Math.random() - 0.5) * 0.3,
          vida: 0,
        });
      }
    }
    if (!confeteRodando) { confeteRodando = true; requestAnimationFrame(quadroConfete); }
  }

  function quadroConfete() {
    const canvas = $('confete');
    const dpr = window.devicePixelRatio || 1;
    if (canvas.width !== innerWidth * dpr || canvas.height !== innerHeight * dpr) {
      canvas.width = innerWidth * dpr;
      canvas.height = innerHeight * dpr;
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    particulas = particulas.filter((p) => p.y < innerHeight + 20 && p.vida < 360);
    for (const p of particulas) {
      p.vida++;
      p.vy += 0.28;
      p.vx *= 0.985;
      p.vy *= 0.985;
      p.x += p.vx;
      p.y += p.vy;
      p.giro += p.vgiro;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.giro);
      ctx.scale(1, Math.cos(p.vida * 0.15)); // efeito de papel girando
      ctx.fillStyle = p.cor;
      ctx.fillRect(-p.tam / 2, -p.tam / 4, p.tam, p.tam / 2);
      ctx.restore();
    }
    if (particulas.length) requestAnimationFrame(quadroConfete);
    else { confeteRodando = false; ctx.clearRect(0, 0, innerWidth, innerHeight); }
  }


  // ---------- link e comprovante ----------
  function nomeArquivo() {
    return TITULO.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/gi, '-').toLowerCase();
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
      t: TITULO,
      d: s.data,
      l: s.lista,
      s: s.semente,
      o: s.ordem.map((n) => s.lista.indexOf(n)),
      r: s.valor || 0,
      p: s.premios || PREMIOS_ANTIGOS,
      c: s.versao || null,
    };
    // Aberto direto do arquivo (file://) não existe endereço para mandar: usa o site oficial.
    const base = /^https?:$/.test(location.protocol) ? location.href.split('#')[0] : SITE_OFICIAL;
    return base + '#v=' + base64url(JSON.stringify(dados));
  }

  // QR code com o mesmo link, desenhado aqui mesmo (qrcode.js), sem chamar nenhum serviço.
  function svgQr(texto) {
    const qr = qrcode(0, 'L'); // 0 = menor tamanho que couber
    qr.addData(texto, 'Byte');
    qr.make();
    const n = qr.getModuleCount();
    const margem = 4; // borda branca exigida pelos leitores
    let d = '';
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) if (qr.isDark(y, x)) d += `M${x + margem} ${y + margem}h1v1h-1z`;
    }
    const lado = n + 2 * margem;
    return `<svg viewBox="0 0 ${lado} ${lado}" shape-rendering="crispEdges" role="img" aria-label="QR code do link para conferir">` +
      `<path fill="#fff" d="M0 0h${lado}v${lado}H0z"/><path fill="#000" d="${d}"/></svg>`;
  }

  function desenharQr() {
    let svg = '';
    try { svg = svgQr(linkConferir()); } catch (e) { /* lista grande demais para um QR code */ }
    $('qr').innerHTML = svg;
    // Lista maior = QR code com mais quadradinhos: cresce junto para a câmera conseguir ler.
    if (svg) $('qr').style.maxWidth = Math.max(320, $('qr').firstChild.viewBox.baseVal.width * 5 + 8) + 'px';
    $('qr-bloco').hidden = !svg;
  }
  $('qr').addEventListener('click', () => {
    $('qr-grande').innerHTML = $('qr').innerHTML;
    $('dialogo-qr').showModal();
  });
  $('dialogo-qr').addEventListener('click', () => $('dialogo-qr').close());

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
        // Links antigos não têm a divisão. Divisão inválida não é mostrada.
        premios: d.p === undefined ? PREMIOS_ANTIGOS : premiosValidos(d.p) ? d.p : null,
        commit: typeof d.c === 'string' ? d.c : null,
      };
    } catch (e) {
      return null;
    }
  }

  // Sem emoji de propósito: o WhatsApp no computador às vezes troca emoji vindo de link por "�".
  function mensagemCompartilhar() {
    const s = estado.sorteio;
    return `${TITULO}: ${s.ordem[s.ordem.length - 1]} foi o último sorteado!\n` +
      ganhadoresDoSorteio().map((p) => `${p.lugar}º lugar: ${p.nome} (${reais(p.reais)})\n`).join('') +
      `Confira você mesmo que o sorteio foi honesto: ${linkConferir()}`;
  }

  function textoComprovante() {
    const s = estado.sorteio;
    const n = s.ordem.length;
    const premiados = ganhadoresDoSorteio();
    const data = new Date(s.data).toLocaleString('pt-BR');
    const linhas = [
      TITULO,
      'Data: ' + data,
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
      'Último sorteado (fica com o chocolate que sobrou): ' + s.ordem[n - 1],
      ...(premiados.length ? ['', 'Divisão do dinheiro (' + reais(n * s.valor) + '):',
        ...premiados.map((p) => `${p.lugar}º lugar (${p.posicao}, ${porcento(p.pct)}): ${p.nome} - ${reais(p.reais)}`)] : []),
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
        await navigator.share({ title: TITULO, text: mensagemCompartilhar() });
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
    if (ok) apagarSorteio();
  });
  $('cancelar').addEventListener('click', async () => {
    const ok = await confirmar('Cancelar sorteio',
      'Parar e apagar este sorteio? O resultado dele se perde.<br>Os participantes e as marcações continuam na lista.',
      'Cancelar sorteio', 'perigo', 'Voltar');
    if (ok) apagarSorteio();
  });

  // Se a roleta estiver girando, ela percebe que o sorteio sumiu e para sozinha.
  function apagarSorteio() {
    estado.sorteio = null;
    girando = false;
    $('proximo').disabled = false;
    $('faixa').innerHTML = '';
    particulas = [];
    salvar();
    desenharSorteio();
    desenharParticipantes();
  }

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
      const premiados = info && info.valor && info.premios ? ganhadores(r.ordem, info.premios, info.valor) : [];
      saida.className = falhou ? 'erro' : 'ok';
      saida.innerHTML = cabecalho + veredito +
        `<p>Semente falada na hora: <b>${esc(r.semente)}</b><br>` +
        `Código da lista: <code>${agrupar(r.codigoLista.slice(0, 16))}</code> <small>(compare com a foto tirada no dia)</small></p>` +
        '<p>Ordem calculada:</p><ol>' + r.ordem.map((n) => `<li>${esc(n)}</li>`).join('') + '</ol>' +
        `<p>🏆 Último: <b>${esc(ultimo)}</b> (chocolate que sobrou)</p>` +
        (premiados.length ? '<p>Divisão do dinheiro <small>(informada no link; compare com a foto tirada no dia)</small>:</p><ul class="divisao">' +
          premiados.map((p) => `<li>${MEDALHAS[p.lugar - 1]} ${p.lugar}º lugar: <b>${esc(p.nome)}</b>, ${reais(p.reais)} (${porcento(p.pct)})</li>`).join('') + '</ul>' : '') +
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
      el.innerHTML = '<span class="nao-oficial">⚠️ Versão local</span>: este site não foi publicado pelo GitHub, então não serve como prova.';
    }
  }

  // ---------- início ----------
  function iniciar() {
    // Dados salvos antes de existir a divisão (ou cópia estragada) ganham o padrão.
    if (!Array.isArray(estado.premios) || estado.premios.length !== PREMIOS_PADRAO.length ||
        !estado.premios.every((p) => typeof p === 'number' && p >= 0 && p <= 100)) {
      estado.premios = PREMIOS_PADRAO.slice();
    }
    $('valor').value = estado.valor;
    document.querySelectorAll('[data-premio]').forEach((el) => { el.value = estado.premios[Number(el.dataset.premio)]; });
    desenharBotaoSom();
    desenharParticipantes();
    desenharSorteio();
  }

  iniciar();
  carregarVersao();
  abrirLinkRecebido();
})();
