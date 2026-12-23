# Design: Arcade 8-bit

Visual specification of the blog. References: `docs/reference/home.html`, `post.html`, `about.html`, `post-mobile.html`. The values below come from those files. Labels are quoted in Polish, as in the references; their English versions are in `src/i18n.ts`.

## 0. Current scope

Home page, post page, privacy page, RSS and SEO basics (section 7a). The rest of the spec describes the target state and waits for a separate request.

Differences from the reference files:

- Header: logo and EN / PL switcher (current language in yellow), on phones too, without the MENU button. RSS works but is announced only in `<head>`.
- Hero without a button; it returns together with the newsletter. In place of the four squares, a pixel programmer appears, collects them like coins and stops (about 4 seconds, CSS only). With `prefers-reduced-motion` the scene is still. Clicking the programmer shows a speech bubble with the next line from `playerLines` in `src/i18n.ts`.
- Footer: GitHub, LinkedIn, email and privacy. Email is a button that copies the address and confirms it in a yellow label above, no `mailto:` links; without JavaScript it is hidden and the address stays on the privacy page.
- Newsletter, pagination and navigation between posts: hidden.
- Tags: text without links.

## 1. Colors

```css
:root {
  /* backgrounds */
  --bg: #1A1040;        /* page background */
  --surface: #24175A;   /* cards, boxes, inline code */
  --deep: #0D0826;      /* code block background, hard card shadows */

  /* text */
  --text: #EDE9FF;      /* main text, divider lines */
  --muted: #C9C2EA;     /* excerpts, secondary text */
  --dim: #9C93C9;       /* code comments */
  --off: #B9B1DE;       /* text of an inactive element */
  --off-border: #6F66A8;/* outline of an inactive element (dashed) */

  /* accents */
  --yellow: #FFE14D;
  --cyan: #4DE8FF;
  --green: #6CFF7A;
  --pink: #FF6FB5;

  --ink: #1A1040;       /* text on an accent background */
}
```

Usage rules:

- Each post has one accent color. Colors follow the level number in order: yellow, cyan, green, pink, then again from the start. A post has the same color in the list and on its own page.
- Yellow is the primary color: logo, main button, current page in pagination, emphasis in headings.
- Cyan: section headings (h2), links in content, active menu item.
- Pink: hard shadow of the main button, warning boxes.
- Green: player label, checked items in checklists.
- Text on an accent background is always `--ink`.

## 2. Typography

| Role | Font | Size / line height | Notes |
|---|---|---|---|
| Logo | Press Start 2P | 16 px | yellow, pink dot |
| Menu | Press Start 2P | 12 px / 1.6 | uppercase |
| H1 home page | Press Start 2P | 40 px / 1.5 | max width 1000 px |
| H1 post, about me | Press Start 2P | 34 px / 1.5 | |
| H2 in content | Press Start 2P | 17 px / 1.6 | cyan |
| H2 page sections | Press Start 2P | 16 px / 1.6 | cyan, uppercase |
| Labels, buttons | Press Start 2P | 10–13 px / 1.6 | uppercase |
| Level number on a card | Press Start 2P | 28 px | |
| Post title on a card | JetBrains Mono 700 | 23 px / 1.25 | |
| Lead | JetBrains Mono 400 | 18 px | `--muted` |
| Body | JetBrains Mono 400 | 16 px / 1.75 | |
| Excerpt on a card | JetBrains Mono 400 | 15 px / 1.6 | `--muted` |
| Code in a block | JetBrains Mono 400 | 14 px / 1.7 | |
| Meta, tags | JetBrains Mono 400 | 13–14 px | |

Phone (up to about 480 px): H1 19 px / 1.6, H2 13 px, labels 10 px, logo 13 px, body 16 px, code 13 px.

The letters ą, ę, Ą, Ę come from a small font, "Pixel PL" (`src/fonts/`): the originals are raised above the baseline, so these have an ogonek drawn under the regular letter.

Press Start 2P is very wide. Do not use it for text longer than a short heading; do not go below 9 px.

## 3. Shape and space

- Container: max 1120 px, centered, padding `28px 32px 56px`. Phone: `16px 20px 40px`.
- Borders: 4 px solid. Line under the page header and above the footer: 4 px `--text`.
- Rounded corners: none.
- Shadows (always without blur):
  - cards, code blocks: `8px 8px 0 var(--deep)`
  - main button, newsletter box, photo: `6px 6px 0 var(--pink)` (photo 8 px)
  - phone: 6 px instead of 8 px
- Gaps between post cards: 28 px. Between paragraphs in content: 22 px.
- Ornaments: 14–18 px squares in accent colors, gap 4–6 px.

## 4. Components

### Page header
Logo on the left, menu on the right, 4 px line below. Active item: cyan with a `►` prefix. Items: POSTY, O MNIE, PROJEKTY, RSS. On phones the menu hides behind a MENU button (4 px border, at least 44 px high).

### Post card ("level")
A row of three parts, 4 px border in the post's accent color, `--surface` background, hard shadow:
1. Number block (132 px, accent background, `--ink` text): "LEVEL" and a two-digit number.
2. Content: title (link), excerpt, meta line `YYYY-MM-DD · #tag #tag` in the accent color.
3. Time: `CZAS N MIN` label and the time meter.

On a narrow screen the parts stack vertically. The whole card is one link: on hover the title turns yellow and the card moves 2 px towards its shadow.

### Reading time meter
Five 16 px squares; filled ones in the accent color, empty ones as a 2 px outline.

| Minutes | Filled |
|---|---|
| up to 5 | 1 |
| 6–8 | 2 |
| 9–12 | 3 |
| 13–16 | 4 |
| 17 and more | 5 |

The meter is decoration (`aria-hidden`); the text label gives the number of minutes.

### Main button
Yellow background, `--ink` text, Press Start 2P 13 px, padding `18px 22px`, shadow `6px 6px 0 var(--pink)`. `►` prefix. On hover: moves 2 px towards the shadow, and the shadow gets 2 px shorter (no animation with `prefers-reduced-motion`).

### Secondary button
4 px `--text` border, no background, Press Start 2P 11 px.

### Tag
On the post page: 2 px border in the accent color, text in the same color, padding `6px 12px`. On a card: plain `#tag` text.

### Code block
4 px border (cyan by default; green for configuration files), `--deep` background, hard shadow. Top bar in the border color: file name on the left, KOPIUJ button on the right (`--ink` background, text in the border color). Code scrolls horizontally.

Syntax colors:

| Element | Color |
|---|---|
| keywords | `--pink` |
| strings | `--yellow` |
| types, classes | `--green` |
| keys, properties | `--cyan` |
| comments | `--dim` |
| the rest | `--text` |

The file name comes from the block metadata in Markdown: `title="Program.cs"` after the language name. Without it, the bar shows the language name.

### Inline code
`--surface` background, yellow text, padding `2px 6px`.

### Callouts
4 px border, `--surface` background, a label on a border-colored background on the left (on phones: at the top).

| Type | Color | Label |
|---|---|---|
| warning | pink | BOSS FIGHT |
| tip | yellow | SEKRETNE PRZEJŚCIE |

In Markdown: a quote starting with `[!WARNING]` (warning) or `[!TIP]` (tip).

### Flow diagram
Steps stacked vertically with a `▼` between them. Each step: 4 px cyan border, `--surface` background, a label on a border-colored background on the left (on phones: at the top). Steps that deserve attention (an attacker, a check) are pink.

In Markdown: a quote starting with `[!FLOW]`, then a numbered list. Each item starts with its label: `**LABEL**` for cyan, `***LABEL***` for pink.

### Checklist ("Loot")
In Markdown: a task list (`- [x]`, `- [ ]`). A list without bullets; a 16 px square before each item: filled green (done) or a 3 px outline (to do). Readers can tick the items; it works without JavaScript and the state is not saved.

### Table of contents ("MAPA POZIOMU")
Side box with a 4 px `--text` border, about 240 px wide. Built from the post's h2 headings. Current section in yellow with a `►` prefix. Omitted on phones.

### Navigation between posts
Two boxes side by side: newer and older post. Active: 4 px border in that post's accent color, `--surface` background, shadow. No neighbor: dashed `--off-border` border, `--off` text.

### Newsletter
A box on a yellow background with a pink shadow: label, email field (white background, 3 px `--ink` border), button (`--ink` background, yellow text).

### Pagination
Press Start 2P 10 px: page numbers and `DALEJ »`. Current page in yellow.

### Footer
4 px line, Press Start 2P 10 px below it: copyright on the left, links on the right.

### About me page
- Player card: 220×220 px photo in a yellow frame with a pink shadow, with a green label `PLAYER 1 / KLASA: …` below.
- EKWIPUNEK: grid of tiles (4 px border, accent colors in order, `--surface` background).
- MISJE POBOCZNE: project cards; top bar in the accent color with `MISJA NN` and status, title, description, tags, link.

## 5. Pages

English is the default language under `/`; the Polish version lives under `/pl/` with Polish addresses (posts: `/pl/posty/<slug>/`).

| Address | Content | Reference |
|---|---|---|
| `/` | hero, level list, pagination | `home.html` |
| `/posts/<slug>/` | post | `post.html`, `post-mobile.html` |
| `/about/` | player card, equipment, projects | `about.html` |
| `/tags/<tag>/` | list of levels with the tag | list layout from `home.html` |
| `/rss.xml` | RSS feed | |
| `/privacy/` | privacy information | post page layout |
| `/404` | GAME OVER | to be designed in the same style |

## 6. Content model

Posts are Markdown files with a header:

```yaml
title: "Post title"
highlight: "Part of the title shown in the accent color (optional)"
description: "Excerpt, one or two sentences."
date: 2026-12-12
tags: [security, aspnetcore]
draft: false
```

Computed at build time:

- reading time in minutes (from the word count),
- level number (chronological order, first post = 01, shared by both languages),
- accent color (from the level number),
- table of contents (from h2 headings).

Projects on the about me page: a separate collection or data file (`title`, `description`, `tags`, `status`, `url`).

## 7. Stack (decided)

- Astro in the latest stable version (the 7.x line in December 2026), fully static output. Project created with the official wizard, TypeScript in strict mode. Check the required Node version in the documentation.
- Fonts through Astro's built-in fonts API, hosted locally, with the `latin-ext` subset.
- Posts in a content collection, Markdown.
- Built-in syntax highlighting with a custom theme from the palette above.
- Plain CSS with variables; no CSS framework.
- RSS and sitemap from the official integrations.

## 7a. SEO

Every page:

- unique `<title>` (post: "Post title · Blog name") and `<meta name="description">` (post: the `description` field);
- `<link rel="canonical">` with the full address; the site's base address is set in the configuration, never concatenated by hand;
- `<html lang>` matching the content language;
- `hreflang` links between the language versions of the page;
- exactly one `<h1>`, headings without skipped levels;
- Open Graph and Twitter Card metadata (title, description, address, image);
- a link to RSS in `<head>` (`rel="alternate"`).

The post page also has:

- JSON-LD structured data of type `BlogPosting`: title, description, publication date, modification date, author, address;
- the date in a `<time datetime>` element;
- an optional `updated` field in the post header, displayed and used in the structured data.

The whole site:

- a sitemap generated at build time and a `robots.txt` pointing to it;
- readable, permanent addresses: `/posts/<slug>/`, lowercase, no Polish characters, with a consistent trailing slash;
- entries with `draft: true` do not reach the build, the sitemap or RSS;
- the 404 page returns a 404 status.

Performance (affects ranking and experience):

- local fonts, `font-display: swap`, preload only for the two files in use;
- no render-blocking JavaScript; CSS inlined in every page, so a page never loads with styles from another deploy;
- content images with `width`, `height`, `alt` and lazy loading below the first screen;
- target: Lighthouse 95+ for performance, accessibility and SEO on the home page and the post page.

For now there is one shared Open Graph image per language; images with the post title and tag pages come later.

## 7b. Analytics and privacy

Analytics:

- Cloudflare Web Analytics, cookieless, so no consent banner.
- The blog runs on Cloudflare Workers: analytics is enabled in the dashboard and the script is added automatically; nothing is needed in the code. Other hosting: script in the base layout, token from an environment variable, loaded with `defer`.
- Script only in the production build; never locally or in previews.
- A missing token must not break the build or the page.
- Before adding it, check the current instructions in the Cloudflare documentation.

Google Search Console: domain verification through a DNS record (no script on the page), sitemap submission. I do this by hand after deployment.

The privacy page (`/privacy/`, `/pl/prywatnosc/`):

- Short, in plain language, in the post page layout (without the table of contents and level bar).
- Content: who runs the blog and how to contact them; that the site uses no cookies and does no profiling; that visits are counted by Cloudflare Web Analytics, without identifying people; that the hosting server processes the IP address to deliver the page; a link to the provider's privacy information.
- A "PRYWATNOŚĆ" link in the footer of every page.
- The text is a draft for my approval; it makes no legal statements beyond the above.

If an element that sets cookies is ever added (embedded video, comments, newsletter with an external form), stop and ask: that changes the requirements.

## 8. Later

Each on a separate request:

- About me page with equipment and projects.
- Tag pages, pagination, navigation between posts.
- Newsletter with a button in the hero.
- 404 page.

## 9. Acceptance criteria

- The home page and post page look like the reference files at 1280 px (the post also at 390 px), with the differences described in section 0.
- Polish characters display in both fonts.
- The page does not scroll horizontally at 320 px.
- All navigation works from the keyboard, focus is visible.
- The site is readable and usable with JavaScript disabled.
- A new post is created by adding one Markdown file per language.
- The site sets no cookies or localStorage entries (checked in browser tools).
- The post page passes structured data validation, and Lighthouse shows 95+ for performance, accessibility and SEO.
