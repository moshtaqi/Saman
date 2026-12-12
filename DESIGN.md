---
name: "سامان — Saman Persian Planner"
description: "A dark neo-brutalist Persian planning ledger built like a printed daily operating board."
colors:
  near-black: "#090909"
  ledger-surface: "#101010"
  raised-surface: "#1d1d1b"
  warm-bone: "#f4f0e6"
  ink-secondary: "#d7d2c6"
  ink-muted: "#aaa69d"
  rule-translucent: "rgb(244 240 230 / 0.22)"
  acid-yellow: "#f4e84a"
  acid-wash: "rgb(244 232 74 / 0.16)"
  press-cobalt: "#3157f6"
  hot-pink: "#ff3f70"
  mint: "#31d5a2"
  mint-wash: "rgb(49 213 162 / 0.15)"
  danger: "#ff4f61"
  holiday-wash: "rgb(255 63 112 / 0.18)"
  holiday-ink: "#ff7298"
typography:
  display:
    fontFamily: "Lalezar, Vazirmatn FD, Vazirmatn, sans-serif"
    fontSize: "clamp(3.5rem, 6vw, 6rem)"
    fontWeight: 400
    lineHeight: 0.82
    letterSpacing: "-0.04em"
  headline:
    fontFamily: "Vazirmatn FD, Vazirmatn, 'Segoe UI', Tahoma, sans-serif"
    fontSize: "clamp(1.75rem, 4vw, 3.25rem)"
    fontWeight: 950
    lineHeight: 1.1
    letterSpacing: "-0.035em"
  body:
    fontFamily: "Vazirmatn FD, Vazirmatn, 'Segoe UI', Tahoma, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 700
    lineHeight: 1.5
  label:
    fontFamily: "Vazirmatn FD, Vazirmatn, 'Segoe UI', Tahoma, sans-serif"
    fontSize: "0.6875rem"
    fontWeight: 900
    lineHeight: 1.2
rounded:
  square: "0"
  micro: "0.125rem"
spacing:
  xs: "0.5rem"
  sm: "0.75rem"
  md: "1rem"
  lg: "1.25rem"
  xl: "1.5rem"
components:
  button-primary:
    backgroundColor: "{colors.acid-yellow}"
    textColor: "{colors.near-black}"
    typography: "{typography.label}"
    rounded: "{rounded.square}"
    padding: "0 1.25rem"
    height: "2.5rem"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.ink-secondary}"
    typography: "{typography.label}"
    rounded: "{rounded.square}"
    padding: "0 1.25rem"
    height: "2.5rem"
  input-default:
    backgroundColor: "{colors.ledger-surface}"
    textColor: "{colors.warm-bone}"
    typography: "{typography.body}"
    rounded: "{rounded.square}"
    padding: "0.625rem 1rem"
  card-ledger:
    backgroundColor: "{colors.ledger-surface}"
    textColor: "{colors.warm-bone}"
    rounded: "{rounded.square}"
    padding: "1rem"
  nav-active:
    backgroundColor: "{colors.acid-yellow}"
    textColor: "{colors.near-black}"
    typography: "{typography.label}"
    rounded: "{rounded.square}"
    padding: "0.75rem"
---

# Design System: سامان

## Overview

**Creative North Star: "The Printed Operating Board"**

Saman is a dark neo-brutalist Persian daybook: near-black working surfaces hold a warm bone date poster, an acid-yellow action, and three offset-print work blocks. The interface should feel ruled, physical, and immediately legible—closer to a night-shift planning ledger assembled from inked paper and signboard slabs than to a polished consumer dashboard.

The daily hierarchy is deliberate. A large Jalali date poster establishes time, the ruled task ledger owns the primary workflow, and the cobalt, pink, and mint panels close the loop through week, focus, and habits. Expression is concentrated in those large landmarks; dense operational content remains high-contrast, square, and disciplined.

**Key Characteristics:**

- Persian-first RTL composition with Farsi-digit typography.
- Warm paper against near-black ink, punctuated by acid yellow and three saturated work colors.
- Square geometry, 2–3px rules, and hard offset shadows.
- Oversized Lalezar date typography paired with dense Vazirmatn FD controls and records.
- Restrained print grain and tiny misregistration cues, never gradients or atmospheric blur.
- Keyboard and pointer states expressed as physical press, lift, border, and color changes.

## Colors

The palette is a compact screen-print set: near-black and warm bone do most of the work; acid yellow marks global action and selection; cobalt, hot pink, and mint identify the three signature dashboard blocks.

### Primary

- **Acid Yellow** (`#f4e84a`): primary actions, active navigation, selection, scroll thumbs, focus outlines, and the date-number stamp. Always pair it with Near Black, never white.
- **Near Black** (`#090909`): application ground, chrome, hard-shadow ink, and text on light or saturated panels.

### Secondary

- **Press Cobalt** (`#3157f6`): the week/calendar block only; use Warm Bone for text.
- **Hot Pink** (`#ff3f70`): the focus block and display-type misregistration cue; use Warm Bone for text.
- **Mint** (`#31d5a2`): habits, success, and completed-state cues; use Near Black for text on solid mint.

### Tertiary

- **Danger Red** (`#ff4f61`): destructive actions and urgent error states.
- **Holiday Pink** (`#ff7298` over the dedicated holiday wash): Iranian holiday emphasis without competing with the primary action color.

### Neutral

- **Warm Bone** (`#f4f0e6`): primary light ink, strong rules, and the date-poster paper.
- **Ledger Surface** (`#101010`): the default content card and task-ledger surface.
- **Raised Surface** (`#1d1d1b`): recessed or interactive wells and secondary dark surfaces.
- **Secondary Ink** (`#d7d2c6`) and **Muted Ink** (`#aaa69d`): supporting text and compact metadata. Muted Ink is still functional copy, not decorative low-contrast gray.
- **Translucent Rule** (`rgb(244 240 230 / 0.22)`): quiet table rows and internal dividers; strong outer boundaries use solid Warm Bone.

**The One Acid Rule.** Acid Yellow means action, selection, or focus. Do not spread it across passive decoration.

**The Block Color Rule.** Cobalt, Hot Pink, and Mint are semantic landmarks, not a rotating palette for arbitrary cards.

## Typography

**Display Font:** Lalezar, falling back to Vazirmatn FD and Vazirmatn.
**Body Font:** Vazirmatn FD, falling back to Vazirmatn, Segoe UI, Tahoma, and sans-serif.

**Character:** Lalezar gives the Jalali poster the blunt mass of hand-cut display lettering. Vazirmatn FD carries every task, label, keyboard hint, and statistic with readable Persian forms and native Farsi digits.

### Hierarchy

- **Display** (400, fluid `3.5rem–6rem`, line-height `0.82`): weekday, day number, month, and other poster-scale date moments. The year may grow to `6rem–10rem` on wide dashboards. Use the implemented 1px pink/cobalt horizontal misregistration shadow only on this role.
- **Headline** (900–950, fluid `1.75rem–3.25rem`, tight tracking): route titles, the task-ledger title, and decisive section headings.
- **Title** (900, `1.125rem–1.5rem`): colored-block headings and modal titles.
- **Body** (700, usually `0.875rem`): tasks, field content, and operational prose. Short dashboard records are intentionally dense; longer notes should keep a readable line length.
- **Label** (800–900, `0.625rem–0.75rem`): metadata, column labels, badges, navigation captions, and keyboard help. Do not force Latin uppercase conventions onto Persian.
- **Numbers:** use Farsi digits through Vazirmatn FD and tabular figures where values align. Time and number-entry controls remain LTR with end alignment inside the RTL interface.

**The Two-Voice Rule.** Lalezar is for large poster moments, not controls or paragraphs; Vazirmatn FD owns the working interface.

## Layout

The root document is `dir="rtl"`. Reading order, text alignment, navigation placement, and start/end spacing must remain logical RTL. When a grid uses LTR solely to control its visual column order, every Persian content child explicitly restores RTL; never let a layout trick change reading behavior.

Desktop starts at `768px`: a sticky navigation slab uses `--desktop-sidebar-width` (`230px`) on the right, content fills the remaining width, and the fixed utility strip clears that same token. The strip and the sidebar version cell share `--desktop-utility-height` (`54px`), one top rule, one surface color, and one baseline so the bottom status rail reads continuously across the window. General route pages center at a maximum of 1180px with 24px padding. The dashboard centers at a maximum of 1280px with 12–24px responsive padding.

The dashboard stacks three layers: date poster, task ledger, then work blocks. At `1024px`, the poster becomes a three-column composition (`1fr / 1.25fr / 220px`). At `1280px`, the work blocks form an intentionally unequal three-column row (`1.18fr / 0.82fr / 1fr`). On shorter wide windows (`1280px+` and `920px` high or less), poster height and vertical gaps compress so the operating board remains usable without erasing hierarchy.

Below `1024px`, the poster year is removed and the date composition centers. Below `768px`, pages use 16px padding, the sidebar becomes a fixed five-item bottom bar, the route stage reserves 84px below scrolling content, the large add-task slab joins the vertical stack, utility columns collapse, and colored blocks stack. The Windows shell permits a 420px minimum width; layouts themselves remain sound down to 320px.

**The First-Screen Rule.** Today’s date, the add-task action, and the task ledger must stay ahead of secondary summaries at every width.

## Elevation & Depth

Depth is structural, never ambient. Surfaces are opaque and separated by hard black offset shadows plus explicit rules: canonical cards use 5px offsets, chrome slabs 6px, saturated panels 7px, the paper poster 8px, and modal sheets 10px. The pop layer combines an 8px black offset with a 2px Warm Bone outline. There are no soft shadows, gradients, glows, translucent panes, or backdrop blur.

Hover lifts a primary control slightly; active state moves it down and across by 4px and removes the shadow, making the control feel physically pressed. Most state transitions run for 150ms with `cubic-bezier(0.16, 1, 0.3, 1)`. Entry motion uses a restrained 280ms “stamp-in” reveal; reduced-motion mode collapses animation and transition durations.

**The Hard-Shadow Rule.** An offset must be crisp, unblurred, and paired with a visible edge. If it looks luminous or floating, it does not belong in this system.

**The Opaque-Slab Rule.** Every working and chrome surface is an opaque dark slab with an explicit rule; transparency and backdrop blur are outside the system.

## Shapes

The system is square by default. Route content forcefully neutralizes rounded utility classes to zero radius; the theme’s largest compatibility radius is only 2px. Use 1px rules for internal table structure and compact badges, 2px rules for controls and ordinary cards, and 3px rules for paper or saturated landmark panels.

Slight rotation is reserved for poster-like stamps such as the date numeral, greeting label, and mobile add-task slab. It should read as manual registration, not playful card scattering. Icons are outlined and geometric; the recognizable droplet mark remains the product signature.

Print texture is material, not imagery. `neo-print-grain.png` is a locally generated 512×512 transparent RGBA tile documented by `src/assets/neo-print-grain.json`; it has no external stock or copyrighted source. Apply it only through the print-surface overlay at 360px repeat size, 0.18 opacity, and multiply blending. The global ground also carries a very faint monochrome noise layer at 0.055 opacity.

**The Square Means Work Rule.** Do not soften dense operational content with pills, capsules, or rounded dashboard cards.

## Components

### Buttons

- **Shape:** square, with a 2–3px explicit border.
- **Primary:** Acid Yellow with Near Black text, heavy label type, and a 5px hard black shadow. Standard heights are 40px and 48px so compact actions remain comfortably targetable.
- **Hover / Active / Focus:** hover may lift by 2px; active moves 4px diagonally and loses its shadow; focus-visible is a 3px Acid Yellow outline with a 3px offset.
- **Ghost / Outline:** begin transparent with Secondary Ink; hover gains a strong rule and either Raised Surface or Warm Bone according to context.
- **Danger:** transparent red at rest, solid Danger Red with Near Black text on hover.
- **Disabled:** 40% opacity, no pointer interaction. Never remove the visible focus convention from enabled controls.

### Cards / Containers

- **Ledger Card:** Ledger Surface, 2px Warm Bone edge, 5px hard black offset, square corners. Use for task lists and dense working records.
- **Paper Poster:** Warm Bone with Near Black ink, 3px black edge, and 8px black offset. Reserve for the large date header.
- **Signature Blocks:** Cobalt/Week, Hot Pink/Focus, and Mint/Habits use 3px black edges, 7px offsets, compact 12px internal padding, and print grain.
- **Chrome Panel:** opaque Ledger Surface with a 2px strong rule and 6px shadow.

### Inputs / Fields

- **Style:** opaque Ledger Surface, 2px strong rule, square corners, 16px inline and 10px block padding.
- **Focus:** border changes to Acid Yellow and the well shifts to Raised Surface, while the global 3px focus outline remains visible.
- **Placeholder / Label:** Muted Ink for placeholder text; Secondary Ink for 12px labels.
- **Direction:** ordinary Persian text follows RTL; time and numeric values use LTR direction with end alignment.

### Navigation

Desktop navigation is a fixed-width right rail with heavy 14px Persian labels, line icons, and small LTR keyboard tags. The active item becomes an Acid Yellow slab, shifts 4px toward the content, and gains a 5px Warm Bone offset. Mobile navigation is a fixed five-column bottom bar; the active route uses the same Acid Yellow slab without rounded geometry.

### Segmented Controls, Toggles, and Badges

Segmented controls are radio groups inside a 2px ruled track. The selected segment is an Acid Yellow square slab; unselected segments stay transparent. Arrow-key movement honors RTL. Toggles use a 56×40px ruled target with a square 22px knob; position and color both communicate state. Badges are compact, square, 1px current-color labels with semantic neutral, accent, mint, danger, or holiday tones.

### Modal Sheets

Modals use an 80% black scrim and an opaque square sheet with a 3px strong rule and 10px hard shadow. On narrow screens they rise from the bottom and show a grab rule; from `640px` they center. Keep the dialog role, focus trap, initial focus, Escape close, scroll lock, and focus restoration intact.

## Do's and Don'ts

### Do:

- **Do** keep the Jalali date poster, task ledger, and secondary work blocks visually distinct and ordered by daily importance.
- **Do** preserve RTL semantics, logical start/end spacing, Farsi digits, LTR keyboard tags, and LTR time/number inputs.
- **Do** use square rules and hard offsets to communicate hierarchy and interaction.
- **Do** keep visible keyboard hints, semantic labels, pressed/checked states, focus traps, and the universal focus-visible outline.
- **Do** honor `prefers-reduced-motion`; in forced-colors mode, remove shadows but retain explicit system-color borders.
- **Do** use the procedural grain asset only on paper and signature color blocks, with its provenance file kept beside the source asset.

### Don't:

- **Don't** reintroduce glassmorphism, aurora gradients, transparency, backdrop blur, soft shadows, or glowing elevation.
- **Don't** round buttons, fields, navigation items, cards, sheets, badges, or ledger rows into capsules.
- **Don't** use Acid Yellow as passive decoration or recycle Cobalt, Hot Pink, and Mint across arbitrary cards.
- **Don't** use Lalezar for body copy, forms, task rows, or compact controls.
- **Don't** let print texture reduce text contrast, receive pointer events, or cover content interaction.
- **Don't** depend on color or hover alone; pair state with borders, position, text, icons, `aria-pressed`, `aria-checked`, or other semantic structure.
