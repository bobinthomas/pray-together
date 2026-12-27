let chimeCtx: AudioContext | null = null

export function unlockAudio() {
  try {
    chimeCtx ??= new AudioContext()
    if (chimeCtx.state === 'suspended') void chimeCtx.resume()
  } catch {
    // Audio is not available.
  }
}

export function playChime() {
  if (!chimeCtx) return
  try {
    const osc = chimeCtx.createOscillator()
    const gain = chimeCtx.createGain()
    osc.frequency.value = 660
    gain.gain.setValueAtTime(0.15, chimeCtx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, chimeCtx.currentTime + 0.8)
    osc.connect(gain).connect(chimeCtx.destination)
    osc.start()
    osc.stop(chimeCtx.currentTime + 0.8)
  } catch {
    // Ignore audio errors.
  }
}

export function vibrate(ms = 30) {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate(ms)
}
