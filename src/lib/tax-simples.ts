// Estimativa de DAS (Simples Nacional, Anexos III e V), INSS e IRRF do pró-labore.
// É uma ESTIMATIVA para conversar com o contador, não apuração fiscal. Tudo em centavos.
// Tabelas com data de vigência: para atualizar uma regra, troque os números aqui (e o texto em TAX_REFERENCIAS).

export type AnexoSimples = "III" | "V";
export type AnexoEscolha = "auto" | AnexoSimples;
type Faixa = { ate: number; aliq: number; deduz: number }; // ate e deduz em centavos; aliq em fração

const R = (reais: number) => Math.round(reais * 100);

/** LC 123/2006, Anexos III e V (alíquota nominal e parcela a deduzir por faixa da receita bruta dos 12 meses). */
export const ANEXOS: Record<AnexoSimples, Faixa[]> = {
  III: [
    { ate: R(180_000), aliq: 0.06, deduz: R(0) },
    { ate: R(360_000), aliq: 0.112, deduz: R(9_360) },
    { ate: R(720_000), aliq: 0.135, deduz: R(17_640) },
    { ate: R(1_800_000), aliq: 0.16, deduz: R(35_640) },
    { ate: R(3_600_000), aliq: 0.21, deduz: R(125_640) },
    { ate: R(4_800_000), aliq: 0.33, deduz: R(648_000) },
  ],
  V: [
    { ate: R(180_000), aliq: 0.155, deduz: R(0) },
    { ate: R(360_000), aliq: 0.18, deduz: R(4_500) },
    { ate: R(720_000), aliq: 0.195, deduz: R(9_900) },
    { ate: R(1_800_000), aliq: 0.205, deduz: R(17_100) },
    { ate: R(3_600_000), aliq: 0.23, deduz: R(62_100) },
    { ate: R(4_800_000), aliq: 0.305, deduz: R(540_000) },
  ],
};
export const LIMITE_SIMPLES = R(4_800_000);
export const SUBLIMITE_ISS = R(3_600_000);
export const FATOR_R_MINIMO = 0.28;

/** Parâmetros de 2026 (INSS do contribuinte individual e IRRF mensal com o redutor da Lei 15.270/2025). */
export const PARAMS_2026 = {
  salarioMinimo: R(1_621),
  tetoInss: R(8_475.55),
  aliqInss: 0.11,
  descontoSimplificado: R(607.2),
  irrfTabela: [
    { ate: R(2_428.8), aliq: 0, deduz: 0 },
    { ate: R(2_826.65), aliq: 0.075, deduz: R(182.16) },
    { ate: R(3_751.05), aliq: 0.15, deduz: R(394.16) },
    { ate: R(4_664.68), aliq: 0.225, deduz: R(675.49) },
    { ate: Infinity, aliq: 0.275, deduz: R(908.73) },
  ] as Faixa[],
  redutorIsencaoAte: R(5_000),
  redutorMaximo: R(312.89),
  redutorFaixaAte: R(7_350),
  redutorA: 978.62, // redutor = A - B x rendimento (em reais), entre 5.000,01 e 7.350,00
  redutorB: 0.133145,
};

export const TAX_REFERENCIAS = [
  "DAS: Lei Complementar 123/2006, Anexos III e V, e Fator R de 28%.",
  "INSS do pró-labore: 11% limitado ao teto do INSS de 2026.",
  "IRRF: tabela progressiva mensal com o redutor da Lei 15.270/2025 (vigente desde 01/2026).",
];

export function faixaDe(rbt12: number, anexo: AnexoSimples): Faixa | null {
  if (rbt12 > LIMITE_SIMPLES) return null;
  return ANEXOS[anexo].find((f) => rbt12 <= f.ate) ?? null;
}

/** Alíquota efetiva = (RBT12 x nominal - parcela a deduzir) / RBT12. Sem histórico (RBT12 = 0), vale a nominal da 1ª faixa. */
export function aliquotaEfetiva(rbt12: number, anexo: AnexoSimples): number | null {
  const f = faixaDe(rbt12, anexo);
  if (!f) return null;
  if (rbt12 <= 0) return ANEXOS[anexo][0].aliq;
  return (rbt12 * f.aliq - f.deduz) / rbt12;
}

/** Fator R = folha dos 12 meses (pró-labore, salários, encargos) / receita dos 12 meses. */
export function fatorR(folha12: number, rbt12: number): number | null {
  return rbt12 > 0 ? folha12 / rbt12 : null;
}
export function anexoPorFatorR(fr: number | null): AnexoSimples {
  return fr !== null && fr >= FATOR_R_MINIMO ? "III" : "V";
}

export function inssProLabore(proLaboreCents: number, p = PARAMS_2026): number {
  if (proLaboreCents <= 0) return 0;
  const base = Math.min(Math.max(proLaboreCents, p.salarioMinimo), p.tetoInss);
  return Math.round(base * p.aliqInss);
}

export function irrfProLabore(proLaboreCents: number, inssCents: number, p = PARAMS_2026) {
  if (proLaboreCents <= 0) return { irrfCents: 0, base: 0, imposto: 0, redutor: 0, usouSimplificado: false };
  const legal = proLaboreCents - inssCents;
  const simplificado = proLaboreCents - p.descontoSimplificado;
  const usouSimplificado = simplificado < legal;
  const base = Math.max(0, Math.min(legal, simplificado));
  const f = p.irrfTabela.find((x) => base <= x.ate)!;
  const imposto = Math.max(0, Math.round(base * f.aliq - f.deduz));
  let redutor = 0;
  if (proLaboreCents <= p.redutorIsencaoAte) redutor = Math.min(imposto, p.redutorMaximo);
  else if (proLaboreCents <= p.redutorFaixaAte) redutor = Math.min(imposto, Math.max(0, Math.round((p.redutorA - p.redutorB * (proLaboreCents / 100)) * 100)));
  return { irrfCents: Math.max(0, imposto - redutor), base, imposto, redutor, usouSimplificado };
}

export type EstimativaInput = {
  receitaMesCents: number; // receita bruta da empresa no mês
  receitaAnterioresCents: number; // soma da receita dos meses anteriores considerados (até 12)
  mesesAnteriores: number; // quantos meses de histórico há (0 a 12)
  proLaboreMesCents: number;
  folha12Cents: number; // folha dos 12 meses anteriores (pró-labore + salários informados)
  anexo: AnexoEscolha;
};

export type Estimativa =
  | { ok: false; motivo: "acima-limite"; rbt12Cents: number }
  | {
      ok: true;
      rbt12Cents: number;
      rbt12Proporcional: boolean;
      fatorR: number | null;
      anexo: AnexoSimples;
      anexoAutomatico: boolean;
      aliquotaEfetiva: number;
      dasCents: number;
      inssCents: number;
      irrf: ReturnType<typeof irrfProLabore>;
      totalCents: number;
      acimaSublimite: boolean;
    };

export function estimarImpostos(i: EstimativaInput, p = PARAMS_2026): Estimativa {
  // RBT12: receita dos 12 meses anteriores; com menos de 12 meses de atividade, média x 12; no 1º mês, receita do mês x 12.
  // A folha do Fator R segue a mesma proporção da receita.
  let rbt12: number;
  let folha12 = i.folha12Cents;
  let proporcional = false;
  if (i.mesesAnteriores >= 12) rbt12 = i.receitaAnterioresCents;
  else if (i.mesesAnteriores > 0) { rbt12 = Math.round((i.receitaAnterioresCents / i.mesesAnteriores) * 12); folha12 = Math.round((i.folha12Cents / i.mesesAnteriores) * 12); proporcional = true; }
  else { rbt12 = i.receitaMesCents * 12; folha12 = i.proLaboreMesCents * 12; proporcional = true; }
  if (rbt12 > LIMITE_SIMPLES) return { ok: false, motivo: "acima-limite", rbt12Cents: rbt12 };

  const fr = fatorR(folha12, rbt12);
  const anexo = i.anexo === "auto" ? anexoPorFatorR(fr) : i.anexo;
  const aliq = aliquotaEfetiva(rbt12, anexo)!;
  const dasCents = Math.round(Math.max(0, i.receitaMesCents) * aliq);
  const inssCents = inssProLabore(i.proLaboreMesCents, p);
  const irrf = irrfProLabore(i.proLaboreMesCents, inssCents, p);
  return {
    ok: true,
    rbt12Cents: rbt12,
    rbt12Proporcional: proporcional,
    fatorR: fr,
    anexo,
    anexoAutomatico: i.anexo === "auto",
    aliquotaEfetiva: aliq,
    dasCents,
    inssCents,
    irrf,
    totalCents: dasCents + inssCents + irrf.irrfCents,
    acimaSublimite: rbt12 > SUBLIMITE_ISS,
  };
}

/** As tabelas gravadas são as de 2026. Em outros anos a estimativa usa as mesmas e avisa. */
export function vigenciaAviso(mes: string): string | null {
  const ano = Number(mes.slice(0, 4));
  if (ano === 2026) return null;
  if (ano >= 2027) return "As regras de 2027 da reforma tributária (CBS e IBS dentro do DAS) ainda não foram validadas no MPilot. A estimativa usa as tabelas de 2026, então confirme com o seu contador.";
  return "A estimativa usa as tabelas de 2026, não as do ano deste mês.";
}
