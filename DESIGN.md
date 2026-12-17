# Recall design rules (app)

The base system (type, spacing, radii, orbs, motion, copy) is described in `docs/design-base.md`. This file
holds what changed since: the surfaces are no longer flat. Where the two disagree (its rules 1 and 2,
"everything else is opaque and flat"), this file wins. Tokens live in `src/renderer/src/styles/tokens.css`;
never hard-code a surface.

## Materials

Nothing is flat white. Every surface takes one of these, by what it is:

| Material | Tokens | For |
|---|---|---|
| Glass | `--glass-bg`, `--glass-filter`, `--glass-edge` | What floats over the screen: dock, home capsules, zoom controls |
| Thick glass | `--glass-thick-bg`, `--glass-thick-filter` | What opens over the screen and is read: side sheets, palette, dialogs, sticky search fields |
| Card | `--card-bg`, `--card-edge` | A group of content on the page: settings groups, results, notices, tables |
| Soft paper | `--paper-soft-bg`, `--paper-soft-edge` | Text read at length inside glass: fact groups in a sheet, your own messages in a chat |
| Control | `--ctl-bg`, `--ctl-bg-hover`, `--ctl-edge` | Buttons, chips, selects, small tiles: lit pills, no blur |
| Ink control | `--ctl-ink-bg`, `--ctl-ink-edge` | The one main action of a screen. Nothing else is solid ink; a selected chip is a ringed light pill |
| Well | `--ctl-well-bg`, `--ctl-well-edge` | A recessed track holding one raised control (segmented) |
| Field | `--field-bg`, `--field-edge`, `--field-edge-focus` | Text inputs |

A message excerpt may take a faint tint of its sender's orb colour (`--excerpt-tint`), never more than a tint:
orbs will carry profile photos.

## Rules

1. **Never a card inside a card.** A surface with its own background and edge (card, soft paper, glass,
   well) does not hold another one. Inside a card, group with spacing, a hairline or a label; rows may
   light up on hover, and controls (buttons, chips, pills, fields, a segmented with its well) are fine.
   A sheet is the one container allowed to hold cards. Things that would be cards elsewhere (message
   excerpts, stat tiles) lie flat when they land inside a card, and stand alone when they do not.
2. **One main action per screen in ink.** Selected states use a ring or a raised light pill, not ink.
3. **Blur is for what floats.** Cards and controls on the page use gradients and lit edges without
   `backdrop-filter`; there are dozens of them.
4. **No system scrollbars.** Thin quiet thumbs everywhere (`base.css`); sheets hide theirs and fade
   their edges with `.sheet-scroll`.
