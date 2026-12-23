export const LANGS = ['en', 'pl'] as const;
export type Lang = (typeof LANGS)[number];
export const DEFAULT_LANG: Lang = 'en';

export const paths = {
  en: { home: '/', posts: '/posts/', rss: '/rss.xml', privacy: '/privacy/' },
  pl: { home: '/pl/', posts: '/pl/posty/', rss: '/pl/rss.xml', privacy: '/pl/prywatnosc/' },
};

export const ui = {
  pl: {
    locale: 'pl_PL',
    tagline: 'Kod, bugi i boss fighty',
    description:
      'Backend, Angular, bezpieczeństwo aplikacji i projekty po godzinach. Każdy post to jeden zaliczony poziom.',
    player: 'PLAYER 1 · PROGRAMISTA .NET',
    headline: 'Kod, bugi i <span class="yellow">boss fighty</span> z <span class="pink">produkcją</span>.',
    pokePlayer: 'Zaczep gracza',
    chooseLevel: 'WYBIERZ POZIOM',
    allLevels: 'WSZYSTKIE POZIOMY',
    levelMap: 'MAPA POZIOMU',
    language: 'Język',
    footerNav: 'Stopka',
    privacy: 'PRYWATNOŚĆ',
    time: 'CZAS',
    updated: 'Aktualizacja',
    copy: 'KOPIUJ',
    email: 'E-MAIL',
    copyEmail: 'Skopiuj adres e-mail',
    copied: 'SKOPIOWANO',
    tip: 'SEKRETNE PRZEJŚCIE',
    warning: 'BOSS FIGHT',
  },
  en: {
    locale: 'en_US',
    tagline: 'Code, bugs and boss fights',
    description: 'Backend, Angular, application security and after-hours projects. Every post is one level cleared.',
    player: 'PLAYER 1 · .NET DEVELOPER',
    headline: 'Code, bugs and <span class="yellow">boss fights</span> with <span class="pink">production</span>.',
    pokePlayer: 'Poke the player',
    chooseLevel: 'SELECT LEVEL',
    allLevels: 'ALL LEVELS',
    levelMap: 'LEVEL MAP',
    language: 'Language',
    footerNav: 'Footer',
    privacy: 'PRIVACY',
    time: 'TIME',
    updated: 'Updated',
    copy: 'COPY',
    email: 'EMAIL',
    copyEmail: 'Copy the email address',
    copied: 'COPIED',
    tip: 'SECRET PASSAGE',
    warning: 'BOSS FIGHT',
  },
} satisfies Record<Lang, Record<string, string>>;

export const playerLines: Record<Lang, string[]> = {
  pl: [
    'U mnie działa.',
    'To nie bug, to feature.',
    'Deploy w piątek? Odważnie.',
    'Kto to pisał? A, ja.',
    'Jeszcze jeden commit i śpię.',
    'Przestań klikać, kompiluję!',
  ],
  en: [
    'Works on my machine.',
    'Not a bug, a feature.',
    'Deploy on Friday? Bold.',
    'Who wrote this? Oh, me.',
    'One more commit, then sleep.',
    "Stop clicking, I'm compiling!",
  ],
};

export const toLang = (value: string | undefined): Lang => LANGS.find((lang) => lang === value) ?? DEFAULT_LANG;
