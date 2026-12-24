# Sorteador Pontes 🍫

Sorteador da família para o **Amigo Chocolate** (e qualquer outro sorteio de ordem).

Cada um traz um chocolate e R$ 10. As pessoas vão sendo sorteadas: quem sai primeiro escolhe primeiro,
e **o último sorteado fica com o chocolate que sobrou e com a maior parte do dinheiro**.

A divisão do dinheiro é ajustável na aba *Participantes*. O padrão é:

| Lugar | Quem é | Parte |
|---|---|---|
| 1º | último sorteado | 50% |
| 2º | penúltimo | 25% |
| 3º | antepenúltimo | 25% |

A soma precisa dar 100%. Para não premiar um lugar, coloque 0. Com só 2 pessoas, a parte do 3º vai para o 1º, que também
fica com os centavos quebrados.

**Site:** https://pontesj.github.io/Sorteador-Pontes/

Desconfiado? Ótimo. Leia o [**AUDITORIA.md**](AUDITORIA.md), que explica em linguagem simples como conferir que
ninguém (nem quem organiza) consegue manipular o resultado.

## Como usar

1. **Na véspera**, na aba *Participantes*: cadastre todo mundo (toque num nome para corrigir) e confira a divisão do dinheiro.
2. **No dia**, marque separadamente quem já entregou o 💵 dinheiro e quem entregou o 🍫 chocolate.
3. Aba *Sorteio*:
   1. Confira quem entra e clique em **Fechar lista**. Aparecem o *código da lista* e a divisão do dinheiro. Peça para alguém tirar foto.
   2. Vá perguntando para **várias pessoas**: cada uma fala uma palavra ou número, e você clica em *Adicionar*.
      Os pedaços juntos formam a **semente**. A última palavra não pode ser de quem organiza.
   3. Clique em **Sortear!** e depois em **Sortear próximo** para ir revelando um por um.
   Para testar antes, use **Cancelar sorteio**: apaga o sorteio em andamento e mantém os participantes.
4. No final, quem está na sala aponta a câmera para o **QR code** e confere na hora. Para os outros, clique em **Compartilhar link** ou **Enviar no WhatsApp** e mande no grupo da família. Quem abre o link
   vê o sorteio refeito na hora, com ✅ *Confere* ou ❌ *Não confere*. Também tem o comprovante em texto.

Os dados ficam salvos no próprio navegador. Para trocar de computador use *Cópia de segurança* na aba Participantes.

## Arquivos

| Arquivo | O que faz |
|---|---|
| `sorteio.js` | **A única parte que decide o resultado.** ~120 linhas, comentadas. |
| `app.js` | Telas e botões. Não decide nada. |
| `index.html`, `estilo.css`, `fonte-natal.woff2` | Aparência. A letra do título é a *Mountains of Christmas* (licença Apache 2.0). |
| `qrcode.js` | Desenha o QR code do link. É a biblioteca [qrcode-generator](https://www.npmjs.com/package/qrcode-generator) 2.0.4, sem alterações (licença MIT). |
| `verificar.py` | Refaz o sorteio em Python, independente do site. |
| `.github/workflows/publicar.yml` | Faz o GitHub publicar o site automaticamente a partir deste código. |

## Publicação (para o organizador)

1. No GitHub: *Settings → Pages → Build and deployment → Source:* **GitHub Actions**.
2. Todo `push` na `main` publica o site sozinho. O rodapé do site mostra de qual commit ele veio.
3. Antes do evento, crie uma *release/tag* (ex.: `natal-2026`) e avise a família. No dia, o commit no rodapé do site
   tem que ser o mesmo da tag.
