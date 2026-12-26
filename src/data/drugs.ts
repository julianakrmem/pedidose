import type { Drug } from '../domain/types';

/**
 * Base de fármacos do MVP.
 *
 * ⚠️ Os parâmetros abaixo foram compilados de referências pediátricas usuais
 * para fins EDUCACIONAIS. Antes de qualquer uso, revise cada valor contra a
 * bula vigente (ANVISA) e o protocolo da sua instituição. Concentrações e
 * gotas/mL variam entre fabricantes.
 *
 * Para alterar uma dose, edite só este arquivo — a camada de cálculo e a
 * interface não precisam mudar. Os testes em src/domain/*.test.ts quebram se
 * uma mudança gerar um resultado inesperado nos cenários de referência.
 *
 * Conferência de 26/12/2026: cada dose, faixa, teto e contraindicação foi
 * conferida contra a bula brasileira vigente e a diretriz citada em
 * `references`, e cada esquema ganhou o campo `evidence`, a base científica
 * exibida junto do resultado. Ajustes dessa conferência: dipirona com faixa
 * de 10 a 25 mg/kg/dose e teto diário de 80 mg/kg/dia; ibuprofeno com teto
 * de 200 mg por tomada e 800 mg/dia abaixo de 12 anos (bula das gotas);
 * prednisolona com teto por idade do GINA; ondansetrona como dose única na
 * gastroenterite, como no ensaio de Freedman et al. (NEJM 2006).
 */
export const DRUGS: Drug[] = [
  {
    id: 'dipirona',
    name: 'Dipirona (metamizol)',
    group: 'Analgésico / antitérmico',
    minAgeMonths: 3,
    minWeightKg: 5,
    regimens: [
      {
        id: 'padrao',
        label: 'Dor / febre',
        prn: 'se dor ou febre',
        basis: 'dose',
        mgPerKg: 15,
        mgPerKgRange: [10, 25],
        intervalHours: 6,
        maxDoseMg: 1000,
        maxDailyMg: 4000,
        maxDailyMgPerKg: 80,
        evidence:
          'Bula das gotas de 500 mg/mL: dose por faixa de peso, 4 tomadas ao dia, contraindicada abaixo de 3 meses ou de 5 kg. A faixa de 10 a 25 mg/kg/dose reproduz a tabela da bula; a SBP recomenda 10 a 15 mg/kg/dose para febre.',
      },
    ],
    presentations: [
      { id: 'gotas-500', label: 'Gotas 500 mg/mL', form: 'gotas', mgPerMl: 500, dropsPerMl: 20 },
      { id: 'sol-50', label: 'Solução oral 50 mg/mL', form: 'solucao', mgPerMl: 50, maxPracticalVolumeMl: 20 },
      {
        id: 'comp-500',
        label: 'Comprimido 500 mg',
        form: 'comprimido',
        mgPerUnit: 500,
        divisibleBy: 1,
        minAgeMonths: 180,
        note: 'Comprimidos: bula indica acima de 15 anos.',
      },
    ],
    ageRules: [
      {
        belowMonths: 3,
        level: 'danger',
        blocks: true,
        message: 'Bula: não usar em menores de 3 meses ou com menos de 5 kg.',
      },
    ],
    warnings: [
      'Risco raro de agranulocitose e hipotensão; questione alergia a pirazolonas.',
      'A regra de 1 gota por kg entrega 25 mg/kg nas gotas de 500 mg/mL: é o teto da faixa, não a dose de rotina.',
    ],
    references: [
      'Bula ANVISA — dipirona gotas 500 mg/mL e solução oral 50 mg/mL (tabela por peso)',
      'Sociedade Brasileira de Pediatria — manejo da febre: 10 a 15 mg/kg/dose',
    ],
  },
  {
    id: 'paracetamol',
    name: 'Paracetamol',
    group: 'Analgésico / antitérmico',
    regimens: [
      {
        id: 'padrao',
        label: 'Dor / febre',
        prn: 'se dor ou febre',
        basis: 'dose',
        mgPerKg: 15,
        mgPerKgRange: [10, 15],
        intervalHours: 6,
        maxDoseMg: 1000,
        maxDailyMg: 4000,
        maxDailyMgPerKg: 75,
        evidence:
          'Bula das gotas de 200 mg/mL e SBP: 10 a 15 mg/kg/dose a cada 4 a 6 horas, no máximo 5 tomadas em 24 horas (50 a 75 mg/kg/dia); abaixo de 12 anos, teto de 35 gotas por dose.',
      },
    ],
    presentations: [
      { id: 'gotas-200', label: 'Gotas 200 mg/mL', form: 'gotas', mgPerMl: 200, dropsPerMl: 15 },
      { id: 'susp-32', label: 'Suspensão 32 mg/mL (160 mg/5 mL)', form: 'solucao', mgPerMl: 32, maxPracticalVolumeMl: 30 },
      {
        id: 'comp-500',
        label: 'Comprimido 500 mg',
        form: 'comprimido',
        mgPerUnit: 500,
        divisibleBy: 1,
        minAgeMonths: 144,
        note: 'Comprimidos: acima de 12 anos.',
      },
    ],
    ageRules: [
      {
        belowMonths: 3,
        level: 'warning',
        message: 'Lactente < 3 meses com febre exige avaliação médica; a posologia neonatal é diferente.',
      },
    ],
    warnings: ['Hepatotoxicidade em superdose: some todas as fontes de paracetamol (associações).'],
    references: [
      'Bula ANVISA — paracetamol gotas 200 mg/mL (1 gota/kg, máximo de 35 gotas por dose abaixo de 12 anos)',
      'Sociedade Brasileira de Pediatria — antitérmicos: 10 a 15 mg/kg/dose, 50 a 75 mg/kg/dia',
    ],
  },
  {
    id: 'ibuprofeno',
    name: 'Ibuprofeno',
    group: 'AINE / antitérmico',
    minAgeMonths: 6,
    regimens: [
      {
        id: 'padrao',
        label: 'Dor / febre',
        prn: 'se dor ou febre',
        basis: 'dose',
        mgPerKg: 10,
        mgPerKgRange: [5, 10],
        intervalHours: 8,
        maxDoseMg: 200,
        maxDailyMg: 800,
        maxDailyMgPerKg: 40,
        evidence:
          'Bula das gotas de 50 e 100 mg/mL: 5 a 10 mg/kg/dose a cada 6 a 8 horas; abaixo de 12 anos, teto de 200 mg por tomada e 800 mg/dia. Contraindicado abaixo de 6 meses.',
      },
    ],
    presentations: [
      { id: 'gotas-50', label: 'Gotas 50 mg/mL', form: 'gotas', mgPerMl: 50, dropsPerMl: 10 },
      { id: 'gotas-100', label: 'Gotas 100 mg/mL', form: 'gotas', mgPerMl: 100, dropsPerMl: 10 },
      { id: 'susp-20', label: 'Suspensão 20 mg/mL (100 mg/5 mL)', form: 'solucao', mgPerMl: 20, maxPracticalVolumeMl: 20 },
      {
        id: 'comp-400',
        label: 'Comprimido 400 mg',
        form: 'comprimido',
        mgPerUnit: 400,
        divisibleBy: 1,
        minAgeMonths: 144,
        note: 'Comprimidos: acima de 12 anos.',
      },
    ],
    ageRules: [
      {
        belowMonths: 6,
        level: 'danger',
        blocks: true,
        message: 'Não recomendado abaixo de 6 meses.',
      },
    ],
    warnings: [
      'Evitar em suspeita de dengue, varicela, desidratação ou doença renal.',
      'Abaixo de 12 anos, a bula das gotas limita a 200 mg por tomada e 800 mg/dia; acima de 12 anos e de 40 kg, vale a posologia de adulto (200 a 400 mg).',
    ],
    references: [
      'Bula ANVISA — ibuprofeno gotas 50 mg/mL e 100 mg/mL (1 mL = 10 gotas)',
      'American Academy of Pediatrics — 5 a 10 mg/kg/dose, máximo de 40 mg/kg/dia',
    ],
  },
  {
    id: 'amoxicilina',
    name: 'Amoxicilina',
    group: 'Antibiótico — betalactâmico',
    regimens: [
      {
        id: 'padrao',
        label: 'Dose padrão (8/8h)',
        basis: 'dia',
        mgPerKg: 50,
        mgPerKgRange: [25, 50],
        intervalHours: 8,
        maxDoseMg: 500,
        maxDailyMg: 1500,
        durationLabel: '7 a 10 dias, conforme o diagnóstico',
        evidence:
          'Dose padrão de 25 a 50 mg/kg/dia dividida de 8/8h, para infecções leves a moderadas por germes sensíveis; a partir de 40 kg, usa-se a dose fixa de adulto.',
      },
      {
        id: 'alta',
        label: 'Alta dose (OMA / pneumonia, 12/12h)',
        basis: 'dia',
        mgPerKg: 90,
        mgPerKgRange: [80, 90],
        intervalHours: 12,
        maxDoseMg: 2000,
        maxDailyMg: 4000,
        durationLabel: 'OMA: 5–10 dias conforme a idade; pneumonia: 5–7 dias',
        evidence:
          'Alta dose de 80 a 90 mg/kg/dia de 12/12h (AAP 2013, otite média aguda; IDSA/PIDS 2011, pneumonia): mantém a concentração acima da CIM do pneumococo com resistência intermediária à penicilina.',
      },
    ],
    presentations: [
      { id: 'susp-50', label: 'Suspensão 250 mg/5 mL', form: 'solucao', mgPerMl: 50, maxPracticalVolumeMl: 20 },
      { id: 'susp-100', label: 'Suspensão 500 mg/5 mL', form: 'solucao', mgPerMl: 100, maxPracticalVolumeMl: 20 },
      { id: 'caps-500', label: 'Cápsula 500 mg', form: 'capsula', mgPerUnit: 500, divisibleBy: 1 },
    ],
    ageRules: [
      {
        belowMonths: 3,
        level: 'warning',
        message: 'Menores de 3 meses: posologia neonatal ajustada pela função renal — consulte o protocolo.',
      },
    ],
    warnings: ['Pergunte sobre alergia a penicilinas.'],
    references: [
      'AAP 2013 — Diagnosis and Management of Acute Otitis Media (80 a 90 mg/kg/dia)',
      'IDSA/PIDS 2011 — Pneumonia adquirida na comunidade em crianças',
      'Bula ANVISA — amoxicilina suspensão 250 mg/5 mL e 500 mg/5 mL',
    ],
  },
  {
    id: 'amoxi-clav',
    name: 'Amoxicilina + Clavulanato',
    group: 'Antibiótico — betalactâmico + inibidor',
    minAgeMonths: 3,
    regimens: [
      {
        id: 'padrao',
        label: 'Padrão BD (12/12h)',
        basis: 'dia',
        mgPerKg: 45,
        mgPerKgRange: [25, 45],
        intervalHours: 12,
        maxDoseMg: 875,
        maxDailyMg: 1750,
        durationLabel: '7 a 10 dias',
        presentationIds: ['bd-400', 'comp-875'],
        note: 'Dose calculada pelo componente amoxicilina.',
        evidence:
          'Bula da suspensão BD 400 + 57 mg/5 mL (7:1): dose baixa de 25 a 45 mg/kg/dia do componente amoxicilina, dividida em duas tomadas; uso acima de 2 meses.',
      },
      {
        id: 'alta',
        label: 'Alta dose ES (12/12h)',
        basis: 'dia',
        mgPerKg: 90,
        mgPerKgRange: [80, 90],
        intervalHours: 12,
        maxDoseMg: 2000,
        maxDailyMg: 4000,
        durationLabel: '10 dias',
        presentationIds: ['es-600'],
        note: 'Formulação ES 14:1 — evita excesso de clavulanato (diarreia).',
        evidence:
          'Formulação ES 600 + 42,9 mg/5 mL (14:1) para a alta dose de 90 mg/kg/dia de amoxicilina com 6,4 mg/kg/dia de clavulanato, por 10 dias, na otite média aguda (AAP 2013).',
      },
    ],
    presentations: [
      { id: 'bd-400', label: 'Suspensão BD 400 + 57 mg/5 mL', form: 'solucao', mgPerMl: 80, maxPracticalVolumeMl: 20 },
      { id: 'es-600', label: 'Suspensão ES 600 + 42,9 mg/5 mL', form: 'solucao', mgPerMl: 120, maxPracticalVolumeMl: 20 },
      {
        id: 'comp-875',
        label: 'Comprimido 875 + 125 mg',
        form: 'comprimido',
        mgPerUnit: 875,
        divisibleBy: 1,
        minWeightKg: 40,
        note: 'Comprimido: a partir de 40 kg.',
      },
    ],
    ageRules: [
      {
        belowMonths: 3,
        level: 'danger',
        blocks: true,
        message: 'Esquema 12/12h não estabelecido abaixo de 3 meses.',
      },
    ],
    warnings: ['Pergunte sobre alergia a penicilinas. Diarreia é efeito adverso frequente.'],
    references: [
      'Bula ANVISA — amoxicilina + clavulanato BD 400 + 57 mg/5 mL e ES 600 + 42,9 mg/5 mL',
      'AAP 2013 — Acute Otitis Media (90 mg/kg/dia de amoxicilina e 6,4 mg/kg/dia de clavulanato)',
    ],
  },
  {
    id: 'azitromicina',
    name: 'Azitromicina',
    group: 'Antibiótico — macrolídeo',
    minAgeMonths: 6,
    regimens: [
      {
        id: '3dias',
        label: 'Esquema de 3 dias',
        basis: 'dia',
        mgPerKg: 10,
        mgPerKgRange: [10, 10],
        intervalHours: 24,
        maxDailyMg: 500,
        durationLabel: '3 dias',
        evidence:
          'Bula da suspensão de 200 mg/5 mL: 10 mg/kg uma vez ao dia por 3 dias (otite média aguda e sinusite bacteriana, a partir de 6 meses), teto de 500 mg/dia.',
      },
      {
        id: 'faringite',
        label: 'Faringoamigdalite (5 dias)',
        basis: 'dia',
        mgPerKg: 12,
        mgPerKgRange: [12, 12],
        intervalHours: 24,
        maxDailyMg: 500,
        durationLabel: '5 dias',
        evidence:
          'Faringoamigdalite estreptocócica, a partir de 2 anos: 12 mg/kg uma vez ao dia por 5 dias, teto de 500 mg/dia; é segunda linha, para quem não pode usar penicilina ou amoxicilina.',
      },
    ],
    presentations: [
      { id: 'susp-40', label: 'Suspensão 200 mg/5 mL', form: 'solucao', mgPerMl: 40, maxPracticalVolumeMl: 15 },
      {
        id: 'comp-500',
        label: 'Comprimido 500 mg',
        form: 'comprimido',
        mgPerUnit: 500,
        divisibleBy: 1,
        minWeightKg: 45,
        note: 'Comprimido: a partir de 45 kg.',
      },
    ],
    ageRules: [
      {
        belowMonths: 6,
        level: 'danger',
        blocks: true,
        message: 'Suspensão: segurança não estabelecida abaixo de 6 meses (exceto indicações específicas, ex.: coqueluche).',
      },
    ],
    warnings: ['Risco de prolongamento do QT; atenção a interações.'],
    references: [
      'Bula ANVISA — azitromicina suspensão 200 mg/5 mL (40 mg/mL)',
      'FDA — azithromycin for oral suspension: dose por indicação e teto de 500 mg/dia',
    ],
  },
  {
    id: 'prednisolona',
    name: 'Prednisolona',
    group: 'Corticoide oral',
    regimens: [
      {
        id: 'asma',
        label: 'Crise asmática / broncoespasmo',
        adminNote: 'Tomar pela manhã.',
        basis: 'dia',
        mgPerKg: 1,
        mgPerKgRange: [1, 2],
        intervalHours: 24,
        maxDailyMg: 40,
        durationLabel: '3 a 5 dias',
        note: 'Teto por idade (GINA): 20 mg/dia abaixo de 2 anos, 30 mg/dia de 2 a 5 anos e 40 mg/dia de 6 a 11 anos; adolescentes, até 50 mg/dia.',
        evidence:
          'GINA e posicionamento SBP/ASBAI: prednisolona de 1 a 2 mg/kg/dia em dose única pela manhã, por 3 a 5 dias, na crise asmática moderada a grave, com teto conforme a idade.',
      },
    ],
    presentations: [
      { id: 'sol-3', label: 'Solução oral 3 mg/mL', form: 'solucao', mgPerMl: 3, maxPracticalVolumeMl: 15 },
      { id: 'sol-1', label: 'Solução oral 1 mg/mL', form: 'solucao', mgPerMl: 1, maxPracticalVolumeMl: 20 },
      { id: 'comp-5', label: 'Comprimido 5 mg', form: 'comprimido', mgPerUnit: 5, divisibleBy: 0.5 },
      { id: 'comp-20', label: 'Comprimido 20 mg', form: 'comprimido', mgPerUnit: 20, divisibleBy: 0.5 },
    ],
    warnings: [
      'Preferir dose única pela manhã; cursos de até 3 a 5 dias não pedem desmame.',
      'Confira o teto da idade: 20 mg/dia abaixo de 2 anos, 30 mg/dia de 2 a 5 anos e 40 mg/dia de 6 a 11 anos.',
    ],
    references: [
      'GINA — Global Strategy for Asthma Management: 1 a 2 mg/kg/dia, teto por idade',
      'SBP/ASBAI — exacerbação asmática na criança: 1 a 2 mg/kg/dia por 3 a 5 dias',
      'Bula ANVISA — prednisolona solução oral 3 mg/mL e 1 mg/mL',
    ],
  },
  {
    id: 'dexametasona',
    name: 'Dexametasona',
    group: 'Corticoide',
    regimens: [
      {
        id: 'crupe',
        label: 'Laringite / crupe (dose única)',
        basis: 'dose',
        mgPerKg: 0.6,
        mgPerKgRange: [0.15, 0.6],
        intervalHours: null,
        scheduleLabel: 'Dose única',
        maxDoseMg: 16,
        note: 'Teto de 16 mg; alguns protocolos limitam a 10 mg.',
        evidence:
          'Revisão Cochrane (Aregbesola et al., 2023, 45 ensaios e 5.888 crianças): dose única de dexametasona de 0,15 a 0,6 mg/kg reduz os sintomas do crupe em 2 horas e as revisitas; 0,15 mg/kg pode ser tão eficaz quanto 0,6 mg/kg no crupe leve.',
      },
    ],
    presentations: [
      { id: 'inj-4', label: 'Injetável 4 mg/mL (VO, IM ou EV)', form: 'injetavel', mgPerMl: 4 },
      { id: 'elixir-01', label: 'Elixir 0,1 mg/mL (0,5 mg/5 mL)', form: 'solucao', mgPerMl: 0.1, maxPracticalVolumeMl: 30 },
      { id: 'comp-4', label: 'Comprimido 4 mg', form: 'comprimido', mgPerUnit: 4, divisibleBy: 1 },
    ],
    references: [
      'Aregbesola et al., Cochrane Database Syst Rev 2023 — Glucocorticoids for croup in children',
      'Bula ANVISA — dexametasona elixir 0,1 mg/mL e injetável 4 mg/mL',
    ],
  },
  {
    id: 'ondansetrona',
    name: 'Ondansetrona',
    group: 'Antiemético',
    minAgeMonths: 6,
    regimens: [
      {
        id: 'gastro',
        label: 'Vômitos (gastroenterite, dose única)',
        basis: 'dose',
        mgPerKg: 0.15,
        mgPerKgRange: [0.1, 0.15],
        intervalHours: null,
        scheduleLabel: 'Dose única, seguida de reidratação oral',
        maxDoseMg: 8,
        maxDailyMg: 8,
        evidence:
          'Freedman et al. (NEJM 2006), ensaio com 215 crianças de 6 meses a 10 anos: dose oral única de ondansetrona reduziu os vômitos (14% contra 35%), a falha da reidratação oral e a necessidade de hidratação venosa. A IDSA recomenda a dose única de 0,15 mg/kg, teto oral de 8 mg.',
      },
    ],
    presentations: [
      { id: 'sol-08', label: 'Solução oral 4 mg/5 mL', form: 'solucao', mgPerMl: 0.8, maxPracticalVolumeMl: 10 },
      { id: 'odt-4', label: 'Comprimido orodispersível 4 mg', form: 'comprimido', mgPerUnit: 4, divisibleBy: 1 },
      { id: 'inj-2', label: 'Injetável 2 mg/mL', form: 'injetavel', mgPerMl: 2 },
    ],
    ageRules: [
      {
        belowMonths: 6,
        level: 'danger',
        blocks: true,
        message: 'Uso na gastroenterite estudado a partir de 6 meses.',
      },
    ],
    warnings: [
      'Risco de prolongamento do QT, maior em cardiopatia e distúrbio eletrolítico.',
      'Não substitui a reidratação oral; pode aumentar a frequência da diarreia.',
      'Evitar em diarreia com sangue ou febre alta, que sugerem infecção invasiva.',
    ],
    references: [
      'Freedman et al., N Engl J Med 2006;354:1698-705 — Oral ondansetron for gastroenteritis',
      'IDSA — diarreia infecciosa: dose oral única de 0,15 mg/kg, teto de 8 mg',
      'Bula ANVISA — ondansetrona solução oral 4 mg/5 mL e comprimido orodispersível 4 mg',
    ],
  },
  {
    id: 'salbutamol',
    name: 'Salbutamol',
    group: 'Broncodilatador β2 de curta ação',
    regimens: [
      {
        id: 'spray',
        label: 'Spray com espaçador (crise)',
        adminNote: 'Usar com espaçador, 1 jato por vez, com 5 a 10 respirações entre os jatos.',
        basis: 'dose',
        mgPerKg: 0.05,
        mgPerKgRange: [0.033, 0.05],
        intervalHours: null,
        scheduleLabel: 'A cada 20 min na 1ª hora (até 3 vezes), depois conforme resposta',
        minDoseMg: 0.2,
        maxDoseMg: 1,
        presentationIds: ['spray-100'],
        note: '≈ 1 jato a cada 2–3 kg; mínimo 2, máximo 10 jatos.',
        evidence:
          'GINA: salbutamol em spray de 100 mcg com espaçador, 2 a 10 jatos a cada 20 minutos na primeira hora, ajustando o número de jatos à gravidade e à resposta; o espaçador é tão eficaz quanto a nebulização.',
      },
      {
        id: 'nebulizacao',
        label: 'Nebulização (crise)',
        adminNote: 'Diluir em 3 a 4 mL de SF 0,9%.',
        basis: 'dose',
        mgPerKg: 0.15,
        mgPerKgRange: [0.1, 0.15],
        intervalHours: null,
        scheduleLabel: 'A cada 20 min na 1ª hora (até 3 vezes), depois conforme resposta',
        minDoseMg: 2.5,
        maxDoseMg: 5,
        presentationIds: ['neb-5'],
        evidence:
          'GINA e protocolos de crise asmática: salbutamol nebulizado de 0,15 mg/kg por dose, mínimo de 2,5 mg e máximo de 5 mg, a cada 20 minutos nas três primeiras doses.',
      },
    ],
    presentations: [
      { id: 'spray-100', label: 'Spray 100 mcg/jato', form: 'spray', mgPerUnit: 0.1, divisibleBy: 1 },
      { id: 'neb-5', label: 'Solução para nebulização 5 mg/mL', form: 'nebulizacao', mgPerMl: 5, dropsPerMl: 20 },
    ],
    warnings: ['Taquicardia, tremor e hipocalemia são esperados em doses repetidas.'],
    references: [
      'GINA — Global Strategy for Asthma Management: spray com espaçador e nebulização na crise',
      'Sociedade Brasileira de Pediatria — crise asmática na criança',
    ],
  },
];

export const getDrug = (id: string): Drug | undefined => DRUGS.find((d) => d.id === id);
