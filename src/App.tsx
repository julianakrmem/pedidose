import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { DRUGS } from './data/drugs';
import { allowedPresentations, calculate, fmt } from './domain/calculate';
import { buildPrescription, formatAmount } from './domain/prescription';
import { THEME_LABEL, useTheme, type ThemeChoice } from './theme';
import type { Alert, CalcResult } from './domain/types';
import {
  clearHistory,
  loadFavorites,
  loadHistory,
  normalize,
  pushHistory,
  saveFavorites,
  type HistoryEntry,
} from './preferences';

const parseNumber = (raw: string) => (raw.trim() === '' ? undefined : Number(raw.replace(',', '.')));

/** Cor de cada classe, para reconhecer o grupo de relance na grade. */
const GROUP_STYLE: Record<string, { chip: string; dot: string }> = {
  'Analgésico / antitérmico': { chip: 'bg-coral-50 text-coral', dot: 'bg-coral' },
  'AINE / antitérmico': { chip: 'bg-coral-50 text-coral', dot: 'bg-coral' },
  'Antibiótico — betalactâmico': { chip: 'bg-sky-50 text-sky', dot: 'bg-sky' },
  'Antibiótico — betalactâmico + inibidor': { chip: 'bg-sky-50 text-sky', dot: 'bg-sky' },
  'Antibiótico — macrolídeo': { chip: 'bg-grape-50 text-grape', dot: 'bg-grape' },
  'Corticoide oral': { chip: 'bg-sun-50 text-sun', dot: 'bg-sun' },
  Corticoide: { chip: 'bg-sun-50 text-sun', dot: 'bg-sun' },
  Antiemético: { chip: 'bg-mint-50 text-mint', dot: 'bg-mint' },
  'Broncodilatador β2 de curta ação': { chip: 'bg-teal-50 text-teal', dot: 'bg-teal' },
};
const groupStyle = (group: string) => GROUP_STYLE[group] ?? { chip: 'bg-teal-50 text-teal', dot: 'bg-teal' };

export default function App() {
  const { choice: theme, cycle: cycleTheme } = useTheme();
  const [weightRaw, setWeightRaw] = useState('');
  const [ageRaw, setAgeRaw] = useState('');
  const [ageUnit, setAgeUnit] = useState<'meses' | 'anos'>('anos');
  const [drugId, setDrugId] = useState(DRUGS[0].id);
  const [regimenId, setRegimenId] = useState(DRUGS[0].regimens[0].id);
  const [presentationId, setPresentationId] = useState(DRUGS[0].presentations[0].id);
  const [mgPerKg, setMgPerKg] = useState<number | undefined>();
  const [search, setSearch] = useState('');
  const [favorites, setFavorites] = useState<string[]>(loadFavorites);
  const [history, setHistory] = useState<HistoryEntry[]>(loadHistory);
  const weightInputRef = useRef<HTMLInputElement>(null);

  const drug = DRUGS.find((d) => d.id === drugId)!;
  const regimen = drug.regimens.find((r) => r.id === regimenId) ?? drug.regimens[0];
  const presentations = allowedPresentations(drug, regimen);

  const visibleDrugs = useMemo(() => {
    const term = normalize(search);
    const matches = term
      ? DRUGS.filter((d) => normalize(`${d.name} ${d.group}`).includes(term))
      : DRUGS;
    // Favoritos primeiro, mantendo a ordem original dentro de cada grupo.
    return [...matches].sort(
      (a, b) => Number(favorites.includes(b.id)) - Number(favorites.includes(a.id)),
    );
  }, [search, favorites]);

  const weightKg = parseNumber(weightRaw);
  const ageValue = parseNumber(ageRaw);
  const ageMonths = ageValue === undefined ? undefined : ageUnit === 'anos' ? ageValue * 12 : ageValue;

  const result = useMemo<CalcResult | null>(() => {
    if (weightKg === undefined) return null;
    return calculate({ weightKg, ageMonths, drugId, regimenId, presentationId, mgPerKg });
  }, [weightKg, ageMonths, drugId, regimenId, presentationId, mgPerKg]);

  function selectDrug(id: string) {
    const d = DRUGS.find((x) => x.id === id)!;
    setDrugId(id);
    setRegimenId(d.regimens[0].id);
    setPresentationId(allowedPresentations(d, d.regimens[0])[0].id);
    setMgPerKg(undefined);
  }

  function selectRegimen(id: string) {
    const r = drug.regimens.find((x) => x.id === id)!;
    setRegimenId(id);
    const allowed = allowedPresentations(drug, r);
    if (!allowed.some((p) => p.id === presentationId)) setPresentationId(allowed[0].id);
    setMgPerKg(undefined);
  }

  function toggleFavorite(id: string) {
    setFavorites((current) => {
      const next = current.includes(id) ? current.filter((f) => f !== id) : [...current, id];
      saveFavorites(next);
      return next;
    });
  }

  /** Zera o paciente e as escolhas, para o próximo cálculo começar limpo. */
  function clearAll() {
    setWeightRaw('');
    setAgeRaw('');
    setSearch('');
    setMgPerKg(undefined);
    selectDrug(DRUGS[0].id);
    weightInputRef.current?.focus();
  }

  function restore(entry: HistoryEntry) {
    const d = DRUGS.find((x) => x.id === entry.drugId);
    if (!d) return;
    setWeightRaw(entry.weightRaw);
    setAgeRaw(entry.ageRaw);
    setAgeUnit(entry.ageUnit);
    setDrugId(d.id);
    const r = d.regimens.find((x) => x.id === entry.regimenId) ?? d.regimens[0];
    setRegimenId(r.id);
    const allowed = allowedPresentations(d, r);
    setPresentationId(
      allowed.some((p) => p.id === entry.presentationId) ? entry.presentationId : allowed[0].id,
    );
    setMgPerKg(entry.mgPerKg);
  }

  // Registra o cálculo no histórico local depois de uma pausa na digitação,
  // para não guardar cada tecla nem cada ajuste do slider.
  useEffect(() => {
    if (!result || result.blocked || !result.administration) return;
    const summary = `${result.drug.name} · ${formatAmount(result.administration)} · ${result.scheduleText}`;
    const timer = setTimeout(() => {
      setHistory(
        pushHistory({
          at: Date.now(),
          weightRaw,
          ageRaw,
          ageUnit,
          drugId,
          regimenId: regimen.id,
          presentationId,
          mgPerKg,
          summary,
        }),
      );
    }, 1500);
    return () => clearTimeout(timer);
  }, [result, weightRaw, ageRaw, ageUnit, drugId, regimen.id, presentationId, mgPerKg]);

  const [minKg, maxKg] = regimen.mgPerKgRange;
  const showSlider = minKg !== maxKg;
  const sliderStep = maxKg - minKg <= 1 ? 0.01 : 1;
  const unitLabel = regimen.basis === 'dose' ? 'mg/kg/dose' : 'mg/kg/dia';

  return (
    <div className="min-h-dvh bg-paper text-ink">
      <header className="sticky top-0 z-10 border-b border-line bg-paper/90 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-3">
          <Logo />
          <div className="leading-tight">
            <h1 className="text-lg font-bold tracking-tight">PediDose</h1>
            <p className="text-xs text-muted">Dose certa para cada criança, pelo peso</p>
          </div>
          <span className="ml-auto hidden shrink-0 whitespace-nowrap rounded-full border border-warn-line bg-warn-bg px-2.5 py-1 text-[11px] font-medium text-warn sm:inline">
            Uso educacional
          </span>
          <button
            type="button"
            onClick={cycleTheme}
            className="ml-auto flex h-10 shrink-0 items-center gap-1.5 rounded-full border border-line bg-surface px-3 text-xs font-medium sm:ml-0"
            aria-label={`Tema: ${THEME_LABEL[theme]}. Toque para trocar.`}
            title="Trocar tema"
          >
            <ThemeIcon choice={theme} />
            <span>{THEME_LABEL[theme]}</span>
          </button>
        </div>
      </header>

      <p className="border-b border-warn-line bg-warn-bg px-4 py-1.5 text-center text-[11px] font-medium text-warn sm:hidden">
        Uso educacional · confira sempre a bula e o protocolo local
      </p>

      <main className="mx-auto grid max-w-5xl gap-6 px-4 py-6 lg:grid-cols-[1fr_minmax(0,26rem)]">
        <div className="space-y-6">
          <Section
            step={1}
            title="Paciente"
            action={
              <button
                type="button"
                onClick={clearAll}
                className="rounded-full border border-line bg-surface px-3 py-1 text-xs font-medium text-muted transition hover:border-teal/50 hover:text-ink"
              >
                Limpar
              </button>
            }
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="label">Peso</span>
                <div className="field">
                  <input
                    ref={weightInputRef}
                    inputMode="decimal"
                    placeholder="0,0"
                    value={weightRaw}
                    onChange={(e) => setWeightRaw(e.target.value)}
                    className="w-full bg-transparent text-2xl font-semibold tabular-nums outline-none placeholder:text-line"
                    aria-label="Peso em quilogramas"
                    autoFocus
                  />
                  <span className="text-sm text-muted">kg</span>
                </div>
              </label>
              <label className="block">
                <span className="label">
                  Idade <span className="font-normal text-muted">(recomendado)</span>
                </span>
                <div className="field">
                  <input
                    inputMode="decimal"
                    placeholder="—"
                    value={ageRaw}
                    onChange={(e) => setAgeRaw(e.target.value)}
                    className="w-full min-w-0 bg-transparent text-2xl font-semibold tabular-nums outline-none placeholder:text-line"
                    aria-label="Idade"
                  />
                  <div className="flex shrink-0 rounded-lg bg-paper p-0.5 text-xs">
                    {(['meses', 'anos'] as const).map((u) => (
                      <button
                        key={u}
                        type="button"
                        onClick={() => setAgeUnit(u)}
                        className={`rounded-md px-2 py-1 ${ageUnit === u ? 'bg-ink text-paper' : 'text-muted'}`}
                      >
                        {u}
                      </button>
                    ))}
                  </div>
                </div>
              </label>
            </div>
          </Section>

          <Section step={2} title="Medicamento">
            <div className="field mb-3">
              <SearchIcon />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar medicamento ou classe…"
                aria-label="Buscar medicamento"
                className="w-full min-w-0 bg-transparent text-base outline-none placeholder:text-muted"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="shrink-0 rounded-full px-2 py-0.5 text-xs font-medium text-muted hover:text-ink"
                  aria-label="Limpar busca"
                >
                  limpar
                </button>
              )}
            </div>

            {visibleDrugs.length === 0 ? (
              <p className="rounded-xl border border-dashed border-line px-4 py-6 text-center text-sm text-muted">
                Nenhum medicamento encontrado para “{search}”.
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {visibleDrugs.map((d) => {
                  const favorite = favorites.includes(d.id);
                  const selected = d.id === drugId;
                  return (
                    <div
                      key={d.id}
                      className={`relative rounded-2xl border-2 transition active:scale-[.98] ${
                        selected
                          ? 'border-teal bg-teal text-on-accent shadow-[0_10px_24px_-12px_rgba(15,118,110,.8)]'
                          : 'border-line bg-paper/50 hover:border-teal/60 hover:bg-surface'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => selectDrug(d.id)}
                        aria-pressed={selected}
                        className="block w-full px-3 py-3 pr-8 text-left"
                      >
                        <span className="flex items-center gap-1.5 text-sm font-bold leading-snug">
                          <span
                            aria-hidden
                            className={`size-2 shrink-0 rounded-full ${selected ? 'bg-on-accent' : groupStyle(d.group).dot}`}
                          />
                          {d.name}
                        </span>
                        <span
                          className={`mt-1.5 inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold leading-tight ${
                            selected ? 'bg-on-accent/20 text-on-accent' : groupStyle(d.group).chip
                          }`}
                        >
                          {d.group}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleFavorite(d.id)}
                        aria-pressed={favorite}
                        aria-label={favorite ? `Desfavoritar ${d.name}` : `Favoritar ${d.name}`}
                        title={favorite ? 'Remover dos favoritos' : 'Favoritar'}
                        className={`absolute right-1 top-1 grid size-7 place-items-center rounded-full text-base leading-none transition ${
                          favorite
                            ? 'text-amber-400'
                            : selected
                              ? 'text-on-accent/60 hover:text-on-accent'
                              : 'text-line hover:text-amber-400'
                        }`}
                      >
                        {favorite ? '★' : '☆'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
            {favorites.length > 0 && !search && (
              <p className="mt-2 text-[11px] text-muted">★ favoritos aparecem primeiro.</p>
            )}
          </Section>

          <Section step={3} title="Esquema e apresentação">
            {drug.regimens.length > 1 && (
              <div className="mb-4 flex flex-wrap gap-2">
                {drug.regimens.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => selectRegimen(r.id)}
                    className={`rounded-full border-2 px-3.5 py-1.5 text-sm font-semibold transition active:scale-[.97] ${
                      r.id === regimen.id ? 'border-teal bg-teal text-on-accent' : 'border-line bg-paper/50 hover:border-teal/60'
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            )}

            <fieldset className="space-y-2">
              <legend className="label">Apresentação</legend>
              {presentations.map((p) => (
                <label
                  key={p.id}
                  className={`flex cursor-pointer items-center gap-3 rounded-2xl border-2 px-3.5 py-3 transition ${
                    p.id === presentationId ? 'border-teal bg-teal-50' : 'border-line bg-paper/50 hover:border-teal/60'
                  }`}
                >
                  <input
                    type="radio"
                    name="presentation"
                    checked={p.id === presentationId}
                    onChange={() => setPresentationId(p.id)}
                    className="accent-teal"
                  />
                  <span className="text-sm font-medium">{p.label}</span>
                  {p.dropsPerMl && <span className="ml-auto text-xs text-muted">{p.dropsPerMl} gotas/mL</span>}
                </label>
              ))}
            </fieldset>

            {showSlider && (
              <div className="mt-4">
                <div className="flex items-baseline justify-between">
                  <span className="label">Dose escolhida</span>
                  <span className="text-sm font-semibold tabular-nums">
                    {fmt(mgPerKg ?? regimen.mgPerKg, 3)} {unitLabel}
                  </span>
                </div>
                <input
                  type="range"
                  min={minKg}
                  max={maxKg}
                  step={sliderStep}
                  value={mgPerKg ?? regimen.mgPerKg}
                  onChange={(e) => setMgPerKg(Number(e.target.value))}
                  className="w-full accent-teal"
                  aria-label="mg por kg"
                />
                <div className="flex justify-between text-xs text-muted tabular-nums">
                  <span>{fmt(minKg, 3)}</span>
                  <span>faixa do esquema</span>
                  <span>{fmt(maxKg, 3)}</span>
                </div>
              </div>
            )}
          </Section>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
          <ResultCard result={result} unitLabel={unitLabel} />
          {history.length > 0 && (
            <section className="surgir rounded-3xl border border-line bg-surface p-4 shadow-[0_10px_30px_-18px_rgba(34,48,60,.45)]">
              <div className="mb-2 flex items-center justify-between">
                <h2 className="text-sm font-semibold">Cálculos recentes</h2>
                <button
                  type="button"
                  onClick={() => {
                    clearHistory();
                    setHistory([]);
                  }}
                  className="rounded-full px-2 py-0.5 text-xs font-medium text-muted hover:text-ink"
                >
                  apagar
                </button>
              </div>
              <ul className="space-y-1.5">
                {history.map((entry) => (
                  <li key={entry.at}>
                    <button
                      type="button"
                      onClick={() => restore(entry)}
                      className="w-full rounded-2xl border-2 border-line bg-paper/50 px-3.5 py-2.5 text-left transition hover:border-teal/60 active:scale-[.99]"
                    >
                      <span className="block text-[13px] font-medium leading-snug">{entry.summary}</span>
                      <span className="block text-[11px] text-muted">
                        {entry.weightRaw} kg
                        {entry.ageRaw && ` · ${entry.ageRaw} ${entry.ageUnit}`} ·{' '}
                        {new Date(entry.at).toLocaleTimeString('pt-BR', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-[11px] leading-relaxed text-muted">
                Guardado só neste aparelho, sem nome de paciente. Toque para retomar o cálculo.
              </p>
            </section>
          )}
        </aside>
      </main>

      <footer className="mx-auto max-w-5xl px-4 pb-10 text-xs leading-relaxed text-muted">
        Ferramenta de estudo e apoio. Não substitui o julgamento clínico. Confira sempre a bula vigente e o
        protocolo da sua instituição antes de prescrever. Gotas/mL e concentrações variam entre fabricantes.
      </footer>
    </div>
  );
}

function Section({
  step,
  title,
  action,
  children,
}: {
  step: number;
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="surgir rounded-3xl border border-line bg-surface p-4 shadow-[0_10px_30px_-18px_rgba(34,48,60,.45)] sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-base font-bold">
          <span className="grid size-6 place-items-center rounded-full bg-teal text-xs font-bold text-on-accent">{step}</span>
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function ResultCard({ result, unitLabel }: { result: CalcResult | null; unitLabel: string }) {
  if (!result) {
    return (
      <div className="surgir rounded-3xl border-2 border-dashed border-line bg-surface/70 p-8 text-center text-sm text-muted">
        <span aria-hidden className="mb-2 block text-3xl">🧒</span>
        Informe o peso da criança para calcular a dose.
      </div>
    );
  }

  const rx = buildPrescription(result);
  const { administration: adm } = result;

  return (
    <div
      aria-live="polite"
      className="surgir overflow-hidden rounded-3xl border-2 border-teal/30 bg-surface shadow-[0_16px_40px_-20px_rgba(15,118,110,.55)]"
    >
      <div aria-hidden className="h-2 bg-[linear-gradient(90deg,var(--color-coral),var(--color-sun),var(--color-mint),var(--color-sky),var(--color-grape))]" />
      <div className="flex items-center justify-between border-b border-dashed border-line px-5 py-3">
        <span className="text-xs font-bold uppercase tracking-wider text-teal">Resultado</span>
        <span
          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${groupStyle(result.drug.group).chip}`}
        >
          {result.drug.name}
        </span>
      </div>

      {result.blocked || !adm ? (
        <div className="px-5 py-6">
          <p className="text-lg font-semibold text-danger">Cálculo bloqueado</p>
          <p className="text-sm text-muted">Veja os alertas abaixo.</p>
        </div>
      ) : (
        <div className="px-5 pt-5 pb-4">
          <p className="text-5xl font-extrabold tracking-tight tabular-nums text-teal">{formatAmount(adm)}</p>
          <p className="mt-1 text-base font-medium text-teal">{result.scheduleText}</p>
          {adm.device && (
            <p className="mt-1 text-xs text-muted">
              Medir com: <span className="font-medium text-ink">{adm.device}</span>
              {adm.unit === 'gotas' && adm.ml !== undefined && <> · ≈ {fmt(adm.ml)} mL</>}
            </p>
          )}

          <dl className="mt-4 grid grid-cols-2 gap-2 text-sm">
            <Stat label="Dose por tomada" value={`${fmt(result.deliveredDoseMg)} mg`} />
            <Stat label="Total diário" value={result.dailyDoseMg !== null ? `${fmt(result.dailyDoseMg)} mg` : '—'} />
            <Stat label="Base de cálculo" value={`${fmt(result.mgPerKgUsed, 3)} ${unitLabel}`} />
            <Stat label="Duração" value={result.regimen.durationLabel ?? '—'} />
          </dl>

          {rx && <PrescriptionBox text={rx.text} header={rx.header} item={rx.item} instruction={rx.instruction} notes={rx.notes} />}
        </div>
      )}

      {result.alerts.length > 0 && (
        <ul className="space-y-1.5 px-5 pb-4">
          {result.alerts.map((a, i) => (
            <AlertItem key={i} alert={a} />
          ))}
        </ul>
      )}

      <div className="border-t border-dashed border-line bg-paper/60 px-5 py-3.5">
        <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Base científica desta dose</p>
        <p className="mt-1.5 rounded-2xl bg-teal-50 px-3.5 py-2.5 text-[13px] font-medium leading-snug text-ink">
          {result.regimen.evidence}
        </p>
        <ul className="mt-2 space-y-0.5 text-xs leading-relaxed text-ink/80">
          {result.drug.references.map((ref) => (
            <li key={ref}>• {ref}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Reserva para navegadores ou molduras que bloqueiam a API de área de transferência.
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

function PrescriptionBox(props: { text: string; header: string; item: string; instruction: string; notes: string[] }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');

  async function onCopy() {
    setState((await copyText(props.text)) ? 'copied' : 'failed');
    setTimeout(() => setState('idle'), 2000);
  }

  return (
    <div className="mt-4 overflow-hidden rounded-2xl border-2 border-dashed border-teal/40 bg-paper/70">
      <div className="px-4 pt-3 pb-3 text-[13px] leading-snug">
        <p className="text-[11px] font-bold tracking-wider text-muted">{props.header}</p>
        <p className="mt-1 font-semibold">{props.item}</p>
        <p className="mt-0.5">{props.instruction}</p>
        {props.notes.map((n) => (
          <p key={n} className="mt-0.5 text-muted">
            {n}
          </p>
        ))}
      </div>
      <button
        type="button"
        onClick={onCopy}
        className="flex h-12 w-full items-center justify-center gap-2 bg-teal text-sm font-bold text-on-accent transition active:scale-[.99]"
        aria-live="polite"
      >
        <CopyIcon />
        {state === 'copied' ? 'Prescrição copiada ✓' : state === 'failed' ? 'Não foi possível copiar — selecione o texto' : 'Copiar prescrição'}
      </button>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-paper/70 px-3 py-2">
      <dt className="text-[11px] font-semibold text-muted">{label}</dt>
      <dd className="font-bold tabular-nums">{value}</dd>
    </div>
  );
}

const ALERT_STYLE: Record<Alert['level'], string> = {
  danger: 'border-danger-line bg-danger-bg text-danger',
  warning: 'border-warn-line bg-warn-bg text-warn',
  info: 'border-info-line bg-info-bg text-info',
};
const ALERT_ICON: Record<Alert['level'], string> = { danger: '⛔', warning: '⚠', info: 'ⓘ' };

function AlertItem({ alert }: { alert: Alert }) {
  return (
    <li className={`flex gap-2 rounded-2xl border px-3.5 py-2.5 text-[13px] leading-snug ${ALERT_STYLE[alert.level]}`}>
      <span aria-hidden className="font-bold">{ALERT_ICON[alert.level]}</span>
      <span>{alert.message}</span>
    </li>
  );
}

function Logo() {
  return (
    <svg viewBox="0 0 32 32" className="size-8" aria-hidden>
      <rect width="32" height="32" rx="9" className="fill-teal" />
      <path d="M16 6c4 5.2 6.5 8.6 6.5 12a6.5 6.5 0 0 1-13 0C9.5 14.6 12 11.2 16 6Z" className="fill-on-accent" />
      <path d="M16 15v7M12.5 18.5h7" className="stroke-teal" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function ThemeIcon({ choice }: { choice: ThemeChoice }) {
  const common = { viewBox: '0 0 20 20', className: 'size-4', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, 'aria-hidden': true } as const;
  if (choice === 'light')
    return (
      <svg {...common}>
        <circle cx="10" cy="10" r="3.5" />
        <path d="M10 2v2M10 16v2M2 10h2M16 10h2M4.3 4.3l1.4 1.4M14.3 14.3l1.4 1.4M4.3 15.7l1.4-1.4M14.3 5.7l1.4-1.4" strokeLinecap="round" />
      </svg>
    );
  if (choice === 'dark')
    return (
      <svg {...common}>
        <path d="M16 12.5A6.5 6.5 0 0 1 7.5 4a6.5 6.5 0 1 0 8.5 8.5Z" strokeLinejoin="round" />
      </svg>
    );
  if (choice === 'contrast')
    return (
      <svg {...common}>
        <circle cx="10" cy="10" r="7" />
        <path d="M10 3a7 7 0 0 1 0 14Z" fill="currentColor" />
      </svg>
    );
  return (
    <svg {...common}>
      <rect x="2.5" y="4" width="15" height="10" rx="1.5" />
      <path d="M7 17h6" strokeLinecap="round" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      className="size-4 shrink-0 text-muted"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      aria-hidden
    >
      <circle cx="9" cy="9" r="5.5" />
      <path d="m13.5 13.5 3.5 3.5" strokeLinecap="round" />
    </svg>
  );
}

function CopyIcon() {
  return (
    <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
      <rect x="6.5" y="6.5" width="10" height="10" rx="2" />
      <path d="M13.5 6.5V5a1.5 1.5 0 0 0-1.5-1.5H5A1.5 1.5 0 0 0 3.5 5v7A1.5 1.5 0 0 0 5 13.5h1.5" />
    </svg>
  );
}
