# E-mails de feedback (EmailJS)

O envio é opcional e sai sempre do servidor. Sem as variáveis, nada é enviado.

## Painel do EmailJS

1. **Account > Security**: ative **Allow EmailJS API for non-browser applications**. Sem isso a API responde 403.
2. Na mesma tela, use a **Private Key** (recomendado).
3. Crie os dois modelos (Email Templates) com as variáveis abaixo.

## Variáveis de ambiente

| Variável | Uso |
| --- | --- |
| `EMAILJS_PUBLIC_KEY` | chave pública da conta |
| `EMAILJS_PRIVATE_KEY` | chave privada (nunca use o prefixo `VITE_`) |
| `EMAILJS_SERVICE_ID_1`, `EMAILJS_TEMPLATE_ID_1` | pedido de feedback ao finalizar a sessão |
| `EMAILJS_SERVICE_ID_2`, `EMAILJS_TEMPLATE_ID_2` | formulário da página Contribuir |
| `APP_URL` | endereço público, usado no link do e-mail (no Render, `RENDER_EXTERNAL_URL` serve de reserva) |

Os nomes com `VITE_` na frente (e sem o `_` antes do número) também são aceitos. Se os dois modelos usam o mesmo serviço, o ID pode ficar numa única variável `EMAILJS_SERVICE_ID`.

No Render, cadastre as variáveis em **Environment**: o arquivo `.env` não é enviado no deploy.

## Modelo 1: fim de partida

Campo **To Email**: `{{to_email}}`.

| Variável | Conteúdo |
| --- | --- |
| `{{to_name}}` / `{{name}}` | apelido ou nome de quem recebe |
| `{{campaign_name}}` / `{{title}}` | nome da campanha |
| `{{role}}` | Mestre ou Jogador |
| `{{session_date}}` / `{{time}}` | data da sessão |
| `{{session_duration}}` | duração, por exemplo `2 h 15 min` |
| `{{feedback_url}}` | link para o formulário |

Regras de envio:

- somente quando o Mestre clica em **Finalizar Sessão** (se a mesa fecha sozinha, não há e-mail);
- sessões com menos de 1 minuto são ignoradas;
- recebem os membros que passaram pela sessão;
- no máximo um e-mail por pessoa a cada 6 horas (o controle fica na memória e zera quando o servidor reinicia).

## Modelo 2: formulário do site

Campo **To Email**: o seu endereço, fixo. Em **Reply To**: `{{reply_to}}`.

| Variável | Conteúdo |
| --- | --- |
| `{{from_name}}` / `{{name}}` | nome informado, ou "Visitante" |
| `{{from_email}}` / `{{email}}` / `{{reply_to}}` | e-mail informado (pode vir vazio) |
| `{{message}}` | o texto escrito |
| `{{time}}` | data e hora do envio |

Para preservar as quebras de linha: `<div style="white-space: pre-wrap">{{message}}</div>`.

Limites: 5 envios por hora por visitante e 20 por dia no total.

## Cota

No plano gratuito são 200 envios por mês e 2 modelos ([preços](https://www.emailjs.com/pricing/)). Cada destinatário conta como um envio.
