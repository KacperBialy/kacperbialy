import type { ThemeRegistration } from 'shiki';

export const arcadeTheme: ThemeRegistration = {
  name: 'arcade-8bit',
  type: 'dark',
  fg: 'var(--text)',
  bg: 'var(--deep)',
  settings: [
    { settings: { foreground: 'var(--text)', background: 'var(--deep)' } },
    { scope: ['comment', 'punctuation.definition.comment'], settings: { foreground: 'var(--dim)' } },
    { scope: ['string', 'punctuation.definition.string'], settings: { foreground: 'var(--yellow)' } },
    { scope: ['keyword', 'storage', 'constant.language'], settings: { foreground: 'var(--pink)' } },
    { scope: ['keyword.operator', 'storage.type.function.arrow'], settings: { foreground: 'var(--text)' } },
    { scope: ['keyword.operator.expression', 'keyword.operator.new'], settings: { foreground: 'var(--pink)' } },
    {
      scope: ['entity.name.type', 'entity.name.class', 'support.class', 'support.type'],
      settings: { foreground: 'var(--green)' },
    },
    {
      scope: [
        'support.type.property-name',
        'punctuation.support.type.property-name',
        'entity.name.tag',
        'entity.other.attribute-name',
      ],
      settings: { foreground: 'var(--cyan)' },
    },
  ],
};
