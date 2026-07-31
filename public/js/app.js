/* ============================================================
   app.js — SilentAid application logic
   ============================================================ */

const LANG_STORAGE_KEY = 'sa_lang_pref';
const SOS_COUNTDOWN_SECONDS = 5;

let currentLang = localStorage.getItem(LANG_STORAGE_KEY) || 'en';
let currentProfile = null;      // decrypted profile, held in memory while the app is open
let sosCountdownTimer = null;
let sosCountdownValue = SOS_COUNTDOWN_SECONDS;
let sosDispatched = false;
let shakeControl = null;
let alarmAudioCtx = null;
let alarmInterval = null;

/* ============================================================
   i18n — English / Tamil / Hindi.
   ============================================================ */
const i18n = {
  en: {
    startTagline: "Silent emergency alerts, ready when you need them.",
    signupTitle: "Create your SilentAid profile",
    signupSub: "Stored encrypted on this device only. Nothing leaves your phone unless you trigger an SOS.",
    lblName: "Full Name", lblBlood: "Blood Group", lblAllergies: "Allergies", lblConditions: "Medical Conditions",
    lblContactsHeading: "Emergency Contacts", addContact: "Add another contact",
    lblPasskey: "Create a Passkey", lblPasskeyConfirm: "Confirm Passkey", btnCreateAccount: "Create Account",
    contactNamePlaceholder: "Contact Name", contactPhonePlaceholder: "Phone Number",
    errNameRequired: "Please enter your name.",
    errPasskeyLength: "Passkey must be at least 4 characters.",
    errPasskeyMismatch: "Passkeys do not match.",
    errContactRequired: "Add at least one emergency contact with a phone number.",
    unlockTitle: "Welcome back", unlockSub: "Enter your passkey to unlock your profile.",
    btnUnlock: "Unlock", btnForgot: "Forgot passkey? Reset device data",
    errWrongPasskey: "Incorrect passkey. Please try again.",
    confirmResetMsg: "This will permanently erase your saved profile from this device. Continue?",
    shakeStatus: "Shake, press volume twice, or tap SOS to alert your contacts",
    manualSOS: "SOS — TAP FOR EMERGENCY", manualSOSSub: "Sends your location + medical info to all contacts",
    cardPain: "Pain", cardHelp: "Help", cardMedicine: "Medicine", cardBreathing: "Breathing",
    cardWater: "Water", cardAmbulance: "Ambulance", cardPolice: "Police", cardToilet: "Toilet", cardContact: "Contact",
    footerEncryptionLink: "How is my data protected?",
    medicineModalTitle: "Medical Profile",
    lblMedName: "Name", lblMedBlood: "Blood Group", lblMedAllergies: "Allergies", lblMedConditions: "Medical Conditions",
    contactsModalTitle: "Emergency Contacts", noContactsMsg: "No emergency contacts added yet. Edit your profile to add one.",
    callBtnLabel: "Call",
    encTitle: "How your data is protected",
    encStep1: "You enter your passkey.",
    encStep2: "Your passkey is combined with a random code and put through 150,000 rounds of a one-way function to create a secret key — the key itself is never saved anywhere.",
    encStep3: "Your profile (name, medical info, contacts) is locked with that key using AES-256 encryption before it ever touches storage.",
    encStep4: "Only the locked, unreadable data is saved on your device. Without your passkey, it cannot be opened by someone who doesn't have this device.",
    encStep5: "Once you're logged in, the app opens straight to your dashboard. Your passkey is only asked for again if you want to update your medical info or contacts.",
    editTitle: "Edit Profile", epContactsHeading: "Emergency Contacts", epAddContact: "Add another contact",
    epSave: "Save Changes", epSaved: "Profile updated and re-encrypted.",
    epLockDesc: "Enter your passkey to update your medical info and contacts.",
    epVerifyBtn: "Verify & Continue", epWrongPasskey: "Incorrect passkey.",
    sosGenericLabel: "SOS", sosSourceShake: "Automatic Alert (Shake Detected)", sosSourceVolume: "Automatic Alert (Volume Button)",
    sosMedicalTitle: "Medical Info Being Sent", sosContactsTitle: "Contacts Being Alerted",
    sosStatusCounting: "Sending automatically in {n}s — cancel if this isn't a real emergency.",
    sosStatusSending: "Sending your location and alert now…",
    sosStatusSuccess: "Alert sent to {n} contact(s).",
    sosStatusFallback: "Opening your messaging app to send the alert to {n} contact(s)…",
    sosStatusNoContacts: "No emergency contacts configured — add one in Edit Profile.",
    sosStatusError: "Could not reach the server. Trying your messaging app instead…",
    cancelSOS: "CANCEL — This was not an emergency", closeSOS: "Close",
    toastAccountCreated: "Account created and encrypted on this device.",
    toastCancelled: "SOS cancelled.", toastLoggedOut: "Logged out. Passkey required to open the app again.",
    toastResetDone: "Device data cleared."
  },
  ta: {
    startTagline: "அமைதியான அவசர எச்சரிக்கைகள், தேவைப்படும்போது தயார்.",
    signupTitle: "உங்கள் SilentAid சுயவிவரத்தை உருவாக்கவும்",
    signupSub: "இந்த சாதனத்தில் மட்டும் பாதுகாப்பாக சேமிக்கப்படுகிறது. SOS தொடங்கும் வரை எதுவும் அனுப்பப்படாது.",
    lblName: "முழு பெயர்", lblBlood: "இரத்த வகை", lblAllergies: "ஒவ்வாமை", lblConditions: "மருத்துவ நிலைகள்",
    lblContactsHeading: "அவசரகால தொடர்புகள்", addContact: "மேலும் ஒரு தொடர்பைச் சேர்க்கவும்",
    lblPasskey: "பாஸ்கீ உருவாக்கவும்", lblPasskeyConfirm: "பாஸ்கீயை உறுதிப்படுத்தவும்", btnCreateAccount: "கணக்கை உருவாக்கு",
    contactNamePlaceholder: "தொடர்பு பெயர்", contactPhonePlaceholder: "தொலைபேசி எண்",
    errNameRequired: "தயவுசெய்து உங்கள் பெயரை உள்ளிடவும்.",
    errPasskeyLength: "பாஸ்கீ குறைந்தது 4 எழுத்துகள் இருக்க வேண்டும்.",
    errPasskeyMismatch: "பாஸ்கீகள் பொருந்தவில்லை.",
    errContactRequired: "தொலைபேசி எண்குடன் ஒரு அவசரகால தொடர்பையாவது சேர்க்கவும்.",
    unlockTitle: "மீண்டும் வரவேற்கிறோம்", unlockSub: "உங்கள் சுயவிவரத்தைத் திறக்க பாஸ்கீயை உள்ளிடவும்.",
    btnUnlock: "திற", btnForgot: "பாஸ்கீ மறந்துவிட்டதா? சாதன தரவை மீட்டமை",
    errWrongPasskey: "தவறான பாஸ்கீ. மீண்டும் முயற்சிக்கவும்.",
    confirmResetMsg: "இது இந்த சாதனத்திலிருந்து உங்கள் சேமிக்கப்பட்ட சுயவிவரத்தை நிரந்தரமாக அழிக்கும். தொடரவா?",
    shakeStatus: "குலுக்கவும், வால்யூமை இருமுறை அழுத்தவும் அல்லது SOS-ஐ தட்டவும்",
    manualSOS: "SOS — அவசரத்திற்கு தட்டவும்", manualSOSSub: "உங்கள் இருப்பிடம் + மருத்துவ தகவலை அனைத்து தொடர்புகளுக்கும் அனுப்புகிறது",
    cardPain: "வலி", cardHelp: "உதவி", cardMedicine: "மருந்து", cardBreathing: "சுவாசம்",
    cardWater: "தண்ணீர்", cardAmbulance: "ஆம்புலன்ஸ்", cardPolice: "காவல்துறை", cardToilet: "கழிப்பறை", cardContact: "தொடர்பு",
    footerEncryptionLink: "எனது தரவு எவ்வாறு பாதுகாக்கப்படுகிறது?",
    medicineModalTitle: "மருத்துவ சுயவிவரம்",
    lblMedName: "பெயர்", lblMedBlood: "இரத்த வகை", lblMedAllergies: "ஒவ்வாமை", lblMedConditions: "மருத்துவ நிலைகள்",
    contactsModalTitle: "அவசரகால தொடர்புகள்", noContactsMsg: "இன்னும் தொடர்புகள் சேர்க்கப்படவில்லை. சுயவிவரத்தில் சேர்க்கவும்.",
    callBtnLabel: "அழை",
    encTitle: "உங்கள் தரவு எவ்வாறு பாதுகாக்கப்படுகிறது",
    encStep1: "நீங்கள் உங்கள் பாஸ்கீயை உள்ளிடுகிறீர்கள்.",
    encStep2: "பாஸ்கீ ஒரு சீரற்ற குறியீட்டுடன் இணைக்கப்பட்டு 150,000 சுற்றுகள் செயலாக்கப்பட்டு ஒரு ரகசிய திறவுகோலை உருவாக்குகிறது — இது எங்கும் சேமிக்கப்படுவதில்லை.",
    encStep3: "உங்கள் சுயவிவரம் சேமிப்பகத்தை அடையும் முன் AES-256 மூலம் பூட்டப்படுகிறது.",
    encStep4: "பூட்டப்பட்ட, படிக்க முடியாத தரவு மட்டுமே சாதனத்தில் சேமிக்கப்படுகிறது.",
    encStep5: "நீங்கள் உள்நுழைந்தவுடன், பயன்பாடு நேரடியாக டாஷ்போர்டைத் திறக்கும். மருத்துவத் தகவலை புதுப்பிக்க மட்டுமே பாஸ்கீ மீண்டும் கேட்கப்படும்.",
    editTitle: "சுயவிவரத்தைத் திருத்து", epContactsHeading: "அவசரகால தொடர்புகள்", epAddContact: "மேலும் ஒரு தொடர்பைச் சேர்க்கவும்",
    epSave: "மாற்றங்களைச் சேமி", epSaved: "சுயவிவரம் புதுப்பிக்கப்பட்டு மீண்டும் குறியாக்கம் செய்யப்பட்டது.",
    epLockDesc: "மருத்துவத் தகவல் மற்றும் தொடர்புகளைப் புதுப்பிக்க பாஸ்கீயை உள்ளிடவும்.",
    epVerifyBtn: "சரிபார்த்து தொடரவும்", epWrongPasskey: "தவறான பாஸ்கீ.",
    sosGenericLabel: "SOS", sosSourceShake: "தானியங்கி எச்சரிக்கை (குலுக்கல்)", sosSourceVolume: "தானியங்கி எச்சரிக்கை (வால்யூம் பொத்தான்)",
    sosMedicalTitle: "அனுப்பப்படும் மருத்துவ தகவல்", sosContactsTitle: "எச்சரிக்கப்படும் தொடர்புகள்",
    sosStatusCounting: "{n} வினாடிகளில் தானாக அனுப்பப்படும் — இது உண்மையான அவசரநிலை இல்லையெனில் ரத்து செய்யவும்.",
    sosStatusSending: "உங்கள் இருப்பிடம் மற்றும் எச்சரிக்கை அனுப்பப்படுகிறது…",
    sosStatusSuccess: "{n} தொடர்பு(கள)க்கு எச்சரிக்கை அனுப்பப்பட்டது.",
    sosStatusFallback: "{n} தொடர்பு(கள)க்கு அனுப்ப செய்தி பயன்பாட்டைத் திறக்கிறது…",
    sosStatusNoContacts: "அவசரகால தொடர்புகள் எதுவும் கட்டமைக்கப்படவில்லை.",
    sosStatusError: "சர்வரை அடைய முடியவில்லை. செய்தி பயன்பாட்டை முயற்சிக்கிறது…",
    cancelSOS: "ரத்து — இது அவசரநிலை அல்ல", closeSOS: "மூடு",
    toastAccountCreated: "கணக்கு உருவாக்கப்பட்டு இந்த சாதனத்தில் குறியாக்கம் செய்யப்பட்டது.",
    toastCancelled: "SOS ரத்து செய்யப்பட்டது.", toastLoggedOut: "வெளியேறியது. மீண்டும் திறக்க பாஸ்கீ தேவை.",
    toastResetDone: "சாதன தரவு அழிக்கப்பட்டது."
  },
  hi: {
    startTagline: "जब ज़रूरत हो, तुरंत आपातकालीन अलर्ट भेजने के लिए तैयार।",
    signupTitle: "अपनी SilentAid प्रोफ़ाइल बनाएं",
    signupSub: "केवल इस डिवाइस पर एन्क्रिप्ट होकर सुरक्षित रहता है। SOS भेजे बिना कुछ भी बाहर नहीं जाता।",
    lblName: "पूरा नाम", lblBlood: "ब्लड ग्रुप", lblAllergies: "एलर्जी", lblConditions: "मेडिकल कंडीशन",
    lblContactsHeading: "आपातकालीन संपर्क", addContact: "एक और संपर्क जोड़ें",
    lblPasskey: "पासकी बनाएं", lblPasskeyConfirm: "पासकी की पुष्टि करें", btnCreateAccount: "खाता बनाएं",
    contactNamePlaceholder: "संपर्क का नाम", contactPhonePlaceholder: "फ़ोन नंबर",
    errNameRequired: "कृपया अपना नाम दर्ज करें।",
    errPasskeyLength: "पासकी कम से कम 4 अक्षर की होनी चाहिए।",
    errPasskeyMismatch: "पासकी मेल नहीं खाती।",
    errContactRequired: "फ़ोन नंबर के साथ कम से कम एक आपातकालीन संपर्क जोड़ें।",
    unlockTitle: "वापसी पर स्वागत है", unlockSub: "अपनी प्रोफ़ाइल अनलॉक करने के लिए पासकी दर्ज करें।",
    btnUnlock: "अनलॉक करें", btnForgot: "पासकी भूल गए? डिवाइस डेटा रीसेट करें",
    errWrongPasskey: "गलत पासकी। कृपया फिर से प्रयास करें।",
    confirmResetMsg: "इससे इस डिवाइस पर सहेजी गई आपकी प्रोफ़ाइल हमेशा के लिए मिट जाएगी। जारी रखें?",
    shakeStatus: "हिलाएं, वॉल्यूम दो बार दबाएं, या SOS टैप करें",
    manualSOS: "SOS — आपातकाल के लिए टैप करें", manualSOSSub: "आपका स्थान + मेडिकल जानकारी सभी संपर्कों को भेजता है",
    cardPain: "दर्द", cardHelp: "मदद", cardMedicine: "दवा", cardBreathing: "सांस",
    cardWater: "पानी", cardAmbulance: "एम्बुलेंस", cardPolice: "पुलिस", cardToilet: "शौचालय", cardContact: "संपर्क",
    footerEncryptionLink: "मेरा डेटा कैसे सुरक्षित है?",
    medicineModalTitle: "मेडिकल प्रोफ़ाइल",
    lblMedName: "नाम", lblMedBlood: "ब्लड ग्रुप", lblMedAllergies: "एलर्जी", lblMedConditions: "मेडिकल कंडीशन",
    contactsModalTitle: "आपातकालीन संपर्क", noContactsMsg: "अभी तक कोई संपर्क नहीं जोड़ा गया। प्रोफ़ाइल संपादित करें।",
    callBtnLabel: "कॉल करें",
    encTitle: "आपका डेटा कैसे सुरक्षित है",
    encStep1: "आप अपनी पासकी दर्ज करते हैं।",
    encStep2: "पासकी को एक रैंडम कोड के साथ मिलाकर 150,000 राउंड में प्रोसेस किया जाता है ताकि एक गुप्त कुंजी बने — यह कुंजी कभी सहेजी नहीं जाती।",
    encStep3: "आपकी प्रोफ़ाइल को स्टोरेज में जाने से पहले AES-256 एन्क्रिप्शन से लॉक किया जाता है।",
    encStep4: "डिवाइस पर केवल लॉक्ड, अपठनीय डेटा सहेजा जाता है।",
    encStep5: "लॉग इन करने के बाद ऐप सीधे डैशबोर्ड खोलता है। पासकी केवल मेडिकल जानकारी या संपर्क अपडेट करने पर ही दोबारा पूछी जाती है।",
    editTitle: "प्रोफ़ाइल संपादित करें", epContactsHeading: "आपातकालीन संपर्क", epAddContact: "एक और संपर्क जोड़ें",
    epSave: "बदलाव सहेजें", epSaved: "प्रोफ़ाइल अपडेट होकर फिर से एन्क्रिप्ट की गई।",
    epLockDesc: "मेडिकल जानकारी और संपर्क अपडेट करने के लिए पासकी दर्ज करें।",
    epVerifyBtn: "सत्यापित करें और जारी रखें", epWrongPasskey: "गलत पासकी।",
    sosGenericLabel: "SOS", sosSourceShake: "स्वचालित अलर्ट (शेक डिटेक्ट)", sosSourceVolume: "स्वचालित अलर्ट (वॉल्यूम बटन)",
    sosMedicalTitle: "भेजी जा रही मेडिकल जानकारी", sosContactsTitle: "सूचित किए जा रहे संपर्क",
    sosStatusCounting: "{n} सेकंड में अपने आप भेजा जाएगा — अगर यह असली आपातकाल नहीं है तो रद्द करें।",
    sosStatusSending: "आपका स्थान और अलर्ट भेजा जा रहा है…",
    sosStatusSuccess: "{n} संपर्क(संपर्कों) को अलर्ट भेजा गया।",
    sosStatusFallback: "{n} संपर्क(संपर्कों) के लिए मैसेजिंग ऐप खोला जा रहा है…",
    sosStatusNoContacts: "कोई आपातकालीन संपर्क कॉन्फ़िगर नहीं है।",
    sosStatusError: "सर्वर तक नहीं पहुंच सका। मैसेजिंग ऐप आज़मा रहे हैं…",
    cancelSOS: "रद्द करें — यह आपातकाल नहीं था", closeSOS: "बंद करें",
    toastAccountCreated: "खाता बनाया गया और इस डिवाइस पर एन्क्रिप्ट किया गया।",
    toastCancelled: "SOS रद्द किया गया।", toastLoggedOut: "लॉग आउट हो गया। दोबारा खोलने के लिए पासकी चाहिए।",
    toastResetDone: "डिवाइस डेटा मिटा दिया गया।"
  }
};

function t(key) { return (i18n[currentLang] && i18n[currentLang][key]) || i18n.en[key] || key; }

/* ============================================================
   Language handling
   ============================================================ */
function setLanguage(lang) {
  if (!i18n[lang]) return;
  currentLang = lang;
  localStorage.setItem(LANG_STORAGE_KEY, lang);
  document.querySelectorAll('.lang-pill').forEach(btn => {
    btn.classList.toggle('selected', btn.getAttribute('data-lang') === lang);
  });
  const sel = document.getElementById('lang-select');
  if (sel) sel.value = lang;
  applyTranslations();
}

function applyTranslations() {
  const setText = (id, key) => { const el = document.getElementById(id); if (el) el.innerText = t(key); };

  setText('txt-start-tagline', 'startTagline');
  setText('txt-signup-title', 'signupTitle');
  setText('txt-signup-sub', 'signupSub');
  setText('lbl-su-name', 'lblName');
  setText('lbl-su-blood', 'lblBlood');
  setText('lbl-su-allergies', 'lblAllergies');
  setText('lbl-su-conditions', 'lblConditions');
  setText('lbl-su-contacts-heading', 'lblContactsHeading');
  setText('txt-add-contact', 'addContact');
  setText('lbl-su-passkey', 'lblPasskey');
  setText('lbl-su-passkey2', 'lblPasskeyConfirm');
  setText('btn-create-account', 'btnCreateAccount');

  setText('txt-unlock-title', 'unlockTitle');
  setText('txt-unlock-sub', 'unlockSub');
  setText('btn-unlock', 'btnUnlock');
  setText('btn-forgot', 'btnForgot');

  setText('shake-status-text', 'shakeStatus');
  setText('txt-manual-sos', 'manualSOS');
  setText('txt-manual-sos-sub', 'manualSOSSub');
  setText('txt-card-pain', 'cardPain');
  setText('txt-card-help', 'cardHelp');
  setText('txt-card-medicine', 'cardMedicine');
  setText('txt-card-breathing', 'cardBreathing');
  setText('txt-card-water', 'cardWater');
  setText('txt-card-ambulance', 'cardAmbulance');
  setText('txt-card-police', 'cardPolice');
  setText('txt-card-toilet', 'cardToilet');
  setText('txt-card-contact', 'cardContact');
  setText('txt-footer-encryption-link', 'footerEncryptionLink');

  setText('txt-medicine-modal-title', 'medicineModalTitle');
  setText('lbl-med-name', 'lblMedName');
  setText('lbl-med-blood', 'lblMedBlood');
  setText('lbl-med-allergies', 'lblMedAllergies');
  setText('lbl-med-conditions', 'lblMedConditions');

  setText('txt-contacts-modal-title', 'contactsModalTitle');

  setText('txt-enc-title', 'encTitle');
  setText('enc-step-1', 'encStep1');
  setText('enc-step-2', 'encStep2');
  setText('enc-step-3', 'encStep3');
  setText('enc-step-4', 'encStep4');
  setText('enc-step-5', 'encStep5');

  setText('txt-edit-title', 'editTitle');
  setText('txt-ep-lock-desc', 'epLockDesc');
  setText('txt-ep-verify-btn', 'epVerifyBtn');
  setText('lbl-ep-name', 'lblName');
  setText('lbl-ep-blood', 'lblBlood');
  setText('lbl-ep-allergies', 'lblAllergies');
  setText('lbl-ep-conditions', 'lblConditions');
  setText('lbl-ep-contacts-heading', 'epContactsHeading');
  setText('txt-ep-add-contact', 'epAddContact');
  setText('txt-ep-save', 'epSave');

  setText('sos-card-medical-title', 'sosMedicalTitle');
  setText('sos-card-contacts-title', 'sosContactsTitle');
  setText('txt-cancel-sos', 'cancelSOS');

  document.querySelectorAll('.contact-row input[data-role="name"]').forEach(el => el.placeholder = t('contactNamePlaceholder'));
  document.querySelectorAll('.contact-row input[data-role="phone"]').forEach(el => el.placeholder = t('contactPhonePlaceholder'));
}

/* ============================================================
   Screen navigation
   ============================================================ */
function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById(id).classList.add('active');
  window.scrollTo(0, 0);
}

function goFromStart() {
  showScreen('screen-auth');
  document.getElementById('view-signup').style.display = 'block';
  document.getElementById('view-unlock').style.display = 'none';
  document.getElementById('su-contacts-list').innerHTML = '';
  addContactRow('su-contacts-list');
  applyTranslations();
}

/* ============================================================
   Contact row builder
   ============================================================ */
let contactRowCounter = 0;
function addContactRow(containerId, name = '', phone = '') {
  const container = document.getElementById(containerId);
  const rowId = 'contact-row-' + (contactRowCounter++);
  const row = document.createElement('div');
  row.className = 'contact-row';
  row.id = rowId;
  row.innerHTML = `
    <input type="text" data-role="name" placeholder="${t('contactNamePlaceholder')}" value="${escapeAttr(name)}">
    <input type="tel" data-role="phone" placeholder="${t('contactPhonePlaceholder')}" value="${escapeAttr(phone)}">
    <button type="button" class="btn-remove-contact" title="Remove" onclick="document.getElementById('${rowId}').remove()"><i class="fa-solid fa-trash"></i></button>
  `;
  container.appendChild(row);
}

function escapeAttr(str) {
  return String(str || '').replace(/"/g, '&quot;');
}

function collectContacts(containerId) {
  const rows = document.querySelectorAll(`#${containerId} .contact-row`);
  const contacts = [];
  rows.forEach(row => {
    const name = row.querySelector('[data-role="name"]').value.trim();
    const phone = row.querySelector('[data-role="phone"]').value.trim();
    if (phone) contacts.push({ name: name || 'Emergency Contact', phone });
  });
  return contacts;
}

/* ============================================================
   Signup — first-time only. After this, the app skips straight
   to the dashboard on every future open (see boot logic below).
   ============================================================ */
async function handleSignupSubmit() {
  const errEl = document.getElementById('su-error');
  errEl.style.display = 'none';

  const fullName = document.getElementById('su-fullname').value.trim();
  const passkey = document.getElementById('su-passkey').value;
  const passkeyConfirm = document.getElementById('su-passkey-confirm').value;
  const contacts = collectContacts('su-contacts-list');

  if (!fullName) return showFormError(errEl, t('errNameRequired'));
  if (passkey.length < 4) return showFormError(errEl, t('errPasskeyLength'));
  if (passkey !== passkeyConfirm) return showFormError(errEl, t('errPasskeyMismatch'));
  if (contacts.length === 0) return showFormError(errEl, t('errContactRequired'));

  const profile = {
    fullName,
    bloodGroup: document.getElementById('su-bloodgroup').value,
    allergies: document.getElementById('su-allergies').value.trim(),
    conditions: document.getElementById('su-conditions').value.trim(),
    contacts,
    language: currentLang
  };

  await createAccount(passkey, profile); // also caches the key so no passkey is needed next time
  currentProfile = profile;
  showToast(t('toastAccountCreated'));
  enterDashboard();
}

function showFormError(el, msg) {
  el.innerText = msg;
  el.style.display = 'block';
}

/* ============================================================
   Unlock screen — reached in two cases: (1) the user tapped
   "Log out" and is now returning, or (2) the rare case where the
   browser has lost the cached key on its own. There is no
   automatic lock; in normal day-to-day use the app never asks for
   the passkey after the first login.
   ============================================================ */
async function handleUnlockSubmit() {
  const errEl = document.getElementById('unlock-error');
  errEl.style.display = 'none';
  const passkey = document.getElementById('unlock-passkey').value;

  const profile = await unlockAccount(passkey);
  if (!profile) return showFormError(errEl, t('errWrongPasskey'));

  currentProfile = profile;
  document.getElementById('unlock-passkey').value = '';
  if (profile.language) setLanguage(profile.language);
  enterDashboard();
}

function confirmResetAccount() {
  if (window.confirm(t('confirmResetMsg'))) {
    wipeAccount();
    currentProfile = null;
    showToast(t('toastResetDone'));
    showScreen('screen-start');
  }
}

/**
 * Logout — explicit, user-initiated only (there is no automatic
 * lock). Clears the cached key so the passkey is required the next
 * time the app is opened; the encrypted profile itself is kept.
 */
function handleLogOut() {
  logOutDevice();
  currentProfile = null;
  showToast(t('toastLoggedOut'));
  document.getElementById('unlock-passkey').value = '';
  showScreen('screen-auth');
  document.getElementById('view-signup').style.display = 'none';
  document.getElementById('view-unlock').style.display = 'block';
  applyTranslations();
}

/* ============================================================
   Dashboard entry
   ============================================================ */
function enterDashboard() {
  showScreen('screen-dashboard');
  applyTranslations();
  const sel = document.getElementById('lang-select');
  if (sel) sel.value = currentLang;

  if (!shakeControl) {
    shakeControl = initShakeDetection(() => startSOS('shake'));
    initVolumeButtonDetection(() => startSOS('volume'));
    // iOS motion permission + audio unlock both need a user gesture — piggyback on first tap.
    document.getElementById('screen-dashboard').addEventListener('click', () => {
      if (shakeControl && shakeControl.requestPermission) shakeControl.requestPermission();
      primeAlarmAudio();
    }, { once: true });
  }
}

/* ============================================================
   Bloom page — Pain / Help / Breathing / Water / Ambulance /
   Police / Toilet cards open a dedicated full-screen page with a
   blooming animation and the card's name. No data is shown or
   sent; it is purely a calming visual acknowledgement of the tap.
   ============================================================ */
const bloomConfig = {
  pain: { icon: 'fa-face-frown-open', labelKey: 'cardPain', color: 'var(--c-pain)' },
  help: { icon: 'fa-hands-helping', labelKey: 'cardHelp', color: 'var(--c-help)' },
  breathing: { icon: 'fa-lungs', labelKey: 'cardBreathing', color: 'var(--c-breathing)' },
  water: { icon: 'fa-droplet', labelKey: 'cardWater', color: 'var(--c-water)' },
  ambulance: { icon: 'fa-truck-medical', labelKey: 'cardAmbulance', color: 'var(--c-ambulance)' },
  police: { icon: 'fa-shield-halved', labelKey: 'cardPolice', color: 'var(--c-police)' },
  toilet: { icon: 'fa-restroom', labelKey: 'cardToilet', color: 'var(--c-toilet)' }
};

function openBloomPage(category) {
  const cfg = bloomConfig[category];
  if (!cfg) return;
  const screen = document.getElementById('screen-bloom');
  screen.style.backgroundColor = cfg.color;
  document.getElementById('bloom-page-icon').className = 'fa-solid ' + cfg.icon;
  document.getElementById('bloom-page-label').innerText = t(cfg.labelKey);
  showScreen('screen-bloom');
}

function closeBloomPage() {
  showScreen('screen-dashboard');
}

/* ============================================================
   Medicine modal — medical data visible ONLY here and during an
   actual SOS trigger, nowhere else.
   ============================================================ */
function openMedicineModal() {
  if (!currentProfile) return;
  document.getElementById('med-val-name').innerText = currentProfile.fullName || '--';
  document.getElementById('med-val-blood').innerText = currentProfile.bloodGroup || '--';
  document.getElementById('med-val-allergies').innerText = currentProfile.allergies || '--';
  document.getElementById('med-val-conditions').innerText = currentProfile.conditions || '--';
  openModal('medicine-modal');
}

/* ============================================================
   Contacts modal — used by both the Contact card and the Police
   card, plus shown again inside an SOS trigger. Not shown anywhere
   else on the dashboard.
   ============================================================ */
function openContactsModal() {
  if (!currentProfile) return;
  const list = document.getElementById('contacts-modal-list');
  list.innerHTML = '';
  const contacts = currentProfile.contacts || [];
  if (contacts.length === 0) {
    list.innerHTML = `<p class="muted-text">${t('noContactsMsg')}</p>`;
  } else {
    contacts.forEach(c => {
      const item = document.createElement('div');
      item.className = 'contact-list-item';
      item.innerHTML = `
        <div>
          <div class="cname">${escapeHtml(c.name)}</div>
          <div class="cphone">${escapeHtml(c.phone)}</div>
        </div>
        <a class="call-btn" href="tel:${encodeURIComponent(c.phone)}"><i class="fa-solid fa-phone"></i> ${t('callBtnLabel')}</a>
      `;
      list.appendChild(item);
    });
  }
  openModal('contacts-modal');
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.innerText = String(str || '');
  return div.innerHTML;
}

/* ============================================================
   Encryption info modal
   ============================================================ */
function openEncryptionInfo() { openModal('encryption-info-modal'); }

/* ============================================================
   Edit profile — gated behind a passkey re-check. This is the
   ONLY place the passkey is required after initial login.
   ============================================================ */
function openEditProfile() {
  if (!currentProfile) return;
  document.getElementById('ep-lock-box').style.display = 'block';
  document.getElementById('ep-form-box').style.display = 'none';
  document.getElementById('ep-verify-passkey').value = '';
  document.getElementById('ep-verify-error').style.display = 'none';
  openModal('edit-profile-modal');
}

async function verifyEditPasskey() {
  const errEl = document.getElementById('ep-verify-error');
  errEl.style.display = 'none';
  const passkey = document.getElementById('ep-verify-passkey').value;

  const ok = await verifyPasskeyForEdit(passkey);
  if (!ok) return showFormError(errEl, t('epWrongPasskey'));

  document.getElementById('ep-fullname').value = currentProfile.fullName || '';
  document.getElementById('ep-bloodgroup').value = currentProfile.bloodGroup || '';
  document.getElementById('ep-allergies').value = currentProfile.allergies || '';
  document.getElementById('ep-conditions').value = currentProfile.conditions || '';
  document.getElementById('ep-contacts-list').innerHTML = '';
  const contacts = (currentProfile.contacts && currentProfile.contacts.length) ? currentProfile.contacts : [{ name: '', phone: '' }];
  contacts.forEach(c => addContactRow('ep-contacts-list', c.name, c.phone));
  document.getElementById('ep-success').style.display = 'none';

  document.getElementById('ep-lock-box').style.display = 'none';
  document.getElementById('ep-form-box').style.display = 'block';
}

async function handleSaveEditedProfile() {
  const contacts = collectContacts('ep-contacts-list');
  currentProfile = {
    ...currentProfile,
    fullName: document.getElementById('ep-fullname').value.trim() || currentProfile.fullName,
    bloodGroup: document.getElementById('ep-bloodgroup').value,
    allergies: document.getElementById('ep-allergies').value.trim(),
    conditions: document.getElementById('ep-conditions').value.trim(),
    contacts,
    language: currentLang
  };
  await saveAccount(currentProfile);
  const successEl = document.getElementById('ep-success');
  successEl.innerText = t('epSaved');
  successEl.style.display = 'block';
}

/* ============================================================
   Generic modal helpers
   ============================================================ */
function openModal(id) { document.getElementById(id).classList.add('open'); }
function closeModal(id) { document.getElementById(id).classList.remove('open'); }

/* ============================================================
   Alarm sound (feature: audible alert when SOS triggers)
   Built with the Web Audio API — no external file needed.
   ============================================================ */
function primeAlarmAudio() {
  try {
    if (!alarmAudioCtx) alarmAudioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (alarmAudioCtx.state === 'suspended') alarmAudioCtx.resume();
  } catch (e) { /* Web Audio unsupported — alarm will just stay silent */ }
}

function startAlarmSound() {
  try {
    primeAlarmAudio();
    if (!alarmAudioCtx) return;
    let toneOn = false;
    stopAlarmSound();
    alarmInterval = setInterval(() => {
      toneOn = !toneOn;
      if (!toneOn) return;
      const osc = alarmAudioCtx.createOscillator();
      const gain = alarmAudioCtx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(880, alarmAudioCtx.currentTime);
      osc.frequency.setValueAtTime(660, alarmAudioCtx.currentTime + 0.18);
      gain.gain.value = 0.18;
      osc.connect(gain).connect(alarmAudioCtx.destination);
      osc.start();
      osc.stop(alarmAudioCtx.currentTime + 0.35);
    }, 450);
  } catch (e) { /* ignore — alarm is a nice-to-have, never block the SOS flow */ }
}

function stopAlarmSound() {
  if (alarmInterval) { clearInterval(alarmInterval); alarmInterval = null; }
}

/* ============================================================
   SOS trigger + countdown + cancel
   ------------------------------------------------------------
   Only three things start this flow now: the manual SOS button,
   a detected shake, or the volume-button pattern. Pain / Help /
   Breathing / Water / Ambulance / Toilet no longer trigger it —
   they are bloom-only. Medicine and Police/Contact open their
   own read-only views instead.
   ============================================================ */
function startSOS(source) {
  if (!currentProfile) return;
  if (sosCountdownTimer) return; // already in progress

  sosDispatched = false;
  sosCountdownValue = SOS_COUNTDOWN_SECONDS;

  let label = t('sosGenericLabel');
  if (source === 'shake') label = t('sosSourceShake');
  if (source === 'volume') label = t('sosSourceVolume');

  document.getElementById('sos-category-label').innerText = label;
  document.getElementById('sos-count-circle').innerText = sosCountdownValue;
  document.getElementById('sos-status-text').innerText = t('sosStatusCounting').replace('{n}', sosCountdownValue);

  document.getElementById('sos-val-name').innerText = currentProfile.fullName || '--';
  document.getElementById('sos-val-blood').innerText = currentProfile.bloodGroup || '--';
  document.getElementById('sos-val-allergies').innerText = currentProfile.allergies || '--';
  document.getElementById('sos-val-conditions').innerText = currentProfile.conditions || '--';

  const preview = document.getElementById('sos-contacts-preview');
  const contacts = currentProfile.contacts || [];
  preview.innerHTML = contacts.length
    ? contacts.map(c => `
        <div class="contact-list-item">
          <div><div class="cname">${escapeHtml(c.name)}</div><div class="cphone">${escapeHtml(c.phone)}</div></div>
          <a class="call-btn" href="tel:${encodeURIComponent(c.phone)}"><i class="fa-solid fa-phone"></i> ${t('callBtnLabel')}</a>
        </div>`).join('')
    : `<p class="muted-text">${t('sosStatusNoContacts')}</p>`;

  const cancelBtn = document.getElementById('btn-cancel-sos');
  cancelBtn.onclick = cancelSOS;
  cancelBtn.querySelector('#txt-cancel-sos').innerText = t('cancelSOS');
  cancelBtn.style.display = 'block';

  document.getElementById('sos-overlay').classList.add('active');
  startAlarmSound();

  sosCountdownTimer = setInterval(() => {
    sosCountdownValue--;
    document.getElementById('sos-count-circle').innerText = Math.max(sosCountdownValue, 0);
    if (sosCountdownValue > 0) {
      document.getElementById('sos-status-text').innerText = t('sosStatusCounting').replace('{n}', sosCountdownValue);
    } else {
      clearInterval(sosCountdownTimer);
      sosCountdownTimer = null;
      dispatchSOS(label);
    }
  }, 1000);
}

function cancelSOS() {
  if (sosCountdownTimer) {
    clearInterval(sosCountdownTimer);
    sosCountdownTimer = null;
  }
  stopAlarmSound();
  document.getElementById('sos-overlay').classList.remove('active');
  if (!sosDispatched) showToast(t('toastCancelled'));
}

async function dispatchSOS(categoryLabel) {
  sosDispatched = true;
  document.getElementById('sos-status-text').innerText = t('sosStatusSending');

  const contacts = currentProfile.contacts || [];
  if (contacts.length === 0) {
    document.getElementById('sos-status-text').innerText = t('sosStatusNoContacts');
    finishSOSOverlay();
    return;
  }

  try {
    const result = await sendSOSAlert(categoryLabel, currentProfile);
    if (result.ok && result.method === 'sms-sent') {
      document.getElementById('sos-status-text').innerText = t('sosStatusSuccess').replace('{n}', result.contactsNotified.length);
    } else if (result.ok) {
      document.getElementById('sos-status-text').innerText = t('sosStatusFallback').replace('{n}', result.contactsNotified.length);
    } else {
      document.getElementById('sos-status-text').innerText = t('sosStatusError');
    }
  } catch (e) {
    document.getElementById('sos-status-text').innerText = t('sosStatusError');
  }
  finishSOSOverlay();
}

function finishSOSOverlay() {
  stopAlarmSound();
  const cancelBtn = document.getElementById('btn-cancel-sos');
  cancelBtn.querySelector('#txt-cancel-sos').innerText = t('closeSOS');
  cancelBtn.onclick = () => document.getElementById('sos-overlay').classList.remove('active');
}

/* ============================================================
   Toast
   ============================================================ */
function showToast(msg) {
  const el = document.getElementById('toast-bar');
  el.innerText = msg;
  el.classList.add('visible');
  setTimeout(() => el.classList.remove('visible'), 3500);
}

/* ============================================================
   Boot
   ------------------------------------------------------------
   - No account yet -> show the Start screen (language + signup)
     for first-time setup only.
   - Account exists -> skip straight to the dashboard, every time.
     No language screen, no passkey prompt. There is no automatic
     lock — the passkey is asked for only at signup (to create the
     encryption key), when updating medical info / contacts, or if
     the user explicitly taps "Log out".
   - The unlock screen below is reached after a manual logout, or
     in the rare case the browser has lost the cached key on its
     own.
   ============================================================ */
window.addEventListener('DOMContentLoaded', async () => {
  setLanguage(currentLang);

  if (!hasStoredAccount()) {
    return; // screen-start is already the active screen by default
  }

  const profile = await tryAutoUnlock();
  if (profile) {
    currentProfile = profile;
    if (profile.language) setLanguage(profile.language);
    enterDashboard();
    return;
  }

  showScreen('screen-auth');
  document.getElementById('view-signup').style.display = 'none';
  document.getElementById('view-unlock').style.display = 'block';
  applyTranslations();
});