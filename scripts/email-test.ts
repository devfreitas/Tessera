/**
 * Testa o e-mail de fim de partida sem precisar jogar:  npm run email:teste -- voce@exemplo.com
 * Mostra quais variáveis foram encontradas (nunca os valores) e a resposta do EmailJS.
 */
import 'dotenv/config';
import { mailConfig, mailEnvNames, sendMail, siteUrl } from '../server/email/mail';

async function main(): Promise<void> {
  const to = process.argv[2];
  if (!to || !to.includes('@')) {
    console.log('Uso: npm run email:teste -- voce@exemplo.com');
    process.exitCode = 1;
    return;
  }
  for (const [kind, label] of [
    ['session', 'Modelo 1 (fim de partida)'],
    ['feedback', 'Modelo 2 (formulário)'],
  ] as const) {
    console.log(label);
    for (const v of mailEnvNames(kind)) console.log(`  ${v.name}: ${v.found ?? 'FALTA'}`);
  }
  console.log(`  PRIVATE_KEY: ${mailConfig('session')?.privateKey ? 'preenchida' : 'vazia'}`);
  if (!mailConfig('session')) {
    console.log('\nPreencha as variáveis que faltam no modelo 1.');
    process.exitCode = 1;
    return;
  }

  const today = new Date().toLocaleDateString('pt-BR');
  const url = siteUrl();
  const result = await sendMail('session', {
    to_email: to,
    email: to,
    user_email: to,
    to_name: 'Teste',
    name: 'Teste',
    user_name: 'Teste',
    campaign_name: 'Campanha de teste',
    title: 'Campanha de teste',
    role: 'Mestre',
    session_date: today,
    time: today,
    session_duration: '2 h 15 min',
    feedback_url: url ? `${url}/contribuir#feedback` : '',
  });
  if (result.ok) console.log(`\nO EmailJS aceitou o envio para ${to}. Confira a caixa de entrada e o spam.`);
  else {
    console.log(`\nFalhou: ${result.error}`);
    process.exitCode = 1;
  }
}

void main();
