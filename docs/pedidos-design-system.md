# Pedidos ao Design System

Casos encontrados no onboarding da V2 com `@content-ventures/design-system` 0.4.2 (`d7410a5`). Cada um traz o
que foi feito aqui enquanto o componente não muda. Nenhuma issue foi aberta.

## 1. Avatar: variante silhueta

**Caso.** Quem aparece no cadastro, no resultado e no paywall é um cliente do WhatsApp sem foto. Sem `src`, o Avatar vira
um orbe em degradê com cor tirada do nome. O dono do produto recusou o degradê nessas telas, e a cor tirada de um nome
que não existe ("Contato sem nome", telefone) não diz nada.

**Pedido.** `variant="silhueta"`: desenho neutro de pessoa, sem cor derivada do nome, nos tokens do tema claro e do escuro,
em todos os tamanhos, com o mesmo `name` para leitores de tela.

**Contorno atual.** `app/v2/onboarding/shared.jsx` (`Person`) passa `/assets/contato.svg` como `src` com
`imageState="loaded"`, que no componente existe para as pranchas. Nas listas que recebem mapa de fotos, `silhouettes(nomes)`.
Sai quando a variante existir.

**Como testar.** Nome vazio, telefone e identificador cru mostram o mesmo desenho; contraste 3:1 do contorno nos dois
temas; `decorative` continua escondendo do leitor.

## 2. CodeInput: o mesmo primeiro dígito se perde depois de um código errado

**Caso.** Com `status="invalid"` o código inteiro fica marcado e o foco volta à primeira caixa selecionada. Se o próximo
código começa pelo mesmo dígito, a caixa passa de "1" para "1", o React não vê mudança e o `onChange` não é chamado. O
dígito se perde, os cinco seguintes ocupam as caixas erradas e o código nunca completa.

**Como reproduzir.** Digitar `111111`, receber `invalid`, digitar `111112`. Ficam cinco dígitos. Acontece também com um
código certo que comece pelo mesmo número do errado, que é uma em cada dez tentativas.

**Pedido.** Tratar a digitação em `beforeinput`/`keydown` enquanto o código está marcado, sem depender da diferença de
valor, e um teste de regressão com o mesmo primeiro dígito.

**Contorno atual.** `lib/onboarding-signup.js` limpa o código quando a API recusa, então as caixas voltam vazias. O teste
`v2-onboarding.mjs` digita `111111` e `111112` e cobre o caso.

## 3. CodeInput: dígito perdido quando se digita no instante do erro

**Caso.** Quando `status` vira `invalid`, o foco volta à primeira caixa num `useEffect`, que roda depois de a mensagem já
estar na tela. Um dígito que chega nesse intervalo vai para a caixa errada ou é substituído pelo seguinte. Com a máquina
ocupada o intervalo cresce. Com o processador freado em 6 vezes e a digitação no primeiro instante do erro, 21 de 25
códigos se perderam no modelo padrão e 17 de 25 na conversa. Foi uma das causas da falha intermitente da suíte
`v2-onboarding.mjs`.

**Pedido.** Mover o foco e a seleção para `useLayoutEffect`, junto com a pintura da mensagem, e um teste que digita no
mesmo quadro do erro.

**Contorno atual.** `lib/onboarding-signup.js` e `app/v2/password-recovery.jsx` mudam o estado dentro de `flushSync`, que
roda o efeito do componente antes de devolver o controle: 0 de 25 nos três modelos. O teste `v2-onboarding.mjs` digita no
instante do erro com o processador freado, e a medição fica em `capturas/corrida-codigo.mjs`.

## 4. Dialog: `dismissible={false}` deveria tirar o X e ignorar o Escape

**Caso.** O bloqueio da conta é um pop-up que não fecha: o dono do produto quer o desenho do dashboard desfocado ao fundo e o pop-up na frente.
Com `dismissible={false}` o clique no véu só dá um empurrão, mas o X continua desenhado e o Escape chama `onClose` do mesmo jeito.

**Pedido.** Com `dismissible={false}`, não desenhar o X e não chamar `onClose` no Escape.

**Contorno atual.** `onClose` é vazio, e `account.module.css` esconde o X só nos diálogos que trazem `data-blocking`. Sai quando o componente mudar.

**Como testar.** Escape, clique fora e Tab não tiram o foco nem fecham; nenhum botão "Fechar" na tela; leitor de tela lê o título.
