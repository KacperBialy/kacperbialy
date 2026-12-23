# Blog 8-bit

A personal programming blog in the Arcade 8-bit style. A static Astro site generated from Markdown posts.

## Current scope

Home page, post page, privacy page and RSS. Details in `docs/design-8bit.md`, section "Current scope". The rest of the spec describes the target state and waits for a separate request. When the scope grows, update both this section and that one.

Two languages: English (default, `/`) and Polish (`/pl/`). Interface texts live only in `src/i18n.ts`, always in both languages.

## Commands

- `npm run dev`: http://localhost:4321, reloads on save. Use it while working. When it starts in the background, stop it with `npx astro dev stop`.
- `npm run check`: type check.
- `npm run build`: builds the site to `dist/`.
- `npm run preview`: serves the last build on the same port. Use it for the final look; run `npm run build` first.

## Posts

A post is a file at `src/content/posts/<language>/<slug>.md`. Its translation has the same file name in the other language folder; without one, the post does not appear in that language. Levels are numbered chronologically across both languages (first post = 01), so numbers never change after publishing.

## Settled

- Name: KACPER.BLOG, set in `src/config.ts`. Changing it also needs new `public/og-pl.png` and `public/og-en.png`.
- Address: https://kacperbialy.com, set in `astro.config.ts`. A push to `main` deploys it to Cloudflare Workers, configured in `wrangler.jsonc`.

## Repository language

Everything in the repository is in English: commits, documentation, code and file names. The only exceptions are Polish site content (posts, interface texts, addresses of Polish pages) and sample texts in `docs/reference/`.

## Sources of truth

- Look: `docs/design-8bit.md` and `docs/reference/*.html`. If they disagree, the reference file wins, except for the differences listed in the spec's section "Current scope".

## Design rules we do not break

- Only colors from the palette in `docs/design-8bit.md`, through CSS variables. No new shades.
- No rounded corners (`border-radius: 0`), no blurred shadows, no gradients. Shadows are hard: offset without blur.
- 4 px borders, solid color.
- Press Start 2P only in headings, labels and buttons. Body text and code always in JetBrains Mono.
- Press Start 2P labels in uppercase, small size (10–12 px), `line-height` of at least 1.6.
- No emoji and no icons from libraries. Ornaments are squares and rectangles in accent colors.
- Dark theme only.

## Technical rules

- Fonts hosted locally, with the `latin-ext` subset (Polish characters). No requests to external font servers.
- The site works without JavaScript. JS is only an extra: the copy code button, copying the email address, the player's speech bubble, highlighting the current section in the table of contents.
- Syntax highlighting at build time, in palette colors.
- Fluid layout from 320 px. Code blocks scroll horizontally, the page never does.
- Accessibility: semantic HTML, visible focus (4 px yellow outline), touch targets of at least 44 px, text contrast of at least 4.5:1, `prefers-reduced-motion` support.
- SEO: requirements in `docs/design-8bit.md`, section 7a. Every new page must meet them.
- Analytics: only Cloudflare Web Analytics (cookieless), per `docs/design-8bit.md`, section 7b. No other external scripts, cookies, localStorage or third-party embeds without my consent: any of them may force a consent banner.

## Way of working

- Before using an API you have not used in this project yet, check its documentation; do not assume it from memory. Versions are in `package.json`. Astro: https://docs.astro.build. Markdown plugins (Sätteri): https://satteri.bruits.org/docs/.
- After a change that affects the look: open it in the browser at 1280 px and 390 px, compare with the reference file, and make sure nothing scrolls sideways at 320 px. Text fixes and changes to documentation do not need this.
- Do not add features, sections or content I did not ask for. Raise suggestions separately.
- Sample texts from the reference files are filler. Never publish them as my posts; if one is needed as an entry, mark it `draft: true`.

## Commits

- One commit is one finished, working change that makes sense on its own. Not every step, tweak or round of feedback.
- Follow-up fixes go into the latest commit with `git commit --amend`, but only when that commit is the same change you are still working on. A fix to anything older or unrelated is a new commit. Update the message if the scope changed.
- Do not mix unrelated changes in one commit.
- Before committing, `npm run check` and `npm run build` must pass.
- Message in English, imperative mood, subject up to 60 characters, no trailing period: `Add tag pages`, not `Added tags` or `fixes`.
- Add a body only when the reason is not obvious from the diff. Explain why, not what.
- Push only when I ask. If an amended commit was already pushed, use `git push --force-with-lease`, never plain `--force`.
