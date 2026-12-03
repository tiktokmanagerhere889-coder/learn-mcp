# Tool design comparison: bad vs good

## Bad design (deliberately)

A vague tool named `add`:

- **Name:** `add` — meaningless, gives the model no signal about what it does.
- **Description:** "Adds a note." — no context about purpose, domain, or when to use it.
- **Schema:** accepts a single loosely-typed `data: z.any()` field.

The model had to guess the intent, format and usage — too much ambiguity led to poor tool selection.

## Good design

- **Name:** `create_note` — specific and domain-aligned.
- **Description:** Clearly states it creates an account note, with details on required metadata.
- **Schema:** Tight `title` (1–200 chars), `body` (1–5000 chars), optional `account`, optional enum `category`.

The good design gives the model precise guidance and validation, leading to correct calls.
