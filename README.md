# RodoCalque

Calcula velocidades a partir do que o local do acidente de trânsito mostra e ajuda a responder se dava para evitar.

Os dados ficam só no aparelho em que foram digitados. O programa não tem servidor, e a própria página proíbe o
navegador de enviar dados pela rede.

## O que calcula

| Você tem | Cálculo | Expressão |
| --- | --- | --- |
| Marca de pneu, arrasto, percurso fora da pista | Frenagem ou arrastamento, em um ou mais trechos | v = √[vf² + Σ 2·g·(μ + i)·d/√(1 + i²)] |
| Marca curva com estrias oblíquas | Derrapagem em curva | v = √[g·R·(μ + s)/(1 − μ·s)], R = C²/(8·f) + f/2 |
| Voo até o primeiro contato com o solo | Salto ou queda em ribanceira | v = (d/cos θ)·√[g/(2·(h + d·tan θ))] |
| Pessoa lançada até o repouso | Pessoa projetada (Searle) | √[2·μ·g·(s − μ·H)/(1 + μ²)] ≤ v ≤ √[2·μ·g·(s − μ·H)] |
| Direções e velocidades depois da batida | Colisão entre dois veículos | conservação da quantidade de movimento no plano |
| Dois pontos fixos num vídeo | Vídeo de câmera | v = d·f/n |
| Onde o perigo ficou visível | Dava para evitar? | PNE = v·tr + v²/(2·a), contra a distância retroagida |
| Raio da curva da pista | O que a curva suportava | a da derrapagem; para tombamento, B/(2·h) no lugar de μ |

## Como funciona

- Toda medida aceita margem, e todo resultado sai em faixa: cobre as combinações extremas e é arredondado para fora, em
  km/h inteiros. O programa aponta qual medida mais alarga a faixa.
- Se a velocidade no fim da marca é desconhecida, o resultado é só o mínimo.
- A velocidade de um cálculo pode alimentar outro: arrasto depois da batida → colisão → dava para evitar.
- O programa **não sugere coeficiente de atrito**. Informe o valor com a fonte ou meça no local, por frenagem de prova
  ou puxando com balança.
- **Copiar memorial** leva expressão, dados, fontes e resultado para o Word.

Os cálculos são apoio ao exame. As condições em que cada um vale aparecem ao lado do resultado, e conferi-las cabe a
quem assina o laudo.

Para passar um acidente do celular ao computador, use **Exportar** num aparelho e **Importar** no outro. Limpar os dados
do navegador apaga tudo, e o Safari do iPhone pode apagar após alguns dias sem uso.

## Desenvolvimento

```
npm install
npm run dev       # desenvolvimento
npm test          # testes
npm run build     # gera dist/index.html, que abre sozinho, sem servidor
```

- `src/fisica/`: as contas, sem interface. Os testes comparam cada expressão com uma simulação independente do movimento.
- `src/analise/`: lê os campos, encadeia os cálculos e escreve o memorial.
- `src/ui/`: telas.
