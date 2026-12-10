# puertA — portfólio

Portfólio estático em HTML, CSS e JavaScript. A identidade, os conteúdos dos JSONs, o carrossel, a galeria, o formulário FormSubmit e os dois temas foram preservados.

## Executar e publicar

Requer Node.js 20 ou superior. Não há dependências npm de execução.

```sh
npm run dev       # http://localhost:4173
npm run content   # após editar projects.json / technologies.json: atualiza o HTML e dist/
npm run build     # gera dist/ para hospedagem estática
npm run lint      # verificação de sintaxe JavaScript
npm test          # integridade do conteúdo, escape e recursos locais
```

Publique a pasta `dist/`. O site continua compatível com hospedagem estática, sem roteador, servidor de aplicação ou framework. O HTML versionado já contém projetos e tecnologias; alterar os JSONs requer regenerar o conteúdo com `npm run content`.

## Sistema de movimento

- `motion.css`: tokens de duração, curvas, distâncias e stagger; abertura coreografada de até 950 ms; estados físicos de hover, clique, foco e formulário; rolling text; fallback sem JavaScript e movimento reduzido.
- `motion.js`: lê os mesmos tokens CSS. Gerencia revelações únicas por IntersectionObserver/WAAPI, navegação, cortina de três blocos de 640 ms, foco e histórico, Lenis, cursor interpolado pelo delta de tempo, magnetismo limitado ao conteúdo dos CTAs e composições de scroll.
- `script.js`: mantém o comportamento funcional independente do movimento: temas, menu, projetos, galeria acessível, lightbox, swipe e envio de formulário. No carrossel, cada título, descrição, imagem, tag e botão sai com um impulso próprio e entra com elasticidade em sequência; a moldura permanece estável. A seleção mais recente prevalece em interações rápidas.
- `scripts/render.mjs`: gera o conteúdo sem depender de fetch no navegador. Os JSONs continuam sendo a fonte de conteúdo.

CSS controla as microinterações; WAAPI controla as entradas únicas; GSAP controla cortinas, carrossel e composições de scroll. As camadas são distintas: o magnetismo move um span interno; o hover usa `translate`/`rotate`; as revelações usam wrappers/transform. As posições das seções são medidas somente quando o layout muda.

GSAP 3.12.5, ScrollTrigger 3.12.5 e Lenis 1.3.8 são as bibliotecas que o projeto já utilizava. As mesmas versões agora são servidas localmente em `resources/vendor/`, com os avisos de licença. Nenhum outro runtime de animação foi adicionado.

Lenis usa `lerp: 0.2` somente em telas acima de 900 px com mouse. Touch, tablet e movimento reduzido usam rolagem nativa. O pin da seção de processo é curto e exclusivo do desktop; todo seu texto permanece disponível. Vídeos pausam fora da tela, em abas ocultas e sob movimento reduzido. Listeners, observers, timelines e RAF possuem limpeza.

A navegação original é por âncoras. Por isso a cortina liga as seções existentes, com `pushState`/`popstate`, restauração da posição e foco no título. Não foram inventadas páginas, categorias, filtros ou um novo roteador. O cursor preserva o ponteiro nativo e não intercepta cliques.

## Validação realizada

- Referências exploradas no navegador: [início](https://www.abnerjs.dev), [projetos](https://www.abnerjs.dev/projects), [contato](https://www.abnerjs.dev/contact) e [GitHub](https://github.com/abnerjs). Princípios observados: revelações por máscara, entradas sobrepostas, composição hierárquica e controles rápidos. A aparência da referência não foi reproduzida.
- 28 verificações de navegador aprovadas em desktop e mobile (390×844), incluindo os tempos individuais do bounce no carrossel, transições dos pequenos controles, cobertura da cortina no frame da troca, todas as seções, voltar/avançar, navegação rápida, projetos consecutivos, galeria, isolamento/foco do lightbox, teclado e estados do formulário.
- Inspeções adicionais em 1280×800, 768×1024 e 320×568, temas claro/escuro, hover, scroll, entrada direta por âncora e frames intermediários. Nenhum erro não tratado ou overflow horizontal nas verificações.
- Movimento reduzido foi verificado com uma preferência controlada no navegador, incluindo mudança em tempo de execução. O fallback sem JavaScript foi renderizado em um iframe real sem scripts. Não equivale a testes em dispositivos físicos ou Safari/iOS.
- Uma carga nova local em 1280×800 registrou CLS 0 e LCP de aproximadamente 1,4 s. Uma amostra de 1,1 s durante a cortina teve 178 intervalos de frame, mediana de 6,1 ms e nenhum intervalo acima de 50 ms. São observações locais, sem throttling; não substituem medições de campo, Lighthouse ou validação em hardware de 60/120 Hz.
- `npm run build`, `npm run lint`, `npm test` (4 testes) e `git diff --check` aprovados. O projeto não usa TypeScript, portanto não há typecheck aplicável.

Na revisão das microinterações, foram eliminadas regras antigas de `transition: none` nos CTAs e movimentos de `transform` sem transição nos controles. Hover e clique mantêm a largura dos botões. A máscara da foto atua somente na imagem, preservando adesivos e sombras; os adesivos retornam sem atraso e permanecem dentro da largura da tela. O menu mobile conclui sua animação de saída com os links já inativos.

O roteiro reproduzível está em `tests/browser-checks.js`. Com o site aberto no navegador de teste, execute:

```js
await window.eval(await (await fetch('tests/browser-checks.js')).text())
```

O roteiro modifica temporariamente fetch e a preferência de movimento, testa a aplicação e restaura os objetos originais. Deve ser usado no servidor de desenvolvimento; os testes não são copiados para `dist/`.

O formulário mantém o destino existente e usa a [API AJAX do FormSubmit](https://formsubmit.co/ajax-documentation). A confirmação só aparece com uma resposta HTTP válida e `success: true`; erros preservam os dados. Os testes interceptaram as requisições e não enviaram e-mails reais. A entrega e eventual ativação da conta precisam de confirmação no serviço externo. Fonts e ícones continuam usando os fornecedores externos originais.
