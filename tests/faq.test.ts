import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FAQ } from '../src/content/faq';

/** o Google lê o FAQ pelo index.html; o site mostra o de src/content/faq.ts */
describe('perguntas frequentes', () => {
  it('são iguais na página e no index.html', () => {
    const html = readFileSync('index.html', 'utf8');
    const json = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)?.[1] ?? '';
    const data = JSON.parse(json) as { mainEntity: { name: string; acceptedAnswer: { text: string } }[] };
    expect(data.mainEntity.map((e) => ({ q: e.name, a: e.acceptedAnswer.text }))).toEqual(FAQ);
  });
});
