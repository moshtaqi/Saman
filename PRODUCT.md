# Product

<!-- impeccable:product-schema 1 -->

## Platform

Native Windows desktop (Electron); the renderer is a local React interface, not a hosted web product.

## Users

Individual Persian-speaking Windows users who plan their days, track habits and focused work, and rely on an accurate Jalali calendar and Iranian holidays.

## Product Purpose

Saman is a private, offline-first Persian productivity planner. It brings daily and weekly planning, tasks, focus sessions, habits, notes, statistics, and an updatable Iranian calendar into one desktop application. Success means a user can understand today, commit to the next action, and maintain a useful personal record without an account or external service.

## Positioning

Saman combines Persian-first language and RTL interaction with Jalali-native scheduling, Iranian occasions and holidays, and local-only personal data in a dedicated Windows application.

## Operating Context

The product is used repeatedly throughout the day on a personal Windows computer: checking today's plan, adding or rescheduling work, running Pomodoro sessions, reviewing the month, recording habits, and writing notes. Keyboard shortcuts and offline availability are material parts of the workflow.

## Capabilities and Constraints

- Preserve every existing route, workflow, keyboard shortcut, local persistence boundary, and Electron desktop capability.
- Jalali dates remain canonical; Gregorian display is optional and Iranian event data remains refreshable with a validated offline fallback.
- The application remains React, TypeScript, Vite, Tailwind CSS, Zustand, and Electron.
- Windows packaging includes installer and portable builds. Public releases require Authenticode signing and a configured HTTPS update feed.
- The redesign may replace the entire visual system but must not remove or obscure familiar planner affordances, task state, or calendar meaning.
- The interface must remain responsive for narrow windows and usable without network access.

## Brand Commitments

- Product name: سامان / Saman Persian Planner.
- Persian is the primary interface language and RTL is the primary reading direction.
- Dark neo-brutalism is the binding visual direction for the replacement identity.
- The existing geometric droplet mark may be redrawn in the new system but must remain recognizable.

## Evidence on Hand

- Working application and product copy under `src/`.
- Existing geometric icon at `public/icon.svg`.
- Bundled and refreshable Iranian calendar data under `src/lib/holidays/` and `electron/calendar-*`.
- No testimonials, commercial claims, customer logos, or external brand assets are available and none should be invented.

## Product Principles

- Persian-first, never translated as an afterthought.
- Daily action stays clearer than decorative expression.
- Personal data remains local and understandable.
- Calendar trust is visible: dates, holidays, freshness, and fallbacks are explicit.
- Fast keyboard and pointer workflows receive equal care.

## Accessibility & Inclusion

Maintain keyboard navigation, visible focus, semantic labels, high contrast, reduced-motion behavior, and readable Persian typography across desktop and narrow layouts.
