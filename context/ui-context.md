# UI Context

## Money wording

Owner request (5 December 2026): money screens use everyday words, even where the specification uses
accounting terms. Wording for statuses and the word list live in `src/features/finance/words.tsx`.
Stored values, routes and API fields keep their accounting names.

## Theme

Light, dense work application sharing the website identity: navy sidebar, gold
primary action, white cards on a light-blue page. Full rules: spec section 3.

**ICE Global theme (owner request, 28 December 2026)** takes the website's look and replaces the
earlier flat, square style below where they differ: Albert Sans; navy, blue and gold on a soft
light-blue wash; a floating frosted top bar; each page title in white on a navy-to-blue panel
(`PageHeader`, `.title-panel`); white cards with 20px corners, a hairline edge and a soft shadow
(`.surface-card`); 12px buttons and fields; gold is the one main action, navy the repeated row action,
white the rest, red (`--danger-solid`) only for destructive buttons. Values are in `styles/tokens.css`.
Kept from before, on purpose: the navy sidebar and phone bottom bar (the CRM has too many sections
for a top menu), dark theme, red overdue cards, warning notices, Noto Sans Bengali, and rem text
sizes so the Text size control still works.

**Page slide (28 December 2026):** moving to another page slides it in from the right (back: to the
right), like a phone app. `components/shell/page-slide.tsx` and `styles/page-slide.css`, browser View
Transitions, no package. 0.6 s (the supplied spec said 0.8 to 0.95 s; clicks are ignored while a slide
plays). The sidebar, top bar and bottom bar stay still. Between sibling page tabs (`data-slide-tabs`)
the tab row stays still too and the selected pill glides across. Reduced-motion users get no slide.
Opening and closing the sidebar glides in 0.35 s; its words and counts fade.
The gold highlight of the side menu and phone bar glides too (`.menu-glide`, `.menu-chosen`).
Switches inside a page (`.pill-tabs.quiet`) glide their pill by CSS anchor positioning, and `SwitchMotion`
(`components/shell/switch-motion.tsx`) slides the new content in, 0.42 s, without blocking clicks. A new switch needs
no code; put `data-no-slide` around one that does not change what is below it. Put `data-no-slide` on any link that must first ask "Leave
without saving?".

## Colors

Tokens live in `src/styles/tokens.css` and are exposed to Tailwind in `src/app/globals.css`.
Components never use raw hex values.

| Role | Token | Value |
|---|---|---|
| Navy | `--brand-navy` | `#0f3f6b` |
| Gold | `--brand-gold` | `#f7bf1b` |
| Red | `--brand-red` | `#e20935` |
| Pale | `--brand-pale` | `#f1f5ff` |
| Page | `--page-bg` | `#f5f5f7` |
| Text | `--text-primary` / `--text-secondary` | `#16171a` / `#5e5f63` |
| Tones | `--{success,warning,danger,info,neutral,ai}-{fg,bg}` | spec 3.1 |

Never white text on gold.

## Dark theme

Owner request, beyond the spec. Light is the default; users can choose Light, Dark or Device (top bar from 576px, More menu on phones, My profile).
Values are under `:root[data-theme="dark"]` in `tokens.css`; `data-theme` is set before first paint by `theme-script.ts`.
Roles: `navy` = navy as text/outline (light blue in dark), `brand` = navy fill, `sidebar`, `on-brand`, `on-gold`, `plate` (logo backing), `scrim`.
Never use `text-surface` for white text. The chatbot preview and document mock stay light.

## Surface style (owner request, 3 December 2026)

The first look read as generic. These rules replace parts of spec 3.2–3.8 and the concept screens:
- Cards: hairline edge and a soft shadow, 20px corners (replaced the flat 6px style on 28 December 2026).
- Figures share one ruled panel (`StatGrid`); no icon circles. A figure that needs action is a solid tile: red for a problem, amber for waiting. All others stay white.
- The chosen option in a dropdown list is solid navy with white text, like the switches.
- Tick boxes, option buttons, on/off switches and file pickers are drawn by `globals.css` (`@layer base`), never the browser's own. A Yes/No field in a form is one bordered row with a switch.
- Status colour is always solid (`solidClass` in `badge.tsx`), never a pale fill with an outline (owner request, 28 December 2026). Pale fills are only for notices and notes that are read as text. The overdue lead card below is the one exception.
- No eyebrow labels, no all-caps labels, no decorative dots or sparkles in tags.
- Colour marks what needs attention (overdue, due, consent, handoff).
- Board cards: no avatar circles; flags are short coloured text.
- An overdue lead (open task past its due day) has a soft red fill (`--urgent-bg`) with a full-strength red frame and dark text (light text in dark theme), on board cards, lead table rows and phone cards (`.card-urgent`, `.row-urgent`). Overdue leads are listed first and labelled “Overdue”. Solid red was rejected as hard to read.

## Reports

`/reports` shows every permitted report as a section with sticky jump links and shared date and destination filters (owner request; spec had index cards). `/reports/[slug]` shows one. Charts are in `features/reports/viz.tsx`; series tokens `--chart-1`, `--chart-2` pass the colour-vision validator in both themes. Percentages are shares with the base stated; response-time and other server calculations stay “—”.

## Typography

Albert Sans (`public/fonts`, copied from the website) with Noto Sans Bengali fallback (`next/font`), because Albert Sans has no Bangla. Body 16px. Sentence case.
Codes, keys and shortcuts use the same typeface; only raw technical records (`pre`) stay monospaced.

Text sizes are in rem, never px (owner request, 6 December 2026): the **Text size** control in the top
bar and the phone menu sets the root font size from 80% to 160% (`components/shell/text-size.tsx`,
saved on the device, applied before first paint). Use only the named steps
`text-2xs` (12px: counters, small avatars, phone bar labels), `xs` (14px), `sm` (15px), `base`, `lg`, `xl`, `2xl`, `3xl`; no one-off sizes.

## Border Radius

| Context | Radius |
|---|---|
| Buttons, inputs | 12px |
| Cards and page title panel | 20px |
| Smaller panels, drawers, dialogs, bubbles | 16px |
| Top bar | full |
| Badges, avatars | full |

## Component Library

Own components in `src/components/ui/` on Radix primitives. Preview all of them at `/dev/components`.

## Layout Patterns

- Sidebar 16.5rem (264px at normal size), collapses to 4.5rem, from 992px up.
- Menu (owner request, 6 December 2026, "make it easier"): seven sections plus **Settings & admin**
  at the bottom, instead of twenty pages. A section with several pages shows them as tabs at the
  top of the page (`navSections` in `config/nav.ts`, `components/shell/sections.tsx`). Its count
  adds up the counts of its pages. **How to use** (`/guide`, everyone) and **Settings & admin**
  (first tab: Configuration) sit at the bottom of the menu.
- Guide text lives in `src/features/guide/content.ts`, one task per topic, plain words. Change it
  when a screen changes. 18 topics show a real screenshot with numbered boxes and a matching
  numbered list (`shots.json`, `public/guide/`), retaken with `npm run guide:pictures`.
- Overview for owner and manager: what needs attention and today's appointments first, four
  headline figures, then money; less-used panels sit in a closed "More figures" section.
- Below 992px the CRM behaves like an app (owner request, replaces the spec's off-canvas menu): compact header with back button, bottom tab bar (4 tabs on phones, 6 from 576px) plus "More" menu sheet, floating Create button, safe-area padding.
- Below 768px dialogs and drawers are bottom sheets with swipe-down to close.
- Below 576px: lead board shows one stage with stage tabs and sideways swipe; an open inbox thread is full screen. From 576px (unfolded foldables) the inbox has two panes and boards scroll sideways.
- Installable: `src/app/manifest.ts`, icons in `public/icons/` (made from the official mark on white; needs owner approval). No offline mode.
- App-like CSS lives in `src/styles/mobile.css`.
- Top bar 72px (desktop): demo ribbon, search (Ctrl/Cmd+K), text size, theme, Create menu, notifications, user menu.
- Drawer 440px, right side; full screen on phones. (Spec asks "beside content at 1400px+"; currently overlays at all widths — see tracker.)
- Lead board columns are resizable from 768px up (drag, arrow keys, double-click to reset; 200–560px).
- Table columns are resizable from 768px up (shared `DataTable`): automatic until first resize; 80–640px; double-click a bar or use Reset column widths.
- Tables become cards below 768px.

## Icons

Lucide React. 16px inline, 18–20px in buttons and nav.

**Pickers (28 December 2026):** dates and times use `DateField` (`components/ui/date-field.tsx`), never `type="date"` or
`datetime-local`. Dropdown lists are styled by `select:not([multiple])` with `appearance: base-select`. Notices and
cards carry no coloured side stripes; text is never below 14 px, apart from `text-2xs`.

**Status pills (28 December 2026):** solid red = a problem, solid amber = waiting for someone, solid green = finished,
solid blue = in progress, grey = idle (owner asked for bold green and blue too). Labels that are not a status, such
as visa type or permission, stay grey. New status wording must be added to `config/status.ts`, or it shows grey.
A tag alone in a table cell fills the column (up to 10rem) with centred text, so both edges line up.

**Modern pass (28 December 2026):** figure tiles are separate cards (`StatGrid`); tabs are
pill switches (`.pill-tabs`); lists of people show an `Avatar`.

**Ease of work (owner request, 28 December 2026).** Rules for every screen:
- Colour means "act here". A figure tile is tinted only for a danger or warning value above zero (`StatCard` tone); all others stay white.
- One gold button per page or dialog, including the button that saves a form.
- The chosen tab or switch is always a solid navy pill with white text (owner's choice; the pale, outlined version was
  rejected). Switches inside a page use `.pill-tabs.quiet`, which adds the glide.
- A table row opens its record wherever it is clicked, and row buttons stay in view when the table scrolls sideways (`.row-actions`).
- The dashboard shows one "Next up" task with its button. A repeated warning is one line, with the detail folded away.
