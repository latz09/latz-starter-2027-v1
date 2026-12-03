# 0014. Seeding: fill-empty only, Jordan runs it

**Status:** Accepted (starter 1.3.0)

**Decision:** Page copy lives in `docs/seed/*.json`. `npm run seed` writes it into
Sanity as published documents, filling only empty fields and never overwriting a
Studio edit. Arrays that already have anything in them are left alone, and every
draft it touches is named in the output. `--force` overwrites and is Jordan's call.
Claude runs only `npm run seed -- --dry-run ...` and `npm run seed -- --init
<slug>` (which only writes a local skeleton file and never touches Sanity); the
real seed is Jordan's step.

**Why:** The seed must be safe to re-run after the client starts editing, and a
write to Sanity is a decision a human makes.

**Consequences:** Never run a real seed or `--force` from Claude. Missing copy is
left out with a `_todo` note, never lorem ipsum. Images are skipped for now.
