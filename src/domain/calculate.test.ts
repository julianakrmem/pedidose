import { describe, expect, it } from 'vitest';
import { DRUGS } from '../data/drugs';
import { allowedPresentations, calculate, syringeFor } from './calculate';
import type { AlertCode, CalcResult } from './types';

const codes = (r: CalcResult): AlertCode[] => r.alerts.map((a) => a.code);

describe('validação de entrada', () => {
  it.each([0, -3, Number.NaN, 200])('bloqueia peso inválido (%s)', (weightKg) => {
    const r = calculate({ drugId: 'paracetamol', weightKg });
    expect(r.blocked).toBe(true);
    expect(r.administration).toBeNull();
    expect(codes(r)).toContain('invalid-weight');
  });

  it('bloqueia idade inválida', () => {
    const r = calculate({ drugId: 'paracetamol', weightKg: 10, ageMonths: 300 });
    expect(r.blocked).toBe(true);
    expect(codes(r)).toContain('invalid-age');
  });

  it('lança erro para fármaco inexistente', () => {
    expect(() => calculate({ drugId: 'xyz', weightKg: 10 })).toThrow();
  });
});

describe('paracetamol', () => {
  it('10 kg, gotas 200 mg/mL → 11 gotas de 6/6h', () => {
    const r = calculate({ drugId: 'paracetamol', weightKg: 10, ageMonths: 12, presentationId: 'gotas-200' });
    expect(r.blocked).toBe(false);
    expect(r.doseMg).toBe(150);
    expect(r.administration).toMatchObject({ amount: 11, unit: 'gotas' });
    expect(r.deliveredDoseMg).toBeCloseTo(146.67, 1);
    expect(r.scheduleText).toBe('De 6/6h');
    expect(r.dosesPerDay).toBe(4);
  });

  it('70 kg bate no teto de 1 g por tomada', () => {
    const r = calculate({ drugId: 'paracetamol', weightKg: 70, ageMonths: 192, presentationId: 'gotas-200' });
    expect(r.doseMg).toBe(1000);
    expect(codes(r)).toContain('dose-capped');
    expect(r.administration?.amount).toBe(75);
    expect(r.dailyDoseMg).toBeLessThanOrEqual(4000);
  });

  it('bloqueia comprimido para criança de 8 anos', () => {
    const r = calculate({ drugId: 'paracetamol', weightKg: 25, ageMonths: 96, presentationId: 'comp-500' });
    expect(r.blocked).toBe(true);
    expect(codes(r)).toContain('presentation-age');
  });

  it('alerta, sem bloquear, lactente < 3 meses', () => {
    const r = calculate({ drugId: 'paracetamol', weightKg: 4, ageMonths: 1 });
    expect(r.blocked).toBe(false);
    expect(codes(r)).toContain('age-caution');
  });
});

describe('dipirona', () => {
  it('bloqueia criança de 4 kg (peso mínimo 5 kg)', () => {
    const r = calculate({ drugId: 'dipirona', weightKg: 4, ageMonths: 4 });
    expect(r.blocked).toBe(true);
    expect(codes(r)).toContain('weight-below-min');
  });

  it('bloqueia menor de 3 meses', () => {
    const r = calculate({ drugId: 'dipirona', weightKg: 6, ageMonths: 2 });
    expect(r.blocked).toBe(true);
    expect(codes(r)).toContain('age-contraindication');
  });

  it('45 kg na dose padrão de 15 mg/kg → 675 mg (27 gotas)', () => {
    const r = calculate({ drugId: 'dipirona', weightKg: 45, ageMonths: 144 });
    expect(r.doseMg).toBe(675);
    expect(r.administration).toMatchObject({ amount: 27, unit: 'gotas' });
  });

  it('10 kg na dose padrão de 15 mg/kg → 150 mg (6 gotas), dentro da tabela da bula', () => {
    const r = calculate({ drugId: 'dipirona', weightKg: 10, ageMonths: 24 });
    expect(r.doseMg).toBe(150);
    expect(r.administration).toMatchObject({ amount: 6, unit: 'gotas' });
  });

  it('45 kg a 25 mg/kg bate no teto diário de 80 mg/kg/dia: 900 mg por tomada', () => {
    const r = calculate({ drugId: 'dipirona', weightKg: 45, ageMonths: 144, mgPerKg: 25 });
    expect(r.doseMg).toBe(900);
    expect(r.administration?.amount).toBe(36);
    expect(r.dailyDoseMg).toBe(3600);
    expect(codes(r)).toContain('daily-per-kg-capped');
  });

  it('60 kg a 25 mg/kg é limitado a 1 g por tomada (40 gotas)', () => {
    const r = calculate({ drugId: 'dipirona', weightKg: 60, ageMonths: 180, mgPerKg: 25 });
    expect(r.doseMg).toBe(1000);
    expect(r.administration?.amount).toBe(40);
    expect(codes(r)).toContain('dose-capped');
  });
});

describe('ibuprofeno', () => {
  it('bloqueia menor de 6 meses', () => {
    const r = calculate({ drugId: 'ibuprofeno', weightKg: 7, ageMonths: 5 });
    expect(r.blocked).toBe(true);
    expect(codes(r)).toContain('age-contraindication');
  });

  it('avisa quando a idade não foi informada', () => {
    const r = calculate({ drugId: 'ibuprofeno', weightKg: 12 });
    expect(r.blocked).toBe(false);
    expect(codes(r)).toContain('age-unknown');
  });

  it('45 kg é limitado ao teto da bula: 200 mg por tomada (20 gotas de 100 mg/mL)', () => {
    const r = calculate({ drugId: 'ibuprofeno', weightKg: 45, ageMonths: 144, presentationId: 'gotas-100' });
    expect(r.doseMg).toBe(200);
    expect(r.administration?.amount).toBe(20);
    expect(r.dailyDoseMg).toBe(600);
    expect(codes(r)).toContain('dose-capped');
  });

  it('20 kg a 10 mg/kg → 200 mg, exatamente no teto por tomada', () => {
    const r = calculate({ drugId: 'ibuprofeno', weightKg: 20, ageMonths: 72, presentationId: 'gotas-50' });
    expect(r.doseMg).toBe(200);
    expect(r.administration?.amount).toBe(40);
  });
});

describe('antibióticos (dose por dia)', () => {
  it('amoxicilina padrão 45 kg: 750 mg/tomada limitado a 500 mg → 10 mL', () => {
    const r = calculate({ drugId: 'amoxicilina', weightKg: 45, ageMonths: 144, presentationId: 'susp-50' });
    expect(r.doseMg).toBe(500);
    expect(r.administration).toMatchObject({ amount: 10, unit: 'mL' });
    expect(r.dailyDoseMg).toBe(1500);
  });

  it('amoxicilina alta dose 15 kg, 500 mg/5 mL → 6,8 mL de 12/12h', () => {
    const r = calculate({
      drugId: 'amoxicilina',
      weightKg: 15,
      ageMonths: 36,
      regimenId: 'alta',
      presentationId: 'susp-100',
    });
    expect(r.doseMg).toBe(675);
    expect(r.administration?.amount).toBe(6.8);
    expect(r.scheduleText).toBe('De 12/12h');
  });

  it('amoxicilina + clavulanato bloqueia menor de 3 meses', () => {
    const r = calculate({ drugId: 'amoxi-clav', weightKg: 5, ageMonths: 2 });
    expect(r.blocked).toBe(true);
  });

  it('troca para a apresentação ES quando o esquema é alta dose', () => {
    const r = calculate({
      drugId: 'amoxi-clav',
      weightKg: 12,
      ageMonths: 24,
      regimenId: 'alta',
      presentationId: 'bd-400',
    });
    expect(r.presentation.id).toBe('es-600');
    expect(codes(r)).toContain('presentation-not-in-regimen');
  });

  it('azitromicina 60 kg respeita teto de 500 mg/dia', () => {
    const r = calculate({ drugId: 'azitromicina', weightKg: 60, ageMonths: 168, presentationId: 'susp-40' });
    expect(r.doseMg).toBe(500);
    expect(r.administration?.amount).toBe(12.5);
    expect(r.scheduleText).toBe('1 vez ao dia');
    expect(codes(r)).toContain('daily-capped');
  });
});

describe('corticoides', () => {
  it('prednisolona 12 kg a 1 mg/kg → 4 mL de 3 mg/mL', () => {
    const r = calculate({ drugId: 'prednisolona', weightKg: 12, ageMonths: 30 });
    expect(r.administration).toMatchObject({ amount: 4, unit: 'mL' });
  });

  it('prednisolona 50 kg a 2 mg/kg é limitada a 40 mg/dia', () => {
    const r = calculate({ drugId: 'prednisolona', weightKg: 50, ageMonths: 156, mgPerKg: 2 });
    expect(r.doseMg).toBe(40);
    expect(r.deliveredDoseMg).toBeLessThanOrEqual(40);
  });

  it('dexametasona em elixir gera alerta de volume alto', () => {
    const r = calculate({ drugId: 'dexametasona', weightKg: 15, ageMonths: 30, presentationId: 'elixir-01' });
    expect(r.doseMg).toBe(9);
    expect(codes(r)).toContain('volume-high');
    expect(r.scheduleText).toBe('Dose única');
  });

  it('dexametasona injetável VO 15 kg → 2,3 mL', () => {
    const r = calculate({ drugId: 'dexametasona', weightKg: 15, ageMonths: 30, presentationId: 'inj-4' });
    expect(r.administration?.amount).toBe(2.3);
  });
});

describe('formas unitárias e doses mínimas', () => {
  it('ondansetrona orodispersível 4 mg é inadequada para 10 kg', () => {
    const r = calculate({ drugId: 'ondansetrona', weightKg: 10, ageMonths: 12, presentationId: 'odt-4' });
    expect(r.blocked).toBe(true);
    expect(codes(r)).toContain('presentation-unsuitable');
  });

  it('salbutamol nebulização 10 kg sobe para a dose mínima de 2,5 mg (10 gotas)', () => {
    const r = calculate({ drugId: 'salbutamol', weightKg: 10, regimenId: 'nebulizacao' });
    expect(r.doseMg).toBe(2.5);
    expect(r.administration).toMatchObject({ amount: 10, unit: 'gotas' });
    expect(codes(r)).toContain('dose-raised-to-min');
  });

  it('salbutamol spray: 6 kg → 3 jatos; 30 kg → teto de 10 jatos', () => {
    expect(calculate({ drugId: 'salbutamol', weightKg: 6 }).administration?.amount).toBe(3);
    const big = calculate({ drugId: 'salbutamol', weightKg: 30 });
    expect(big.administration).toMatchObject({ amount: 10, unit: 'jatos' });
  });
});

describe('travas de peso e idade', () => {
  it('180 kg é bloqueado e sugere 18 kg', () => {
    const r = calculate({ drugId: 'paracetamol', weightKg: 180 });
    expect(r.blocked).toBe(true);
    expect(r.alerts[0].message).toContain('18 kg');
  });

  it('peso acima de 100 kg sem idade pede confirmação', () => {
    const r = calculate({ drugId: 'paracetamol', weightKg: 120 });
    expect(r.blocked).toBe(false);
    expect(codes(r)).toContain('weight-unusual');
  });

  it('peso incompatível com a idade sugere o erro de vírgula', () => {
    const r = calculate({ drugId: 'paracetamol', weightKg: 140, ageMonths: 48 });
    expect(codes(r)).toContain('weight-age-mismatch');
    expect(r.alerts.find((a) => a.code === 'weight-age-mismatch')!.message).toContain('14 kg');
  });

  it('peso plausível para a idade não gera alerta', () => {
    const r = calculate({ drugId: 'paracetamol', weightKg: 16, ageMonths: 48 });
    expect(codes(r)).not.toContain('weight-age-mismatch');
  });

  it('bloqueia neonato (< 28 dias)', () => {
    const r = calculate({ drugId: 'paracetamol', weightKg: 3.4, ageMonths: 0.5 });
    expect(r.blocked).toBe(true);
    expect(codes(r)).toContain('neonate');
  });

  it('peso < 3 kg sem idade alerta para possível neonato', () => {
    const r = calculate({ drugId: 'paracetamol', weightKg: 2.5 });
    expect(codes(r)).toContain('weight-unusual');
  });
});

describe('seringa e arredondamento prático', () => {
  it.each([
    [0.4, 'seringa de 1 mL'],
    [2.3, 'seringa de 3 mL'],
    [4.0, 'seringa de 5 mL'],
    [6.8, 'seringa de 10 mL'],
    [12.5, 'seringa de 20 mL ou copo dosador'],
  ])('%s mL → %s', (ml, device) => {
    expect(syringeFor(ml)).toBe(device);
  });

  it('volume menor que 1 mL usa passo de 0,05 mL', () => {
    const r = calculate({ drugId: 'ondansetrona', weightKg: 9, ageMonths: 10, presentationId: 'inj-2' });
    expect(r.administration?.amount).toBe(0.7); // 1,35 mg / 2 mg/mL = 0,675 → 0,70
    expect(r.administration?.device).toBe('seringa de 1 mL');
  });

  it('volume entre 3 e 10 mL arredonda para 0,2 mL', () => {
    const r = calculate({ drugId: 'amoxicilina', weightKg: 13, ageMonths: 30, presentationId: 'susp-50' });
    // 50 mg/kg/dia ÷ 3 = 216,7 mg → 4,33 mL → 4,4 mL
    expect(r.administration?.amount).toBe(4.4);
    expect(r.administration?.device).toBe('seringa de 5 mL');
  });

  it('gotas são sempre número inteiro', () => {
    for (const w of [5.3, 7.7, 11.1, 19.9]) {
      const r = calculate({ drugId: 'dipirona', weightKg: w, ageMonths: 24 });
      expect(Number.isInteger(r.administration!.amount)).toBe(true);
    }
  });
});

describe('faixa de mg/kg', () => {
  it('limita mg/kg escolhido fora da faixa', () => {
    const r = calculate({ drugId: 'paracetamol', weightKg: 10, ageMonths: 12, mgPerKg: 30 });
    expect(r.mgPerKgUsed).toBe(15);
    expect(codes(r)).toContain('mgkg-out-of-range');
  });
});

describe('integridade da base de dados', () => {
  it.each(DRUGS.map((d) => [d.id, d] as const))('%s tem dados consistentes', (_id, drug) => {
    expect(drug.references.length).toBeGreaterThan(0);
    for (const reg of drug.regimens) {
      const [min, max] = reg.mgPerKgRange;
      expect(min).toBeLessThanOrEqual(max);
      expect(reg.mgPerKg).toBeGreaterThanOrEqual(min);
      expect(reg.mgPerKg).toBeLessThanOrEqual(max);
      expect(allowedPresentations(drug, reg).length).toBeGreaterThan(0);
      for (const id of reg.presentationIds ?? []) {
        expect(drug.presentations.some((p) => p.id === id)).toBe(true);
      }
    }
    for (const p of drug.presentations) {
      if (['gotas', 'nebulizacao'].includes(p.form)) expect(p.dropsPerMl).toBeGreaterThan(0);
      if (['gotas', 'nebulizacao', 'solucao', 'injetavel'].includes(p.form)) expect(p.mgPerMl).toBeGreaterThan(0);
      if (['comprimido', 'capsula', 'spray'].includes(p.form)) expect(p.mgPerUnit).toBeGreaterThan(0);
    }
  });
});

describe('invariante de segurança: nenhuma combinação ultrapassa os tetos', () => {
  const weights = [0.5, 1, 2.5, 4, 7, 10, 13.5, 20, 33, 45, 60, 80, 120, 150];
  for (const drug of DRUGS) {
    for (const reg of drug.regimens) {
      for (const pres of allowedPresentations(drug, reg)) {
        it(`${drug.id} / ${reg.id} / ${pres.id}`, () => {
          for (const w of weights) {
            for (const mgPerKg of reg.mgPerKgRange) {
              const r = calculate({
                drugId: drug.id,
                regimenId: reg.id,
                presentationId: pres.id,
                weightKg: w,
                ageMonths: 216,
                mgPerKg,
              });
              if (reg.maxDoseMg !== undefined) expect(r.deliveredDoseMg).toBeLessThanOrEqual(reg.maxDoseMg + 1e-6);
              if (r.dailyDoseMg !== null) {
                if (reg.maxDailyMg !== undefined) expect(r.dailyDoseMg).toBeLessThanOrEqual(reg.maxDailyMg + 1e-6);
                if (reg.maxDailyMgPerKg !== undefined) {
                  expect(r.dailyDoseMg).toBeLessThanOrEqual(reg.maxDailyMgPerKg * w + 1e-6);
                }
              }
            }
          }
        });
      }
    }
  }
});


describe('base científica', () => {
  it('todo esquema tem a base científica da dose, exibida no resultado', () => {
    for (const drug of DRUGS) {
      for (const regimen of drug.regimens) {
        expect(regimen.evidence.length, `${drug.id}/${regimen.id}`).toBeGreaterThan(40);
      }
      expect(drug.references.length, drug.id).toBeGreaterThan(0);
    }
  });
});
