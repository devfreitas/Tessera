// Ícones próprios dos dados (d4–d20): contorno + facetas, desenhados em 24×24.
// Usam currentColor/--acc via CSS (fill e stroke vêm da folha de estilo), então herdam a cor de cada tema.
const D: Record<number, { o: string; i: string }> = {
  4: { o: '12,2.5 22,20 2,20', i: 'M12 14.5V2.5M12 14.5L22 20M12 14.5L2 20' },
  6: { o: '12,2 21,7 21,17 12,22 3,17 3,7', i: 'M12 12v10M12 12L3 7M12 12l9-5' },
  8: { o: '12,2 21,12 12,22 3,12', i: 'M3 12h18M12 2L8 12l4 10M12 2l4 10-4 10' },
  10: { o: '12,2 21,9.5 12,22 3,9.5', i: 'M3 9.5L12 13l9-3.5M12 13v9M12 2L8 9.5 12 13l4-3.5z' },
  12: {
    o: '12,2 21.5,8.9 17.9,20.1 6.1,20.1 2.5,8.9',
    i: 'M12 2v6M21.5 8.9l-4.7 2.6M17.9 20.1L15 17M6.1 20.1L9 17M2.5 8.9l4.7 2.6M12 8l4.8 3.5L15 17H9l-1.8-5.5z',
  },
  20: {
    o: '12,2 21,7 21,17 12,22 3,17 3,7',
    i: 'M12 2v4.5M3 7l9-.5 9 .5M12 6.5l6 10H6zM3 17l3-.5M21 17l-3-.5M12 22L6 16.5M12 22l6-5.5',
  },
};
export const dieIcon = (n: number): string => {
  const d = D[n] ?? D[20];
  return `<svg viewBox="0 0 24 24" aria-hidden="true"><polygon points="${d.o}"/><path d="${d.i}"/></svg>`;
};
