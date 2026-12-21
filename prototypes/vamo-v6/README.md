# VAMO · Prévia V6

Versão experimental e independente da interface web. O simulador de celular usa a mesma interface em uma janela estreita. Esta pasta não substitui o app React Native nem altera o site em produção.

Para executar na raiz do repositório com Python 3, use

```sh
python3 -m http.server 4377 --bind 127.0.0.1 --directory prototypes/vamo-v6
```

- [Site](http://127.0.0.1:4377/)
- [Celular](http://127.0.0.1:4377/mobile.html)
- [Comparação](http://127.0.0.1:4377/compare.html)
- [Guia de exemplo de Tromsø](http://127.0.0.1:4377/?tromso#purchased-itinerary)

O catálogo contém os quatro anúncios públicos da VAMO na data da prévia. O conteúdo pós-compra é ilustrativo e aparece marcado como SAMPLE. O arquivo published.js mantém a coleção vazia para que o leitor use sampleBook. Nunca inclua o conteúdo pago neste diretório. Na integração real, a entrega deve passar pela API autenticada.

Use apenas dados fictícios. Cadastro e pagamento são simulados, sem chamadas ao backend. O perfil de teste e as compras ficam na sessão. As notas e marcações ficam no armazenamento local. A opção offline mantém uma cópia da demonstração no navegador. Os links de mapas abrem um serviço externo.

## Verificação

A [auditoria de layout](http://127.0.0.1:4377/audit.html) testa várias larguras. O [teste de controles](http://127.0.0.1:4377/clicks.html) renderiza os destinos diretamente para simular a navegação. Ele detecta erros de clique e ausência de resposta visual nos cenários cobertos. Não valida autenticação, pagamento ou integração nativa.

As fontes Libre Caslon Display e DM Sans estão incluídas com suas licenças OFL.
