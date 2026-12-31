# Sarvam.ai UI reference: DESIGN.md

Use with `sarvam-ui.css`: import the file, wrap your app in `<div class="sv">`, and use the classes below. Tokens are CSS variables, for example `var(--sr-indigo-600)`.

Build quiet, near-white screens, then let saffron and indigo light glow behind one or two moments. Controls stay neutral. Colour belongs to the background, to conversation and to status.

This is an unofficial reference measured from the public sarvam.ai homepage. Use it for style, and put your own name, logo and artwork on what you build.

## Principles

- **Neutral controls, colourful atmosphere.** Primary buttons are `sr-slate`, never orange or indigo.
- **Serif speaks, sans works.** Use the serif for headlines and hero buttons. Everything a person operates is sans.
- **Borders before shadows.** Cards take an `st-secondary` hairline. Keep `shadow-card` for things that float.
- **Tight tiles, wide sections.** Cards sit `space-2` apart; sections sit `section-gap` apart.
- **One glow per screen.** The hero wash, the glass stage and the closing band each appear once.

## Colour

- Page is `sf`; cards and inputs are `sf-white`; insets are `sf-secondary`.
- Text steps down through `tx`, `tx-secondary` and `tx-tertiary`. Go no lighter than `tx-tertiary` for text.
- `sr-indigo-600` marks what is active: tab labels, check icons, the text cursor, focus.
- `sr-orange-800`, `sr-pink-200` and `sr-yellow-400` are glow colours. Do not set text in them.
- The agent speaks on `sr-indigo-100`; the person speaks on `sr-orange-100`.
- The source is light only. Define your own dark values if you need them.

## Type

- Families: `serif` for display, `sans` for interface, `mono` for column labels, `code` for code.
- Matter, Season Mix and Matter Semi Mono are commercial fonts. The stacks fall back to DM Sans, Newsreader and DM Mono from Google Fonts. The match is close, not exact.
- Weights sit between the usual steps: 425 for regular, 525 for medium, 625 for semibold. Use variable fonts so these render.
- Tighten large text only: -1.6px at 64px, -0.72px at 36px, -0.3px at 20px, none at 16px and below.
- On mobile, `hero` drops to 44px and `section` to 28px.
- For Indian scripts, add the matching Noto Sans face and allow a line height of at least 1.5.

## Spacing and shape

- The base unit is 4px. The most common gaps are 8, 12, 16 and 24px.
- Content is 10/12 of the viewport, up to `width-mx`. On mobile it is 88%.
- Breakpoints are 640, 768, 1024, 1280 and 1536px.
- Radius grows with the container: chips 8, cards 12, fields and bubbles 16, shells 24, large cards 32. Buttons are always `radius-full`.
- The header is fixed and 68px tall. It is clear over the hero, then white with a hairline once you scroll.

## Motion

- Colour changes take 150 to 200ms. Buttons take 350ms on `ease-emphasized` and press to 0.96 in 150ms.
- Content rises 20px and fades in over 700ms, once, as it enters.
- Thinking is three dots that lift 3px in turn. Live audio is a ring that grows to 1.25 times and fades over two seconds.
- When a word swaps in a headline, the old one blurs up and out and the new one rises in from a 3px blur.
- Turn all of it off under `prefers-reduced-motion`.

## Borders and focus

- The focus ring is 2px solid `sr-indigo-600`, offset 2px. Inside a tab strip, inset it.
- `st` and `st-secondary` are too faint to be the only sign that something is a control. Pair them with a label or an icon.

## Icons and ornament

- Icons are 24px-grid outlines with rounded ends and a 1.5 to 2px stroke, usually shown at 16 or 20px. Lucide is a close free match.
- Neutral icons are `tx-tertiary`; active ones are `sr-indigo-600`.
- The source uses temple-scroll ornaments, scalloped flowers and fields of faint Indian letters. Draw your own motif rather than copying these.

## Voice

- Short, declarative sentences. Headlines state an outcome in three to six words.
- Body copy gives the fact, then the benefit, in one or two lines.
- Name real languages, places and jobs. No emoji and no exclamation marks.

## Applying it to an agent

- **Lead or task list:** `OptionRow` with a small `Badge`.
- **Conversation:** `Chat`, with `VoiceOrb` when the agent is on a call.
- **Prompt:** `Composer`, with mode pills above it.
- **How it works:** `Panels`, one step each.
- **Approval step:** give it the only `sv-btn--primary` on the screen.
- **Tool calls and raw output:** `CodePanel`.

`AgentConsole` shows these together.


## Components

### AgentConsole

An original outreach-agent screen that shows the parts working together. The names and messages are invented.

The page is `sf`; two white cards sit 8px apart; the wash appears only behind the conversation. The dark button is spent on the approval step, the one choice that matters.

### Badge

Tinted labels in six hues, built from one ramp each: 50 fill, 100 or 200 border, a dark step for text.

Always pair the colour with a word. The source sets text in lighter steps (green 600, orange 600, pink 400, yellow 700, red 300) that fall below 4.5:1; these classes use the first step that passes. Use `sv-badge--sm` in rows and headers.

### Button

The pill-shaped action, in five looks. The label is the consumer's; keep it to one to four words.

- `sv-btn--hero` and `sv-btn--hero-light`: the serif pair, for the hero only.
- `sv-btn--primary`: `sr-slate` fill with `shadow-button-dark`. One per view. Add `sv-btn--sm` in a nav bar.
- `sv-btn--secondary`: `sf-secondary` fill that turns white on hover.
- `sv-btn--outline`: white with an `st` border, for a quiet link with an arrow.
- `sv-btn--icon`: 32px round send button. Give it an `aria-label`.

Hover adds a soft 80px spotlight that follows the pointer: set `--gx` and `--gy` on `pointermove`. Press scales to 0.96. Never colour a button indigo or orange; the palette stays in the background.

### Card

A white panel with a hairline border and no shadow. Cards sit 8px apart so a group reads as one tiled block.

Use `sv-card--lg` for text with a checklist, `sv-card--compact` for a selectable tile, and `sv-card--tint` for the one panel in a group that holds the action. Titles are `title-md`, copy is `tx-tertiary`.

### Chat

Conversation bubbles: the agent in indigo on the left, the person in saffron on the right.

The tail is one squared corner (`radius-sm`) at the bottom on the speaker's side. Each bubble carries an inset glow, not a drop shadow. Cap the width at 75%. Set `lang` on Indian-language text and supply a matching Noto Sans face. Show `sv-typing` inside an agent bubble while the agent works.

### ClosingBand

The closing call to action: near-black falling into pale indigo, serif headline, one button.

Use it once, last on the page, with a headline of two short lines. Keep white text in the top half; the lower half is too light for it.

### CodePanel

A bordered code sample with language tabs. The active tab carries a 2px `sr-indigo-500` bar along its top edge.

Mark keywords with `k` and strings with `s`. Also works for showing an agent's raw tool call or JSON output.

### Composer

The prompt box: a white shell (`radius-3xl`) around a bordered field (`radius-2xl`), with tool chips below the input.

Provide the input, the tools in use as `sv-chip`, and the send button. Put mode choices above it as `sv-pill` buttons with `aria-pressed`. For a hero moment, seat it in `sv-stage` over `sv-wash`; inside an app, use the composer alone on `sf`.

`sv-stage-wrap` adds the blurred indigo glow. One per page.

### HeroWash

The opening screen: saffron falling into indigo, then into the page colour. The source paints this with an image; `sv-hero` is a CSS approximation of it.

Order the content as eyebrow, `hero` headline, `lead` subhead, then two hero buttons, all centred. The eyebrow is `sr-indigo-900` between two `gradient-hairline` rules. Use the wash once, at the top of the page.

### OptionRow

A selectable list row: icon tile, title, one line of metadata, optional small badge.

Provide a 36px `sv-tile` (icon or initials), a title in `b` and detail in `small`. Hover fills `sf-secondary`; the selected row uses `sr-indigo-50` with an `sr-indigo-200` border. Stack rows 8px apart.

### Panels

A horizontal accordion for a numbered sequence. One panel is open; the rest fold to slim vertical tabs that overlap by 16px.

The open panel has a warm glow rising from its bottom-left corner. Give each step its own hue from one ramp. The width moves over `duration-expand` with `ease-emphasized`. On mobile, stack the panels vertically.

### Tabs

A full-width strip at the top of a panel. The active tab turns white and joins the content below; its label turns `sr-indigo-600`.

Provide two to five tabs with short labels and an optional 20px icon. Add arrow-key movement in your framework.

### VoiceOrb

A glowing sphere that stands for a voice or an agent persona. Give each persona one colour and keep it.

Add `sv-orb--live` while the agent is speaking or connecting: a ring grows to 1.25 times the size and fades over two seconds. Name the state in text beside it.


## Tokens

### Color

| Token | Value | Use |
|---|---|---|
| `sf` | `#fcfcfc` | Page background. Not pure white, so white cards lift off it. |
| `sf-white` | `#ffffff` | Cards, inputs, active tabs, the inner stage. |
| `sf-secondary` | `#f5f5f5` | Secondary buttons, row hover, footer end colour, inset panels. |
| `sf-tertiary` | `#f0f0f0` | Inactive tab strip, code header. |
| `sf-quaternary` | `#e6e6e6` | Strongest neutral fill. |
| `st` | `#e6e6e6` | Control borders: composer, outline button, selected pill. Decorative weight, 1.2:1 on white. |
| `st-secondary` | `#f0f0f0` | Card and panel hairlines. Very faint, decorative only. |
| `tx` | `#1f1f1f` | Headings, input text, button labels on light. Reads on every light surface. |
| `tx-secondary` | `#3d3d3d` | Hero subhead, list text, chat pills. Reads on every light surface. |
| `tx-tertiary` | `#666666` | Card body, captions, section labels, placeholders. Reads on sf, sf-white, sf-secondary, sf-tertiary. |
| `tx-brand` | `#29211d` | Warm near-black defined for brand text. |
| `tx-accent` | `#c4733d` | Warm accent text. Use at 24px or larger on white (3.6:1). |
| `tx-inverse` | `#faf8f5` | Text on slate and dark gradients. |
| `sr-slate` | `#2a2c33` | Primary button fill. |
| `sr-black` | `#141414` | Near-black fill. |
| `code-bg` | `#fafafa` | Code block background. |
| `code-keyword` | `#3333cc` | Code keywords and links. |
| `code-string` | `#496d21` | Code strings. |
| `code-constant` | `#a5460f` | Code constants. |
| `code-function` | `#212191` | Code function names. |
| `sr-indigo-50` | `#fafcff` | Icon tiles, badge fill, bottom of white-to-tint washes. Fill or decoration, not text (1.0:1). |
| `sr-indigo-100` | `#e8effc` | Agent chat bubble. Fill or decoration, not text (1.2:1). |
| `sr-indigo-200` | `#d2dff9` | Badge border and top glow in the stage wash. Fill or decoration, not text (1.3:1). |
| `sr-indigo-300` | `#a7c0f1` | Fill or decoration, not text (1.8:1). |
| `sr-indigo-400` | `#81a0e9` | Fill or decoration, not text (2.6:1). |
| `sr-indigo-500` | `#6a88e2` | Hairline glow, active code-tab bar. Large text or icons only on white (3.4:1). |
| `sr-indigo-600` | `#556adc` | Interactive accent: focus ring, active tab text, check icons. Text-safe on white (4.7:1). |
| `sr-indigo-700` | `#4250d5` | Icon ink on indigo-50. Text-safe on white (6.3:1). |
| `sr-indigo-800` | `#3333cc` | Link hover, inline skill tags. Text-safe on white (8.4:1). |
| `sr-indigo-900` | `#212191` | Hero eyebrow and announcement link. Text-safe on white (12.4:1). |
| `sr-indigo-950` | `#11115b` | Text-safe on white (16.7:1). |
| `sr-orange-50` | `#fffbfa` | Fill or decoration, not text (1.0:1). |
| `sr-orange-100` | `#feede6` | Human or caller chat bubble. Fill or decoration, not text (1.1:1). |
| `sr-orange-200` | `#fddcce` | Fill or decoration, not text (1.3:1). |
| `sr-orange-300` | `#f9bb9e` | Fill or decoration, not text (1.7:1). |
| `sr-orange-400` | `#f59970` | Fill or decoration, not text (2.2:1). |
| `sr-orange-500` | `#f38858` | Fill or decoration, not text (2.5:1). |
| `sr-orange-600` | `#ee7944` | Fill or decoration, not text (2.8:1). |
| `sr-orange-700` | `#e96c2f` | Large text or icons only on white (3.2:1). |
| `sr-orange-800` | `#e6651b` | Saffron at full strength, for gradients only. Large text or icons only on white (3.4:1). |
| `sr-orange-900` | `#a5460f` | Text-safe on white (6.0:1). |
| `sr-orange-950` | `#682906` | Text-safe on white (11.0:1). |
| `sr-green-50` | `#f2f8eb` | Fill or decoration, not text (1.1:1). |
| `sr-green-100` | `#e3f1d8` | Positive status fill. Fill or decoration, not text (1.2:1). |
| `sr-green-200` | `#c8e4b0` | Fill or decoration, not text (1.4:1). |
| `sr-green-300` | `#acd587` | Fill or decoration, not text (1.7:1). |
| `sr-green-400` | `#90c85b` | Fill or decoration, not text (2.0:1). |
| `sr-green-500` | `#83c040` | Fill or decoration, not text (2.2:1). |
| `sr-green-600` | `#6ea335` | Large text or icons only on white (3.0:1). |
| `sr-green-700` | `#496d21` | Text-safe on white (6.0:1). |
| `sr-green-800` | `#385418` | Text on green-100. Text-safe on white (8.6:1). |
| `sr-green-900` | `#263d0e` | Text-safe on white (12.0:1). |
| `sr-green-1000` | `#152605` | Text-safe on white (16.0:1). |
| `sr-pink-50` | `#fceaf0` | Fill or decoration, not text (1.2:1). |
| `sr-pink-100` | `#f9d5e1` | Fill or decoration, not text (1.3:1). |
| `sr-pink-200` | `#efabc5` | Middle stop of the warm card glow. Fill or decoration, not text (1.9:1). |
| `sr-pink-300` | `#e380a8` | Fill or decoration, not text (2.7:1). |
| `sr-pink-400` | `#d4508e` | Large text or icons only on white (3.9:1). |
| `sr-pink-500` | `#b12060` | Text-safe on white (6.5:1). |
| `sr-pink-600` | `#9d2055` | Text-safe on white (7.6:1). |
| `sr-pink-700` | `#871f4b` | Text-safe on white (9.0:1). |
| `sr-pink-800` | `#731e3f` | Text-safe on white (10.6:1). |
| `sr-pink-900` | `#611c35` | Text-safe on white (12.2:1). |
| `sr-pink-950` | `#4d192c` | Text-safe on white (14.1:1). |
| `sr-red-50` | `#fde7e2` | Fill or decoration, not text (1.2:1). |
| `sr-red-100` | `#f8d1c6` | Fill or decoration, not text (1.4:1). |
| `sr-red-200` | `#eba18f` | Fill or decoration, not text (2.1:1). |
| `sr-red-300` | `#db715c` | Large text or icons only on white (3.2:1). |
| `sr-red-400` | `#c43d2b` | Text-safe on white (5.2:1). |
| `sr-red-500` | `#b81514` | Errors. Text-safe on white (6.7:1). |
| `sr-red-600` | `#a21913` | Text-safe on white (7.8:1). |
| `sr-red-700` | `#781a11` | Text-safe on white (10.7:1). |
| `sr-red-800` | `#781a11` | Text-safe on white (10.7:1). |
| `sr-red-900` | `#52170e` | Text-safe on white (14.1:1). |
| `sr-red-1000` | `#3e140b` | Text-safe on white (16.0:1). |
| `sr-yellow-50` | `#fff8e6` | Fill or decoration, not text (1.1:1). |
| `sr-yellow-100` | `#fff0cf` | Fill or decoration, not text (1.1:1). |
| `sr-yellow-200` | `#ffe8b7` | Fill or decoration, not text (1.2:1). |
| `sr-yellow-300` | `#ffcb79` | Fill or decoration, not text (1.5:1). |
| `sr-yellow-400` | `#ffb94a` | Marigold glow in gradients. Fill or decoration, not text (1.7:1). |
| `sr-yellow-500` | `#feb12b` | Fill or decoration, not text (1.8:1). |
| `sr-yellow-600` | `#df9c2a` | Fill or decoration, not text (2.4:1). |
| `sr-yellow-700` | `#c08827` | Large text or icons only on white (3.1:1). |
| `sr-yellow-800` | `#a27224` | Large text or icons only on white (4.2:1). |
| `sr-yellow-900` | `#6b4c1c` | Text-safe on white (7.8:1). |
| `sr-yellow-950` | `#362813` | Text-safe on white (14.3:1). |
| `sr-grey-50` | `#f9f9f9` | Fill or decoration, not text (1.1:1). |
| `sr-grey-100` | `#f5f5f5` | Fill or decoration, not text (1.1:1). |
| `sr-grey-200` | `#f0f0f0` | Fill or decoration, not text (1.1:1). |
| `sr-grey-300` | `#e6e6e6` | Fill or decoration, not text (1.2:1). |
| `sr-grey-400` | `#cccccc` | Fill or decoration, not text (1.6:1). |
| `sr-grey-500` | `#b3b3b3` | Fill or decoration, not text (2.1:1). |
| `sr-grey-600` | `#999999` | Fill or decoration, not text (2.8:1). |
| `sr-grey-700` | `#666666` | Text-safe on white (5.7:1). |
| `sr-grey-800` | `#525252` | Text-safe on white (7.8:1). |
| `sr-grey-900` | `#3d3d3d` | Text-safe on white (10.9:1). |
| `sr-grey-950` | `#292929` | Text-safe on white (14.5:1). |

### Spacing

| Token | Value | Use |
|---|---|---|
| `space-1` | `4px` | Base unit. |
| `space-1.5` | `6px` | Glass frame inset, tight icon gaps. |
| `space-2` | `8px` | Most common gap: icon to label, row padding. |
| `space-2.5` | `10px` | Composer inner gap, button block padding. |
| `space-3` | `12px` | Row gap, tab block padding. |
| `space-3.5` | `14px` | Bubble and option-row padding. |
| `space-4` | `16px` | Card inner gap, composer padding. |
| `space-5` | `20px` | Button inline padding. |
| `space-6` | `24px` | Hero button and tab inline padding. |
| `space-8` | `32px` | Feature card padding. |
| `space-10` | `40px` | Large card padding. |
| `section-inner-sm` | `32px` | Heading to content, mobile. |
| `section-inner` | `48px` | Heading to content, desktop. |
| `section-gap-sm` | `96px` | Between sections, mobile. |
| `section-gap` | `128px` | Between sections, desktop. |
| `width-mx` | `1400px` | Max content width. Below it, content is 10/12 of the viewport. |

### Radius

| Token | Value | Use |
|---|---|---|
| `radius-xs` | `2px` | Tiny marks. |
| `radius-sm` | `4px` | The tail corner of a chat bubble. |
| `radius-md` | `6px` | Inline tags. |
| `radius-lg` | `8px` | Media, chips, mobile cards. |
| `radius-xl` | `12px` | Default card, badge, icon tile, code block. |
| `radius-2xl` | `16px` | Composer field, chat bubble, option row. |
| `radius-3xl` | `24px` | Composer shell, glass stage. |
| `radius-4xl` | `32px` | Largest cards. |
| `radius-full` | `9999px` | Every button and filter pill. |

### Shadow

| Token | Value | Use |
|---|---|---|
| `shadow-button-dark` | `inset 0 1px 0 rgba(255,255,255,0.4), inset 0 -2px 0 rgba(0,0,0,0.2)` | Primary button: lit top edge, pressed bottom edge. |
| `shadow-button-light` | `inset 0 2px 0 rgba(200,200,200,0.1), inset 0 -1px 0 rgba(0,0,0,0.05)` | Secondary button. |
| `shadow-bubble-agent` | `inset 0 2px 8px rgba(99,102,241,0.3)` | Agent bubble inner glow. |
| `shadow-bubble-user` | `inset 0 2px 8px rgba(249,115,22,0.3)` | Caller bubble inner glow. |
| `shadow-panel` | `0 2px 6px rgba(31,31,31,0.03)` | Inset panels. |
| `shadow-sm` | `0 1px 3px rgba(0,0,0,0.08)` | Small floating elements. |
| `shadow-card` | `0 0 40px 0 rgba(0,0,0,0.06)` | Floating card at rest. |
| `shadow-card-hover` | `0 8px 40px -4px rgba(0,0,0,0.12)` | Floating card on hover. |
| `shadow-lg` | `0 12px 40px -8px rgba(0,0,0,0.12)` | Menus and dialogs. |
| `shadow-focus` | `0 0 0 3px rgba(165,187,252,0.15)` | Soft input focus halo. Pair it with the solid outline. |

### Gradient

| Token | Value | Use |
|---|---|---|
| `gradient-button-dark` | `linear-gradient(180deg, #3a3f5c 0%, #1e2033 100%)` | Hero primary button. |
| `gradient-button-light` | `linear-gradient(180deg, #ffffff 0%, #f0f1f5 100%)` | Hero secondary button. |
| `gradient-night` | `linear-gradient(180deg, #13121e 0%, #a5bbfc 116.55%)` | Closing call-to-action band. |
| `gradient-glow` | `linear-gradient(180deg, #c7d2fe 0%, #a5b4fc 30%, #818cf8 50%, #a5b4fc 70%, #c7d2fe 100%)` | Blurred 80px behind the glass stage. |
| `gradient-glass` | `linear-gradient(180deg, rgba(0,0,0,0.15) 0%, rgba(0,0,0,0.05) 100%)` | Glass stage frame, with a 24px backdrop blur. |
| `gradient-hairline` | `radial-gradient(circle, #6a88e2 0%, rgba(106,136,226,0) 100%)` | 1px rules above and below the eyebrow. |
| `gradient-tint` | `linear-gradient(180deg, #ffffff 0%, #fafcff 60%, #e8effc 100%)` | Feature panel that fades to indigo at the foot. |
| `gradient-orange` | `linear-gradient(180deg, #d5650f 0%, #eaaf1c 100%)` | Saffron to marigold. |
| `gradient-blue` | `linear-gradient(180deg, #bed2ff 0%, #393cc1 100%)` | Sky to indigo. |
| `gradient-green` | `linear-gradient(180deg, #89b95b 0%, #293a18 100%)` | Leaf to forest. |
| `gradient-pink` | `linear-gradient(180deg, #f581a6 0%, #76123d 100%)` | Rose to wine. |

### Duration

| Token | Value | Use |
|---|---|---|
| `duration-instant` | `100ms` | Immediate feedback. |
| `duration-fast` | `150ms` | Colour changes, press-in. |
| `duration-normal` | `200ms` | Pills, rows, card borders. |
| `duration-moderate` | `300ms` | Fades. |
| `duration-button` | `350ms` | Button hover and release. |
| `duration-slow` | `500ms` | Panel movement. |
| `duration-expand` | `650ms` | Accordion panel resize. |
| `duration-entrance` | `700ms` | Scroll entrance. |

### Easing

| Token | Value | Use |
|---|---|---|
| `ease-standard` | `cubic-bezier(0.4, 0, 0.2, 1)` | Default. |
| `ease-out` | `cubic-bezier(0, 0, 0.2, 1)` | Tabs and pills. |
| `ease-emphasized` | `cubic-bezier(0.2, 0, 0, 1)` | Buttons, expanding panels. The signature curve. |

### Type styles

| Class | Family | Size | Line height | Weight | Tracking |
|---|---|---|---|---|---|
| `hero` | serif | 64px | 1.05 | 425 | -1.6px |
| `section` | serif | 36px | 1.2 | 525 | -0.72px |
| `button-display` | serif | 16px | 1.5 | 525 | 0px |
| `title-xl` | sans | 28px | 1.5 | 525 | -1px |
| `title-lg` | sans | 26px | 1.2 | 425 | 0px |
| `title-md` | sans | 20px | 1.3 | 525 | -0.3px |
| `title-sm` | sans | 18px | 1.3 | 525 | 0px |
| `lead` | sans | 20px | 1.75 | 425 | 0px |
| `body` | sans | 16px | 1.6 | 425 | 0px |
| `control` | sans | 16px | 1.5 | 525 | 0px |
| `chat` | sans | 15px | 1.35 | 425 | 0px |
| `supporting` | sans | 14px | 1.55 | 425 | 0px |
| `label` | sans | 12px | 1.55 | 425 | 0px |
| `overline` | sans | 12px | 1.33 | 525 | 2px |
| `column-label` | mono | 12px | 1.5 | 425 | 0px |
| `code` | code | 12px | 1.8 | 425 | 0px |
