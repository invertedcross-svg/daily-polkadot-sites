# Stage 0: orient

Time: 15 minutes. You leave this stage knowing what has been built, what the machine can do, and what the last build got wrong.

## Steps

1. Read `recipe/ref/environment.md`.
2. Read the last three rows of the table in `README.md` and the table in `docs/ideas.md`: every earlier product's person, problem and shape, and which shapes are retired or untried.
3. Run `node tools/design/draw.mjs barred`. It prints what recent builds used on each design axis. Values that start with `x-` belong to the 16 builds made before the draw existed. You do not act on any of it yet. It is here so the pitch does not assume a look.
4. Read the newest `apps/*/RETRO.md` and `recipe/proposals.md`: what the last build's reviewers caught. If no build has a `RETRO.md` yet, skip this.
5. Read the first column of `ECOSYSTEM.md`: which earlier products expose a contract yours could read. Open a row only if a pitch needs it.
6. Read the newest "Probe Paseo" report for what is live on the chains (`recipe/ref/environment.md`, "The probe report"). A report up to 7 days old is fine. Start a new run only if it is older.

You pick the product in stage 1, so the app folder does not exist yet. Stage 1 step 6 creates it and starts `LOG.md`.

## Exit check

This stage has no check you can run when you finish it, because the folder does not exist yet. Keep this line and write it into `LOG.md` when stage 1 step 6 creates the folder. `node tools/recipe/check.mjs apps/<dir> orient` passes from then on:

```
2026-12-22 orient done. Last retro: <one clause, or "none yet">. Untried shapes: <list>.
```
