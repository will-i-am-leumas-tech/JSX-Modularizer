# jsx-slicer 🔪

A safe, **no‑AI** code‑mod that splits a very large JSX file into smaller, reusable components using AST heuristics. It targets **repeat JSX structures** and **big self‑contained blocks**, infers props, and rewrites your file with imports + generated components.

> Philosophy: be conservative so we **don't break behavior**. We only extract blocks that look safe (no hooks inside, no setState setters captured).

## Quickstart

1.  **Install:**

    ```bash
    npm i -g jsx-slicer
    ```

2.  **Run on a big file:**

    ```bash
    jsx-slicer --in src/BigComponent.jsx --out ./refactored
    ```

3.  **Check the output:**

    The `./refactored` folder will contain:
    *   `BigComponent.jsx` (rewritten with imports)
    *   `components/` (folder with extracted components)
    *   `index.js` (barrel file)

## What it does

- Parses your component (Babel).
- Scans the returned JSX tree and finds:
  - **Duplicates**: repeated subtrees (same tag/shape) → extracted into one component, reused many times.
  - **Singletons** (optional): a very large subtree can be extracted if you pass `--allow-singletons`.
- **Props inference**: any free identifiers used inside the block (but declared outside) become props.
- Skips risky blocks that contain **React hooks**.
- Writes the transformed entry file + a `/components` folder with generated components.

## Usage

```bash
jsx-slicer --in src/LargeComponent.jsx --out ./refactor --min-size 40 --min-dupes 2 --component-prefix AutoPart --print-plan
```

- `--min-size`: minimum AST node count to consider for extraction.
- `--min-dupes`: min repeats for a block to be considered a "duplicate".
- `--allow-singletons`: also extract big unique chunks.
- `--keep-locals`: less-aggressive hashing (fewer merges).
- `--jsx-root`: name of the default-exported component if not obvious.
- `--print-plan`: print the extraction decisions as JSON.

## Example

```bash
npm run test
```

This will run a dry analysis on `example/Input.jsx` (add your own).

## Safety heuristics (why it won’t break stuff easily)

- **No hooks**: subtrees calling `useXxx` are **not** extracted.
- **No setState capture**: identifiers matching `set[A-Z]` are not passed as props.
- **Free-identifier props**: variables referenced in a block but declared outside are passed as props (read-only data or callbacks).
- **Largest-first extraction**: avoid overlapping replacements.

## Limits & caveats

- **Stateful subtrees** (local `useState` etc.) are not extracted.
- **Context**/refs/custom hooks inside subtrees prevent extraction.
- Very dynamic render branches may be skipped.
- Prop types/TS types are not synthesized (yet).

## Roadmap

- Safer detection of refs/context.
- Type-driven prop maps (TS).
- CSS colocation detection.