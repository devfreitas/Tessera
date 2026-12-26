# E-mails de feedback (EmailJS)

O envio é opcional e sai sempre do servidor. Sem as variáveis, nada é enviado.

## Painel do EmailJS

1. **Account > Security > API Settings**: escolha **Server-side** (ou **Hybrid** com **Require Private Key for server-side requests**) e clique em **Save Changes**. Na opção padrão, **Client-side**, a API responde 403.
2. Preencha `EMAILJS_PRIVATE_KEY` com a Private Key da conta.
3. Crie os dois modelos (Email Templates) com as variáveis abaixo.

## Variáveis de ambiente

| Variável                                        | Uso                                                                                           |
| ----------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `EMAILJS_PUBLIC_KEY`                            | chave pública da conta                                                                        |
| `EMAILJS_PRIVATE_KEY`                           | chave privada (nunca use o prefixo `VITE_`)                                                   |
| `EMAILJS_SERVICE_ID_1`, `EMAILJS_TEMPLATE_ID_1` | pedido de feedback ao finalizar a sessão                                                      |
| `EMAILJS_SERVICE_ID_2`, `EMAILJS_TEMPLATE_ID_2` | formulário da página Contribuir                                                               |
| `APP_URL`                                       | endereço público, usado no link do e-mail (no Render, `RENDER_EXTERNAL_URL` serve de reserva) |

Os nomes com `VITE_` na frente (e sem o `_` antes do número) também são aceitos. Se os dois modelos usam o mesmo serviço, o ID pode ficar numa única variável `EMAILJS_SERVICE_ID`.

No Render, cadastre as variáveis em **Environment**: o arquivo `.env` não é enviado no deploy.

## Modelo 1: fim de partida

Campo **To Email**: `{{to_email}}`.

| Variável                          | Conteúdo                          |
| --------------------------------- | --------------------------------- |
| `{{to_name}}` / `{{name}}`        | apelido ou nome de quem recebe    |
| `{{campaign_name}}` / `{{title}}` | nome da campanha                  |
| `{{role}}`                        | Mestre ou Jogador                 |
| `{{session_date}}` / `{{time}}`   | data da sessão                    |
| `{{session_duration}}`            | duração, por exemplo `2 h 15 min` |
| `{{feedback_url}}`                | link para o formulário            |

Regras de envio:

- somente quando o Mestre clica em **Finalizar Sessão** (se a mesa fecha sozinha, não há e-mail);
- sessões curtas também enviam (a duração mínima mostrada é `1 min`);
- recebem os membros que passaram pela sessão;
- no máximo um e-mail por pessoa a cada 30 segundos e 60 por dia no total (o controle fica na memória e zera quando o servidor reinicia).

Depois de cada encerramento o Mestre vê um aviso na mesa dizendo se o e-mail saiu e, se não, por quê. O log do servidor registra o mesmo em uma linha que começa com `e-mail de fim de sessão`.

Um modelo pronto, com as estrelas, está em [`email/feedback-sessao.html`](email/feedback-sessao.html): no EmailJS, abra o modelo 1, entre no editor de código (**Code Editor**), cole o conteúdo e troque `SEU-ENDERECO` pelo endereço do seu site.

## Testar sem jogar

```
npm run email:teste -- voce@exemplo.com
```

O comando mostra quais variáveis foram encontradas (nunca os valores), envia um exemplo do modelo 1 e imprime a resposta do EmailJS. Se ele disser que o envio foi aceito e nada chegar, confira o spam e o campo **To Email** do modelo.

## Modelo 2: formulário do site

Campo **To Email**: o seu endereço, fixo. Em **Reply To**: `{{reply_to}}`.

| Variável                                        | Conteúdo                          |
| ----------------------------------------------- | --------------------------------- |
| `{{from_name}}` / `{{name}}`                    | nome informado, ou "Visitante"    |
| `{{from_email}}` / `{{email}}` / `{{reply_to}}` | e-mail informado (pode vir vazio) |
| `{{message}}`                                   | o texto escrito                   |
| `{{time}}`                                      | data e hora do envio              |

A nota das estrelas chega no começo de `{{message}}` (e em `{{rating}}`). No modelo 1, cada estrela aponta para `https://SEU-SITE/avaliar?rate=awful`, `bad`, `fine`, `good` ou `perfect`; abre uma confirmação curta, fora do site, e a nota segue pelo modelo 2. Não envolva o endereço em `{{ }}`.

Para preservar as quebras de linha: `<div style="white-space: pre-wrap">{{message}}</div>`.

Limites: 5 envios por hora por visitante e 20 por dia no total.

## Cota

No plano gratuito são 200 envios por mês e 2 modelos ([preços](https://www.emailjs.com/pricing/)). Cada destinatário conta como um envio.
