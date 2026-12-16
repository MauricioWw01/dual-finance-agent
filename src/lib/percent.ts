/**
 * Percentual inteiro que nunca promete mais nem menos do que existe de verdade:
 * arredonda para BAIXO (79,5% mostra 79%, 99,6% mostra 99%) e só arredonda para CIMA
 * quando passou do total (100,4% mostra 101%). Assim "80%" ou "100%" só aparecem quando
 * o valor realmente chegou lá, e os avisos batem com o número exibido.
 */
export function pctOf(part: number, whole: number): number {
  if (whole <= 0 || part <= 0) return 0;
  const exact = (part * 100) / whole;
  return part > whole ? Math.ceil(exact) : Math.floor(exact);
}

/** Verdadeiro quando part atingiu pelo menos `percent`% de whole (comparação exata, sem arredondar). */
export function reached(part: number, whole: number, percent: number): boolean {
  return whole > 0 && part * 100 >= whole * percent;
}
