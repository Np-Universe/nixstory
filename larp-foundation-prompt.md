# Prompt untuk Antigravity — LARP App: Fondasi

Clone the current NORA/NixoVerse mobile project folder into a new standalone project called `larp` (separate repo/folder, not inside the NixoVerse monorepo). This is a completely separate personal app — do not leave any reference, import, or leftover connection to the original NixoVerse/NORA Supabase project, tool-calling logic, or persona.

## Strip from the clone
- Remove all NixFin/NixTrack/NixDate tool-calling logic and their permission-gate system
- Remove NORA's hardcoded persona/system prompt (name, gw/lo speech style, cyberpunk tone)
- Remove any NixoVerse-specific branding, currency (LUMEN), or cross-app references
- Keep: the core chat UI shell, message list rendering, Ollama Cloud API integration pattern, and general app navigation structure — these are the reusable parts

## Supabase setup
Set up a brand new Supabase project for this app (not the existing NixFin project). Schema:

- `characters` table: id, fictional character name, user's fictional name (for this character's story), backstory/story text, personality/traits text, do's/don'ts text, created_at, is_paused (boolean, default false)
- `messages` table: id, character_id (FK), sender ('user' or 'ai'), action_text (nullable — optional field), message_text, created_at

Keep it simple — single continuous linear message history per character (no multi-session/multi-storyline branching for now).

## Auth — 3-layer, strict
Implement in sequence, all three required, no skip option:
1. PIN entry (reuse the existing PIN auth pattern from NixoVerse if compatible, otherwise implement fresh)
2. Fingerprint/biometric auth (native Android biometric prompt)
3. A personal security question with a stored answer, checked as the final gate

Only after all three pass does the user reach the character list screen.

## Character list & CRUD
- Main screen: list of existing characters (card per character, showing character name)
- "Add Karakter" button opens a form with fields: character name, user's fictional name, story/backstory, personality
- After submit, send the raw input to the AI model for an "adjustment" pass — have it clean up and refine the wording/structure of story and personality fields, then show the refined version for the user to confirm/edit before final save (don't silently overwrite without letting him see the AI's version first)
- Tapping a character opens its chat room

## Chat room UI
- Message bubbles must visually separate action and pesan (message) when both are present — action styled distinctly (e.g. italic or bracketed) from the dialogue text, for both user and AI messages
- Input area: a message text field (always present) plus a toggleable "action" field (off by default, user can enable it per-turn via a toggle/icon) — when enabled, shows a separate action input above/alongside the message input
- Navbar per character: a Start/Pause toggle button reflecting and controlling `is_paused` in the `characters` table
  - When paused: disable the message send button and action input entirely (visually greyed out), and skip any AI generation calls
  - When started: normal input enabled

## System prompt construction
Build the system prompt dynamically per character from its stored fields (character name, user's fictional name, backstory, personality, do's/don'ts), plus a base RP instruction block that tells the model to:
- Stay in character at all times
- Always respond in the action/pesan split format (output should clearly separate the character's action from their spoken dialogue, matching the app's message structure)
- Not break immersion with meta-commentary, disclaimers, or out-of-character text

Model stays Ollama Cloud Gemma, same setup pattern as NORA's current integration.

## Out of scope for this prompt (do not implement yet)
- Autonomous/proactive AI improvisation without user input — that's a separate follow-up feature, not part of this foundation
- Any background execution, push notifications, or pg_cron-style scheduling
