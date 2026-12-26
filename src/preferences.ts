/**
 * Preferências locais do aparelho: medicamentos favoritos e histórico de
 * cálculos recentes. Tudo fica no localStorage do navegador — nada sai do
 * aparelho e nenhum dado identifica paciente (só peso, idade e escolhas).
 */

const FAVORITES_KEY = 'pedidose:favoritos';
const HISTORY_KEY = 'pedidose:historico';
const HISTORY_LIMIT = 8;

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Armazenamento cheio ou bloqueado: a preferência só não fica salva.
  }
}

/** Remove acentos e baixa a caixa, para a busca casar "dipirona" com "Dipirona". */
export function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}

export function loadFavorites(): string[] {
  const ids = readJson<unknown>(FAVORITES_KEY, []);
  return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string') : [];
}

export function saveFavorites(ids: string[]) {
  writeJson(FAVORITES_KEY, ids);
}

export interface HistoryEntry {
  /** Momento do cálculo (ms desde a época), só para ordenar e exibir a hora. */
  at: number;
  weightRaw: string;
  ageRaw: string;
  ageUnit: 'meses' | 'anos';
  drugId: string;
  regimenId: string;
  presentationId: string;
  mgPerKg?: number;
  /** Resumo legível do resultado, ex.: "Dipirona (metamizol) · 5 mL · de 6/6h". */
  summary: string;
}

export function loadHistory(): HistoryEntry[] {
  const entries = readJson<unknown>(HISTORY_KEY, []);
  if (!Array.isArray(entries)) return [];
  return entries.filter(
    (e): e is HistoryEntry =>
      typeof e === 'object' &&
      e !== null &&
      typeof (e as HistoryEntry).drugId === 'string' &&
      typeof (e as HistoryEntry).summary === 'string',
  );
}

/**
 * Acrescenta um cálculo ao histórico, sem duplicar o mesmo cálculo seguido
 * (o usuário ajustando o slider geraria dezenas de entradas iguais).
 */
export function pushHistory(entry: HistoryEntry): HistoryEntry[] {
  const current = loadHistory();
  const sameAsLast =
    current.length > 0 &&
    current[0].summary === entry.summary &&
    current[0].weightRaw === entry.weightRaw &&
    current[0].ageRaw === entry.ageRaw;
  const next = (sameAsLast ? [entry, ...current.slice(1)] : [entry, ...current]).slice(0, HISTORY_LIMIT);
  writeJson(HISTORY_KEY, next);
  return next;
}

export function clearHistory() {
  try {
    localStorage.removeItem(HISTORY_KEY);
  } catch {
    // Sem armazenamento disponível, não há o que apagar.
  }
}
