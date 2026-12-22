# RodoCalque

Assistente de laudo de acidente de trânsito: checklist de campo, texto dos tópicos 3 a 7 com os quesitos e
estimativa de velocidade a partir dos vestígios.

Os casos ficam só no aparelho em que foram preenchidos. O programa não tem servidor, e a própria página proíbe o
navegador de enviar dados pela rede.

## Como usar

1. **Ajustes:** preencha uma vez nome, cadastro e cidade.
2. **Campo:** crie o caso ao chegar ao local. A barra amarela diz quantos itens faltam antes de sair; toque nela para
   ver a lista e ir direto ao campo.
3. **Velocidade:** informe o coeficiente de atrito, com a fonte. O resultado sai sempre em faixa.
4. **Laudo:** complete a redação e use **Copiar tudo**, **Copiar** em cada tópico ou **Baixar para o Word**. O que
   ainda falta aparece em amarelo no texto.

Para passar um caso do celular ao computador, use **Exportar** num aparelho e **Importar** no outro. O arquivo
contém dados de vítimas: guarde-o em lugar restrito. Limpar os dados do navegador apaga os casos, e o Safari do
iPhone pode apagá-los após alguns dias sem uso; exporte sempre que terminar um exame.

## Cálculos

| Vestígio | Expressão | O que medir |
| --- | --- | --- |
| Frenagem e arrastamento | v = √[vf² + 2·g·(μ + i)·d] | comprimento, inclinação, velocidade ao final |
| Derrapagem em curva | v = √[g·R·(μ + s)/(1 − μ·s)], R = C²/(8·f) + f/2 | corda, flecha, superelevação |
| Queda em desnível | v = (d/cos θ)·√[g/(2·(h + d·tan θ))] | distância ao primeiro contato, desnível, inclinação na saída |
| Tacógrafo | leitura do disco | faixa registrada |

- g = 9,81 m/s². Cada grandeza entra como faixa (valor ± margem), e o resultado cobre as combinações extremas,
  arredondado para fora em km/h inteiros.
- Se não se sabe a velocidade ao final da marca, o resultado é só a **velocidade mínima**.
- Derrapagem só é calculada se a marca tiver estriações oblíquas.
- **O programa não sugere coeficiente de atrito.** Os valores e a fonte são de quem assina; sem a fonte, o cálculo não
  entra no laudo.
- Sem vestígio que sirva, o laudo recebe a justificativa de por que a velocidade não foi estimada.

Fora desta versão: atropelamento, quantidade de movimento, deformação, croqui e conferência do laudo pronto.

### Validação

Os testes comparam cada expressão com contas feitas à mão, simulação passo a passo, equilíbrio de forças, trajetória
e varredura das combinações extremas. **Não** houve comparação com exemplos resolvidos de livro. Antes do primeiro
uso em laudo, refaça alguns casos conhecidos por outro método.

## Desenvolvimento

```sh
npm install
npm run dev      # desenvolvimento
npm test         # testes
npm run build    # gera dist/
```

`dist/index.html` é o programa inteiro num arquivo só: abre com dois cliques, sem instalação. Os outros arquivos de
`dist/` só servem quando a pasta é publicada num endereço https: aí o programa pode ser instalado no celular e abre sem
internet.

O repositório não deve receber dados de casos reais: os testes usam casos fictícios, e o `.gitignore` barra exportações,
.doc, .docx e .pdf.
