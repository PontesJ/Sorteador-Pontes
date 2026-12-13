# Sorteador Pontes 🍫

Sorteador da família para o **Amigo Chocolate** (e qualquer outro sorteio de ordem).

Cada um traz um chocolate e R$ 10. As pessoas vão sendo sorteadas: quem sai primeiro escolhe primeiro,
e **o último sorteado fica com o chocolate que sobrou e com todo o dinheiro**.

**Site:** https://pontesj.github.io/Sorteador-Pontes/

Desconfiado? Ótimo. Leia o [**AUDITORIA.md**](AUDITORIA.md) — explica em linguagem simples como conferir que
ninguém (nem quem organiza) consegue manipular o resultado.

## Como usar

1. **Na véspera** — aba *Participantes*: cadastre todo mundo. Clique no título para mudar o nome do sorteio.
2. **No dia** — marque separadamente quem já entregou o 💵 dinheiro e quem entregou o 🍫 chocolate.
3. Aba *Sorteio*:
   1. Confira quem entra e clique em **Fechar lista**. Aparece o *código da lista* — peça para alguém tirar foto.
   2. Vá perguntando para **várias pessoas**: cada uma fala uma palavra ou número, e você clica em *Adicionar*.
      Os pedaços juntos formam a **semente**.
   3. Clique em **Sortear!** e depois em **Sortear próximo** para ir revelando um por um.
4. No final, clique em **Compartilhar link** ou **Enviar no WhatsApp** e mande no grupo da família. Quem abre o link
   vê o sorteio refeito na hora, com ✅ *Confere* ou ❌ *Não confere*. Também tem o comprovante em texto.

Os dados ficam salvos no próprio navegador. Para trocar de computador use *Cópia de segurança* na aba Participantes.

## Arquivos

| Arquivo | O que faz |
|---|---|
| `sorteio.js` | **A única parte que decide o resultado.** ~120 linhas, comentadas. |
| `app.js` | Telas e botões. Não decide nada. |
| `index.html`, `estilo.css` | Aparência. |
| `verificar.py` | Refaz o sorteio em Python, independente do site. |
| `.github/workflows/publicar.yml` | Faz o GitHub publicar o site automaticamente a partir deste código. |

## Publicação (para o organizador)

1. No GitHub: *Settings → Pages → Build and deployment → Source:* **GitHub Actions**.
2. Todo `push` na `main` publica o site sozinho. O rodapé do site mostra de qual commit ele veio.
3. Antes do evento, crie uma *release/tag* (ex.: `natal-2026`) e avise a família. No dia, o commit no rodapé do site
   tem que ser o mesmo da tag.
