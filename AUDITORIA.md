# Como conferir que o sorteio é honesto

Este guia é para quem **não entende de programação**. A ideia é que você não precise confiar em quem organiza:
dá para conferir tudo sozinho.

## O resumo em 3 frases

1. A ordem do sorteio sai de uma conta matemática pública que mistura **a lista de nomes** com uma **semente**
   (palavras e números que *a família fala na hora*).
2. A mesma lista com a mesma semente **sempre** dá o mesmo resultado, em qualquer celular ou computador.
3. Como a semente só é falada depois que a lista está fechada, **ninguém consegue saber o resultado antes**,
   e qualquer um pode refazer a conta depois para ver se bate.

## Analogia

Pense num bolo: a lista de nomes é a massa e a semente é um ingrediente que cada parente joga na hora.
A receita (o código) é pública e sempre igual. Se alguém duvidar, pega os mesmos ingredientes, segue a mesma
receita e vê se sai o mesmo bolo. Ninguém consegue "escolher" o bolo, porque não sabe que ingredientes a família
vai jogar.

## Possíveis trapaças e por que não funcionam

| "E se o organizador…" | Por que não dá |
|---|---|
| …mudar a lista depois de ouvir a semente? | O **código da lista** aparece na tela *antes* da semente. Tire uma foto. Se a lista mudar, o código muda. |
| …escolher a semente para dar o resultado que quer? | A semente é falada por **várias pessoas** na hora. Basta uma pessoa dizer algo inesperado para estragar qualquer plano. |
| …usar um site modificado em vez do código público? | O rodapé do site mostra **"✅ Versão oficial"** com o código do commit. Veja abaixo como conferir. |
| …mexer no código na véspera? | Todo o histórico de mudanças fica público no GitHub, com data e hora. Basta ver se mudou algo depois do aviso. |
| …mudar a divisão do dinheiro depois? | Ela é travada ao fechar a lista e aparece na tela junto do código da lista. Tire foto dos dois. A divisão não entra na conta do sorteio, então não muda a ordem. |
| …cancelar o sorteio e refazer até sair quem ele quer? | O site tem um botão de cancelar (serve para testes), então isso depende de vocês: vale o **primeiro** sorteio feito na frente de todos. Cancelar volta para a tela de fechar a lista e exige uma semente nova, e todo mundo na sala percebe. |
| …a roleta girando parar onde ele quer? | A roleta é só enfeite: cada nome aparece uma única vez nela, e o som e o confete também são só efeito. O resultado já foi decidido pela semente e está no comprovante. |
| …mandar um link "arrumado"? | Quem abre no site oficial vê a conta refeita do zero; se ele mudar a ordem, a lista ou a semente, aparece ❌ ou a semente/lista fica diferente da que todos viram. O valor e a divisão do dinheiro são só informados no link: o ✅ **não** cobre essa parte, então compare com a foto do dia. |

## Passo a passo para conferir

### Antes do dia (opcional)

1. Abra https://github.com/PontesJ/Sorteador-Pontes.
2. O arquivo que decide tudo é o [`sorteio.js`](sorteio.js). É curto e comentado em português.
3. Se quiser, peça a uma IA para analisar: veja o texto pronto mais abaixo.
4. Anote o código da versão anunciada (ex.: a release `natal-2026`), clicando em *Releases* ou *Tags*.

### No dia

1. Olhe o **rodapé do site**. Tem que aparecer **✅ Versão oficial** e um código curto (ex.: `a1b2c3d`).
   - O endereço tem que ser `pontesj.github.io/Sorteador-Pontes`. Só o GitHub consegue publicar nesse endereço.
   - Clique em *ver registro da publicação*: é a página do GitHub mostrando que ele mesmo pegou aquele código e publicou.
   - O código curto tem que ser o mesmo da versão anunciada antes.
2. Quando a lista for fechada, **tire foto do código da lista e da divisão do dinheiro**, que aparecem juntos.
3. Confira que a semente digitada é exatamente o que as pessoas falaram.

### Depois

1. Aponte a câmera para o **QR code** ou abra o **link** que o organizador mandou no grupo (são o mesmo endereço). O site refaz a conta na hora e mostra **✅ Confere!** ou **❌ Não confere**.
2. **Importante:** confira se o endereço do link começa com `https://pontesj.github.io/Sorteador-Pontes/` e se o
   rodapé diz ✅ Versão oficial. Um site falso poderia mostrar ✅ para qualquer coisa; o site oficial não.
3. Confira se a semente e o código da lista (e a divisão do dinheiro) são os mesmos que você viu e fotografou no dia.
4. Se preferir, cole o link ou o comprovante em texto na aba **Verificar** → *Conferir manualmente*.
5. Quer conferir sem usar o site? Rode o verificador em Python, que faz a mesma conta escrita de outro jeito:

   ```
   python verificar.py comprovante.txt
   ```

## Texto pronto para pedir auditoria a uma IA

Copie, cole no ChatGPT/Claude/Gemini junto com o conteúdo dos arquivos `sorteio.js`, `app.js` e `verificar.py`:

> Sou leigo em programação. Este é o código de um site de sorteio da minha família. Quero saber se existe algum
> jeito de quem organiza manipular ou prever o resultado. Verifique especialmente: (1) se o resultado depende só
> da lista de nomes e da semente digitada na hora; (2) se existe algum nome, data, horário ou valor escondido que
> favoreça alguém; (3) se o embaralhamento é justo (todas as ordens com a mesma chance); (4) se o `verificar.py`
> faz exatamente a mesma conta do `sorteio.js`; (5) se o `app.js` envia dados para algum lugar ou altera o
> resultado depois de calculado. Responda em linguagem simples.

## Detalhes técnicos (para quem gosta)

- Nomes normalizados (Unicode NFC, espaços extras removidos) e ordenados por código Unicode, então a ordem de cadastro não importa.
- `chave = SHA-256("amigo-chocolate-v1|" + semente + "|" + nomes unidos por "\n")`.
- Números aleatórios: `SHA-256(chave + contador)`, primeiros 4 bytes, com descarte (*rejection sampling*) para não ter viés.
- Embaralhamento Fisher–Yates. O 1º da lista final escolhe primeiro; o último leva o prêmio.
- Código da lista: `SHA-256("amigo-chocolate-v1|lista|" + nomes unidos por "\n")`.
- Link de conferência: `#v=` + JSON em base64url (título, data, lista, semente, ordem como índices, valor, divisão do dinheiro em %, commit).
  O que vem depois do `#` nunca é enviado ao servidor.
- O QR code é o mesmo link, desenhado no próprio navegador por `qrcode.js` (biblioteca pública qrcode-generator 2.0.4, sem alterações).
- Site estático, sem servidor, sem cookies, sem envio de dados. Publicado pelo GitHub Actions (`.github/workflows/publicar.yml`),
  que imprime no registro o SHA-256 de cada arquivo publicado.
