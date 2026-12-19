# Phase 3: Portrait DTL Calibration - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-18
**Phase:** 3-Portrait DTL Calibration
**Areas discussed:** Calibration method, FOV and lens profile, Trust overlay and warnings, Leveling and IMU

---

## Calibration method

| Option | Description | Selected |
|--------|-------------|----------|
| Automatic + manual correction | Auto-fill ball origin, scale, IMU pitch/roll, phone heading target line; user confirms and can adjust | |
| Automatic only | No correction controls; block if ball or IMU is unavailable | ✓ |
| Alignment stick + ball, manual line | Detect stick for target line instead of phone heading | |

**User's choice:** Automatic only. The user also noted that a tee may not be used; the ball may be hit off a mat or grass.
**Notes:** The user asked what alignment needs and what the target line is. Answer: ball position (origin), scale from the 42.67 mm ball, target line/yaw from phone heading, pitch/roll from IMU, height from saved user entry. The user asked if automatic calibration is possible; answer: yes, using ball detection, IMU, heading, and nominal profile.

## FOV and lens profile

| Option | Description | Selected |
|--------|-------------|----------|
| Fixed nominal 9:16 profile | One nominal profile for the 1x lens, no user adjustment | ✓ |
| Nominal profile + optional override | Nominal profile plus user-entered FOV | |
| Try homography first, then nominal | Attempt focal recovery, fall back to nominal when unstable | |

**User's choice:** Fixed nominal 9:16 profile; main 1x rear lens only.
**Notes:** The user asked why FOV or lens profile adjustment is needed. Answer: 9:16 is frame shape; focal length is still needed to map pixels to angles and distance.

## Trust overlay and warnings

| Option | Description | Selected |
|--------|-------------|----------|
| Line, tee, refs, status badge | Target line, origin marker, confirmed reference points, trusted/check/warning badge with reason | ✓ |
| Line and tee only | No status badge | |
| Line, tee and full diagnostics | Also show residuals, sphere ratio, drift numbers | |

**User's choice:** Line, tee, refs, status badge.
**Notes:** The origin is a ball marker, not a tee marker.

## Warnings vs blocking

| Option | Description | Selected |
|--------|-------------|----------|
| Block unusable, warn the rest | Block degenerate geometry; warn on ball-size mismatch and drift | |
| Warn only | Never block; warn and lower confidence | ✓ |
| Block on any warning | No capture or estimates until warnings clear | |

**User's choice:** Warn only.

## Tee estimate

| Option | Description | Selected |
|--------|-------------|----------|
| Tap or adjust over preview | Auto-fill from detected ball, user taps or nudges | ✓ initially, later replaced by automatic-only |
| Detected ball only | Use automatic ball anchor | |
| Manual point only | User always places the marker | |

**User's choice:** Tap or adjust, then changed to automatic only with ball at any lie.
**Notes:** Ball origin is detected automatically.

## Target line

| Option | Description | Selected |
|--------|-------------|----------|
| Detect stick, user confirms | Detect alignment stick, user can nudge | |
| User drags the line | User places two points by hand | |
| Phone heading / IMU yaw | Use phone orientation to aim target line | ✓ |

**User's choice:** Phone heading.

## Lens choice

| Option | Description | Selected |
|--------|-------------|----------|
| Main 1x rear, user can change | Default 1x rear with lens picker | |
| Main 1x rear only | Always 1x lens, no picker | ✓ |
| User picks every time | Ask for lens each setup | |

**User's choice:** Main 1x rear only.

## Height

| Option | Description | Selected |
|--------|-------------|----------|
| User enters height, saved | Ask once for lens height in cm, save and edit | ✓ |
| Use fixed default height | Fixed nominal height | |
| User enters every setup | Ask each calibration | |

**User's choice:** User enters height, saved, with instructions on how to measure.

## IMU drift

| Option | Description | Selected |
|--------|-------------|----------|
| Detect, prompt recheck | Warn and ask to recheck or recalibrate | |
| Detect, warn only | Persistent warning only | |
| Live re-apply | Update pitch/roll live from IMU | ✓ |

**User's choice:** Live re-apply.

## Level pose / upright phone

| Option | Description | Selected |
|--------|-------------|----------|
| Fixed 0, IMU checks level | Setup upright and level; profile uses pitch/roll 0; IMU warns on tilt | |
| Live IMU pitch/roll | Setup upright and level, but solver uses live IMU pitch/roll | ✓ |
| Measured IMU, no level rule | No upright/level requirement | |

**User's choice:** Live IMU pitch/roll. The user suggested making the phone upright and level at all times because it sits on the ground with a tripod.

## No IMU fallback

| Option | Description | Selected |
|--------|-------------|----------|
| Manual pitch/roll fallback | Number fields only when IMU is unsupported or denied | |
| Block calibration | No DTL calibration without IMU | |
| Assume pitch/roll = 0 | Level camera assumption with warning | ✓ |

**User's choice:** Assume pitch/roll = 0 when IMU is unavailable or denied. The user confirmed pitch/roll are the phone's tilt.
**Notes:** Roadmap wording mentions "manual fallback controls"; the user chose assumed zero angles with a warning instead.

## Phone distance guide

**Question:** Should an overlay or guide tell the user how far to place the phone from the ball?

**Recommendation:** Yes. Static setup guidance suggests about 2.5-3.5 m behind the ball. A live hint during calibration uses the detected ball pixel size against the fixed nominal profile to say move closer or farther. Minimum distance also derives from saved lens height so the ball stays in frame. No distance input is added; distance stays derived from ball pixel size.

**User's choice:** Agreed; added as D-15 before planning.

---

## Claude's Discretion

- UI placement and component structure for DTL calibration.
- Exact warning thresholds for ball-size mismatch and tilt/drift.
- Heading smoothing and mapping to yaw.
- IMU permission request timing and device orientation API details.
- Guidance copy and illustrations.

## Deferred Ideas

None — discussion stayed within phase scope.
