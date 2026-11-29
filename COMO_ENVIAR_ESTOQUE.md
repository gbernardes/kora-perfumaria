# Como me enviar seu estoque

Preencha o arquivo **`MODELO_ESTOQUE.csv`** (está nesta mesma pasta) e me mande de volta.
Eu importo tudo no banco e publico no site.

## O jeito mais fácil

1. Abra `MODELO_ESTOQUE.csv` com duplo clique (abre no Excel).
2. **Apague as duas linhas de exemplo** (as que começam com `EXEMPLO`).
3. Escreva **uma linha por perfume**, seguindo o cabeçalho da primeira linha.
4. Salve (pode manter como CSV mesmo; se o Excel perguntar, escolha "Usar CSV").
5. Me envie o arquivo aqui no chat — ou simplesmente **cole as linhas aqui mesmo** que eu monto o arquivo.

Não precisa mudar o nome das colunas, nem tirar os acentos. Aceito `;` ou `,` como separador e números com ponto ou vírgula.

## O que cada coluna significa

| Coluna | O que colocar | Exemplo |
|---|---|---|
| `nome` | Nome do perfume | `Kobra` |
| `marca` | Marca/fabricante | `Hawas` |
| `volumeMl` | Volume em ml (só número) | `100` |
| `genero` | `masculino`, `feminino` ou `unissex` | `unissex` |
| `precoCusto` | Quanto **você pagou** | `140` |
| `precoVenda` | Quanto **você vende** | `230` |
| `estoque` | Quantas unidades você tem agora | `12` |
| `estoqueMinimo` | Alerta quando chegar a esse número | `3` |

Se deixar `estoqueMinimo` em branco, eu uso `3`.

## Exemplo preenchido

```
nome;marca;volumeMl;genero;precoCusto;precoVenda;estoque;estoqueMinimo
Kobra;Hawas;100;unissex;140;230;12;3
Equinox;Rayhaan;100;unissex;200;290;2;1
Body Splash;Lattafa;250;feminino;60;100;10;2
```

## O que eu faço com isso

- Cadastro perfumes novos e **atualizo os existentes** (mesmo nome + marca + ml).
- Apago os 6 perfumes de demonstração antes de importar os seus (se você pedir).
- Publico no site e te confirmo quantos entraram.

Se preferir mandar uma foto da sua planilha ou uma lista em texto corrido, também serve — eu converto.
