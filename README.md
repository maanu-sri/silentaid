# SilentAid 🚨

> **"A voice for those who have none — Beyond Barriers"**  
> Emergency communication PWA and Android app for people with speech or hearing disabilities.

Built for the **Confluence 2.0 Hackathon (Open Innovation Track)** by **Madhumitha S** and **Maanusri J**, V.S.B. College of Engineering & Technical Campus, Coimbatore.

🔗 **Live Demo:** [silentaid.vercel.app](https://silentaid.vercel.app)

---

## 📌 The Problem
* Over **63 lakh+ people in India** live with speech or hearing disabilities.
* In an emergency, they cannot verbally call for help or explain their medical needs to bystanders or responders.
* Existing apps (e.g., TapSOS) are tied to a single country's emergency system or require constant internet, failing in rural and low-signal areas.

## 💡 The Solution
SilentAid lets users request help instantly without speaking:
* **Picture Need Cards:** Tap one of 9 visual cards (Pain, Help, Medicine, Breathing, Water, Ambulance, Police, Toilet, Contact) to display a full-screen alert for bystanders along with the user's medical info.
* **Multi-Trigger SOS:** Trigger alerts by shaking the phone 3 times, tapping the SOS button, or pressing the volume keys *(native build)*.
* **False-Alert Protection:** Built-in 5-second cancel countdown before any alert is dispatched.
* **Rich Emergency SMS:** Alerts all saved emergency contacts with GPS location, blood group, allergies, and medical conditions.
* **Multilingual Support:** Available in **English**, **தமிழ் (Tamil)**, and **हिन्दी (Hindi)**—selectable at setup and changeable anytime.

---

## ✨ Features

| Feature | Details |
| :--- | :--- |
| **Setup & Login Flow** | Name, multiple emergency contacts, passkey, medical profile, and language selection |
| **Dashboard** | 9 high-visibility need cards, manual SOS button, and one-tap call contact list |
| **Multi-Trigger SOS** | Shake gesture, manual button, and volume keys *(volume keys require the native Android build)* |
| **False-Alert Protection** | Shake magnitude threshold, 3 shakes within 1.5 s, plus a 5-second cancel countdown |
| **Multiple Contacts** | Add or remove any number of emergency contacts |
| **Location Sharing** | Includes a live GPS Google Maps link inside the SOS SMS |
| **Multilingual** | English, தமிழ், हिन्दी |
| **Accessibility** | High-contrast mode toggle and large touch targets |
| **Installable** | Progressive Web App (PWA) and native Android app via Capacitor |

---

## 🔒 Security & Privacy
* **Client-Side Encryption:** Medical data is encrypted on-device using **AES-256-GCM** (Web Crypto API) before saving—never stored in plaintext.
* **Unique Key Derivation:** Encryption keys are derived from the user's own passkey via **PBKDF2** (no hardcoded keys).
* **Tamper Detection:** GCM ensures any modified data fails decryption.
* **Zero Central Database:** Profiles stay strictly on the user's device. The server only relays SOS messages when triggered and stores nothing.
* **Passkey Protection:** Editing the medical profile requires re-entering the passkey. Forgotten passkeys cannot be recovered by design; users can reset device data to start over.

---

## 🛠️ Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | HTML5, CSS3, Vanilla JavaScript (ES6+) |
| **Icons** | Font Awesome |
| **Backend** | Node.js, Express |
| **SMS Delivery** | Twilio (falls back to device `sms:` composer if unconfigured) |
| **Storage** | `localStorage` (encrypted) |
| **Encryption** | Web Crypto API (AES-256-GCM, PBKDF2) |
| **Shake Detection** | DeviceMotion API |
| **Native App** | Capacitor (Android) |
| **Hosting** | Vercel (Frontend), Render (Backend) |

---

## 📂 Project Structure

```text
silentaid/
├── public/
│   ├── index.html          # All screens: start, setup, unlock, permissions, dashboard
│   ├── manifest.json       # PWA manifest
│   ├── sw.js               # Service worker
│   └── js/
│       ├── crypto.js       # Passkey-derived AES-GCM encryption
│       ├── shake.js        # Shake detection + false-alert filtering
│       ├── sos.js          # Countdown, location, SMS dispatch
│       └── app.js          # Screens, setup/unlock, contacts, language, contrast
├── server.js               # Express server: POST /api/send-sos
├── capacitor.config.json
└── package.json
