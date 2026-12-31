# Vouch — Design direction (redesign)

## Concept: "The Fork"
Every rating takes one of two roads. 4–5 stars go public (Google). 1–3 stars go private (the owner's inbox).
The fork is the product, so it becomes the mark, the signature diagram and the motion language.

- **Mark:** a V drawn as a fork. The left arm is gold (the public road), the right arm is sky (the private road), joined at one point.
- **Signature moment (dashboard):** "The Fork" diagram on the overview. Requests flow in from the left, split at the
  rating node, and travel to Google or to the private inbox. The counts on each road are live data. Dots travel the
  roads (paused under `prefers-reduced-motion`).
- **Signature moment (customer page):** the stars are one continuous ribbon. Hover/tap previews fill it; the chosen
  rating locks with a short spring. 4–5 → the ribbon runs out to the right as the "Opening Google…" progress line
  (navigation still fires immediately, no extra step). 1–3 → a sealed private note unfolds. Google is never named on
  that path or before a choice.

## Style
Named direction (from the web-anti-generica skill, estilos.md): **Swiss poster grid + data as design**.
Linear is only the bar for finish, never the template: no dark sidebar app, no floating glass cards.
- Cool paper canvas (#EEF0F3, never beige/cream), ink rules (1px) that keep the grid visible.
- A masthead with a numbered index (01 Overview … 07 Import) instead of a sidebar.
- Sections are ruled, not boxed. Giant expanded numerals for the score and the fork counts.
- The fork drawn as thick poster strokes: ink (requests), gold (public road), sky (private road).
- Hard offset shadows in gold on the command palette and toasts as the one ornament.

## Palette
| Token | Paper (default) | Ink (dark) | Meaning |
|---|---|---|---|
| bg | #EEF0F3 | #0C0D10 | canvas |
| rule / ink | #0D0E11 | #E9EAEE | grid lines, primary button, requests road |
| **gold** | #FFC53D (fill) / #8A5A00 (text) | #FFC53D | public road, hover sweep, highlights |
| **sky** | #1D74C2 / line #3D9BE9 | #7CC4FF | private road, private inbox |
| ok / danger | #0F7A47 / #C8321F | #52D18F / #FF7B69 | status only |

## Type
- Display: **Archivo** variable, expanded width (112–125%), weight 640–700, tight tracking.
- UI: **Instrument Sans**. Numbers, labels, ids: **Geist Mono** (tabular, uppercase labels).

## Density
Owner desk: editorial-dense, ruled lists. Customer page: one decision per screen, 76px-tall star cells, 58px buttons.

## Motion score
| Where | Device | Why |
|---|---|---|
| First load | Mark draws itself, 3px gold progress bar, skeletons in the exact shape | perceived speed |
| Overview (signature) | The three roads draw in sequence, then light dots travel them; score and counts roll like an odometer; meter segments fill one by one | the product, as a picture |
| Navigation | Gold underline slides under the numbered index (spring); headline enters through a mask | orientation |
| Lists | Rows slide right with a gold edge on hover; drawer slides from the right | continuity |
| Actions | Buttons press (scale .97); primary button fills with gold from the left; toast with drawn check | feels expensive |
| Keyboard | Ctrl/⌘K command palette, 1–7 jump to sections, visible focus rings | pro tool |
| Customer stars | Each cell fills gold from the bottom in sequence, the chosen star springs; 4–5 → gold progress line while Google opens; 1–3 → cells turn ink and the private note unfolds | signature |

All motion 120–260ms, transform/opacity only, disabled by `prefers-reduced-motion`.

## Rules kept
No business logic or API changes. Rating rules unchanged (4–5 → Google immediately; 1–3 → private only; no Google before a choice).
Custom SVG icons only. No gradients behind text blocks. No emojis.

## References (Biblioteca Webs Premium v2, via web-anti-generica)
Vercel (engineering minimalism, giant type on a quiet canvas), Haven Constructions (oversized type in one colour, contractor-adjacent), Linear (finish level only).
