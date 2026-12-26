import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearHistory,
  loadFavorites,
  loadHistory,
  normalize,
  pushHistory,
  saveFavorites,
  type HistoryEntry,
} from './preferences';

// localStorage mínimo em memória, para testar sem navegador.
class MemoryStorage {
  private data = new Map<string, string>();
  getItem(key: string) {
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.data.set(key, value);
  }
  removeItem(key: string) {
    this.data.delete(key);
  }
}

beforeEach(() => {
  Object.defineProperty(globalThis, 'localStorage', {
    value: new MemoryStorage(),
    configurable: true,
  });
});

const entry = (summary: string, at = 1): HistoryEntry => ({
  at,
  weightRaw: '14',
  ageRaw: '4',
  ageUnit: 'anos',
  drugId: 'dipirona',
  regimenId: 'padrao',
  presentationId: 'gotas-500',
  summary,
});

describe('normalize', () => {
  it('remove acentos e baixa a caixa para a busca', () => {
    expect(normalize('  Amoxicilina + Clavulanato ')).toBe('amoxicilina + clavulanato');
    expect(normalize('Antibiótico — betalactâmico')).toBe('antibiotico — betalactamico');
  });
});

describe('favoritos', () => {
  it('salva e lê de volta', () => {
    saveFavorites(['dipirona', 'salbutamol']);
    expect(loadFavorites()).toEqual(['dipirona', 'salbutamol']);
  });

  it('devolve lista vazia quando não há nada salvo ou o conteúdo é inválido', () => {
    expect(loadFavorites()).toEqual([]);
    localStorage.setItem('pedidose:favoritos', '{"quebrado":true}');
    expect(loadFavorites()).toEqual([]);
  });
});

describe('histórico', () => {
  it('guarda o cálculo mais recente primeiro', () => {
    pushHistory(entry('Dipirona · 14 gotas', 1));
    const next = pushHistory(entry('Paracetamol · 5 mL', 2));
    expect(next.map((e) => e.summary)).toEqual(['Paracetamol · 5 mL', 'Dipirona · 14 gotas']);
    expect(loadHistory()).toHaveLength(2);
  });

  it('não duplica o mesmo cálculo seguido', () => {
    pushHistory(entry('Dipirona · 14 gotas', 1));
    const next = pushHistory(entry('Dipirona · 14 gotas', 2));
    expect(next).toHaveLength(1);
    expect(next[0].at).toBe(2);
  });

  it('mantém no máximo 8 cálculos', () => {
    for (let i = 0; i < 12; i++) pushHistory(entry(`Cálculo ${i}`, i));
    const history = loadHistory();
    expect(history).toHaveLength(8);
    expect(history[0].summary).toBe('Cálculo 11');
  });

  it('apaga o histórico', () => {
    pushHistory(entry('Dipirona · 14 gotas'));
    clearHistory();
    expect(loadHistory()).toEqual([]);
  });
});
