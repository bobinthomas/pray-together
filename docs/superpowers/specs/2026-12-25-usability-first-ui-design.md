# Usability-first UI design

Approved 2026-12-25. Baseline is the working tree, including the intentional
removal of saved languages/prayers from the profile.

**Why:** the target users include older people and people with low vision, but
Next is hidden behind the bottom menu on most prayers.

**Goals**
- Prayer screen: beads on top, prayer in the middle, Back/Next always visible.
  Main menu hidden. Close saves the place. Restart is in settings, with a
  confirmation.
- Starting: ask "Follow my voice, tap, or timed?" once and remember it.
- Novenas: one day at a time, with a way to catch up on missed days.
- Groups: return to the invite after login; confirm before ending a session;
  a leader who loses connection can reconnect and keep their place; hide guided
  audio when there is no recording.
- Everywhere: larger text and buttons, clearer beads and switches, full
  Malayalam, back buttons.
- Navy, cream and gold stay. White cards, one main button on Home.

**Non-goals:** new visual identity, new dependencies, database changes.

**Approaches**
- Usability first (chosen): fixes what stops people praying, low risk.
- Usability plus restyle: larger change, and hides whether the fixes worked.

**Calls made while building**
- The player is a full-screen layer, also used in the live room, where the
  live controls sit in the same pinned footer.
- The live-room leader taps or uses timed mode; voice stays off there.
- Return path is kept for 24 hours so it survives Google login and email
  confirmation.
