/* ============================================================
   shake.js — Physical trigger detection (Shake + Volume buttons)
   ------------------------------------------------------------
   Feature 9: SOS can be triggered by shake, the manual button
   (app.js), or the device volume buttons.

   Feature 5 (False Alert Analyser — sensor layer):
   A single jolt (dropping the phone, sitting down, a bump on a
   bus) should NOT fire an emergency. Real "help me" shaking is
   vigorous and *alternates direction* repeatedly in a short
   window. So instead of counting any spike over a threshold, we
   score a short rolling window for direction-alternating peaks
   and only fire once the pattern looks deliberate.

   This is layer 1 of 2. Layer 2 is the on-screen countdown with
   a Cancel button in app.js, which is the final safety net that
   guarantees a real emergency is never silently missed, while a
   genuine false trigger can always be stopped in time.
   ============================================================ */

const SHAKE_MAGNITUDE_THRESHOLD = 16;   // m/s^2 above gravity baseline
const SHAKE_WINDOW_MS = 1400;           // rolling window to evaluate a "pattern"
const SHAKE_PEAKS_REQUIRED = 4;         // alternating peaks needed inside the window
const SHAKE_COOLDOWN_MS = 4000;         // don't re-fire immediately after a trigger

function initShakeDetection(onShakeTriggered) {
  if (!window.DeviceMotionEvent) {
    console.log('Device motion sensor not supported on this device.');
    return { requestPermission: async () => false };
  }

  let peakTimestamps = [];
  let lastSign = 0;
  let lastFireTime = 0;

  function handleMotion(event) {
    const acc = event.accelerationIncludingGravity;
    if (!acc) return;

    const delta = (acc.x || 0) + (acc.y || 0) + (acc.z || 0) - 9.81;
    const magnitude = Math.abs(delta);
    const sign = Math.sign(delta);
    const now = Date.now();

    if (magnitude > SHAKE_MAGNITUDE_THRESHOLD) {
      // Only count it as a new "peak" if direction flipped since the last one —
      // this is what separates real shaking from one continuous lurch.
      if (sign !== 0 && sign !== lastSign) {
        peakTimestamps.push(now);
        lastSign = sign;
      }
    }

    // Drop peaks older than the rolling window
    peakTimestamps = peakTimestamps.filter(t => now - t <= SHAKE_WINDOW_MS);

    if (peakTimestamps.length >= SHAKE_PEAKS_REQUIRED && now - lastFireTime > SHAKE_COOLDOWN_MS) {
      lastFireTime = now;
      peakTimestamps = [];
      onShakeTriggered('shake');
    }
  }

  let permissionGranted = !(typeof DeviceMotionEvent.requestPermission === 'function');
  if (permissionGranted) {
    window.addEventListener('devicemotion', handleMotion);
  }

  // iOS 13+ requires an explicit user gesture to grant motion permission.
  async function requestPermission() {
    if (permissionGranted) return true;
    try {
      const res = await DeviceMotionEvent.requestPermission();
      if (res === 'granted') {
        window.addEventListener('devicemotion', handleMotion);
        permissionGranted = true;
        return true;
      }
    } catch (e) { /* ignore */ }
    return false;
  }

  return { requestPermission };
}

/* ============================================================
   Volume-button trigger
   ------------------------------------------------------------
   Browsers do not expose a standard hardware-volume-button API.
   We support it two ways so it works wherever possible:
   1. Capacitor/Cordova native shell (if this app is ever wrapped
      as a native app via the /www build) fires 'volumeupbutton'
      / 'volumedownbutton' events — we listen for those directly.
   2. Some Android WebViews / kiosk browsers surface volume keys
      as keydown events ("AudioVolumeUp"/"AudioVolumeDown") — we
      listen for those too, as a best-effort fallback.
   Either way we require the SAME volume direction pressed twice
   quickly (like a "double-click") to avoid firing on a normal,
   single volume adjustment — another false-alert guard.
   ============================================================ */
function initVolumeButtonDetection(onVolumeTriggered) {
  const DOUBLE_PRESS_WINDOW_MS = 900;
  let lastKey = null;
  let lastPressTime = 0;

  function registerPress(direction) {
    const now = Date.now();
    if (direction === lastKey && now - lastPressTime < DOUBLE_PRESS_WINDOW_MS) {
      lastKey = null;
      lastPressTime = 0;
      onVolumeTriggered('volume');
    } else {
      lastKey = direction;
      lastPressTime = now;
    }
  }

  // Native shell events (Capacitor/Cordova), if present
  document.addEventListener('volumeupbutton', () => registerPress('up'), false);
  document.addEventListener('volumedownbutton', () => registerPress('down'), false);

  // Best-effort browser fallback
  window.addEventListener('keydown', (e) => {
    if (e.key === 'AudioVolumeUp') registerPress('up');
    else if (e.key === 'AudioVolumeDown') registerPress('down');
  });
}