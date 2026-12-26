/**
 * PERGUNTAS FREQUENTES da página inicial (q = pergunta, a = resposta).
 * O index.html tem uma cópia destes textos para o Google (bloco "application/ld+json"):
 * ao mudar aqui, mude lá também. O teste tests/faq.test.ts avisa se ficarem diferentes.
 */
export const FAQ = [
  {
    q: 'Preciso instalar alguma coisa?',
    a: 'Não. O Tessera roda no navegador do computador ou do celular. Para o Mestre montar cenários, uma tela maior é mais confortável.',
  },
  {
    q: 'Os jogadores precisam de conta?',
    a: 'Sim, com nome, e-mail e senha. Depois é só entrar na campanha com o código de convite.',
  },
  {
    q: 'O que os jogadores não conseguem ver?',
    a: 'Peões escondidos ou sob a névoa não são enviados para eles. Já a imagem do cenário é enviada inteira e a névoa só a cobre na tela, então não guarde segredos dentro da própria imagem.',
  },
  {
    q: 'Posso levar minha campanha comigo?',
    a: 'O Mestre exporta cenários, peões, documentos e fichas em um arquivo e o importa para criar uma cópia. A história, os personagens e a galeria ainda não entram nesse arquivo.',
  },
  {
    q: 'Quais são os limites de cada campanha?',
    a: 'Até 10 cenários, 60 peões por cenário e mapas de até 60 por 60 casas.',
  },
  {
    q: 'Funciona com qual sistema de RPG?',
    a: 'Com qualquer um que use grade e dados. As fichas são editáveis e as macros aceitam rolagens como 1d20+5 ou 4d6kl3.',
  },
  {
    q: 'O que significa ser código aberto?',
    a: 'O código está disponível sob licença MIT: você pode ler, modificar e hospedar a sua própria instância.',
  },
];
