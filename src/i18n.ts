export const LANGS = ['pl', 'en'] as const;
export type Lang = (typeof LANGS)[number];
export const DEFAULT_LANG: Lang = 'pl';

export const paths = {
  pl: { home: '/', posts: '/posty/', rss: '/rss.xml' },
  en: { home: '/en/', posts: '/en/posts/', rss: '/en/rss.xml' },
};

export const ui = {
  pl: {
    locale: 'pl_PL',
    tagline: 'Kod, bugi i boss fighty',
    description:
      'Backend, Angular, bezpieczeństwo aplikacji i projekty po godzinach. Każdy post to jeden zaliczony poziom.',
    player: 'PLAYER 1 · PROGRAMISTA .NET',
    headline: 'Kod, bugi i <span class="yellow">boss fighty</span> z <span class="pink">produkcją</span>.',
    chooseLevel: 'WYBIERZ POZIOM',
    allLevels: 'WSZYSTKIE POZIOMY',
    levelMap: 'MAPA POZIOMU',
    language: 'Język',
    time: 'CZAS',
    updated: 'Aktualizacja',
    copy: 'KOPIUJ',
    tip: 'SEKRETNE PRZEJŚCIE',
    warning: 'BOSS FIGHT',
    done: 'Zrobione:',
    todo: 'Do zrobienia:',
  },
  en: {
    locale: 'en_US',
    tagline: 'Code, bugs and boss fights',
    description: 'Backend, Angular, application security and after-hours projects. Every post is one level cleared.',
    player: 'PLAYER 1 · .NET DEVELOPER',
    headline: 'Code, bugs and <span class="yellow">boss fights</span> with <span class="pink">production</span>.',
    chooseLevel: 'SELECT LEVEL',
    allLevels: 'ALL LEVELS',
    levelMap: 'LEVEL MAP',
    language: 'Language',
    time: 'TIME',
    updated: 'Updated',
    copy: 'COPY',
    tip: 'SECRET PASSAGE',
    warning: 'BOSS FIGHT',
    done: 'Done:',
    todo: 'To do:',
  },
} satisfies Record<Lang, Record<string, string>>;

export const toLang = (value: string | undefined): Lang => LANGS.find((lang) => lang === value) ?? DEFAULT_LANG;
