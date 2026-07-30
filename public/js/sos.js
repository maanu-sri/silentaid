/* ============================================================
   sos.js — Emergency dispatch
   ------------------------------------------------------------
   Feature 3: On trigger, sends an emergency message + current
   location to ALL configured emergency contacts.
   Feature 7: Supports multiple contacts.

   Talks to the existing server.js endpoint POST /api/send-sos,
   which expects { contacts: [{name, phone}], message } and
   either sends real SMS (if Twilio env vars are configured) or
   returns { fallback: true } so the client can open native
   sms: links instead.
   ============================================================ */

function getCurrentLocation(timeoutMs = 8000) {
  return new Promise((resolve) => {
    if (!navigator.geolocation) {
      resolve(null);
      return;
    }
    const timer = setTimeout(() => resolve(null), timeoutMs);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        clearTimeout(timer);
        resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy });
      },
      () => {
        clearTimeout(timer);
        resolve(null);
      },
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 0 }
    );
  });
}

function buildEmergencyMessage(categoryLabel, profile, coords) {
  const name = (profile && profile.fullName) ? profile.fullName : 'A SilentAid user';
  const lines = [
    `EMERGENCY ALERT from SilentAid`,
    `${name} needs help now. Reason: ${categoryLabel}.`
  ];
  if (profile) {
    if (profile.bloodGroup) lines.push(`Blood group: ${profile.bloodGroup}`);
    if (profile.allergies) lines.push(`Allergies: ${profile.allergies}`);
    if (profile.conditions) lines.push(`Conditions: ${profile.conditions}`);
  }
  if (coords) {
    lines.push(`Location: https://maps.google.com/?q=${coords.lat},${coords.lng}`);
  } else {
    lines.push(`Location: unavailable (device did not share GPS in time)`);
  }
  lines.push(`Sent automatically — please respond or call now.`);
  return lines.join('\n');
}

/**
 * Sends the alert to every configured contact.
 * Returns { ok, method, message, coords, contactsNotified }
 */
async function sendSOSAlert(categoryLabel, profile) {
  const contacts = (profile && Array.isArray(profile.contacts)) ? profile.contacts.filter(c => c.phone) : [];
  const coords = await getCurrentLocation();
  const message = buildEmergencyMessage(categoryLabel, profile, coords);

  if (contacts.length === 0) {
    return { ok: false, method: 'none', message, coords, contactsNotified: [] };
  }

  try {
    const response = await fetch('/api/send-sos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contacts, message })
    });
    const data = await response.json();

    if (data.success) {
      return { ok: true, method: 'sms-sent', message, coords, contactsNotified: contacts };
    }

    if (data.fallback) {
      // No SMS provider configured server-side — open native SMS composer per contact.
      contacts.forEach((c, i) => {
        setTimeout(() => {
          window.open(`sms:${c.phone}?body=${encodeURIComponent(message)}`, '_blank');
        }, i * 400);
      });
      return { ok: true, method: 'sms-link-fallback', message, coords, contactsNotified: contacts };
    }

    return { ok: false, method: 'server-error', message, coords, contactsNotified: [] };
  } catch (err) {
    // Fully offline — fall back to native SMS composer directly.
    contacts.forEach((c, i) => {
      setTimeout(() => {
        window.open(`sms:${c.phone}?body=${encodeURIComponent(message)}`, '_blank');
      }, i * 400);
    });
    return { ok: true, method: 'offline-sms-link', message, coords, contactsNotified: contacts };
  }
}