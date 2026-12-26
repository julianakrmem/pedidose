import { useEffect, useState } from 'react';

export type ThemeChoice = 'auto' | 'light' | 'dark' | 'contrast';
type Resolved = Exclude<ThemeChoice, 'auto'>;

export const THEME_ORDER: ThemeChoice[] = ['light', 'dark', 'contrast', 'auto'];
export const THEME_LABEL: Record<ThemeChoice, string> = {
  auto: 'Automático',
  light: 'Claro',
  dark: 'Escuro',
  contrast: 'Alto contraste',
};

const KEY = 'pedidose-theme';

function readStored(): ThemeChoice {
  try {
    const v = localStorage.getItem(KEY);
    // O padrão é o tema claro, o visual pediátrico do app. O escuro e o alto
    // contraste continuam no botão de tema, para plantão noturno e baixa visão.
    return THEME_ORDER.includes(v as ThemeChoice) && v !== 'auto' ? (v as ThemeChoice) : 'light';
  } catch {
    return 'light';
  }
}

function systemTheme(): Resolved {
  const host = document.documentElement.dataset.theme; // definido por alguns visualizadores
  if (host === 'dark' || host === 'light') return host;
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

/** Tema escolhido pelo usuário, salvo no navegador; "auto" segue o sistema. */
export function useTheme() {
  const [choice, setChoice] = useState<ThemeChoice>(readStored);

  useEffect(() => {
    const apply = () => {
      document.documentElement.dataset.mode = choice === 'auto' ? systemTheme() : choice;
    };
    apply();
    try {
      localStorage.setItem(KEY, choice);
    } catch {
      /* armazenamento indisponível */
    }
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    mq?.addEventListener('change', apply);
    return () => mq?.removeEventListener('change', apply);
  }, [choice]);

  const cycle = () => setChoice((c) => THEME_ORDER[(THEME_ORDER.indexOf(c) + 1) % THEME_ORDER.length]);
  return { choice, cycle };
}
