# 06 — API Specification

There is no public package API yet — `BrainCanvas` is an internal
component. Its effective contract:

## `BrainCanvas` (organism)

- Client component; renders the full interactive scene plus the control
  pill (particle count, play/pause).
- No props required for the default experience; all tuning constants
  (`PARTICLE_COUNTS`, `BRAIN_MODEL_URL`) live at the top of the file.

## Controls

| Input                     | Effect                                            |
| ------------------------- | ------------------------------------------------- |
| Pointer move over canvas  | `uPointer` ripple; `uHover` swell                  |
| Arrow keys (canvas `hot`) | Orbit `userYaw`/`userPitch`                        |
| Space (canvas `hot`)      | Toggle RAF loop (`playing`)                        |
| H (canvas `hot`)          | Toggle head sphere (`headOn`)                      |
| Control pill              | Particle count 10k / 100k / 1M → full scene remount |

## Failure contract

- WebGL unavailable or `brain.glb` fails → graceful no-op (no crash).
- `prefers-reduced-motion` → exactly one static `frame()`, no RAF loop.
