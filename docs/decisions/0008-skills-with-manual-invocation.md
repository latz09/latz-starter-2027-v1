# 0008. Skills, run only when typed

**Status:** Accepted (starter 1.1.0)

**Decision:** Claude Code workflows are skills in `.claude/skills/<name>/SKILL.md`
(not `.claude/commands/`), each with `disable-model-invocation: true`, so they run
only when Jordan types `/theme`, `/schema`, `/section`, `/promote`, `/review`, `/retro`.

**Why:** Skills can carry supporting files (`patterns.md`, `seed.md`). Manual
invocation keeps big, multi-step workflows from starting because Claude guessed
they were relevant.

**Consequences:** New workflows are skills with `disable-model-invocation: true`.
Don't write a skill Claude can trigger on its own unless that is the point.
