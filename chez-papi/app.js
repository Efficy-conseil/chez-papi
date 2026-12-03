// ── CONFIGURATION ──
// Remplacez cette valeur par l'URL de votre Google Apps Script déployé
const CONFIG = {
  SHEETS_URL: 'https://script.google.com/macros/s/AKfycbzouc3kD6Qc68XzK3Ne_Rlnh5_e5o_IVMkAkHKAXJl-BFrxIIVEj7IS684CugVmh2Qlow/exec', // Ex: 'https://script.google.com/macros/s/XXXXX/exec'
};

// ── PWA INITIALIZATION ──

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js')
    .catch(err => console.error('Service Worker registration failed:', err));

  // Recharge la page quand un nouveau SW prend le contrôle (skipWaiting automatique)
  let refreshing = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!refreshing) { refreshing = true; window.location.reload(); }
  });
}

// ── PWA INSTALL BANNER ──

const INSTALL_DISMISSED_KEY = 'pwa_install_dismissed_at';
const DISMISS_DURATION_MS   = 30 * 24 * 60 * 60 * 1000;
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
const isInStandaloneMode = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

function wasRecentlyDismissed() {
  const ts = localStorage.getItem(INSTALL_DISMISSED_KEY);
  return ts && (Date.now() - parseInt(ts, 10) < DISMISS_DURATION_MS);
}
function markDismissed() {
  localStorage.setItem(INSTALL_DISMISSED_KEY, Date.now().toString());
}

let deferredPrompt;
const installBanner = document.getElementById('pwa-install-banner');
const installBtn    = document.getElementById('pwa-install-btn');
const dismissBtn    = document.getElementById('pwa-dismiss-btn');

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
  if (window.innerWidth < 900 && !isInStandaloneMode && !wasRecentlyDismissed()) {
    setTimeout(showInstallBanner, 2000);
  }
});
function showInstallBanner() {
  installBanner.style.display = 'block';
  document.querySelector('.content').style.paddingBottom = (60 + 80) + 'px';
}
function hideInstallBanner() {
  installBanner.style.display = 'none';
  document.querySelector('.content').style.paddingBottom = '60px';
}
installBtn.addEventListener('click', async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  const { outcome } = await deferredPrompt.userChoice;
  deferredPrompt = null;
  hideInstallBanner();
});
dismissBtn.addEventListener('click', () => { deferredPrompt = null; markDismissed(); hideInstallBanner(); });

const iosModal     = document.getElementById('pwa-ios-modal');
const iosDismissBtn = document.getElementById('pwa-ios-dismiss-btn');
if (isIOS && !isInStandaloneMode && window.innerWidth < 900 && !wasRecentlyDismissed()) {
  setTimeout(() => { iosModal.style.display = 'flex'; }, 2000);
}
iosDismissBtn.addEventListener('click', () => { markDismissed(); iosModal.style.display = 'none'; });
window.addEventListener('appinstalled', () => { hideInstallBanner(); iosModal.style.display = 'none'; });

// ── HELPERS ──

// Échappe les caractères HTML pour éviter les injections XSS
function escHtml(s) {
  return String(s === null || s === undefined ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escAttr(s) {
  return escHtml(s);
}

function safeText(value, fallback = '—') {
  const s = value === null || value === undefined || value === '' ? fallback : value;
  return escHtml(s);
}

function safeUrl(url, allowedPrefixes = ['https://mail.google.com/', 'https://drive.google.com/']) {
  const s = String(url || '').trim();
  if (!s || s === '—') return '';
  return allowedPrefixes.some(prefix => s.startsWith(prefix)) ? s : '';
}

// Ajoute une infobulle native aux textes réellement tronqués par CSS.
document.addEventListener('mouseover', event => {
  const el = event.target.closest('.tbl td, .tbl th, .topbar-title');
  if (!el || el.hasAttribute('title')) return;
  if (el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight) return;
  const fullText = String(el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim();
  if (fullText) el.title = fullText;
});

function gmailLabelForEvent(e) {
  const canal = normalizeCanal(e?.canal);
  if (canal === 'Site Internet') return 'Historique_Wix';
  if (canal === 'Téléphone') return 'Historique_Voxist';
  return 'Historique_Email';
}

function emailThreadUrl(e) {
  const rawUrl = safeUrl(e?.url_email_origine, ['https://mail.google.com/']);
  if (rawUrl) {
    const messageIdMatch = rawUrl.match(/(FMfc[A-Za-z0-9_-]+)/);
    if (!messageIdMatch) return rawUrl;
    return `https://mail.google.com/mail/u/0/#label/${encodeURIComponent(gmailLabelForEvent(e))}/${messageIdMatch[1]}`;
  }

  const gmailId = String(e?.gmail_thread_id || e?.gmail_message_id || '').trim();
  return gmailId
    ? `https://mail.google.com/mail/u/0/#label/${encodeURIComponent(gmailLabelForEvent(e))}/${gmailId}`
    : '';
}

function eventId(e) {
  return String(e?.id_demande || '').trim();
}

// Convertit n'importe quelle date (ISO, YYYY-MM-DD ou JJ/MM/AAAA) en minuit heure locale
function dateFromParts(year, month, day) {
  if (!year || month < 1 || month > 12 || day < 1 || day > 31) return null;
  const d = new Date(year, month - 1, day);
  if (d.getFullYear() !== year || d.getMonth() !== month - 1 || d.getDate() !== day) return null;
  return d;
}

function parseSheetSerialDate(value) {
  const n = typeof value === 'number'
    ? value
    : (/^\d{5}(?:[.,]\d+)?$/.test(String(value || '').trim()) ? Number(String(value).replace(',', '.')) : NaN);
  if (!isFinite(n) || n < 20000 || n > 80000) return null;
  const wholeDays = Math.floor(n);
  const msInDay = 24 * 60 * 60 * 1000;
  const date = new Date(Date.UTC(1899, 11, 30) + wholeDays * msInDay);
  return new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

function splitDateRange(value) {
  const raw = String(value || '').trim();
  const match = raw.match(/^(?:du\s+)?(.+?)\s+au\s+(.+)$/i);
  if (!match) return null;
  return { start: match[1].trim(), end: match[2].trim() };
}

function parseSingleLocalDate(ds) {
  const sheetDate = parseSheetSerialDate(ds);
  if (sheetDate) return sheetDate;

  let cleanDs = String(ds).trim();
  if (/^(?:en\s+)?\d{4}$/i.test(cleanDs)) return null;
  const partialDate = cleanDs.match(/^(\d{1,2})\/(\d{1,2})$/);
  if (partialDate) {
    return dateFromParts(new Date().getFullYear(), Number(partialDate[2]), Number(partialDate[1]));
  }

  const ymdMatch = cleanDs.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (ymdMatch) {
    return dateFromParts(Number(ymdMatch[1]), Number(ymdMatch[2]), Number(ymdMatch[3]));
  }

  const dmyMatch = cleanDs.match(/(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})/);
  if (dmyMatch) {
    const year = dmyMatch[3].length === 2 ? 2000 + Number(dmyMatch[3]) : Number(dmyMatch[3]);
    const day = Number(dmyMatch[1]);
    const month = Number(dmyMatch[2]);
    const frenchDate = dateFromParts(year, month, day);
    if (frenchDate) return frenchDate;
    if (day <= 12 && month > 12) return dateFromParts(year, day, month);
    return null;
  }

  const d = new Date(cleanDs);
  if (isNaN(d.getTime())) return null;
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function parseLocalDate(ds) {
  if (ds === null || ds === undefined || ds === '') return null;
  const range = splitDateRange(ds);
  return parseSingleLocalDate(range ? range.start : ds);
}

function parseEventEndDate(ds) {
  if (ds === null || ds === undefined || ds === '') return null;
  const range = splitDateRange(ds);
  return parseSingleLocalDate(range ? range.end : ds);
}

function parseDateTime(ds) {
  if (ds === null || ds === undefined || ds === '') return null;
  const sheetDate = parseSheetSerialDate(ds);
  if (sheetDate) {
    const n = Number(String(ds).replace(',', '.'));
    const fraction = isFinite(n) ? n - Math.floor(n) : 0;
    if (fraction > 0) sheetDate.setMilliseconds(Math.round(fraction * 24 * 60 * 60 * 1000));
    return sheetDate;
  }
  const raw = String(ds).trim();
  if (!raw) return null;
  const hasTime = /T\d{2}:\d{2}|\d{1,2}:\d{2}/.test(raw);
  const googleUtcNoZone = raw.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?)Z$/);
  if (googleUtcNoZone) {
    const localCandidate = new Date(`${googleUtcNoZone[1]}T${googleUtcNoZone[2]}`);
    if (!isNaN(localCandidate.getTime())) {
      const utcCandidate = new Date(raw);
      return utcCandidate.getTime() - Date.now() > 10 * 60 * 1000 ? localCandidate : utcCandidate;
    }
  }
  if (!hasTime && /^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    const d = parseLocalDate(raw);
    if (d) d.setHours(12, 0, 0, 0);
    return d;
  }
  const d = new Date(raw);
  if (!isNaN(d.getTime())) return d;
  return parseLocalDate(raw);
}

function formatReceivedAge(value) {
  const d = parseDateTime(value);
  if (!d) return '—';
  const diffMs = Date.now() - d.getTime();
  if (diffMs < -5 * 60000) return 'à venir';
  if (diffMs < 0) return 'à l’instant';
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 2) return 'à l’instant';
  if (minutes < 60) return `il y a ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `il y a ${hours}h`;
  const days = Math.floor(hours / 24);
  return `il y a ${days}j`;
}

function receivedAgeColor(value) {
  const d = parseDateTime(value);
  if (!d) return 'var(--muted)';
  const hours = Math.max(0, Math.floor((Date.now() - d.getTime()) / 3600000));
  if (hours < 24) return '#4A6741';
  if (hours < 72) return '#B8860B';
  return '#C0453A';
}

function eventSummary(e) {
  const type = String(e?.type_evenement || '').trim() || 'Non renseigné';
  const convives = String(e?.nb_convives || '').trim();
  return convives && convives !== '—' ? `${type} · ${convives} pers.` : type;
}

const CANAL_OPTIONS = [
  'Téléphone',
  'Email',
  'Site Internet',
  'Réseaux sociaux',
  'Saisie manuelle'
];

function normalizeCanal(canal) {
  const raw = String(canal || '').trim();
  if (!raw || raw === '—') return '';
  const lower = raw.toLowerCase();
  if (lower === 'email direct' || lower === 'email') return 'Email';
  if (lower === 'formulaire site' || lower === 'site web' || lower === 'site internet' || lower === 'wix') return 'Site Internet';
  if (lower === 'voxist' || lower === 'telephone' || lower === 'téléphone') return 'Téléphone';
  if (lower === 'réseaux sociaux' || lower === 'reseaux sociaux' || lower === 'réseau social' || lower === 'reseau social') return 'Réseaux sociaux';
  if (lower === 'saisie manuelle' || lower === 'manuel' || lower === 'manual') return 'Saisie manuelle';
  return raw;
}

function formatEuro(n) {
  return (isNaN(n) ? 0 : Math.round(n)).toLocaleString('fr-FR') + ' \u20ac';
}

function formatBudget(val) {
  if (!val) return '—';
  const s = String(val).trim();
  if (s.includes('€') || s.toLowerCase().includes('eur')) return s;
  const num = parseFloat(s.replace(/\s/g, ''));
  if (!isNaN(num) && String(num) === s.replace(/\s/g, '')) {
    return formatEuro(num);
  }
  return s + (isNaN(num) ? '' : ' €');
}

function formatDateFR(ds) {
  if (!ds) return '';
  try {
    // Si c'est une plage, on formate les composants individuellement.
    let cleanDs = String(ds).trim();
    const yearOnly = cleanDs.match(/^(?:en\s+)?(\d{4})$/i);
    if (yearOnly) return yearOnly[1];
    const partialDate = cleanDs.match(/^(\d{1,2})\/(\d{1,2})$/);
    if (partialDate) {
      const day = Number(partialDate[1]);
      const month = Number(partialDate[2]);
      const date = dateFromParts(new Date().getFullYear(), month, day);
      if (date) return formatDateFR(date);
      return cleanDs;
    }
    const range = splitDateRange(cleanDs);
    if (range) {
      return [formatDateFR(range.start), formatDateFR(range.end)].filter(Boolean).join(' au ');
    }
    const d = parseLocalDate(cleanDs);
    if (!d) return cleanDs;
    return [
      String(d.getDate()).padStart(2, '0'),
      String(d.getMonth() + 1).padStart(2, '0'),
      d.getFullYear()
    ].join('/');
  }
  catch { return String(ds); }
}

function formatDateTimeFR(value) {
  if (!value) return '';
  const d = parseDateTime(value);
  if (!d) return String(value);
  return d.toLocaleString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function formatTime(value) {
  if (!value) return '';
  const match = String(value).trim().match(/\b([01]?\d|2[0-3])[:hH]([0-5]\d)\b/);
  if (!match) return '';
  return `${String(match[1]).padStart(2, '0')}:${match[2]}`;
}

function formatEventDateTime(e) {
  const date = formatDateFR(e?.date_evenement);
  const time = formatTime(e?.heure_evenement);
  return [date, time].filter(Boolean).join(' · ');
}

function localDateTimeInputValue(date = new Date()) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0')
  ].join('-') + 'T' + [
    String(date.getHours()).padStart(2, '0'),
    String(date.getMinutes()).padStart(2, '0')
  ].join(':');
}

function dateTimeInputValue(value) {
  const d = value instanceof Date ? value : parseDateTime(value);
  return d ? localDateTimeInputValue(d) : '';
}

function setManualOnlyRowsVisible(visible) {
  document.querySelectorAll('.source-email-row, .source-message-row').forEach(row => {
    row.style.display = visible ? '' : 'none';
  });
}

function showBusyOverlay(label) {
  document.body.style.setProperty('--busy-label', `"${label}"`);
  document.body.classList.add('is-saving-event');
}

function hideBusyOverlay() {
  document.body.classList.remove('is-saving-event');
  document.body.style.removeProperty('--busy-label');
}

function dateSortValue(value) {
  const d = parseLocalDate(value);
  return d ? d.getTime() : Number.MAX_SAFE_INTEGER;
}

function dateTimeSortValue(value) {
  const d = parseDateTime(value);
  return d ? d.getTime() : 0;
}

function dateInputKey(value) {
  const d = parseLocalDate(value);
  if (!d) return '';
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0')
  ].join('-');
}

function compareEventDatesAsc(a, b) {
  return dateSortValue(a?.date_evenement) - dateSortValue(b?.date_evenement);
}

function compareEventDatesDesc(a, b) {
  const av = dateSortValue(a?.date_evenement);
  const bv = dateSortValue(b?.date_evenement);
  if (av === Number.MAX_SAFE_INTEGER && bv === Number.MAX_SAFE_INTEGER) return 0;
  if (av === Number.MAX_SAFE_INTEGER) return 1;
  if (bv === Number.MAX_SAFE_INTEGER) return -1;
  return bv - av;
}

const STATUS_PILL = {
  'Nouvelle demande': 'pill-terra',
  'À vérifier': 'pill-gray',
  'À rappeler': 'pill-orange',
  'En attente de réponse': 'pill-blue',
  'Devis à préparer': 'pill-gold',
  'Devis envoyé': 'pill-gold',
  'Événement confirmé': 'pill-green',
  'Événement terminé': 'pill-gray',
  'Perdu / Sans suite': 'pill-red',
  'Refusé / Complet': 'pill-red'
};

const STATUS_LABEL = {
  'Nouvelle demande': '🆕 Nouvelle demande',
  'À vérifier': '❓ À vérifier',
  'À rappeler': '📞 À rappeler',
  'En attente de réponse': '⏳ En attente de réponse',
  'Devis à préparer': '📝 Devis à préparer',
  'Devis envoyé': '✉️ Devis envoyé',
  'Événement confirmé': '📅 Événement confirmé',
  'Événement terminé': '✅ Événement terminé',
  'Perdu / Sans suite': '❌ Perdu / Sans suite',
  'Refusé / Complet': '⛔ Refusé / Complet'
};

const STATUS_DOT = {
  'Nouvelle demande': 'terra',
  'À vérifier': 'gray',
  'À rappeler': 'orange',
  'En attente de réponse': 'blue',
  'Devis à préparer': 'gold',
  'Devis envoyé': 'gold',
  'Événement confirmé': 'green',
  'Événement terminé': 'gray',
  'Perdu / Sans suite': 'red',
  'Refusé / Complet': 'red'
};

const ALL_STATUSES = ['Nouvelle demande', 'À vérifier', 'À rappeler', 'En attente de réponse', 'Devis à préparer', 'Devis envoyé', 'Événement confirmé', 'Événement terminé', 'Perdu / Sans suite', 'Refusé / Complet'];
const WAITING_RESPONSE_STATUS = 'En attente de réponse';
const WAITING_RESPONSE_REMINDER_DAYS = 7;

function generateStatusSelectHtml(e, extraClass = '') {
  const options = ALL_STATUSES.map(s =>
    `<option value="${escAttr(s)}"${s === e.statut ? ' selected' : ''}>${safeText(STATUS_LABEL[s] || s)}</option>`
  ).join('');
  const pillClass = STATUS_PILL[e.statut] || 'pill-gray';
  const id = escAttr(eventId(e));
  
  // Style pill : police 10px, border-radius 4px, background et color natifs via la classe pill-*
  return `<select class="pill ${pillClass} ${extraClass}" data-id="${id}" title="${escAttr(STATUS_LABEL[e.statut] || e.statut)}" style="border:none; outline:none; cursor:pointer; font-family:inherit; font-size:10px; font-weight:700; border-radius:4px; padding:2px 4px; appearance:auto; width:auto; min-width:125px; display:inline-block;" onchange="updateEventStatus(this)" onclick="event.stopPropagation()">
    ${options}
  </select>`;
}

// ── FACTURATION ──
// Suivi indépendant du statut : il ne touche ni Google Agenda, ni le chiffre d'affaires, ni les listes.

const BILLING_STATES = ['Acompte reçu', 'À facturer', 'Facture envoyée', 'Payé'];
const BILLING_EVENT_STATUSES = ['Événement confirmé', 'Événement terminé'];
const BILLING_TO_COLLECT = ['Acompte reçu', 'À facturer', 'Facture envoyée'];

const BILLING_LABEL = {
  '': 'Facturation…',
  'Acompte reçu': '💰 Acompte reçu',
  'À facturer': '🧾 À facturer',
  'Facture envoyée': '📨 Facture envoyée',
  'Payé': '✔️ Payé'
};

const BILLING_PILL = {
  '': 'pill-empty',
  'Acompte reçu': 'pill-blue',
  'À facturer': 'pill-orange',
  'Facture envoyée': 'pill-gold',
  'Payé': 'pill-green'
};

function billingState(e) {
  const value = String(e?.facturation || '').trim();
  return BILLING_STATES.includes(value) ? value : '';
}

// Le champ n'apparaît qu'à partir de la confirmation, mais une valeur déjà saisie
// reste visible si l'événement est ensuite annulé (acompte à ne pas oublier).
function isBillingVisible(statut, facturation) {
  return BILLING_EVENT_STATUSES.includes(statut) || !!facturation;
}

function isToCollect(e) {
  return e?.statut === 'Événement terminé' && BILLING_TO_COLLECT.includes(billingState(e));
}

function generateBillingSelectHtml(e) {
  const current = billingState(e);
  if (!isBillingVisible(e.statut, current)) return '';
  const options = ['', ...BILLING_STATES].map(state =>
    `<option value="${escAttr(state)}"${state === current ? ' selected' : ''}>${safeText(BILLING_LABEL[state])}</option>`
  ).join('');
  return `<select class="pill billing-select ${BILLING_PILL[current]}" data-id="${escAttr(eventId(e))}" title="Facturation" aria-label="Facturation" onchange="updateEventBilling(this)" onclick="event.stopPropagation()">
    ${options}
  </select>`;
}

async function updateEventBilling(selectEl) {
  const idDemande = String(selectEl?.dataset?.id || '').trim();
  if (!idDemande) {
    showNotification('Demande introuvable', 'error');
    return;
  }
  const facturation = selectEl.value;
  selectEl.disabled = true;
  try {
    const result = await SheetsAPI.update(idDemande, { facturation });
    if (!result.success) throw new Error(result.error || 'inconnue');
    const row = appData.find(e => eventId(e) === idDemande);
    if (row) Object.assign(row, result.fields || {}, { facturation });
    renderAll();
    const modal = document.getElementById('kpi-modal');
    if (modal.style.display === 'flex' && modal.dataset.type === 'encaisser') showKpiModal('encaisser');
    showNotification('Facturation mise à jour', 'success');
    broadcastSync();
  } catch (err) {
    const row = appData.find(e => eventId(e) === idDemande);
    selectEl.value = billingState(row);
    selectEl.disabled = false;
    showNotification('Facturation non enregistrée : ' + (err.message || 'erreur réseau'), 'error');
  }
}

function syncBillingRow(form) {
  const row = document.getElementById('billing-row');
  if (!row || !form) return;
  row.style.display = isBillingVisible(form.elements['statut'].value, form.elements['facturation'].value) ? '' : 'none';
}

function normalizeFrenchPhone(phone) {
  return phoneEntries(phone).map(entry => entry.display).join(' / ');
}

function phoneEntries(phone) {
  return String(phone || '')
    .split(/\s*(?:\/|;|,|\bet\b|\bou\b)\s*/i)
    .map(entry => entry.trim())
    .filter(Boolean)
    .map(entry => {
      let digits = entry.replace(/\D/g, '');
      if (digits.startsWith('0033')) digits = digits.substring(4);
      if (digits.startsWith('33') && digits.length >= 11) digits = digits.substring(2);
      if (digits.length === 9 && /^[1-9]/.test(digits)) digits = `0${digits}`;
      const valid = digits.length === 10;
      return {
        display: valid ? digits.replace(/(\d{2})(?=\d)/g, '$1 ').trim() : entry,
        raw: valid ? digits : ''
      };
    });
}

// Rend un numéro de téléphone ou email cliquable, sinon retourne le texte brut
// Sécurisé contre l'injection via href (encodeURIComponent + validation regex)
function formatContact(contact) {
  if (contact === null || contact === undefined || contact === '') return '—';
  const c = String(contact).trim();
  if (!c) return '—';

  const linkStyle = 'color:inherit;text-decoration:underline;text-decoration-style:dotted;text-underline-offset:2px;';
  const displayText = escHtml(c);

  // Email : validation stricte avant insertion dans href
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c)) {
    return `<a href="mailto:${encodeURIComponent(c)}" style="${linkStyle}">${displayText}</a>`;
  }

  const phones = phoneEntries(c);
  if (!phones.length || phones.some(phone => !phone.raw)) return displayText;
  return phones.map(phone =>
    `<a href="tel:${encodeURIComponent(phone.raw)}" onclick="event.stopPropagation()" style="${linkStyle}">${escHtml(phone.display)}</a>`
  ).join(' / ');
}

function telHref(phone) {
  const first = phoneEntries(phone).find(entry => entry.raw);
  return first ? `tel:${encodeURIComponent(first.raw)}` : '';
}

// ── SYNC INDICATOR ──

let lastSyncTime = null;
let lastSyncOk = null;

function updateSyncIndicator() {
  const el = document.getElementById('sync-indicator');
  if (!el) return;
  if (lastSyncOk === null) { el.innerHTML = ''; return; }
  if (!lastSyncOk) { el.innerHTML = '<span class="sync-offline">● Hors ligne</span>'; return; }
  const mins = Math.floor((Date.now() - lastSyncTime) / 60000);
  const timeStr = mins < 1 ? 'à l\'instant' : `il y a ${mins} min`;
  el.innerHTML = `<span class="sync-ok">● Sync. ${timeStr}</span>`;
}
setInterval(updateSyncIndicator, 60000);

// ── NOTIFICATIONS PUSH ──

const SEEN_EVENTS_KEY = 'chez_papi_seen_events';
let notifPermissionRequested = false;

function requestNotifPermission() {
  if (!('Notification' in window) || Notification.permission !== 'default' || notifPermissionRequested) return;
  notifPermissionRequested = true;
  Notification.requestPermission().catch(() => {});
}

function checkNewEvents(rows) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const seen = new Set(JSON.parse(localStorage.getItem(SEEN_EVENTS_KEY) || '[]'));
  const eventKey = r => String(r.id_demande || r._row || '').trim();
  const newLeads = rows.filter(r => (r.statut === 'Nouveau' || r.statut === 'Nouvelle demande') && !seen.has(eventKey(r)));
  newLeads.forEach(r => {
    const key = eventKey(r);
    const body = `${r.nom_client || 'Sans nom'} · ${eventSummary(r)}`;
    const tag = 'lead-' + key;
    if (navigator.serviceWorker?.controller) {
      navigator.serviceWorker.controller.postMessage({ type: 'SHOW_NOTIFICATION', title: 'Nouvelle demande', body, tag });
    } else {
      try {
        new Notification('Nouvelle demande', { body, icon: './icon-192x192.png', tag });
      } catch {}
    }
    seen.add(key);
  });
  localStorage.setItem(SEEN_EVENTS_KEY, JSON.stringify([...seen]));
  // Synchroniser la liste des vus avec le SW pour le polling en arrière-plan
  syncSeenRowsToSW([...seen]);
}

// ── Synchronisation des credentials et état avec le Service Worker ───────────

function syncCredentialsToSW() {
  const user = localStorage.getItem('cp_user') || '';
  const pass = localStorage.getItem('cp_pass') || '';
  if (!user || !CONFIG.SHEETS_URL) return;
  navigator.serviceWorker?.controller?.postMessage({
    type: 'SYNC_CREDENTIALS',
    user, pass,
    url: CONFIG.SHEETS_URL
  });
  // Aussi écrire dans IndexedDB (accessible au SW même après redémarrage)
  try {
    const req = indexedDB.open('chez-papi-sw', 1);
    req.onupgradeneeded = e => { e.target.result.createObjectStore('state', { keyPath: 'key' }); };
    req.onsuccess = e => {
      const tx = e.target.result.transaction('state', 'readwrite');
      tx.objectStore('state').put({ key: 'credentials', value: { user, pass, url: CONFIG.SHEETS_URL } });
    };
  } catch {}
}

function syncSeenRowsToSW(rows) {
  navigator.serviceWorker?.controller?.postMessage({ type: 'SYNC_SEEN_ROWS', rows });
  try {
    const req = indexedDB.open('chez-papi-sw', 1);
    req.onupgradeneeded = e => { e.target.result.createObjectStore('state', { keyPath: 'key' }); };
    req.onsuccess = e => {
      const tx = e.target.result.transaction('state', 'readwrite');
      tx.objectStore('state').put({ key: 'seen_rows', value: rows });
    };
  } catch {}
}

// ── Traitement des lignes brutes (normalisation + déduplication) ─────────────
// Fonction partagée par loadData() et silentPoll() pour garantir la cohérence.

function processRows(rawRows) {
  const statOrder = {
    'Nouvelle demande': 1,
    'À vérifier': 1,
    'À rappeler': 2,
    'En attente de réponse': 3,
    'Devis à préparer': 4,
    'Devis envoyé': 5,
    'Événement confirmé': 6,
    'Événement terminé': 7,
    'Perdu / Sans suite': 8,
    'Refusé / Complet': 8
  };

  // 1. Normaliser les statuts
  const normalized = rawRows.map(row => {
    row.statut = normalizeStatus(row.statut);
    row.canal = normalizeCanal(row.canal);
    return row;
  });

  // 2. Dédupliquer par id_demande : conserver le statut le plus avancé
  const seenIds = new Map();
  normalized.forEach(row => {
    const id = String(row.id_demande || '').trim();
    if (!id) return;
    const existing = seenIds.get(id);
    if (!existing) {
      seenIds.set(id, row);
    } else {
      const o1 = statOrder[existing.statut] || 0;
      const o2 = statOrder[row.statut] || 0;
      if (o2 > o1) {
        seenIds.set(id, row);
      } else if (o2 === o1) {
        const d1 = new Date(existing.derniere_modification || 0).getTime();
        const d2 = new Date(row.derniere_modification || 0).getTime();
        if (d2 > d1) seenIds.set(id, row);
      }
    }
  });

  // 3. Reconstruire en préservant l'ordre d'origine
  const uniqueRows = [];
  normalized.forEach(row => {
    const id = String(row.id_demande || '').trim();
    if (!id) { uniqueRows.push(row); return; }
    const best = seenIds.get(id);
    if (best && best._row === row._row) uniqueRows.push(row);
  });

  return uniqueRows;
}

// ── Synchronisation multi-onglets via BroadcastChannel ───────────────────────
// Permet de notifier instantanément tous les onglets ouverts après une mutation.

const _tabsChannel = ('BroadcastChannel' in window)
  ? new BroadcastChannel('chez-papi-tabs-sync')
  : null;

// Envoyer un signal de sync à tous les autres onglets
function broadcastSync() {
  try { _tabsChannel?.postMessage({ type: 'sync' }); } catch {}
}

// Réception du signal dans les onglets frères → silentPoll()
if (_tabsChannel) {
  _tabsChannel.onmessage = (e) => {
    if (e.data?.type === 'sync') {
      silentPoll();
    }
  };
}

// ── Actualisation toutes les minutes (quand l'app est ouverte) ───────────────

let _pollingTimer = null;
let _voicemailPollingTimer = null;

async function silentPoll() {
  if (document.hidden || !CONFIG.SHEETS_URL || !localStorage.getItem('cp_user')) return;
  try {
    const result = await SheetsAPI.load();
    if (result?.rows) {
      const processed = processRows(result.rows);
      await completePastConfirmedEvents(processed);
      checkNewEvents(processed);
      // Toujours mettre à jour appData et re-render pour refléter toute modification externe
      appData = processed;
      renderAll();
    }
  } catch { /* polling silencieux, on ignore les erreurs réseau */ }
}

function refreshVoicemailsInBackground() {
  if (document.hidden || !localStorage.getItem('cp_user')) return;
  loadVoicemails({ silent: true }).catch(() => {});
}

function startBackgroundPolling() {
  if (_pollingTimer) clearInterval(_pollingTimer);
  if (_voicemailPollingTimer) clearInterval(_voicemailPollingTimer);
  _pollingTimer = setInterval(silentPoll, 60 * 1000); // toutes les minutes
  _voicemailPollingTimer = setInterval(refreshVoicemailsInBackground, 60 * 1000);
}

function stopBackgroundPolling() {
  if (_pollingTimer) { clearInterval(_pollingTimer); _pollingTimer = null; }
  if (_voicemailPollingTimer) { clearInterval(_voicemailPollingTimer); _voicemailPollingTimer = null; }
}

window.addEventListener('focus', refreshVoicemailsInBackground);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    silentPoll();
    refreshVoicemailsInBackground();
  }
});

// ── Periodic Background Sync (Chrome Android, PWA installée) ─────────────────

async function registerPeriodicSync() {
  if (!('periodicSync' in ServiceWorkerRegistration.prototype)) return;
  try {
    const sw = await navigator.serviceWorker.ready;
    const status = await navigator.permissions.query({ name: 'periodic-background-sync' });
    if (status.state === 'granted') {
      await sw.periodicSync.register('poll-new-events', { minInterval: 60 * 1000 });
      console.log('[PWA] Periodic Background Sync enregistré');
    }
  } catch (err) {
    console.log('[PWA] Periodic Background Sync non disponible :', err.message);
  }
}


// ── SHEETS API ──

const SheetsAPI = {
  _loadPromise: null,
  auth() {
    return {
      user: localStorage.getItem('cp_user') || '',
      pass: localStorage.getItem('cp_pass') || ''
    };
  },
  async request(payload, retryCount = 0) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30000);
    let res;
    try {
      res = await fetch(CONFIG.SHEETS_URL, {
        method: 'POST',
        redirect: 'follow',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ ...payload, auth: this.auth() }),
        signal: controller.signal,
      });
    } catch (error) {
      if (error?.name === 'AbortError') {
        throw new Error('La synchronisation a dépassé 30 secondes. Réessayez.');
      }
      throw error;
    } finally {
      clearTimeout(timeout);
    }
    const text = await res.text();
    if (text && text.indexOf('Authorization is required') !== -1) {
      throw new Error('Authorization required');
    }
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      if (retryCount === 0) return this.request(payload, 1);
      console.error('SheetsAPI: réponse non-JSON :', text.slice(0, 300));
      throw new Error('Réponse invalide du serveur (non-JSON)');
    }
    if (parsed?.error === 'Non autorisé' || (parsed?.ok === false && parsed?.error === 'Non autorisé')) {
      throw new Error('Identifiants invalides');
    }
    if (parsed?.ok === false) {
      return { success: false, error: parsed.error || 'Erreur inconnue' };
    }
    if (parsed?.ok === true) {
      return { success: true, ...(parsed.data || {}) };
    }
    return parsed;
  },
  async load() {
    if (!CONFIG.SHEETS_URL) return null;
    if (!this._loadPromise) {
      this._loadPromise = this.request({ action: 'list' });
    }
    try {
      return await this._loadPromise;
    } finally {
      this._loadPromise = null;
    }
  },
  async add(row, options = {}) {
    if (!CONFIG.SHEETS_URL) return { error: 'Non configuré' };
    return this.request({ action: 'add', row, options });
  },
  async update(id_demande, fields) {
    if (!CONFIG.SHEETS_URL) return { error: 'Non configuré' };
    return this.request({ action: 'update', id_demande, fields });
  },
  async markClientMessageHandled(id_demande) {
    if (!CONFIG.SHEETS_URL) return { error: 'Non configuré' };
    return this.request({ action: 'markClientMessageHandled', id_demande });
  },
  async remove(id_demande) {
    if (!CONFIG.SHEETS_URL) return { error: 'Non configuré' };
    return this.request({ action: 'delete', id_demande });
  },
  async mergeDemandRecords(source_id_demande, target_id_demande) {
    if (!CONFIG.SHEETS_URL) return { error: 'Non configuré' };
    return this.request({ action: 'mergeDemandRecords', source_id_demande, target_id_demande });
  },
  async listVoicemails() {
    if (!CONFIG.SHEETS_URL) return { error: 'Non configuré' };
    return this.request({ action: 'listVoicemails' });
  },
  async getVoicemailAudio(message_id) {
    if (!CONFIG.SHEETS_URL) return { error: 'Non configuré' };
    return this.request({ action: 'getVoicemailAudio', message_id });
  },
  async linkVoicemailToDemand(message_id, id_demande) {
    if (!CONFIG.SHEETS_URL) return { error: 'Non configuré' };
    return this.request({ action: 'linkVoicemailToDemand', message_id, id_demande });
  },
  async markVoicemailRead(message_id) {
    if (!CONFIG.SHEETS_URL) return { error: 'Non configuré' };
    return this.request({ action: 'markVoicemailRead', message_id });
  },
  async trashVoicemail(message_id) {
    if (!CONFIG.SHEETS_URL) return { error: 'Non configuré' };
    return this.request({ action: 'trashVoicemail', message_id });
  }
};

// ── APP DATA ──

let appData = [];
let voicemailMessages = [];
const voicemailAudioSources = new Map();
const voicemailAudioFetches = new Map();
const VOICEMAIL_PREFETCH_LIMIT = 5;
let voicemailLoadPromise = null;
let voicemailPrefetchGeneration = 0;
let voicemailToLinkId = '';

const VOICEMAIL_GMAIL_ROOT = 'https://mail.google.com/mail/u/0/';

function voicemailBadge(message) {
  if (message?.processing_status === 'pending') {
    const time = String(message.next_analysis_time || '').trim();
    const day = String(message.next_analysis_day || '').trim();
    return { label: time ? `Analyse automatique à ${time}${day ? ` ${day}` : ''}` : 'Analyse automatique prévue', css: 'analyse' };
  }
  if (message?.classification === 'professionnel') {
    return { label: message?.processing_status === 'processed' ? 'Analyse terminée · Demande traiteur' : 'Demande traiteur', css: 'professionnel' };
  }
  if (message?.classification === 'personnel') {
    return { label: message?.processing_status === 'processed' ? 'Analyse terminée · Personnel / hors activité' : 'Personnel / hors activité', css: 'personnel' };
  }
  return { label: 'Vocal à vérifier', css: 'analyse' };
}

function voicemailGmailUrl(message) {
  const gmailId = String(message?.thread_id || message?.id || '').trim();
  return gmailId
    ? `${VOICEMAIL_GMAIL_ROOT}#all/${encodeURIComponent(gmailId)}`
    : `${VOICEMAIL_GMAIL_ROOT}#label/Historique_OVH`;
}

function voicemailStateMarkup(title, detail, variant = 'empty') {
  const icon = variant === 'loading' ? '…' : variant === 'error' ? '!' : '✓';
  return `<div class="voicemail-state voicemail-state-${escAttr(variant)}">
    <span class="voicemail-state-icon" aria-hidden="true">${icon}</span>
    <strong>${safeText(title)}</strong>
    <span>${safeText(detail)}</span>
  </div>`;
}

function updateVoicemailCounters(value = voicemailMessages.length) {
  const messageCount = String(value);
  const count = document.getElementById('voicemail-count');
  const kpiCount = document.getElementById('kpi-voicemails-val');
  if (count) count.textContent = messageCount;
  if (kpiCount) kpiCount.textContent = messageCount;
}

function isVoicemailModalOpen() {
  return document.getElementById('voicemail-modal')?.style.display === 'flex';
}

function renderVoicemails() {
  const list = document.getElementById('voicemail-list');
  updateVoicemailCounters();
  if (!list) return;
  list.classList.toggle('is-filled', voicemailMessages.length > 0);
  if (!voicemailMessages.length) {
    list.innerHTML = voicemailStateMarkup(
      'Aucun vocal à écouter',
      'Les nouveaux messages vocaux apparaîtront automatiquement ici.'
    );
    return;
  }

  list.innerHTML = voicemailMessages.map(message => {
    const id = String(message.id || '');
    const badge = voicemailBadge(message);
    const demand = message.demand || null;
    const caller = message.caller || 'Numéro inconnu';
    const transcription = message.transcription || 'Aucune transcription disponible. Vous pouvez écouter le message audio.';
    const receivedAt = formatDateTimeFR(message.received_at) || 'Date inconnue';
    const demandText = demand
      ? `${demand.nom_client || 'Demande'}${demand.date_evenement ? ` · ${demand.date_evenement}` : ''}${demand.statut ? ` · ${demand.statut}` : ''}`
      : '';
    const isPending = message.processing_status === 'pending';
    const demandButton = isPending
      ? ''
      : demand?.id_demande
      ? `<button type="button" class="btn-secondary" data-demand-id="${escAttr(demand.id_demande)}" onclick="openVoicemailDemand(this.dataset.demandId)">Ouvrir la demande</button>`
      : `<button type="button" class="btn-secondary" data-voicemail-id="${escAttr(id)}" onclick="openVoicemailLinkModal(this.dataset.voicemailId)">Rattacher à une fiche</button>`;
    const listenButton = message.has_audio
      ? `<button type="button" class="btn-primary" data-voicemail-id="${escAttr(id)}" onclick="loadVoicemailAudio(this.dataset.voicemailId, this)">▶ Écouter</button>`
      : '<span class="voicemail-date">Audio indisponible</span>';

    return `<article class="voicemail-item" id="voicemail-${escAttr(id)}">
      <div class="voicemail-item-top">
        <div>
          <div class="voicemail-caller">${safeText(caller)}</div>
          <div class="voicemail-date">${safeText(receivedAt)}</div>
        </div>
        <span class="voicemail-badge voicemail-badge-${escAttr(badge.css)}">${safeText(badge.label)}</span>
      </div>
      <div class="voicemail-item-body">
        ${demandText ? `<div class="voicemail-demand">Rattaché à : ${safeText(demandText)}</div>` : ''}
        <div class="voicemail-transcription">${safeText(transcription)}</div>
        <div class="voicemail-audio-wrap" id="voicemail-audio-${escAttr(id)}"></div>
        <div class="voicemail-actions">
          ${listenButton}
          ${demandButton}
          <a class="btn-secondary voicemail-gmail-link" href="${escAttr(voicemailGmailUrl(message))}" target="_blank" rel="noopener">Ouvrir dans Gmail</a>
          <button type="button" class="btn-secondary" data-voicemail-id="${escAttr(id)}" onclick="markVoicemailRead(this.dataset.voicemailId, this)">Marquer comme lu</button>
          <button type="button" class="btn-danger" data-voicemail-id="${escAttr(id)}" onclick="trashVoicemail(this.dataset.voicemailId, this)">Supprimer</button>
        </div>
      </div>
    </article>`;
  }).join('');
}

async function loadVoicemails(options = {}) {
  const list = document.getElementById('voicemail-list');
  if (!list || !localStorage.getItem('cp_user')) return;
  if (voicemailLoadPromise) return voicemailLoadPromise;
  const refreshButton = document.getElementById('voicemail-refresh-btn');
  if (!options.silent && refreshButton) {
    refreshButton.disabled = true;
    refreshButton.textContent = 'Actualisation…';
  }
  if (options.initial && !voicemailMessages.length) updateVoicemailCounters('…');
  if (!options.silent) {
    list.classList.remove('is-filled');
    list.innerHTML = voicemailStateMarkup(
      'Actualisation en cours',
      'Recherche des nouveaux messages vocaux…',
      'loading'
    );
  }
  voicemailLoadPromise = (async () => {
    const result = await SheetsAPI.listVoicemails();
    if (!result?.success) throw new Error(result?.error || 'Impossible de charger les messages vocaux');
    const previousIds = new Set((result.messages || []).map(message => String(message.id || '')));
    voicemailAudioSources.forEach((source, id) => {
      if (!previousIds.has(id)) {
        releaseVoicemailAudioSource(source);
        voicemailAudioSources.delete(id);
      }
    });
    voicemailMessages = Array.isArray(result.messages) ? result.messages : [];
    const preserveOpenView = options.silent && isVoicemailModalOpen();
    if (preserveOpenView) updateVoicemailCounters();
    else renderVoicemails();
    scheduleVoicemailPrefetch();
    return voicemailMessages;
  })();
  try {
    return await voicemailLoadPromise;
  } catch (err) {
    console.error('loadVoicemails:', err);
    if (!options.silent || !voicemailMessages.length) {
      list.classList.remove('is-filled');
      list.innerHTML = voicemailStateMarkup(
        'Vocaux momentanément indisponibles',
        err.message || 'Réessayez dans quelques instants.',
        'error'
      );
      const count = document.getElementById('voicemail-count');
      const kpiCount = document.getElementById('kpi-voicemails-val');
      if (count) count.textContent = '—';
      if (kpiCount) kpiCount.textContent = '—';
    }
    return null;
  } finally {
    voicemailLoadPromise = null;
    if (!options.silent && refreshButton) {
      refreshButton.disabled = false;
      refreshButton.textContent = 'Actualiser';
    }
  }
}

function openVoicemailModal() {
  const modal = document.getElementById('voicemail-modal');
  if (!modal) return;
  renderVoicemails();
  modal.style.display = 'flex';
  modal.querySelector('.modal-close')?.focus();
  if (!voicemailMessages.length) loadVoicemails();
}

function closeVoicemailModal() {
  const modal = document.getElementById('voicemail-modal');
  if (modal) modal.style.display = 'none';
}

function pauseOtherVoicemailAudios(activeAudio) {
  document.querySelectorAll('#voicemail-modal audio').forEach(audio => {
    if (audio !== activeAudio && !audio.paused) audio.pause();
  });
}

document.addEventListener('play', event => {
  const audio = event.target;
  if (audio instanceof HTMLMediaElement && audio.matches('#voicemail-modal audio')) {
    pauseOtherVoicemailAudios(audio);
  }
}, true);

function normalizeAudioBase64(dataBase64) {
  let encoded = String(dataBase64 || '')
    .replace(/^data:[^,]*;base64,/i, '')
    .replace(/[\s\u200B-\u200D\uFEFF]/g, '')
    .replace(/-/g, '+')
    .replace(/_/g, '/');
  if (!encoded) throw new Error('Le fichier audio reçu est vide');
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(encoded) || encoded.length % 4 === 1) {
    throw new Error('Le fichier audio reçu est corrompu');
  }
  const missingPadding = encoded.length % 4;
  if (missingPadding) encoded += '='.repeat(4 - missingPadding);
  return encoded;
}

function normalizeAudioMimeType(mimeType) {
  const normalized = String(mimeType || '').trim().toLowerCase();
  return /^audio\/[a-z0-9.+-]+$/.test(normalized) ? normalized : 'audio/mpeg';
}

function base64AudioSource(dataBase64, mimeType) {
  return `data:${normalizeAudioMimeType(mimeType)};base64,${normalizeAudioBase64(dataBase64)}`;
}

function releaseVoicemailAudioSource(source) {
  if (String(source || '').startsWith('blob:')) URL.revokeObjectURL(source);
}

function fetchVoicemailAudioSource(messageId) {
  const id = String(messageId || '').trim();
  if (!id) return Promise.reject(new Error('Message vocal invalide'));
  if (voicemailAudioSources.has(id)) return Promise.resolve(voicemailAudioSources.get(id));
  if (voicemailAudioFetches.has(id)) return voicemailAudioFetches.get(id);
  const requestedUser = localStorage.getItem('cp_user');
  const request = SheetsAPI.getVoicemailAudio(id)
    .then(result => {
      if (!requestedUser || localStorage.getItem('cp_user') !== requestedUser) {
        throw new Error('La session a changé pendant le chargement du vocal');
      }
      if (!result?.success || !result.data_base64) throw new Error(result?.error || 'Audio indisponible');
      const source = base64AudioSource(result.data_base64, result.mime_type);
      voicemailAudioSources.set(id, source);
      return source;
    })
    .finally(() => voicemailAudioFetches.delete(id));
  voicemailAudioFetches.set(id, request);
  return request;
}

async function prefetchVoicemailAudios(generation) {
  const candidates = voicemailMessages
    .filter(message => message?.has_audio)
    .slice(0, VOICEMAIL_PREFETCH_LIMIT);
  for (const message of candidates) {
    if (generation !== voicemailPrefetchGeneration || !localStorage.getItem('cp_user')) return;
    try {
      await fetchVoicemailAudioSource(message.id);
    } catch (err) {
      console.warn('prefetchVoicemailAudio:', err.message || err);
    }
  }
}

function scheduleVoicemailPrefetch() {
  const generation = ++voicemailPrefetchGeneration;
  const run = () => prefetchVoicemailAudios(generation);
  if ('requestIdleCallback' in window) {
    window.requestIdleCallback(run, { timeout: 1500 });
  } else {
    setTimeout(run, 250);
  }
}

function waitForVoicemailAudio(audio, timeoutMs = 12000) {
  return new Promise((resolve, reject) => {
    if (audio.readyState >= HTMLMediaElement.HAVE_METADATA) {
      resolve();
      return;
    }
    const cleanup = () => {
      clearTimeout(timer);
      audio.removeEventListener('loadedmetadata', onReady);
      audio.removeEventListener('canplay', onReady);
      audio.removeEventListener('error', onError);
    };
    const onReady = () => {
      cleanup();
      resolve();
    };
    const onError = () => {
      cleanup();
      reject(new Error('Le navigateur ne reconnaît pas le format de ce fichier audio'));
    };
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error('Le fichier audio a été reçu mais le navigateur tarde à le préparer'));
    }, timeoutMs);
    audio.addEventListener('loadedmetadata', onReady, { once: true });
    audio.addEventListener('canplay', onReady, { once: true });
    audio.addEventListener('error', onError, { once: true });
  });
}

async function loadVoicemailAudio(messageId, button) {
  const id = String(messageId || '').trim();
  const wrap = document.getElementById('voicemail-audio-' + id);
  if (!id || !wrap || !button) return;
  const existingAudio = wrap.querySelector('audio');
  if (existingAudio?.src) {
    pauseOtherVoicemailAudios(existingAudio);
    existingAudio.currentTime = 0;
    existingAudio.play().catch(() => {});
    return;
  }
  button.disabled = true;
  button.textContent = 'Chargement…';
  wrap.innerHTML = '<div class="voicemail-audio-status" role="status">Téléchargement du message vocal…</div><audio class="voicemail-audio" controls playsinline preload="metadata" hidden>Votre navigateur ne peut pas lire ce message vocal.</audio>';
  const audio = wrap.querySelector('audio');
  try {
    const audioSource = await fetchVoicemailAudioSource(id);
    audio.src = audioSource;
    audio.hidden = false;
    audio.load();
    await waitForVoicemailAudio(audio);
    wrap.querySelector('.voicemail-audio-status')?.remove();
    button.textContent = 'Réécouter';
    audio.play().catch(() => {});
  } catch (err) {
    const audioSource = voicemailAudioSources.get(id);
    releaseVoicemailAudioSource(audioSource);
    voicemailAudioSources.delete(id);
    wrap.innerHTML = `<div class="voicemail-audio-error" role="alert">${safeText(err.message || 'Lecture audio impossible')}</div>`;
    showNotification(err.message || 'Impossible de lire ce message vocal', 'error');
    button.textContent = '▶ Écouter';
  } finally {
    button.disabled = false;
  }
}

function normalizedVoicemailLinkText(value) {
  return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function voicemailLinkCandidates(query = '') {
  const needle = normalizedVoicemailLinkText(query).trim();
  return appData
    .filter(demand => eventId(demand))
    .filter(demand => !needle || normalizedVoicemailLinkText([
      demand.nom_client,
      demand.id_demande,
      demand.date_evenement,
      demand.telephone,
      demand.lieu_prestation,
      demand.statut
    ].join(' ')).includes(needle))
    .sort((a, b) => String(a.nom_client || '').localeCompare(String(b.nom_client || ''), 'fr'));
}

function renderVoicemailLinkCandidates() {
  const search = document.getElementById('voicemail-link-search');
  const select = document.getElementById('voicemail-link-select');
  const empty = document.getElementById('voicemail-link-empty');
  if (!select) return;
  const candidates = voicemailLinkCandidates(search?.value || '');
  select.replaceChildren();
  candidates.forEach((candidate, index) => {
    const option = document.createElement('option');
    option.value = eventId(candidate);
    option.selected = index === 0;
    option.textContent = [
      candidate.nom_client || 'Sans nom',
      formatDateFR(candidate.date_evenement) || 'Date inconnue',
      candidate.statut || 'Statut inconnu'
    ].join(' — ');
    select.appendChild(option);
  });
  if (empty) empty.hidden = candidates.length > 0;
  const confirmButton = document.getElementById('voicemail-link-confirm');
  if (confirmButton) confirmButton.disabled = candidates.length === 0;
}

function openVoicemailLinkModal(messageId) {
  voicemailToLinkId = String(messageId || '').trim();
  if (!voicemailToLinkId) return;
  const modal = document.getElementById('voicemail-link-modal');
  const search = document.getElementById('voicemail-link-search');
  if (!modal || !search) return;
  search.value = '';
  renderVoicemailLinkCandidates();
  modal.style.display = 'flex';
  search.focus();
}

function closeVoicemailLinkModal() {
  const modal = document.getElementById('voicemail-link-modal');
  if (modal) modal.style.display = 'none';
  voicemailToLinkId = '';
}

async function confirmVoicemailLink() {
  const select = document.getElementById('voicemail-link-select');
  const idDemande = String(select?.value || '').trim();
  const button = document.getElementById('voicemail-link-confirm');
  if (!voicemailToLinkId || !idDemande || !button) return;
  button.disabled = true;
  button.textContent = 'Rattachement…';
  try {
    const result = await SheetsAPI.linkVoicemailToDemand(voicemailToLinkId, idDemande);
    if (!result?.success || !result.linked || !result.demand) {
      throw new Error(result?.error || 'Le rattachement a échoué');
    }
    const message = voicemailMessages.find(item => String(item.id || '') === voicemailToLinkId);
    if (message) {
      message.demand = result.demand;
      message.classification = 'professionnel';
    }
    const linkedDemandId = result.demand.id_demande;
    renderVoicemails();
    closeVoicemailLinkModal();
    closeVoicemailModal();
    openVoicemailDemand(linkedDemandId);
    showNotification('Vocal rattaché à la fiche', 'success');
  } catch (err) {
    showNotification(err.message || 'Impossible de rattacher ce vocal', 'error');
  } finally {
    button.disabled = false;
    button.textContent = 'Rattacher et ouvrir';
  }
}

async function markVoicemailRead(messageId, button) {
  const id = String(messageId || '').trim();
  if (!id || !button) return;
  button.disabled = true;
  button.textContent = 'Traitement…';
  try {
    const result = await SheetsAPI.markVoicemailRead(id);
    if (!result?.success || !result.read) throw new Error(result?.error || 'Le message n’a pas été marqué comme lu');
    const audioSource = voicemailAudioSources.get(id);
    releaseVoicemailAudioSource(audioSource);
    voicemailAudioSources.delete(id);
    voicemailMessages = voicemailMessages.filter(message => String(message.id || '') !== id);
    renderVoicemails();
    broadcastSync();
    showNotification('Message vocal marqué comme lu', 'success');
  } catch (err) {
    button.disabled = false;
    button.textContent = 'Marquer comme lu';
    showNotification(err.message || 'Impossible de marquer ce message comme lu', 'error');
  }
}

async function trashVoicemail(messageId, button) {
  const id = String(messageId || '').trim();
  if (!id || !button) return;
  const isPending = voicemailMessages.some(message => String(message.id || '') === id && message.processing_status === 'pending');
  const detail = isPending ? ' Il ne sera pas analysé automatiquement.' : '';
  if (!confirm(`Supprimer ce message vocal ? Il sera envoyé dans la corbeille Gmail.${detail}`)) return;
  button.disabled = true;
  button.textContent = 'Suppression…';
  try {
    const result = await SheetsAPI.trashVoicemail(id);
    if (!result?.success || !result.trashed) throw new Error(result?.error || 'Le message n’a pas été supprimé');
    const audioSource = voicemailAudioSources.get(id);
    releaseVoicemailAudioSource(audioSource);
    voicemailAudioSources.delete(id);
    voicemailMessages = voicemailMessages.filter(message => String(message.id || '') !== id);
    renderVoicemails();
    broadcastSync();
    showNotification('Message vocal supprimé', 'success');
  } catch (err) {
    button.disabled = false;
    button.textContent = 'Supprimer';
    showNotification(err.message || 'Impossible de supprimer ce message vocal', 'error');
  }
}

function openVoicemailDemand(demandId) {
  const demand = appData.find(row => String(row.id_demande || '') === String(demandId || ''));
  if (!demand) {
    showNotification('Cette demande n’est pas disponible dans le dashboard', 'error');
    return;
  }
  closeVoicemailModal();
  openEventModal(demand._row);
}

function isEventPast(e) {
  if (!e) return false;
  // Les prestations terminées et demandes closes sont historisées (non actives)
  if (['Événement terminé', 'Perdu / Sans suite', 'Refusé / Complet'].includes(e.statut)) return true;
  if (!e.date_evenement) return false;
  const d = parseEventEndDate(e.date_evenement);
  if (!d) return false;
  const today = new Date();
  today.setHours(0,0,0,0);
  return d.getTime() < today.getTime();
}

function isTruthy(value) {
  const normalized = String(value ?? '').trim().toLowerCase();
  return value === true || ['true', 'vrai', 'oui', '1', 'yes'].includes(normalized);
}

function hasClientMessage(e) {
  return !!e && isTruthy(e.relance_a_traiter);
}

function canLinkClientMessage(e) {
  return hasClientMessage(e) && String(e.statut || '').trim() === 'À vérifier';
}

function clientMessageStar(e) {
  if (!hasClientMessage(e)) return '';
  return '<span class="new-message-star" role="img" aria-label="Nouveau message client" title="Nouveau message client">★</span>';
}

let _completingPastEvents = null;

async function completePastConfirmedEvents(rows) {
  if (_completingPastEvents) {
    await _completingPastEvents;
    return;
  }

  const eventsToComplete = rows.filter(event =>
    event.statut === 'Événement confirmé' &&
    eventId(event) &&
    isEventPast(event)
  );
  if (!eventsToComplete.length) return;

  _completingPastEvents = Promise.all(eventsToComplete.map(async event => {
    try {
      const result = await SheetsAPI.update(eventId(event), {
        statut: 'Événement terminé'
      });
      if (result.success) {
        Object.assign(event, result.fields || {}, { statut: 'Événement terminé' });
        return true;
      }
    } catch (err) {
      console.error('Mise à jour automatique du statut impossible :', eventId(event), err);
    }
    return false;
  }));

  try {
    const updates = await _completingPastEvents;
    if (updates.some(Boolean)) broadcastSync();
  } finally {
    _completingPastEvents = null;
  }
}

function getMissingFields(e) {
  if (!e) return [];
  const missing = [];
  const noPhone = !e.telephone || String(e.telephone).trim() === '' || String(e.telephone).trim() === '—';
  const noEmail = !e.email_client || String(e.email_client).trim() === '' || String(e.email_client).trim() === '—';
  const noLieu = !e.lieu_prestation || String(e.lieu_prestation).trim() === '' || String(e.lieu_prestation).trim() === '—';
  const noConvives = !e.nb_convives || String(e.nb_convives).trim() === '' || String(e.nb_convives).trim() === '—' || String(e.nb_convives).trim() === '0';

  if (noPhone && noEmail) {
    missing.push('Téléphone & E-mail');
  }
  if (noLieu) {
    missing.push('Lieu');
  }
  if (noConvives) {
    missing.push('Nombre de convives');
  }
  return missing;
}

function hasMissingInfo(e) {
  return getMissingFields(e).length > 0;
}

function missingInfoBadge(e, compact = false) {
  if (!hasMissingInfo(e)) return '';
  return `<span class="missing-badge${compact ? ' compact' : ''}" title="Infos manquantes">⚠${compact ? '' : ' Infos manquantes'}</span>`;
}

function normalizeStatus(status) {
  // Statut vide ou absent → 'Nouvelle demande' (affiché avec badge «infos manquantes»)
  if (status === null || status === undefined) return 'Nouvelle demande';
  const s = String(status).trim();
  if (!s) return 'Nouvelle demande';
  const lower = s.toLowerCase();

  if (lower === 'nouveau' || lower === 'nouvelle demande') return 'Nouvelle demande';
  if (lower === 'à rappeler' || lower === 'a rappeler' || lower === 'rappeler') return 'À rappeler';
  if (lower === 'en attente de réponse' || lower === 'en attente de reponse' || lower === 'attente de réponse' || lower === 'attente de reponse') return WAITING_RESPONSE_STATUS;
  if (lower === 'contacté' || lower === 'client contacté' || lower === 'contacte' || lower === 'devis à préparer' || lower === 'devis a preparer') return 'Devis à préparer';
  if (lower === 'devis envoyé' || lower === 'devis envoye') return 'Devis envoyé';
  if (lower === 'signé' || lower === 'devis signé' || lower === 'signe' || lower === 'prestation en cours' || lower === 'événement confirmé' || lower === 'evenement confirme' || lower === 'evenement confirmé' || lower === 'événement confirme') return 'Événement confirmé';
  if (lower === 'terminé' || lower === 'prestation terminée' || lower === 'termine' || lower === 'événement terminé' || lower === 'evenement termine' || lower === 'evenement terminé' || lower === 'événement termine') return 'Événement terminé';
  if (lower === 'perdu' || lower === 'client perdu' || lower === 'perdu / sans suite' || lower === 'perdu/sans suite' || lower === 'sans suite') return 'Perdu / Sans suite';
  if (lower === 'refusé' || lower === 'refuse' || lower === 'complet' || lower === 'refusé / complet' || lower === 'refuse / complet' || lower === 'refusé/complet' || lower === 'refuse/complet') return 'Refusé / Complet';

  return s;
}

function waitingResponseDays(value) {
  if (!value) return null;
  const since = new Date(value);
  if (Number.isNaN(since.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  since.setHours(0, 0, 0, 0);
  return Math.max(0, Math.floor((today.getTime() - since.getTime()) / 86400000));
}

function formatWaitingResponseSince(event) {
  const days = waitingResponseDays(event?.en_attente_reponse_depuis);
  if (days === null) return '—';
  return `${days} jour${days > 1 ? 's' : ''}`;
}

function waitingResponseSinceColor(event) {
  const days = waitingResponseDays(event?.en_attente_reponse_depuis);
  return days !== null && days >= WAITING_RESPONSE_REMINDER_DAYS ? 'var(--terracotta)' : 'var(--blue)';
}

async function loadData() {
  if (!CONFIG.SHEETS_URL) { renderAll(); return; }
  loadVoicemails({ silent: true, initial: !voicemailMessages.length }).catch(() => {});
  setConnectionStatus('loading');
  setLoading(true);
  try {
    const result = await SheetsAPI.load();
    if (result && result.rows) {
      // Normalisation des statuts + déduplication via processRows()
      const processed = processRows(result.rows);
      await completePastConfirmedEvents(processed);
      appData = processed;
      lastSyncTime = Date.now(); lastSyncOk = true; updateSyncIndicator();
      setConnectionStatus('ok', appData.length);
      checkNewEvents(appData);
      requestNotifPermission();
      renderAll();

      // Démarrer le polling en arrière-plan + synchroniser les credentials avec le SW
      syncCredentialsToSW();
      startBackgroundPolling();
      registerPeriodicSync();

      // Gestion du routage profond (Deep Linking)
      // Supporte ?id=<id_demande> (prioritaire) et ?row=<numéro> (rétrocompat)
      const urlParams = new URLSearchParams(window.location.search);
      const idParam  = urlParams.get('id');
      const rowParam = urlParams.get('row');
      const cleanUrl = window.location.protocol + '//' + window.location.host + window.location.pathname;

      if (idParam) {
        const found = appData.find(e => String(e.id_demande || '') === idParam);
        if (found) {
          window.history.replaceState({ path: cleanUrl }, '', cleanUrl);
          setTimeout(() => openEventModal(found._row), 500);
        }
      } else if (rowParam) {
        const rowIndex = parseInt(rowParam, 10);
        if (!isNaN(rowIndex)) {
          window.history.replaceState({ path: cleanUrl }, '', cleanUrl);
          setTimeout(() => openEventModal(rowIndex), 500);
        }
      }
    } else {
      const msg = result?.error || 'Réponse inattendue';
      // Si le backend rejette les credentials → propager pour que handleLoginSubmit puisse l'attraper
      if (msg === 'Non autorisé') {
        throw new Error('Identifiants invalides');
      }
      console.error('loadData: erreur API :', msg, result);
      lastSyncOk = false; updateSyncIndicator();
      setConnectionStatus('error', msg);
      showNotification('Erreur Google Sheet : ' + msg, 'error');
    }
  } catch (err) {
    // Relancer les erreurs d'auth pour que handleLoginSubmit puisse les intercepter
    if (err.message === 'Identifiants invalides') {
      lastSyncOk = false; updateSyncIndicator();
      throw err;
    }
    console.error('loadData:', err);
    lastSyncOk = false; updateSyncIndicator();
    setConnectionStatus('error', err.message);
    if (err && (err.message === 'Authorization required' || String(err).includes('Failed to fetch') || String(err).includes('NetworkError'))) {
      handleCalendarAuthError(err);
    } else {
      showNotification(err.message, 'error');
    }
  } finally {
    setLoading(false);
  }
}

function setConnectionStatus(state, info = '') {
  const el = document.getElementById('accueil-sub');
  if (!el) return;
  if (state === 'loading') { el.textContent = 'Connexion…'; el.style.color = ''; }
  else if (state === 'ok')  { el.textContent = ''; }
  else { el.textContent = '⚠ ' + info; el.style.color = 'var(--red-soft)'; }
}

function setLoading(on) {
  document.body.classList.toggle('is-loading-data', !!on);
  document.querySelectorAll('.btn-refresh').forEach(b => {
    b.textContent = on ? '\u2026' : '\u21bb';
    b.disabled = on;
    b.title = on ? 'Synchronisation en cours' : 'Actualiser';
  });
}

function renderAll() {
  homeSearchIndex = null;
  try { renderHomeSearch(); } catch(e) { console.error('renderHomeSearch:', e); }
  try { renderDashboard(); } catch(e) { console.error('renderDashboard:', e); }
  try { renderPipeline(); } catch(e) { console.error('renderPipeline:', e); }
  try { renderClients(); } catch(e) { console.error('renderClients:', e); }
  try { renderAgenda(); } catch(e) { console.error('renderAgenda:', e); }
  try { if (typeof renderHistorique === 'function') renderHistorique(); } catch(e) { console.error('renderHistorique:', e); }
}

// ── RENDER: DASHBOARD ──

let homeSearchIndex = null;
let homeSearchTimer = null;
let homeSearchLimit = 10;

function scheduleHomeSearch() {
  clearTimeout(homeSearchTimer);
  homeSearchLimit = 10;
  homeSearchTimer = setTimeout(renderHomeSearch, 120);
}

function clearHomeSearch() {
  clearTimeout(homeSearchTimer);
  const input = document.getElementById('home-search-input');
  input.value = '';
  homeSearchLimit = 10;
  renderHomeSearch();
  input.focus();
}

function showMoreHomeSearch() {
  homeSearchLimit += 10;
  renderHomeSearch();
}

function renderHomeSearch() {
  const input = document.getElementById('home-search-input');
  if (!input) return;
  const query = input.value.trim();
  const results = document.getElementById('home-search-results');
  const list = document.getElementById('home-search-list');
  const count = document.getElementById('home-search-count');
  const more = document.getElementById('home-search-more');
  document.getElementById('home-search-clear').hidden = !input.value;
  results.hidden = !query;
  if (!query) {
    list.replaceChildren();
    count.textContent = '';
    more.hidden = true;
    return;
  }
  if (!homeSearchIndex) homeSearchIndex = ChezPapiSearch.buildIndex(appData, formatDateFR);
  const matches = ChezPapiSearch.search(homeSearchIndex, query);
  count.textContent = matches.length
    ? `${matches.length} demande${matches.length > 1 ? 's' : ''} trouvée${matches.length > 1 ? 's' : ''}`
    : 'Aucune demande trouvée. Essayez un autre nom, lieu ou une autre date.';
  const focusedId = list.contains(document.activeElement) ? document.activeElement.dataset.demandId : null;
  const fragment = document.createDocumentFragment();
  matches.slice(0, homeSearchLimit).forEach(({ row, excerpt }) => {
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'home-search-result';
    button.dataset.demandId = String(row.id_demande || row._row);
    button.innerHTML = `<span class="home-search-result-top"><strong>${safeText(row.nom_client, 'Client non renseigné')}</strong><span class="home-search-status">${safeText(row.statut)}</span></span>
      <span class="home-search-meta">${safeText(formatEventDateTime(row), 'Date à compléter')} · ${safeText(row.lieu_prestation, 'Lieu à compléter')}</span>
      <span class="home-search-excerpt">${escHtml(excerpt)}</span>`;
    button.addEventListener('click', () => {
      const current = appData.find(candidate => row.id_demande
        ? String(candidate.id_demande) === String(row.id_demande)
        : candidate._row === row._row);
      if (current) openEventModal(current._row);
    });
    item.append(button);
    fragment.append(item);
  });
  list.replaceChildren(fragment);
  if (focusedId) Array.from(list.querySelectorAll('button')).find(button => button.dataset.demandId === focusedId)?.focus({ preventScroll: true });
  more.hidden = matches.length <= homeSearchLimit;
}

const HOME_PAGE_SIZE = 10;
const homeDisplayLimits = {
  new: HOME_PAGE_SIZE,
  pipeline: HOME_PAGE_SIZE,
  confirmed: HOME_PAGE_SIZE
};

function showMoreHome(section) {
  if (!(section in homeDisplayLimits)) return;
  homeDisplayLimits[section] += HOME_PAGE_SIZE;
  renderDashboard();
}

function updateHomeSeeMore(buttonId, total, visible) {
  const button = document.getElementById(buttonId);
  if (!button) return;
  const remaining = Math.max(0, total - visible);
  button.style.display = remaining > 0 ? 'block' : 'none';
  button.textContent = 'Voir plus…';
}

function renderDashboard() {
  const currentYear = new Date().getFullYear();
  const CA_STATUTS = ['Événement confirmé', 'Événement terminé'];
  const yearlySigned = appData.filter(e => {
    if (!CA_STATUTS.includes(e.statut)) return false;
    if (!e.date_evenement) return false;
    const d = parseLocalDate(e.date_evenement);
    return !!d && d.getFullYear() === currentYear;
  });
  
  const caConf = yearlySigned.reduce((s, e) => {
    const sBudget = String(e.budget_estime || '').replace(/\s/g, '');
    const numMatch = sBudget.match(/\d+/);
    const budgetVal = numMatch ? parseFloat(numMatch[0]) : 0;
    return s + budgetVal;
  }, 0);

  const actives = appData.filter(e => !isEventPast(e));
  const confirmes = actives.filter(e => e.statut === 'Événement confirmé');
  const devisAPreparer = actives.filter(e => e.statut === 'Devis à préparer');
  const aRappeler = actives.filter(e => e.statut === 'À rappeler');
  const enAttenteReponse = actives.filter(e => e.statut === WAITING_RESPONSE_STATUS);
  const messagesRecus = appData.filter(hasClientMessage);
  const nouveaux = actives.filter(e => e.statut === 'Nouvelle demande');

  const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  set('kpi-confirmes-val',   confirmes.length || '—');
  set('kpi-devis-val',       devisAPreparer.length || '—');
  set('kpi-rappel-val',      aRappeler.length || '—');
  set('kpi-attente-val',     enAttenteReponse.length || '—');
  set('kpi-messages-val',    messagesRecus.length || '—');
  set('kpi-leads-val',       nouveaux.length || '—');
  set('kpi-encaisser-val',   appData.filter(isToCollect).length || '—');

  // Dernières demandes
  const allNewDemandes = appData
    .filter(e => !isEventPast(e) && ['Nouvelle demande', 'À vérifier', 'À rappeler', WAITING_RESPONSE_STATUS].includes(e.statut))
    .sort((a, b) => dateTimeSortValue(b.date_reception) - dateTimeSortValue(a.date_reception));
  const newDemandes = allNewDemandes.slice(0, homeDisplayLimits.new);
  updateHomeSeeMore('new-demandes-more', allNewDemandes.length, newDemandes.length);

  const newTbody = document.getElementById('new-demandes-tbody');
  if (newTbody) {
    if (!CONFIG.SHEETS_URL) {
      newTbody.innerHTML = '<tr><td colspan="5" class="tbl-empty">\u2699 Configurez CONFIG.SHEETS_URL</td></tr>';
    } else if (!newDemandes.length) {
      newTbody.innerHTML = '<tr><td colspan="5" class="tbl-empty">Aucune demande récente</td></tr>';
    } else {
      newTbody.innerHTML = newDemandes.map(e => {
        const ageText = formatReceivedAge(e.date_reception);
        const ageBadge = `<span style="color:${receivedAgeColor(e.date_reception)};font-weight:600;">${safeText(ageText)}</span>`;
        const warningBadge = missingInfoBadge(e, true);
        const dateText = formatEventDateTime(e) || '—';
        const clientText = e.nom_client || '—';
        const summaryText = eventSummary(e);
        return `<tr style="cursor:pointer" onclick="openEventModal(${e._row})">
          <td title="${escAttr(dateText)}"><strong>${safeText(dateText)}</strong></td>
          <td title="${escAttr(clientText)}">${clientMessageStar(e)}${safeText(clientText)}${warningBadge}</td>
          <td title="${escAttr(summaryText)}">${safeText(summaryText)}</td>
          <td title="${escAttr(ageText)}">${ageBadge}</td>
          <td style="overflow:visible; max-width:none;">${generateStatusSelectHtml(e, 'home-status-sel')}</td>
        </tr>`;
      }).join('');
    }
  }

  // Demandes en cours (Devis à préparer / Devis envoyé)
  const PIPELINE_SCOPE_HOME = ['Devis à préparer', 'Devis envoyé'];
  const allDemandesHome = actives
    .filter(e => PIPELINE_SCOPE_HOME.includes(e.statut))
    .sort(compareEventDatesAsc);
  const demandesHome = allDemandesHome.slice(0, homeDisplayLimits.pipeline);
  updateHomeSeeMore('upcoming-more', allDemandesHome.length, demandesHome.length);

  const tbody = document.getElementById('upcoming-tbody');
  if (tbody) {
    if (!CONFIG.SHEETS_URL) {
      tbody.innerHTML = '<tr><td colspan="3" class="tbl-empty">\u2699 Configurez CONFIG.SHEETS_URL dans app.js</td></tr>';
    } else if (!demandesHome.length) {
      tbody.innerHTML = '<tr><td colspan="3" class="tbl-empty">Aucune demande en cours</td></tr>';
    } else {
      const todayDate = new Date();
      todayDate.setHours(0,0,0,0);
      tbody.innerHTML = demandesHome.map(e => {
        const d = parseLocalDate(e.date_evenement);
        const diffDays = d ? Math.ceil((d.getTime() - todayDate.getTime()) / (1000 * 60 * 60 * 24)) : 999;
        
        const isEnterprise = String(e.type_evenement).trim().toLowerCase() === 'entreprise';
        let urgClass = isEnterprise ? 'row-enterprise' : '';
        if (d && !isEnterprise) {
          if (diffDays < 7) urgClass = 'row-urgent';
          else if (diffDays >= 7 && diffDays <= 30) urgClass = 'row-prio';
        }

        const warningBadge = missingInfoBadge(e, true);
        const dateText = formatEventDateTime(e) || '—';
        const clientText = e.nom_client || '—';
        return `<tr class="${urgClass}" style="cursor:pointer" onclick="openEventModal(${e._row})">
          <td title="${escAttr(dateText)}"><strong>${safeText(dateText)}</strong></td>
          <td title="${escAttr(clientText)}">${clientMessageStar(e)}${safeText(clientText)}${warningBadge}</td>
          <td style="overflow:visible; max-width:none;">${generateStatusSelectHtml(e, 'home-status-sel')}</td>
        </tr>`;
      }).join('');
    }
  }

  // Prestations en cours (Événement confirmé)
  const allPrestationsHome = actives
    .filter(e => e.statut === 'Événement confirmé')
    .sort(compareEventDatesAsc);
  const prestationsHome = allPrestationsHome.slice(0, homeDisplayLimits.confirmed);
  updateHomeSeeMore('confirmed-more', allPrestationsHome.length, prestationsHome.length);

  const actEl = document.getElementById('recent-activity');
  if (actEl) {
    if (!prestationsHome.length) {
      actEl.innerHTML = '<div class="act-time" style="padding:12px 0;color:var(--muted);">Aucun événement confirmé</div>';
    } else {
      const thead = '<table class="tbl tbl-sm home-pipeline-table"><thead><tr><th>Date</th><th>Client</th><th>Statut</th></tr></thead><tbody>';
      actEl.innerHTML = thead + prestationsHome.map(e => {
        const warningBadge = missingInfoBadge(e, true);
        const dateText = formatEventDateTime(e) || '—';
        const clientText = e.nom_client || '—';
        return `<tr style="cursor:pointer" onclick="openEventModal(${e._row})">
          <td title="${escAttr(dateText)}"><strong>${safeText(dateText)}</strong></td>
          <td title="${escAttr(clientText)}">${clientMessageStar(e)}${safeText(clientText)}${warningBadge}</td>
          <td style="overflow:visible; max-width:none;">${generateStatusSelectHtml(e, 'home-status-sel')}</td>
        </tr>`;
      }).join('') + '</tbody></table>';
    }
  }
}

// ── RENDER: PIPELINE (STATUT DES DEMANDES) ──

const PIPELINE_COLS = [
  { label: 'Entreprise',       id: 'entreprise' },
  { label: 'Dans moins de 7j', id: 'urgent'     },
  { label: 'Dans moins de 30j', id: 'important' },
  { label: 'Autres',           id: 'normal'     },
];

function renderPipeline() {
  const el = document.getElementById('pipeline');
  if (!el) return;

  if (!CONFIG.SHEETS_URL) {
    el.innerHTML = '<div class="pipe-empty-state">\u2699 Renseignez <code>CONFIG.SHEETS_URL</code> dans app.js</div>';
    return;
  }

  const today = new Date();
  today.setHours(0,0,0,0);

  const PIPELINE_SCOPE = ['Nouvelle demande', 'À vérifier', 'À rappeler', WAITING_RESPONSE_STATUS, 'Devis à préparer', 'Devis envoyé'];
  const colsData = { 'entreprise': [], 'urgent': [], 'important': [], 'normal': [] };

  appData.forEach(e => {
    if (!PIPELINE_SCOPE.includes(e.statut)) return;
    if (isEventPast(e)) return;

    const isEnterprise = String(e.type_evenement).trim().toLowerCase() === 'entreprise';
    if (isEnterprise) {
      colsData['entreprise'].push(e);
      return;
    }

    if (!e.date_evenement) { colsData['normal'].push(e); return; }
    const d = parseLocalDate(e.date_evenement);
    if (!d) { colsData['normal'].push(e); return; }

    const diffDays = Math.ceil((d.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    
    if (diffDays < 7) {
      colsData['urgent'].push(e);
    } else if (diffDays >= 7 && diffDays <= 30) {
      colsData['important'].push(e);
    } else {
      colsData['normal'].push(e);
    }
  });

  // Sort events in each column by date
  const sortEventsByDate = compareEventDatesAsc;
  Object.keys(colsData).forEach(key => {
    colsData[key].sort(sortEventsByDate);
  });

  el.innerHTML = PIPELINE_COLS.map(col => {
    const events = colsData[col.id];

    const cards = events.map(e => {
      // Badge ancienneté
      let ageBadge = '';
      const isNewOrContacted = ['Nouvelle demande', 'À rappeler', 'Devis à préparer'].includes(e.statut);
      if (isNewOrContacted && e.date_reception) {
        ageBadge = `<div style="font-size:10px;font-weight:600;color:${receivedAgeColor(e.date_reception)};margin-top:4px;">Reçu ${safeText(formatReceivedAge(e.date_reception))}</div>`;
      }

      const contactRaw = e.telephone ? formatContact(e.telephone) : '';
      const emailRaw   = e.email_client ? formatContact(e.email_client) : '';
      const contactLine = [contactRaw, emailRaw].filter(v => v && v !== '—').join(' · ');

      // Liens e-mail et drive sous forme d'icônes
      let linksLine = '';
      const links = [];
      const emailUrl = emailThreadUrl(e);
      const driveUrl = safeUrl(e.url_dossier_drive, ['https://drive.google.com/']);
      if (emailUrl) links.push(`<a href="${escAttr(emailUrl)}" target="_blank" rel="noopener noreferrer" title="Email d'origine" style="text-decoration:none; margin-right:6px;">✉️</a>`);
      if (driveUrl) links.push(`<a href="${escAttr(driveUrl)}" target="_blank" rel="noopener noreferrer" title="Dossier Drive" style="text-decoration:none;">📂</a>`);
      if (links.length) {
        linksLine = `<div style="margin-top: 4px; font-size:14px;">${links.join(' ')}</div>`;
      }

      const warningBadge = missingInfoBadge(e);

      return `
      <div class="pipe-card" onclick="openEventModal(${e._row})">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:3px;">
          <div class="pipe-client" style="margin-bottom:0;">${clientMessageStar(e)}${safeText(e.nom_client)}</div>
          ${warningBadge}
        </div>
        <div class="pipe-event">${safeText(eventSummary(e))}${e.date_evenement ? ' \xb7 ' + safeText(formatEventDateTime(e)) : ''}</div>
        ${contactLine ? `<div class="pipe-contact" onclick="event.stopPropagation()">${contactLine}</div>` : ''}
        ${linksLine ? `<div onclick="event.stopPropagation()">${linksLine}</div>` : ''}
        <div class="pipe-footer" style="padding-top: 8px;">
          <div>
            ${ageBadge}
          </div>
          ${generateStatusSelectHtml(e, 'pipe-status-sel')}
        </div>
      </div>`;
    }).join('') || '<div class="pipe-card-empty">\u2014</div>';

    return `<div class="pipe-col">
      <div class="pipe-header">${col.label} <span class="pipe-count">${events.length}</span></div>
      ${cards}
    </div>`;
  }).join('');
}

async function updateEventStatus(selectEl) {
  const idDemande = String(selectEl?.dataset?.id || '').trim();
  if (!idDemande) {
    showNotification('Demande introuvable', 'error');
    return;
  }
  const newStatus = selectEl.value;
  selectEl.disabled = true;
  try {
    const result = await SheetsAPI.update(idDemande, { 'statut': newStatus });
    if (result.success) {
      const row = appData.find(e => eventId(e) === idDemande);
      if (row) {
        const entersWaitingResponse = newStatus === WAITING_RESPONSE_STATUS && row.statut !== WAITING_RESPONSE_STATUS;
        Object.assign(row, result.fields || {}, { statut: newStatus });
        if (entersWaitingResponse && !row.en_attente_reponse_depuis) {
          row.en_attente_reponse_depuis = new Date().toISOString();
        }
      }
      renderAll();
      showNotification('Statut mis à jour', 'success');
      // Notifier les autres onglets immédiatement
      broadcastSync();
    } else {
      selectEl.disabled = false;
      showNotification('Erreur : ' + (result.error || 'inconnue'), 'error');
    }
  } catch (err) {
    selectEl.disabled = false;
    if (err && (err.message === 'Authorization required' || String(err).includes('Failed to fetch') || String(err).includes('NetworkError'))) {
      handleCalendarAuthError(err);
    } else {
      showNotification('Erreur réseau', 'error');
    }
  }
}

// ── RENDER: CLIENTS (Prestations en cours) ──

function renderClients() {
  const container = document.getElementById('clients-cards');
  const sub       = document.getElementById('clients-sub');
  if (!container) return;

  if (!CONFIG.SHEETS_URL || !appData.length) {
    if (sub) sub.textContent = 'Non connecté';
    container.innerHTML = '<div class="tbl-empty" style="padding:20px;">Aucune donnée</div>';
    return;
  }

  const CLIENTS_SCOPE = ['Événement confirmé'];
  const prestations = appData
    .filter(e => CLIENTS_SCOPE.includes(e.statut) && !isEventPast(e))
    .sort(compareEventDatesAsc);

  if (sub) sub.textContent = `${prestations.length} événement${prestations.length > 1 ? 's' : ''} confirmé${prestations.length > 1 ? 's' : ''}`;

  if (!prestations.length) {
    container.innerHTML = '<div class="tbl-empty" style="padding:20px;">Aucun événement confirmé</div>';
    return;
  }

  container.innerHTML = prestations.map(e => {
    const pill   = generateStatusSelectHtml(e) + generateBillingSelectHtml(e);
    const contact = e.telephone ? formatContact(e.telephone) : '';
    const email   = e.email_client ? formatContact(e.email_client) : '';
    const contactLine = [contact, email].filter(v => v && v !== '—').join(' · ');

    let linksLine = '';
    const links = [];
    const emailUrl = emailThreadUrl(e);
    const driveUrl = safeUrl(e.url_dossier_drive, ['https://drive.google.com/']);
    if (emailUrl) links.push(`<a href="${escAttr(emailUrl)}" target="_blank" rel="noopener noreferrer" style="color:var(--gold);text-decoration:underline;margin-right:12px;">✉️ Ouvrir l'e-mail</a>`);
    if (driveUrl) links.push(`<a href="${escAttr(driveUrl)}" target="_blank" rel="noopener noreferrer" style="color:var(--gold);text-decoration:underline;">📂 Ouvrir le dossier Drive</a>`);
    if (links.length) {
      linksLine = `<div style="margin-top: 6px; font-size:12px;">${links.join('')}</div>`;
    }

    return `<div class="prestation-card">
      <div class="pc-header" onclick="openEventModal(${e._row})" style="cursor:pointer">
        <div class="pc-line1">${clientMessageStar(e)}<strong>${safeText(e.nom_client)}</strong> · ${safeText(eventSummary(e))} · <em>${safeText(formatEventDateTime(e))}</em></div>
        <div class="pc-line2"><span>${safeText(eventSummary(e))}</span>${pill}</div>
        ${contactLine ? `<div class="pc-contact">${contactLine}</div>` : ''}
        ${linksLine ? `<div onclick="event.stopPropagation()">${linksLine}</div>` : ''}
      </div>
      <div class="pc-todos" id="todos-${e._row}"></div>
      <div class="pc-todo-add">
        <input type="text" class="pc-todo-input" id="todo-input-${e._row}" placeholder="Ajouter une tâche…" onkeydown="if(event.key==='Enter'){event.preventDefault();addTodo(${e._row});}">
        <button class="pc-todo-btn" onclick="addTodo(${e._row})">+</button>
      </div>
    </div>`;
  }).join('');

  prestations.forEach(e => renderTodos(e._row));
}

function getTodos(rowId) {
  try { return JSON.parse(localStorage.getItem('todos_' + rowId) || '[]'); } catch { return []; }
}
function saveTodos(rowId, todos) {
  localStorage.setItem('todos_' + rowId, JSON.stringify(todos));
}
function renderTodos(rowId) {
  const el = document.getElementById('todos-' + rowId);
  if (!el) return;
  const todos = getTodos(rowId);
  el.innerHTML = todos.map((t, i) => `
    <div class="pc-todo-item">
      <input type="checkbox" ${t.done ? 'checked' : ''} onclick="toggleTodo(${rowId},${i})">
      <span class="pc-todo-text${t.done ? ' done' : ''}">${escHtml(t.text)}</span>
      <button class="pc-todo-del" onclick="deleteTodo(${rowId},${i})">✕</button>
    </div>`).join('');
}
function addTodo(rowId) {
  const input = document.getElementById('todo-input-' + rowId);
  if (!input) return;
  const text = input.value.trim();
  if (!text) return;
  const todos = getTodos(rowId);
  todos.push({ text, done: false });
  saveTodos(rowId, todos);
  input.value = '';
  renderTodos(rowId);
}
function toggleTodo(rowId, index) {
  const todos = getTodos(rowId);
  if (todos[index]) { todos[index].done = !todos[index].done; saveTodos(rowId, todos); renderTodos(rowId); }
}
function deleteTodo(rowId, index) {
  const todos = getTodos(rowId);
  todos.splice(index, 1);
  saveTodos(rowId, todos);
  renderTodos(rowId);
}

// ── RENDER: HISTORIQUE ──

let historiqueFilter   = 'all';
let historiqueDateFrom = null;
let historiqueDateTo   = null;

function setHistoriqueFilter(filter, btn) {
  historiqueFilter   = filter;
  historiqueDateFrom = null;
  historiqueDateTo   = null;
  const df = document.getElementById('hist-date-from');
  const dt = document.getElementById('hist-date-to');
  if (df) df.value = '';
  if (dt) dt.value = '';
  document.querySelectorAll('.hist-filter-btn').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  renderHistorique();
}

function applyHistoriqueDateRange() {
  historiqueFilter   = 'range';
  historiqueDateFrom = document.getElementById('hist-date-from')?.value || null;
  historiqueDateTo   = document.getElementById('hist-date-to')?.value   || null;
  document.querySelectorAll('.hist-filter-btn').forEach(b => b.classList.remove('active'));
  renderHistorique();
}

function getFilteredHistorique() {
  let filtered = appData
    .slice()
    .sort(compareEventDatesDesc);

  if (historiqueFilter !== 'all') {
    const quarters = { T1: ['01','02','03'], T2: ['04','05','06'], T3: ['07','08','09'], T4: ['10','11','12'] };

    if (historiqueFilter === '2026') {
      filtered = filtered.filter(e => dateInputKey(e.date_evenement).startsWith('2026-'));
    } else if (quarters[historiqueFilter]) {
      const months = quarters[historiqueFilter];
      filtered = filtered.filter(e => {
        const ds = dateInputKey(e.date_evenement);
        return ds.startsWith('2026-') && months.includes(ds.slice(5, 7));
      });
    } else if (historiqueFilter === 'range') {
      filtered = filtered.filter(e => {
        const ds = dateInputKey(e.date_evenement);
        if (historiqueDateFrom && ds < historiqueDateFrom) return false;
        if (historiqueDateTo   && ds > historiqueDateTo)   return false;
        return true;
      });
    }
  }

  // Application des filtres par colonne (recherche)
  const sDate     = document.getElementById('hist-search-date')?.value.toLowerCase();
  const sClient   = document.getElementById('hist-search-client')?.value.toLowerCase();
  const sType     = document.getElementById('hist-search-type')?.value.toLowerCase();
  const sLieu     = document.getElementById('hist-search-lieu')?.value.toLowerCase();
  const sCouverts = document.getElementById('hist-search-couverts')?.value.toLowerCase();
  const sBudget   = document.getElementById('hist-search-budget')?.value.toLowerCase();
  const sStatut   = document.getElementById('hist-search-statut')?.value.toLowerCase();
  const sFacturation = document.getElementById('hist-search-facturation')?.value.toLowerCase();
  const sEmail    = document.getElementById('hist-search-email')?.value.toLowerCase();
  const sContact  = document.getElementById('hist-search-contact')?.value.toLowerCase();
  const sNotes    = document.getElementById('hist-search-notes')?.value.toLowerCase();

  return filtered.filter(e => {
    if (sDate     && !formatEventDateTime(e).toLowerCase().includes(sDate)) return false;
    if (sClient   && !String(e.nom_client || '').toLowerCase().includes(sClient)) return false;
    if (sType     && !String(e.type_evenement || '').toLowerCase().includes(sType)) return false;
    if (sLieu     && !String(e.lieu_prestation || '').toLowerCase().includes(sLieu)) return false;
    if (sCouverts && !String(e.nb_convives || '').toLowerCase().includes(sCouverts)) return false;
    if (sBudget   && !formatBudget(e.budget_estime).toLowerCase().includes(sBudget)) return false;
    if (sStatut   && !String(e.statut || '').toLowerCase().includes(sStatut)) return false;
    if (sFacturation && !billingState(e).toLowerCase().includes(sFacturation)) return false;
    if (sEmail    && !String(e.email_client || '').toLowerCase().includes(sEmail)) return false;
    if (sContact  && !String(e.telephone || '').toLowerCase().includes(sContact)) return false;
    if (sNotes    && !String(e.notes || '').toLowerCase().includes(sNotes)) return false;
    return true;
  });
}

function renderHistorique() {
  const tbody = document.getElementById('historique-tbody');
  const sub   = document.getElementById('historique-sub');
  if (!tbody) return;

  const events = getFilteredHistorique();
  if (sub) sub.textContent = `${events.length} demande${events.length > 1 ? 's' : ''}`;

  if (!events.length) {
    tbody.innerHTML = '<tr><td colspan="11" class="tbl-empty">Aucune demande</td></tr>';
    syncHistoriqueScrollbars();
    return;
  }

  tbody.innerHTML = events.map(e => {
    const notes  = String(e.notes || '');
    const notesTrunc = notes.length > 40 ? notes.slice(0, 40) + '…' : notes;
    const dateText = formatEventDateTime(e) || '—';
    const clientText = e.nom_client || '—';
    const typeText = e.type_evenement || '—';
    const lieuText = e.lieu_prestation || '—';
    const convivesText = e.nb_convives || '—';
    const budgetText = formatBudget(e.budget_estime);
    const emailText = e.email_client || '—';
    const phoneText = e.telephone || '—';
    return `<tr style="cursor:pointer" onclick="openEventModal(${e._row})">
      <td title="${escAttr(dateText)}"><strong>${safeText(dateText)}</strong></td>
      <td title="${escAttr(clientText)}">${clientMessageStar(e)}${safeText(clientText)}</td>
      <td title="${escAttr(typeText)}">${safeText(typeText)}</td>
      <td title="${escAttr(lieuText)}">${safeText(lieuText)}</td>
      <td title="${escAttr(convivesText)}">${safeText(convivesText)}</td>
      <td title="${escAttr(budgetText)}">${safeText(budgetText)}</td>
      <td>${generateStatusSelectHtml(e)}</td>
      <td>${generateBillingSelectHtml(e) || '—'}</td>
      <td title="${escAttr(emailText)}">${e.email_client ? formatContact(e.email_client) : '—'}</td>
      <td title="${escAttr(phoneText)}">${e.telephone ? formatContact(e.telephone) : '—'}</td>
      <td title="${escAttr(notes)}">${safeText(notesTrunc)}</td>
    </tr>`;
  }).join('');

  syncHistoriqueScrollbars();
}

function syncHistoriqueScrollbars() {
  const top = document.getElementById('historique-scroll-top');
  const spacer = document.getElementById('historique-scroll-spacer');
  const wrap = document.getElementById('historique-table-wrap');
  const table = document.getElementById('historique-table');
  if (!top || !spacer || !wrap || !table) return;

  spacer.style.width = `${table.scrollWidth}px`;
  top.scrollLeft = wrap.scrollLeft;

  if (top.dataset.synced === 'true') return;
  top.dataset.synced = 'true';

  let syncing = false;
  const sync = (source, target) => {
    if (syncing) return;
    syncing = true;
    target.scrollLeft = source.scrollLeft;
    syncing = false;
  };

  top.addEventListener('scroll', () => sync(top, wrap), { passive: true });
  wrap.addEventListener('scroll', () => sync(wrap, top), { passive: true });
}

function exportHistoriqueCSV() {
  const rows = getFilteredHistorique();
  const BOM  = '\uFEFF';
  const esc  = v => '"' + String(v || '').replace(/"/g, '""') + '"';
  const headers = ['ID Demande','Date Réception','Canal','Client','Téléphone','Email','Type','Date Événement','Heure Événement','Convives','Lieu','Budget','Statut','Message','Email Origine','Notes','Dossier Drive','Dernière Modification','Facturation'];
  const lines = [headers.join(';')].concat(rows.map(e => [
    e.id_demande || '',
    e.date_reception || '',
    e.canal || '',
    e.nom_client || '',
    e.telephone || '',
    e.email_client || '',
    e.type_evenement || '',
    e.date_evenement || '',
    e.heure_evenement || '',
    e.nb_convives || '',
    e.lieu_prestation || '',
    e.budget_estime || '',
    e.statut || '',
    e.message_original || '',
    e.url_email_origine || '',
    e.notes || '',
    e.url_dossier_drive || '',
    e.derniere_modification || '',
    billingState(e)
  ].map(esc).join(';')));
  const blob = new Blob([BOM + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const a    = document.createElement('a');
  a.href     = URL.createObjectURL(blob);
  a.download = `chez-papi-historique-${new Date().toISOString().split('T')[0]}.csv`;
  a.click();
}

// ── STATISTIQUES ──────────────────────────────────────────────────────────────

const PIE_COLORS = [
  '#C0453A', '#4A6741', '#D4A843', '#7B5EA7', '#2980B9',
  '#E67E22', '#1ABC9C', '#8E44AD', '#C0392B', '#16A085'
];

let statsFilter = { mode: 'all' };

function statsReceiptDate(value) {
  return parseDateTime(value);
}

function statsPercent(value) {
  return value === null || value === undefined ? '—' : `${Math.round(value * 100)} %`;
}

function populateStatsYears() {
  const select = document.getElementById('stats-year');
  if (!select) return;
  const previous = select.value;
  const years = [...new Set(appData
    .map(row => statsReceiptDate(row.date_reception)?.getFullYear())
    .filter(Boolean))]
    .sort((a, b) => b - a);
  select.innerHTML = years.map(year => `<option value="${year}">${year}</option>`).join('');
  if (years.includes(Number(previous))) select.value = previous;
}

function resetStatsFilters() {
  statsFilter = { mode: 'all' };
  const from = document.getElementById('stats-date-from');
  const to = document.getElementById('stats-date-to');
  const quarter = document.getElementById('stats-quarter');
  if (from) from.value = '';
  if (to) to.value = '';
  if (quarter) quarter.value = '';
  renderStats();
}

function applyStatsYearQuarter() {
  const year = document.getElementById('stats-year')?.value;
  const quarter = document.getElementById('stats-quarter')?.value;
  if (!year) return;
  statsFilter = quarter
    ? { mode: 'quarter', year: Number(year), quarter: Number(quarter) }
    : { mode: 'year', year: Number(year) };
  renderStats();
}

function applyStatsDateRange() {
  const from = document.getElementById('stats-date-from')?.value || '';
  const to = document.getElementById('stats-date-to')?.value || '';
  if (!from && !to) {
    resetStatsFilters();
    return;
  }
  statsFilter = { mode: 'range', from, to };
  renderStats();
}

function statsPeriodLabel() {
  if (statsFilter.mode === 'year') return `Demandes reçues en ${statsFilter.year}`;
  if (statsFilter.mode === 'quarter') return `Demandes reçues au T${statsFilter.quarter} ${statsFilter.year}`;
  if (statsFilter.mode === 'range') {
    const from = statsFilter.from ? formatDateFR(statsFilter.from) : 'début';
    const to = statsFilter.to ? formatDateFR(statsFilter.to) : 'aujourd’hui';
    return `Demandes reçues du ${from} au ${to}`;
  }
  return 'Toutes les dates de réception';
}

function switchHistTab(tab, btn) {
  document.getElementById('hist-view-liste').style.display = tab === 'liste' ? '' : 'none';
  document.getElementById('hist-view-stats').style.display = tab === 'stats' ? '' : 'none';
  document.querySelectorAll('.hist-tab-btn').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  if (tab === 'stats') renderStats();
}

function renderStats() {
  populateStatsYears();
  const rows = ChezPapiStats.filterByReceiptDate(appData, statsFilter, statsReceiptDate);
  const summary = ChezPapiStats.summarize(rows);
  const label = statsPeriodLabel();
  const missingReceiptDates = appData.filter(row => !statsReceiptDate(row.date_reception)).length;
  const hybridChannels = appData.filter(row => /t[ée]l[ée]phone\s*\+\s*email/i.test(String(row.canal || ''))).length;

  const allButton = document.getElementById('stats-filter-all');
  if (allButton) allButton.classList.toggle('active', statsFilter.mode === 'all');
  ['stats-period-label', 'stats-scope-note'].forEach(id => {
    const element = document.getElementById(id);
    if (element) element.textContent = label;
  });

  const warning = document.getElementById('stats-data-warning');
  if (warning) {
    const warnings = [];
    if (missingReceiptDates > 0) {
      warnings.push(statsFilter.mode === 'all'
        ? `${missingReceiptDates} demandes sans date de réception restent incluses dans ce total`
        : `${missingReceiptDates} demandes sans date de réception sont exclues de cette période`);
    }
    if (hybridChannels > 0) warnings.push(`${hybridChannels} canal « Téléphone + Email » est regroupé sous « Téléphone » sans modifier la base`);
    warning.textContent = warnings.length ? `⚠ ${warnings.join(' · ')}.` : '';
  }

  const values = {
    'stats-kpi-total': summary.total.total,
    'stats-kpi-open': summary.total.open,
    'stats-kpi-open-rate': statsPercent(summary.total.openRate),
    'stats-kpi-won': summary.total.won,
    'stats-kpi-lost': summary.total.lost,
    'stats-kpi-rejected': summary.total.rejected,
    'stats-kpi-rejection-rate': statsPercent(summary.total.rejectionRate),
    'stats-kpi-conversion': statsPercent(summary.total.conversionRate)
  };
  Object.entries(values).forEach(([id, value]) => {
    const element = document.getElementById(id);
    if (element) element.textContent = value;
  });

  renderPieChart(rows, summary.byChannel);
  renderConversionTable(summary.byChannel);
}

function renderPieChart(rows, channelMetrics = ChezPapiStats.summarize(rows).byChannel) {
  const svg    = document.getElementById('stats-pie-svg');
  const legend = document.getElementById('stats-pie-legend');
  if (!svg || !legend) return;

  const total = rows.length;
  const entries = channelMetrics
    .map(metrics => [metrics.channel, metrics.total])
    .sort((a, b) => b[1] - a[1]);

  // SVG pie (arc paths)
  const cx = 100, cy = 100, r = 80;
  let startAngle = -Math.PI / 2; // début en haut
  let paths = '';
  let legendHtml = '';

  entries.forEach(([canal, count], i) => {
    const pct   = count / total;
    const angle = pct * 2 * Math.PI;
    const endAngle = startAngle + angle;
    const color = PIE_COLORS[i % PIE_COLORS.length];

    const x1 = cx + r * Math.cos(startAngle);
    const y1 = cy + r * Math.sin(startAngle);
    const x2 = cx + r * Math.cos(endAngle);
    const y2 = cy + r * Math.sin(endAngle);
    const largeArc = angle > Math.PI ? 1 : 0;

    if (entries.length === 1) {
      // Cercle plein si un seul canal
      paths += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${color}" />`;
    } else {
      paths += `<path d="M${cx},${cy} L${x1},${y1} A${r},${r} 0 ${largeArc},1 ${x2},${y2} Z"
        fill="${color}" stroke="#fcfaf7" stroke-width="2">
        <title>${safeText(canal)} : ${count} (${Math.round(pct * 100)}%)</title>
      </path>`;
    }

    legendHtml += `
      <div class="pie-legend-item">
        <span class="pie-legend-dot" style="background:${color}"></span>
        <span>${safeText(canal)}</span>
        <span class="pie-legend-pct">${Math.round(pct * 100)}%</span>
        <span style="color:var(--muted);font-size:.72rem">(${count})</span>
      </div>`;

    startAngle = endAngle;
  });

  if (!entries.length) {
    svg.innerHTML = `<text x="100" y="105" text-anchor="middle" font-size="13" fill="#8A7260">Aucune donnée</text>`;
    legend.innerHTML = '';
    return;
  }

  // Trou central (donut) + total
  paths += `<circle cx="${cx}" cy="${cy}" r="44" fill="#fcfaf7"/>`;
  paths += `<text x="${cx}" y="${cy - 8}" text-anchor="middle" font-size="13" font-weight="700" fill="#5C3D1E">${total}</text>`;
  paths += `<text x="${cx}" y="${cy + 10}" text-anchor="middle" font-size="10" fill="#8A7260">demandes</text>`;

  svg.innerHTML = paths;
  legend.innerHTML = legendHtml;
}

function renderConversionTable(channelMetrics) {
  const tbody = document.getElementById('stats-conversion-tbody');
  if (!tbody) return;

  if (!channelMetrics.length) {
    tbody.innerHTML = '<tr><td colspan="8" class="tbl-empty">Aucune donnée</td></tr>';
    return;
  }

  tbody.innerHTML = channelMetrics.map(metrics => {
    const conversion = statsPercent(metrics.conversionRate);
    const rejection = statsPercent(metrics.rejectionRate);
    const barWidth = metrics.conversionRate === null ? 0 : Math.round(metrics.conversionRate * 100);
    const sampleWarning = metrics.commerciallyDecided < 5
      ? '<span class="stats-sample-warning">Échantillon faible</span>'
      : '';
    return `<tr>
      <td><strong>${escHtml(metrics.channel)}</strong></td>
      <td class="stats-number">${metrics.total}</td>
      <td class="stats-number">${metrics.open}</td>
      <td class="stats-number">${metrics.won}</td>
      <td class="stats-number">${metrics.lost}</td>
      <td class="stats-number">${metrics.rejected}</td>
      <td>
        <div class="conv-bar-wrap">
          <div class="conv-bar-bg"><div class="conv-bar-fill" style="width:${barWidth}%"></div></div>
          <span class="conv-pct">${conversion}</span>
        </div>
        ${sampleWarning}
      </td>
      <td class="stats-number">${rejection}</td>
    </tr>`;
  }).join('');
}

// ── EVENT MODAL ──

let editingRow = null;
let initialFormValuesStr = null;
let formMode = 'quick'; // 'quick' | 'full'

function applyFormMode() {
  const section = document.getElementById('form-full-section');
  const link    = document.getElementById('form-toggle-link');
  if (section) section.style.display = formMode === 'full' ? 'block' : 'none';
  if (link)    link.textContent = formMode === 'full' ? '← Saisie rapide' : 'Compléter la fiche →';
}

function toggleFormMode(e) {
  e?.preventDefault();
  formMode = formMode === 'quick' ? 'full' : 'quick';
  applyFormMode();
}


const FORM_PLACEHOLDERS = {
  nom_client: "Ex: Céline GIORDANO",
  date_evenement: "Ex: 2028, 10/06/2026 ou 30/06/2026 au 03/07/2026",
  budget_estime: "Ex: 1800 ou 850/900€ ou Entre 2000 et 2500€",
  telephone: "Ex: 06 12 34 56 78",
  email_client: "Ex: client@email.com",
  nb_convives: "Ex: 80 ou 45 le 30/06 ; 22 le 01/07...",
  lieu_prestation: "Ex: Salle des fêtes de Miramas…",
  url_email_origine: "Ex: https://mail.google.com/...",
  url_dossier_drive: "Ex: https://drive.google.com/...",
  message_original: "Message original reçu du client...",
  notes: "Notes de suivi interne..."
};

function syncReadOnlyFieldStyles(form) {
  if (!form) return;
  Array.from(form.elements).forEach(el => {
    if (!el.name) return;
    el.closest('.form-row')?.classList.toggle('is-readonly', !!el.readOnly || !!el.disabled);
  });
}

function setSelectValue(select, value, fallback) {
  const raw = String(value || '').trim();
  const options = Array.from(select.options).map(o => o.value);
  if (options.includes(raw)) {
    select.value = raw;
    return;
  }
  select.value = fallback;
}

function openEventModal(rowIndex = null) {
  editingRow = rowIndex;

  const modal = document.getElementById('event-modal');
  const form = document.getElementById('event-form');

  if (rowIndex) {
    document.getElementById('modal-title').textContent = "Détail de la demande";
    form.classList.add('view-mode');
    setManualOnlyRowsVisible(true);
  } else {
    document.getElementById('modal-title').textContent = "Nouvel événement";
    form.classList.remove('view-mode');
    setManualOnlyRowsVisible(false);
  }

  form.reset();

  // Gérer dynamiquement les placeholders (masqués en modification, affichés en création)
  for (const el of form.elements) {
    if (el.name && el.name in FORM_PLACEHOLDERS) {
      if (rowIndex) {
        el.removeAttribute('placeholder');
      } else {
        el.setAttribute('placeholder', FORM_PLACEHOLDERS[el.name]);
      }
    }
  }

  const warningEl = document.getElementById('view-warning-missing-info');
  const replyContainer = document.getElementById('view-email-reply-container');
  const replyBtn = document.getElementById('view-email-reply-btn');
  const phoneCallBtn = document.getElementById('view-phone-call-btn');
  const emailThreadBtn = document.getElementById('view-email-thread-btn');
  const followupRow = document.getElementById('followup-detail-row');
  const followupMeta = document.getElementById('followup-detail-meta');
  const followupButton = document.getElementById('mark-followup-handled-btn');
  const followupReplyButton = document.getElementById('reply-followup-btn');
  const attachButton = document.getElementById('btn-attach-demand');
  const derniereModifContainer = document.getElementById('event-derniere-modif-container');
  const derniereModif = document.getElementById('view-derniere-modif');

  if (rowIndex) {
    const existing = appData.find(e => e._row === rowIndex);
    if (existing) {
      for (const el of form.elements) {
        if (el.name && el.name in existing) {
          const val = existing[el.name];
          const cleanVal = (val === null || val === undefined || val === '—') ? '' : val;
          if (el.tagName === 'SELECT' && el.name === 'type_evenement') {
            setSelectValue(el, cleanVal, 'Autres');
          } else if (el.tagName === 'SELECT' && el.name === 'canal') {
            setSelectValue(el, normalizeCanal(cleanVal), '');
          } else if (el.name === 'date_evenement') {
            el.value = formatDateFR(cleanVal);
          } else if (el.name === 'date_reception') {
            el.value = dateTimeInputValue(cleanVal);
          } else {
            el.value = cleanVal;
          }
        }
      }

      if (warningEl) {
        const missingFields = getMissingFields(existing);
        if (missingFields.length > 0) {
          warningEl.innerHTML = `⚠️ <strong>Infos manquantes :</strong> veuillez renseigner le/les champ(s) : ${missingFields.join(', ')}.`;
          warningEl.style.display = 'block';
        } else {
          warningEl.style.display = 'none';
        }
      }

      if (phoneCallBtn) {
        const phones = phoneEntries(existing.telephone).filter(entry => entry.raw);
        phoneCallBtn.innerHTML = phones.map(phone =>
          `<a href="tel:${encodeURIComponent(phone.raw)}" class="btn-primary contact-action-btn">📞 Appeler ${escHtml(phone.display)}</a>`
        ).join('');
        phoneCallBtn.style.display = phones.length ? 'flex' : 'none';
      }

      const threadUrl = emailThreadUrl(existing);
      if (emailThreadBtn) {
        emailThreadBtn.href = threadUrl || '#';
        emailThreadBtn.style.display = threadUrl ? 'inline-flex' : 'none';
      }

      const clientEmail = existing.email_client ? String(existing.email_client).trim() : '';
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      const isEmailKnown = clientEmail && clientEmail !== '—' && emailRegex.test(clientEmail);

      if (threadUrl || isEmailKnown) {
        if (replyContainer && replyBtn) {
          replyContainer.style.display = 'block';
          replyBtn.textContent = threadUrl ? '✉️ Ouvrir le fil' : '✉️ Répondre';
          replyBtn.href = threadUrl || `https://mail.google.com/mail/u/demande.chezpapimaisongourmande@gmail.com/?view=cm&fs=1&to=${encodeURIComponent(clientEmail)}`;
        }
      } else {
        if (replyContainer) replyContainer.style.display = 'none';
      }

      if (derniereModifContainer && derniereModif) {
        let modifStr = '—';
        if (existing.derniere_modification) {
          const d = new Date(existing.derniere_modification);
          if (!isNaN(d.getTime())) {
            modifStr = d.toLocaleString('fr-FR');
          } else {
            modifStr = String(existing.derniere_modification);
          }
        }
        derniereModif.textContent = modifStr;
        derniereModifContainer.style.display = 'block';
      }

      if (followupRow) {
        const hasMessageHistory = hasClientMessage(existing) || !!String(existing.dernier_message_client || '').trim() || Number(existing.nb_relances_client || 0) > 0;
        followupRow.style.display = hasMessageHistory ? '' : 'none';
      }
      if (followupMeta) {
        const received = formatDateTimeFR(existing.dernier_email_recu_le) || 'Date non renseignée';
        const count = Number(existing.nb_relances_client || 0);
        followupMeta.textContent = `${received} · ${count} échange${count > 1 ? 's' : ''}`;
      }
      if (followupButton) {
        followupButton.dataset.followupId = eventId(existing);
        followupButton.style.display = hasClientMessage(existing) ? 'inline-flex' : 'none';
        followupButton.disabled = followupUpdatesInFlight.has(eventId(existing));
        followupButton.textContent = followupButton.disabled ? 'Traitement…' : 'Marquer comme traité';
      }
      if (followupReplyButton) {
        followupReplyButton.href = threadUrl || (isEmailKnown
          ? `https://mail.google.com/mail/u/demande.chezpapimaisongourmande@gmail.com/?view=cm&fs=1&to=${encodeURIComponent(clientEmail)}`
          : '#');
        followupReplyButton.style.display = hasClientMessage(existing) && (threadUrl || isEmailKnown) ? 'inline-flex' : 'none';
      }
      if (attachButton) attachButton.style.display = 'inline-flex';
    }
  } else {
    form.elements['date_reception'].value = localDateTimeInputValue();
    form.elements['statut'].value  = 'Nouvelle demande';
    form.elements['canal'].value = 'Saisie manuelle';
    
    if (warningEl) warningEl.style.display = 'none';
    if (replyContainer) replyContainer.style.display = 'none';
    if (phoneCallBtn) phoneCallBtn.style.display = 'none';
    if (emailThreadBtn) emailThreadBtn.style.display = 'none';
    if (followupRow) followupRow.style.display = 'none';
    if (followupButton) {
      followupButton.style.display = 'none';
      delete followupButton.dataset.followupId;
    }
    if (followupReplyButton) followupReplyButton.style.display = 'none';
    if (attachButton) attachButton.style.display = 'none';
    if (derniereModifContainer) derniereModifContainer.style.display = 'none';
  }

  syncReadOnlyFieldStyles(form);
  syncBillingRow(form);

  const btnDel = document.getElementById('btn-delete-event');
  if (btnDel) btnDel.style.display = rowIndex ? 'block' : 'none';

  // Quick mode pour nouvelle saisie, full mode pour édition
  formMode = rowIndex ? 'full' : 'quick';
  applyFormMode();

  // Réinitialiser la bannière conflit de date
  const conflictBanner = document.getElementById('date-conflict-banner');
  if (conflictBanner) conflictBanner.style.display = 'none';

  if (rowIndex) {
    const existing = appData.find(e => e._row === rowIndex);
    if (existing) {
      const dateVal = existing['date_evenement'];
      const dateKey = dateInputKey(dateVal);
      if (dateKey) {
        checkDateConflict(dateKey);
      }
    }
  }

  modal.style.display = 'flex';
  const formData = new FormData(form);
  initialFormValuesStr = JSON.stringify(Object.fromEntries(formData.entries()));
}

function closeEventModal(force = false) {
  if (!force) {
    const form = document.getElementById('event-form');
    const currentValuesStr = JSON.stringify(Object.fromEntries(new FormData(form).entries()));
    if (initialFormValuesStr && currentValuesStr !== initialFormValuesStr) {
      if (!confirm("Des modifications n'ont pas été enregistrées. Voulez-vous vraiment annuler ?")) {
        return;
      }
    }
  }
  document.getElementById('event-modal').style.display = 'none';
  document.getElementById('event-form')?.classList.remove('is-saving');
  hideBusyOverlay();
  editingRow = null;
  initialFormValuesStr = null;
  eventSaveInFlight = false;
}

function checkDateConflict(dateValue) {
  const banner = document.getElementById('date-conflict-banner');
  if (!banner) return;
  if (!dateValue) { banner.style.display = 'none'; return; }

  const targetKey = dateInputKey(dateValue);
  if (!targetKey) { banner.style.display = 'none'; return; }

  const sameDateEvents = appData.filter(e => {
    if (editingRow && e._row === editingRow) return false;
    return dateInputKey(e.date_evenement) === targetKey;
  });
  const confirmedConflicts = sameDateEvents.filter(e => e.statut === 'Événement confirmé');

  banner.style.display = 'block';
  if (confirmedConflicts.length) {
    const c = confirmedConflicts[0];
    banner.style.cssText = 'display:block;padding:8px 12px;border-radius:4px;font-size:12px;margin:4px 0 8px;background:rgba(245,166,35,0.15);color:#B86A00;border:1px solid rgba(245,166,35,0.4);';
    banner.textContent = `⚠️ ${c.nom_client || 'Sans nom'} (${c.type_evenement || 'Non renseigné'}) est déjà confirmé à cette date`;
  } else if (sameDateEvents.length) {
    const c = sameDateEvents[0];
    const suffix = sameDateEvents.length > 1 ? ` et ${sameDateEvents.length - 1} autre(s)` : '';
    banner.style.cssText = 'display:block;padding:8px 12px;border-radius:4px;font-size:12px;margin:4px 0 8px;background:rgba(245,166,35,0.12);color:#9A5D00;border:1px solid rgba(245,166,35,0.32);';
    banner.textContent = `⚠️ Autre demande à cette date : ${c.nom_client || 'Sans nom'} (${c.statut || 'Statut non renseigné'})${suffix}`;
  } else {
    banner.style.cssText = 'display:block;padding:8px 12px;border-radius:4px;font-size:12px;margin:4px 0 8px;background:rgba(74,103,65,0.12);color:#4A6741;border:1px solid rgba(74,103,65,0.3);';
    banner.textContent = '✓ Aucune autre demande à cette date';
  }
}

document.getElementById('event-modal').addEventListener('click', e => {
  if (e.target === document.getElementById('event-modal')) closeEventModal();
});

// Vérification conflit de date
document.getElementById('event-form').addEventListener('change', e => {
  if (e.target.name === 'statut' || e.target.name === 'facturation') syncBillingRow(e.currentTarget);
  if (e.target.name === 'date_evenement') {
    const dateKey = dateInputKey(e.target.value);
    if (dateKey) {
      checkDateConflict(dateKey);
    } else {
      const banner = document.getElementById('date-conflict-banner');
      if (banner) banner.style.display = 'none';
    }
  }
});
document.getElementById('event-form').addEventListener('input', e => {
  if (e.target.name !== 'date_evenement') return;
  const dateKey = dateInputKey(e.target.value);
  if (dateKey) {
    checkDateConflict(dateKey);
  } else {
    const banner = document.getElementById('date-conflict-banner');
    if (banner) banner.style.display = 'none';
  }
});
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  const voicemailLinkModal = document.getElementById('voicemail-link-modal');
  if (voicemailLinkModal?.style.display !== 'none') {
    closeVoicemailLinkModal();
    return;
  }
  const voicemailModal = document.getElementById('voicemail-modal');
  if (voicemailModal?.style.display !== 'none') {
    closeVoicemailModal();
    return;
  }
  const duplicateModal = document.getElementById('duplicate-modal');
  if (duplicateModal?.style.display !== 'none') {
    closeDuplicateModal();
    return;
  }
  closeEventModal();
});

let eventSaveInFlight = false;
let pendingDuplicateSubmission = null;
let duplicateCandidates = [];

function changedFormFields(initialValuesStr, currentData) {
  let initialData = {};
  try {
    initialData = JSON.parse(initialValuesStr || '{}');
  } catch {
    initialData = {};
  }
  return Object.fromEntries(Object.entries(currentData).filter(([key, value]) => (
    key !== 'id_demande' && value !== initialData[key]
  )));
}

function selectedDuplicateCandidate() {
  const select = document.getElementById('duplicate-candidate-select');
  return duplicateCandidates.find(candidate => candidate.id_demande === select?.value) || null;
}

function duplicateFieldLabel(key) {
  return {
    nom_client: 'Client',
    date_evenement: 'Date',
    telephone: 'Téléphone',
    email_client: 'Email',
    type_evenement: 'Événement',
    nb_convives: 'Convives',
    lieu_prestation: 'Lieu',
    statut: 'Statut'
  }[key] || key;
}

function renderDuplicateCandidate() {
  const candidate = selectedDuplicateCandidate();
  const summary = document.getElementById('duplicate-candidate-summary');
  const comparison = document.getElementById('duplicate-comparison');
  if (!candidate || !summary || !comparison) return;

  summary.innerHTML = `
    <strong>${safeText(candidate.nom_client, 'Sans nom')}</strong>
    <span>${safeText(candidate.type_evenement)} · ${safeText(candidate.date_evenement)} · ${safeText(candidate.nb_convives, 'Convives non renseignés')}</span>
    <span>${safeText(candidate.statut)} · ${safeText(candidate.canal)}</span>
    <small>Correspondance : ${safeText((candidate.reasons || []).join(', '), 'informations similaires')}</small>`;

  const comparedFields = [
    'nom_client',
    'date_evenement',
    'telephone',
    'email_client',
    'type_evenement',
    'nb_convives',
    'lieu_prestation',
    'statut'
  ];
  comparison.innerHTML = comparedFields.map(key => {
    const current = String(candidate[key] || '').trim();
    const incoming = String(pendingDuplicateSubmission?.[key] || '').trim();
    const differs = current && incoming && current !== incoming;
    return `<tr class="${differs ? 'duplicate-difference' : ''}">
      <th>${safeText(duplicateFieldLabel(key))}</th>
      <td>${safeText(current)}</td>
      <td>${safeText(incoming)}</td>
    </tr>`;
  }).join('');
}

function showDuplicateResolution(data, candidates) {
  pendingDuplicateSubmission = { ...data };
  duplicateCandidates = Array.isArray(candidates) ? candidates : [];
  const select = document.getElementById('duplicate-candidate-select');
  select.replaceChildren();
  duplicateCandidates.forEach(candidate => {
    const option = document.createElement('option');
    option.value = candidate.id_demande;
    option.textContent = [
      candidate.nom_client || 'Sans nom',
      candidate.date_evenement || 'Date inconnue',
      candidate.nb_convives || 'Convives inconnus',
      candidate.statut || 'Statut inconnu'
    ].join(' — ');
    select.appendChild(option);
  });
  document.getElementById('duplicate-details').style.display = 'none';
  document.getElementById('duplicate-view-btn').textContent = 'Voir la fiche';
  renderDuplicateCandidate();
  document.getElementById('duplicate-modal').style.display = 'flex';
}

function closeDuplicateModal(clearPending = false) {
  document.getElementById('duplicate-modal').style.display = 'none';
  document.getElementById('duplicate-details').style.display = 'none';
  if (clearPending) {
    pendingDuplicateSubmission = null;
    duplicateCandidates = [];
  }
}

function toggleDuplicateDetails() {
  const details = document.getElementById('duplicate-details');
  const button = document.getElementById('duplicate-view-btn');
  const opening = details.style.display === 'none';
  details.style.display = opening ? 'block' : 'none';
  button.textContent = opening ? 'Masquer la fiche' : 'Voir la fiche';
}

async function resolveDuplicateSubmission(action) {
  const candidate = selectedDuplicateCandidate();
  if (!pendingDuplicateSubmission) return;
  if (action === 'merge' && !candidate) {
    showNotification('Sélectionnez une fiche à enrichir', 'error');
    return;
  }
  if (action === 'force' && !confirm("Créer une nouvelle demande malgré les correspondances proposées ?")) {
    return;
  }

  const mergeButton = document.getElementById('duplicate-merge-btn');
  const forceButton = document.getElementById('duplicate-force-btn');
  mergeButton.disabled = true;
  forceButton.disabled = true;
  showBusyOverlay(action === 'merge' ? 'Enrichissement de la fiche…' : 'Création de la demande…');

  try {
    const options = action === 'merge'
      ? { merge_into_id: candidate.id_demande }
      : { force_create: true };
    const result = await SheetsAPI.add(pendingDuplicateSubmission, options);
    if (!result.success) {
      showNotification('Erreur : ' + (result.error || 'inconnue'), 'error');
      return;
    }
    broadcastSync();
    await loadData();
    closeDuplicateModal(true);
    closeEventModal(true);
    showNotification(action === 'merge' ? 'Fiche existante enrichie' : 'Nouvel événement ajouté', 'success');
  } catch (err) {
    showNotification('Erreur réseau', 'error');
  } finally {
    hideBusyOverlay();
    mergeButton.disabled = false;
    forceButton.disabled = false;
  }
}

document.getElementById('duplicate-candidate-select').addEventListener('change', () => {
  document.getElementById('duplicate-details').style.display = 'none';
  document.getElementById('duplicate-view-btn').textContent = 'Voir la fiche';
  renderDuplicateCandidate();
});

document.getElementById('duplicate-modal').addEventListener('click', event => {
  if (event.target === document.getElementById('duplicate-modal')) closeDuplicateModal();
});

let mergeSourceDemand = null;

function openDemandMergeModal() {
  if (!editingRow) return;
  const source = appData.find(row => row._row === editingRow) || null;
  openDemandMergeModalForSource(source);
}

function openMessageDemandMerge(idDemande) {
  const source = appData.find(row => eventId(row) === String(idDemande || '').trim()) || null;
  if (!canLinkClientMessage(source)) {
    showNotification('Ce message ne nécessite plus de rattachement', 'error');
    return;
  }
  openDemandMergeModalForSource(source);
}

function openDemandMergeModalForSource(source) {
  mergeSourceDemand = source;
  if (!mergeSourceDemand) {
    showNotification('Demande source introuvable', 'error');
    return;
  }
  const candidates = appData
    .filter(row => eventId(row) && eventId(row) !== eventId(mergeSourceDemand))
    .sort((a, b) => String(a.nom_client || '').localeCompare(String(b.nom_client || ''), 'fr'));
  const select = document.getElementById('merge-target-select');
  select.replaceChildren();
  candidates.forEach(candidate => {
    const option = document.createElement('option');
    option.value = eventId(candidate);
    option.textContent = [
      candidate.nom_client || 'Sans nom',
      formatDateFR(candidate.date_evenement) || 'Date inconnue',
      candidate.statut || 'Statut inconnu'
    ].join(' — ');
    select.appendChild(option);
  });
  document.getElementById('merge-confirm-btn').disabled = candidates.length === 0;
  renderDemandMergeComparison();
  document.getElementById('demand-merge-modal').style.display = 'flex';
}

function closeDemandMergeModal() {
  document.getElementById('demand-merge-modal').style.display = 'none';
  mergeSourceDemand = null;
}

function selectedMergeTarget() {
  const id = document.getElementById('merge-target-select').value;
  return appData.find(row => eventId(row) === id) || null;
}

function renderDemandMergeComparison() {
  const target = selectedMergeTarget();
  const body = document.getElementById('merge-comparison');
  if (!mergeSourceDemand || !target) {
    body.innerHTML = '<tr><td colspan="3">Aucune demande de destination disponible.</td></tr>';
    return;
  }
  const fields = ['nom_client', 'date_evenement', 'telephone', 'email_client', 'type_evenement', 'nb_convives', 'lieu_prestation', 'statut'];
  body.innerHTML = fields.map(key => {
    const source = String(mergeSourceDemand[key] || '').trim();
    const destination = String(target[key] || '').trim();
    const conflict = source && destination && source !== destination;
    return `<tr class="${conflict ? 'duplicate-difference' : ''}"><th>${safeText(duplicateFieldLabel(key))}</th><td>${safeText(source || '—')}</td><td>${safeText(destination || '—')}</td></tr>`;
  }).join('');
  const conflicts = fields.filter(key => {
    const source = String(mergeSourceDemand[key] || '').trim();
    const destination = String(target[key] || '').trim();
    return source && destination && source !== destination;
  });
  document.getElementById('merge-conflict-note').textContent = conflicts.length
    ? 'Les valeurs différentes signalées resteront celles de la destination. Les informations et messages de la source seront conservés dans les notes.'
    : 'Les champs vides de la destination seront complétés avec les informations de la source.';
}

async function confirmDemandMerge() {
  const target = selectedMergeTarget();
  if (!mergeSourceDemand || !target) return;
  const sourceId = eventId(mergeSourceDemand);
  const targetId = eventId(target);
  if (!confirm(`Rattacher la demande ${sourceId} à ${targetId} ? La fiche source sera conservée.`)) return;
  const button = document.getElementById('merge-confirm-btn');
  button.disabled = true;
  showBusyOverlay('Rattachement des demandes…');
  try {
    const result = await SheetsAPI.mergeDemandRecords(sourceId, targetId);
    if (!result.success) {
      showNotification('Erreur : ' + (result.error || 'inconnue'), 'error');
      return;
    }
    closeDemandMergeModal();
    closeEventModal(true);
    document.getElementById('kpi-modal').style.display = 'none';
    await loadData();
    const merged = appData.find(row => eventId(row) === targetId);
    if (merged) openEventModal(merged._row);
    showNotification('Demandes rattachées. La fiche source est conservée pour vérification.', 'success', 6000);
    broadcastSync();
  } catch (err) {
    showNotification('Erreur réseau', 'error');
  } finally {
    hideBusyOverlay();
    button.disabled = false;
  }
}

document.getElementById('merge-target-select').addEventListener('change', renderDemandMergeComparison);
document.getElementById('demand-merge-modal').addEventListener('click', event => {
  if (event.target === document.getElementById('demand-merge-modal')) closeDemandMergeModal();
});

document.getElementById('event-form').addEventListener('submit', async e => {
  e.preventDefault();
  if (eventSaveInFlight) return;
  eventSaveInFlight = true;

  const form = e.target;
  const btn = form.querySelector('.btn-primary');
  
  const currentValuesStr = JSON.stringify(Object.fromEntries(new FormData(form).entries()));
  if (initialFormValuesStr && currentValuesStr === initialFormValuesStr) {
    // Aucune modification, on ferme sans requêter l'API
    eventSaveInFlight = false;
    closeEventModal(true);
    return;
  }
  
  let data = {};
  new FormData(form).forEach((val, key) => { data[key] = val; });
  if (editingRow) {
    data = changedFormFields(initialFormValuesStr, data);
  } else {
    delete data.id_demande;
    if (!data.facturation) delete data.facturation;
    data.date_reception = data.date_reception || localDateTimeInputValue();
    data.canal = data.canal || 'Saisie manuelle';
  }

  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Enregistrement…';
  }
  form.classList.add('is-saving');
  showBusyOverlay('Enregistrement en cours…');

  try {
    let result;
    if (editingRow) {
      const row = appData.find(r => r._row === editingRow);
      if (!row || !eventId(row)) throw new Error('Demande introuvable');
      result = await SheetsAPI.update(eventId(row), data);
      if (result.success) {
        if (row) {
          const entersWaitingResponse = data.statut === WAITING_RESPONSE_STATUS && row.statut !== WAITING_RESPONSE_STATUS;
          Object.assign(row, data, result.fields || {});
          row.derniere_modification = new Date().toISOString();
          if (entersWaitingResponse) row.en_attente_reponse_depuis = new Date().toISOString();

          // Si la date de l'événement a changé, caler l'agenda sur le nouveau mois
          const d = parseLocalDate(data.date_evenement);
          if (d) {
            agendaYear  = d.getFullYear();
            agendaMonth = d.getMonth();
          }
        }
        renderAll();
        closeEventModal(true);
        showNotification('Événement mis à jour', 'success');
        // Notifier les autres onglets immédiatement
        broadcastSync();
        // Resynchronisation complète depuis le Sheet pour garantir la cohérence de tous les onglets
        setTimeout(() => loadData().catch(() => {}), 2000);
      }
    } else {
      result = await SheetsAPI.add(data, { check_duplicates: true });
      if (result.success) {
        if (result.requires_resolution) {
          showDuplicateResolution(data, result.candidates);
          return;
        }
        broadcastSync(); // Notifier les autres onglets
        await loadData();
        closeEventModal(true);
        showNotification('Événement ajouté', 'success');
        return;
      }
    }
    if (!result.success) showNotification('Erreur : ' + (result.error || 'inconnue'), 'error');
  } catch (err) {
    if (err && (err.message === 'Authorization required' || String(err).includes('Failed to fetch') || String(err).includes('NetworkError'))) {
      handleCalendarAuthError(err);
    } else {
      showNotification('Erreur réseau', 'error');
    }
  } finally {
    eventSaveInFlight = false;
    form.classList.remove('is-saving');
    hideBusyOverlay();
    if (btn) {
      btn.disabled = false;
      btn.textContent = 'Enregistrer';
    }
  }
});

const followupUpdatesInFlight = new Set();

async function markFollowupHandled() {
  if (!editingRow) return;
  const row = appData.find(r => r._row === editingRow);
  return markClientMessageHandled(eventId(row));
}

function refreshFollowupButtons() {
  document.querySelectorAll('[data-followup-id]').forEach(button => {
    const id = button.dataset.followupId;
    const pending = followupUpdatesInFlight.has(id);
    const row = appData.find(r => eventId(r) === id);
    button.disabled = pending;
    button.textContent = pending ? 'Traitement…' : 'Marquer comme traité';
    button.setAttribute('aria-busy', String(pending));
    if (button.id === 'mark-followup-handled-btn') {
      button.style.display = hasClientMessage(row) ? 'inline-flex' : 'none';
    }
  });
}

async function markClientMessageHandled(idDemande) {
  const row = appData.find(r => eventId(r) === idDemande);
  if (!row || !eventId(row)) {
    showNotification('Demande introuvable', 'error');
    return;
  }
  if (!hasClientMessage(row) || followupUpdatesInFlight.has(idDemande)) return;
  followupUpdatesInFlight.add(idDemande);
  refreshFollowupButtons();

  try {
    const result = await SheetsAPI.markClientMessageHandled(eventId(row));
    if (result.success) {
      // Le polling peut avoir remplacé les objets pendant l'écriture.
      const currentRow = appData.find(r => eventId(r) === idDemande);
      if (currentRow) Object.assign(currentRow, result.fields || {}, { relance_a_traiter: false });
      renderAll();
      const messagesModal = document.getElementById('kpi-modal');
      if (messagesModal.style.display === 'flex' && messagesModal.dataset.type === 'messages') {
        showKpiModal('messages');
      }
      if (result.gmail?.error) {
        showNotification('Message marqué comme traité, mais l’e-mail n’a pas pu être marqué comme lu dans Gmail.', 'error', 6000);
      } else {
        showNotification('Message marqué comme traité', 'success');
      }
      broadcastSync();
    } else {
      showNotification('Erreur : ' + (result.error || 'inconnue'), 'error');
    }
  } catch (err) {
    showNotification('Traitement non confirmé : ' + (err.message || 'erreur réseau') + '. Le message reste à traiter ; actualisez avant de réessayer.', 'error', 6000);
  } finally {
    followupUpdatesInFlight.delete(idDemande);
    refreshFollowupButtons();
  }
}

async function deleteCurrentEvent() {
  if (!editingRow) return;
  const row = appData.find(r => r._row === editingRow);
  if (!row || !eventId(row)) {
    showNotification('Demande introuvable', 'error');
    return;
  }
  if (!confirm("Voulez-vous vraiment supprimer cet événement ? Cette action est irréversible.")) return;

  const btnDel = document.getElementById('btn-delete-view-modal') || document.getElementById('btn-delete-event');
  if (btnDel) {
    btnDel.disabled = true;
    btnDel.textContent = '...';
  }
  showBusyOverlay('Suppression en cours…');

  try {
    const result = await SheetsAPI.remove(eventId(row));
    if (result.success) {
      // Recharger depuis le sheet pour que les _row soient cohérents après suppression
      if (typeof closeEventModal === 'function') closeEventModal();
      showNotification('Événement supprimé', 'success');
      broadcastSync(); // Notifier les autres onglets
      await loadData();
    } else {
      showNotification('Erreur : ' + (result.error || 'inconnue'), 'error');
    }
  } catch (err) {
    showNotification('Erreur réseau', 'error');
  } finally {
    hideBusyOverlay();
    if (btnDel) {
      btnDel.disabled = false;
      btnDel.textContent = 'Supprimer';
    }
  }
}

// ── RENDER: AGENDA ──

const MONTHS_FR_AGENDA = ['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'];
let agendaYear  = new Date().getFullYear();
let agendaMonth = new Date().getMonth();

function agendaPrevMonth() {
  if (--agendaMonth < 0) { agendaMonth = 11; agendaYear--; }
  renderAgenda();
}
function agendaNextMonth() {
  if (++agendaMonth > 11) { agendaMonth = 0; agendaYear++; }
  renderAgenda();
}
function agendaGoToday() {
  const now = new Date();
  agendaYear  = now.getFullYear();
  agendaMonth = now.getMonth();
  renderAgenda();
}

// ── Picker mois/année ──
let pickerYear = new Date().getFullYear();

function toggleAgendaPicker(e) {
  e?.stopPropagation();
  const picker = document.getElementById('agenda-picker');
  if (!picker) return;
  if (picker.style.display === 'none') {
    pickerYear = agendaYear;
    renderAgendaPicker();
    picker.style.display = 'block';
  } else {
    picker.style.display = 'none';
  }
}

function closeAgendaPicker() {
  const picker = document.getElementById('agenda-picker');
  if (picker) picker.style.display = 'none';
}

function agendaPickerPrevYear(e) {
  e?.stopPropagation();
  pickerYear--;
  renderAgendaPicker();
}

function agendaPickerNextYear(e) {
  e?.stopPropagation();
  pickerYear++;
  renderAgendaPicker();
}

function selectAgendaMonth(month) {
  agendaYear  = pickerYear;
  agendaMonth = month;
  closeAgendaPicker();
  renderAgenda();
}

function renderAgendaPicker() {
  const yearEl   = document.getElementById('agenda-picker-year');
  const monthsEl = document.getElementById('agenda-picker-months');
  if (!yearEl || !monthsEl) return;

  const MONTHS_SHORT = ['Jan','Fév','Mar','Avr','Mai','Jun','Jul','Aoû','Sep','Oct','Nov','Déc'];
  const now = new Date();
  yearEl.textContent = pickerYear;

  monthsEl.innerHTML = MONTHS_SHORT.map((m, i) => {
    const isSelected = (pickerYear === agendaYear && i === agendaMonth);
    const isToday    = (pickerYear === now.getFullYear() && i === now.getMonth());
    const style = isSelected
      ? 'background:var(--brown-dk);color:#fff;border-color:var(--brown-dk);font-weight:700;'
      : isToday
        ? 'background:var(--warm);color:var(--brown-dk);border-color:var(--gold);font-weight:600;'
        : 'background:#fff;color:var(--text);border-color:var(--border);';
    return `<button onclick="selectAgendaMonth(${i})" style="padding:6px 4px;border-radius:4px;border:1px solid;font-size:0.8rem;cursor:pointer;${style}">${m}</button>`;
  }).join('');
}

// Ferme le picker si clic en dehors
document.addEventListener('click', e => {
  const picker = document.getElementById('agenda-picker');
  if (picker && picker.style.display !== 'none' && !picker.contains(e.target)) {
    closeAgendaPicker();
  }
});

function renderAgenda() {
  const labelEl = document.getElementById('agenda-month-label');
  const subEl   = document.getElementById('agenda-sub');
  const listEl  = document.getElementById('agenda-list');
  if (!listEl) return;

  const monthPfx = `${agendaYear}-${String(agendaMonth + 1).padStart(2, '0')}`;
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // Statuts visibles dans l'agenda pour les événements passés
  const AGENDA_PAST_STATUTS = ['Événement confirmé', 'Événement terminé'];

  const events = appData
    .filter(e => {
      // Toujours exclure les demandes closes sans événement
      if (e.statut === 'Perdu / Sans suite' || e.statut === 'Refusé / Complet') return false;

      const raw = e.date_evenement;
      if (!raw) return false;

      const eventDate = parseLocalDate(raw);
      if (!eventDate) return false;

      // Vérifier que la date est dans le mois affiché
      if (dateInputKey(raw).slice(0, 7) !== monthPfx) return false;

      // Pour les événements passés, uniquement Confirmé ou Terminé
      if (eventDate.getTime() < today.getTime()) {
        return AGENDA_PAST_STATUTS.includes(e.statut);
      }

      // Événements futurs (ou aujourd'hui) : tous les statuts
      return true;
    })
    .sort(compareEventDatesAsc);

  if (labelEl) labelEl.textContent = `${MONTHS_FR_AGENDA[agendaMonth]} ${agendaYear}`;
  if (subEl) subEl.textContent = events.length ? `${events.length} événement${events.length > 1 ? 's' : ''}` : '';

  if (!events.length) {
    listEl.innerHTML = '<div class="tbl-empty" style="padding:24px 16px;">Aucun événement ce mois</div>';
    return;
  }

  listEl.innerHTML =
    '<div class="tbl-wrap">' +
    '<table class="tbl agenda-tbl" style="padding:0;">' +
    '<thead><tr>' +
    '<th>Date</th>' +
    '<th>Client</th>' +
    '<th>Type</th>' +
    '<th>Lieu</th>' +
    '<th>Couverts</th>' +
    '<th>Budget</th>' +
    '<th>Statut</th>' +
    '</tr></thead><tbody>' +
    events.map(e => {
      const isEntreprise = String(e.type_evenement || '').trim().toLowerCase() === 'entreprise';
      const dateStr  = formatEventDateTime(e);
      const typeVal  = e.type_evenement || '\u2014';
      const client   = e.nom_client      || '—';
      const lieu     = e.lieu_prestation || '—';
      const convives = e.nb_convives     || '—';
      const budget   = formatBudget(e.budget_estime);
      const statutLabel = STATUS_LABEL[e.statut] || e.statut;
      return `<tr style="cursor:pointer" onclick="openEventModal(${e._row})">
        <td class="ag-date" title="${escAttr(dateStr)}">${safeText(dateStr)}</td>
        <td title="${escAttr(client)}">${clientMessageStar(e)}${safeText(client)}</td>
        <td ${isEntreprise ? 'class="ag-entreprise"' : ''} title="${escAttr(typeVal)}">${safeText(typeVal)}</td>
        <td title="${escAttr(lieu)}">${safeText(lieu)}</td>
        <td title="${escAttr(convives)}">${safeText(convives)}</td>
        <td title="${escAttr(budget)}">${safeText(budget)}</td>
        <td class="ag-statut" title="${escAttr(statutLabel)}">${generateStatusSelectHtml(e)}</td>
      </tr>`;
    }).join('') +
    '</tbody></table></div>';
}

// ── KPI MODALS ──

function showKpiModal(type) {
  const currentYear = new Date().getFullYear();
  const title = document.getElementById('kpi-title');
  const thead = document.getElementById('kpi-thead');
  const tbody = document.getElementById('kpi-tbody');
  const tfoot = document.getElementById('kpi-tfoot');
  if (!tbody) return;
  const modal = document.getElementById('kpi-modal');
  modal.dataset.type = type;
  
  thead.innerHTML = '';
  tbody.innerHTML = '';
  tfoot.innerHTML = '';

  const actives = appData.filter(e => !isEventPast(e));

  if (type === 'leads') {
    title.textContent = 'Nouvelles demandes';
    const evts = actives.filter(e => e.statut === 'Nouvelle demande');
    evts.sort(compareEventDatesAsc);
    
    thead.innerHTML = '<tr><th style="width:24%">Date</th><th style="width:30%">Client</th><th style="width:20%">Type</th><th style="width:26%">Statut</th></tr>';
    tbody.innerHTML = evts.length ? evts.map(e => {
      return `<tr style="cursor:pointer" onclick="document.getElementById('kpi-modal').style.display='none'; openEventModal(${e._row})">
        <td>${safeText(formatEventDateTime(e) || 'À dét.')}</td>
        <td><strong>${safeText(e.nom_client)}</strong></td>
        <td>${safeText(e.type_evenement || '—')}</td>
        <td style="overflow:visible; max-width:none;">${generateStatusSelectHtml(e)}</td>
      </tr>`;
    }).join('') : '<tr><td colspan="4" class="tbl-empty">Aucune nouvelle demande</td></tr>';
  }
  else if (type === 'rappel') {
    title.textContent = 'À rappeler';
    const evts = actives.filter(e => e.statut === 'À rappeler');
    evts.sort(compareEventDatesAsc);
    
    thead.innerHTML = '<tr><th style="width:20%">Date</th><th style="width:27%">Client</th><th style="width:20%">Type</th><th style="width:17%">Téléphone</th><th style="width:16%">Statut</th></tr>';
    tbody.innerHTML = evts.length ? evts.map(e => {
      const telHtml = e.telephone ? formatContact(e.telephone) : '—';
      return `<tr style="cursor:pointer" onclick="document.getElementById('kpi-modal').style.display='none'; openEventModal(${e._row})">
        <td>${safeText(formatEventDateTime(e) || 'À dét.')}</td>
        <td><strong>${safeText(e.nom_client)}</strong></td>
        <td>${safeText(e.type_evenement)}</td>
        <td>${telHtml}</td>
        <td style="overflow:visible; max-width:none;">${generateStatusSelectHtml(e)}</td>
      </tr>`;
    }).join('') : '<tr><td colspan="5" class="tbl-empty">Aucune demande à rappeler</td></tr>';
  }
  else if (type === 'attente') {
    title.textContent = 'En attente de réponse';
    const evts = actives.filter(e => e.statut === WAITING_RESPONSE_STATUS);
    evts.sort((a, b) => {
      const aDays = waitingResponseDays(a.en_attente_reponse_depuis) ?? -1;
      const bDays = waitingResponseDays(b.en_attente_reponse_depuis) ?? -1;
      return bDays - aDays;
    });
    thead.innerHTML = '<tr><th style="width:20%">Date</th><th style="width:27%">Client</th><th style="width:20%">Type</th><th style="width:17%">Depuis</th><th style="width:16%">Statut</th></tr>';
    tbody.innerHTML = evts.length ? evts.map(e => {
      const sinceText = formatWaitingResponseSince(e);
      return `<tr style="cursor:pointer" onclick="document.getElementById('kpi-modal').style.display='none'; openEventModal(${e._row})">
        <td>${safeText(formatEventDateTime(e) || 'À dét.')}</td>
        <td><strong>${safeText(e.nom_client)}</strong></td>
        <td>${safeText(e.type_evenement || '—')}</td>
        <td style="color:${waitingResponseSinceColor(e)};font-weight:700">${safeText(sinceText)}</td>
        <td style="overflow:visible; max-width:none;">${generateStatusSelectHtml(e)}</td>
      </tr>`;
    }).join('') : '<tr><td colspan="5" class="tbl-empty">Aucune demande en attente de réponse</td></tr>';
  }
  else if (type === 'devis') {
    title.textContent = 'Devis à préparer';
    const evts = actives.filter(e => e.statut === 'Devis à préparer');
    evts.sort(compareEventDatesAsc);
    
    thead.innerHTML = '<tr><th style="width:20%">Date</th><th style="width:30%">Client</th><th style="width:20%">Montant</th><th style="width:30%">Statut</th></tr>';
    tbody.innerHTML = evts.length ? evts.map(e => {
      return `<tr style="cursor:pointer" onclick="document.getElementById('kpi-modal').style.display='none'; openEventModal(${e._row})">
        <td>${safeText(formatEventDateTime(e) || 'À dét.')}</td>
        <td><strong>${safeText(e.nom_client)}</strong></td>
        <td>${safeText(formatBudget(e.budget_estime))}</td>
        <td style="overflow:visible; max-width:none;">${generateStatusSelectHtml(e)}</td>
      </tr>`;
    }).join('') : '<tr><td colspan="4" class="tbl-empty">Aucun devis à préparer</td></tr>';
  }
  else if (type === 'messages') {
    title.textContent = 'Messages reçus';
    const evts = appData.filter(hasClientMessage);
    evts.sort((a, b) => dateTimeSortValue(b.dernier_email_recu_le) - dateTimeSortValue(a.dernier_email_recu_le));

    thead.innerHTML = '<tr><th style="width:14%">Reçu</th><th style="width:17%">Client</th><th style="width:32%">Message</th><th style="width:15%">Statut</th><th style="width:22%">Actions</th></tr>';
    tbody.innerHTML = evts.length ? evts.map(e => {
      const message = String(e.dernier_message_client || '').trim();
      const pending = followupUpdatesInFlight.has(eventId(e));
      const attachButton = canLinkClientMessage(e)
        ? `<button type="button" class="btn-secondary" data-demand-link-id="${escAttr(eventId(e))}" onclick="openMessageDemandMerge(this.dataset.demandLinkId)">Rattacher à une demande</button>`
        : '';
      return `<tr style="cursor:pointer" onclick="document.getElementById('kpi-modal').style.display='none'; openEventModal(${e._row})">
        <td data-label="Reçu">${safeText(formatDateTimeFR(e.dernier_email_recu_le) || 'À déterminer')}</td>
        <td data-label="Client">${clientMessageStar(e)}<strong>${safeText(e.nom_client || '—')}</strong></td>
        <td class="received-message-cell" data-label="Message" onclick="event.stopPropagation()"><div class="received-message-text" tabindex="0" role="region" aria-label="${escAttr('Message de ' + (e.nom_client || 'client'))}">${safeText(message || 'Nouveau message client')}</div></td>
        <td data-label="Statut" style="overflow:visible; max-width:none;" onclick="event.stopPropagation()">${generateStatusSelectHtml(e)}</td>
        <td class="received-message-action" onclick="event.stopPropagation()">${attachButton}<button type="button" class="btn-secondary" data-followup-id="${escAttr(eventId(e))}" aria-busy="${pending}" ${pending ? 'disabled' : ''} onclick="markClientMessageHandled(this.dataset.followupId)">${pending ? 'Traitement…' : 'Marquer comme traité'}</button></td>
      </tr>`;
    }).join('') : '<tr><td colspan="5" class="tbl-empty">Aucun message client à traiter</td></tr>';
  }
  else if (type === 'confirmes') {
    title.textContent = 'Événements confirmés';
    const CONF_STATUSES = ['Événement confirmé'];
    const evts = actives.filter(e => CONF_STATUSES.includes(e.statut));
    evts.sort(compareEventDatesAsc);
    
    thead.innerHTML = '<tr><th style="width:22%">Date</th><th style="width:30%">Client</th><th style="width:20%">Type</th><th style="width:28%">Statut</th></tr>';
    tbody.innerHTML = evts.length ? evts.map(e => {
      return `<tr style="cursor:pointer" onclick="document.getElementById('kpi-modal').style.display='none'; openEventModal(${e._row})">
        <td>${safeText(formatEventDateTime(e) || 'À dét.')}</td>
        <td><strong>${safeText(e.nom_client)}</strong></td>
        <td>${safeText(e.type_evenement)}</td>
        <td style="overflow:visible; max-width:none;">${generateStatusSelectHtml(e)}</td>
      </tr>`;
    }).join('') : '<tr><td colspan="4" class="tbl-empty">Aucun événement signé</td></tr>';
  }
  else if (type === 'encaisser') {
    title.textContent = 'À encaisser';
    const evts = appData.filter(isToCollect).sort(compareEventDatesAsc);

    thead.innerHTML = '<tr><th style="width:22%">Date</th><th style="width:28%">Client</th><th style="width:18%">Budget</th><th style="width:32%">Facturation</th></tr>';
    tbody.innerHTML = evts.length ? evts.map(e => {
      return `<tr style="cursor:pointer" onclick="document.getElementById('kpi-modal').style.display='none'; openEventModal(${e._row})">
        <td>${safeText(formatEventDateTime(e) || 'À dét.')}</td>
        <td><strong>${safeText(e.nom_client)}</strong></td>
        <td>${safeText(formatBudget(e.budget_estime))}</td>
        <td style="overflow:visible; max-width:none;">${generateBillingSelectHtml(e)}</td>
      </tr>`;
    }).join('') : '<tr><td colspan="4" class="tbl-empty">Rien à encaisser</td></tr>';
  }

  document.getElementById('kpi-modal').style.display = 'flex';
}

// ── SIDEBAR MOBILE TOGGLE ──

const sidebar        = document.getElementById('sidebar');
const sidebarOverlay = document.getElementById('sidebar-overlay');
const menuBtn        = document.getElementById('menu-btn');
const sidebarClose   = document.querySelector('.sidebar-close');

function toggleSidebar() {
  sidebar.classList.toggle('open');
  sidebarOverlay.classList.toggle('open');
}
menuBtn?.addEventListener('click', toggleSidebar);
sidebarClose?.addEventListener('click', toggleSidebar);
document.querySelectorAll('.nav-item').forEach(item => {
  item.addEventListener('click', () => {
    if (window.innerWidth < 900) {
      setTimeout(() => { sidebar.classList.remove('open'); sidebarOverlay.classList.remove('open'); }, 100);
    }
  });
});

// ── PANEL NAVIGATION ──

function showPanel(panelName, element) {
  document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  document.querySelectorAll('.bn-item').forEach(n => n.classList.remove('active'));
  const panel = document.getElementById('panel-' + panelName);
  if (panel) panel.classList.add('active');
  if (element) element.classList.add('active');
  
  const sidebarItem = document.querySelector(`.nav-item[data-panel="${panelName}"]`);
  if (sidebarItem && sidebarItem !== element) sidebarItem.classList.add('active');
  
  const bnItem = document.getElementById('bn-' + panelName);
  if (bnItem && bnItem !== element) bnItem.classList.add('active');
  document.querySelector('.content').scrollTop = 0;
  if (panelName === 'agenda') {
    closeAgendaPicker();
    agendaGoToday();
  }
  if (panelName === 'historique') setTimeout(syncHistoriqueScrollbars, 0);
}

// ── RESPONSIVE HANDLING ──

let isDesktop = window.innerWidth >= 900;
window.addEventListener('resize', () => {
  syncHistoriqueScrollbars();
  const newIsDesktop = window.innerWidth >= 900;
  if (newIsDesktop !== isDesktop) {
    isDesktop = newIsDesktop;
    if (isDesktop) { sidebar.classList.remove('open'); sidebarOverlay.classList.remove('open'); }
  }
});

// ── NOTIFICATIONS ──

function showNotification(message, type = 'info', duration = 3000) {
  const n = document.createElement('div');
  n.style.cssText = 'position:fixed;bottom:80px;left:12px;right:12px;background:#2E2018;color:#fff;padding:14px 16px;border-radius:6px;font-size:13px;z-index:600;box-shadow:0 4px 12px rgba(0,0,0,.2);animation:slideUp .3s ease-out;';
  if (type === 'success') n.style.background = '#4A6741';
  if (type === 'error')   n.style.background = '#C0453A';
  n.textContent = message;
  document.body.appendChild(n);
  setTimeout(() => { n.style.transition = 'opacity .3s'; n.style.opacity = '0'; setTimeout(() => n.remove(), 300); }, duration);
}

function handleCalendarAuthError(err) {
  console.error("Calendar Auth/CORS Error:", err);
  const confirmMsg = "L'application a besoin de votre autorisation pour accéder à Google Calendar.\n\nCliquer sur OK pour ouvrir la page d'autorisation Google dans un nouvel onglet. Une fois l'accès accordé, revenez ici et rechargez la page.";
  if (confirm(confirmMsg)) {
    window.open(CONFIG.SHEETS_URL, '_blank');
  }
}

// ── AUTHENTICATION HANDLERS ──

function logout() {
  voicemailPrefetchGeneration += 1;
  voicemailAudioSources.forEach(releaseVoicemailAudioSource);
  voicemailAudioSources.clear();
  voicemailAudioFetches.clear();
  voicemailMessages = [];
  renderVoicemails();
  localStorage.removeItem('cp_user');
  localStorage.removeItem('cp_pass');
  const overlay = document.getElementById('login-overlay');
  if (overlay) {
    overlay.style.display = 'flex';
  }
  const errorMsg = document.getElementById('login-error-msg');
  if (errorMsg) {
    errorMsg.textContent = "⚠️ Session expirée ou identifiants incorrects.";
    errorMsg.style.display = 'block';
  }
}

async function handleLoginSubmit(event) {
  event.preventDefault();
  const emailInput = document.getElementById('login-email');
  const passInput  = document.getElementById('login-password');
  const errorMsg   = document.getElementById('login-error-msg');
  const btn        = event.target.querySelector('button[type="submit"]') || event.target.querySelector('button');

  const userVal = emailInput?.value.trim();
  const passVal = passInput?.value.trim();

  if (!userVal || !passVal) {
    if (errorMsg) {
      errorMsg.textContent = '⚠️ Veuillez renseigner votre identifiant et votre mot de passe.';
      errorMsg.style.display = 'block';
    }
    return;
  }

  if (btn) { btn.disabled = true; btn.textContent = 'Connexion…'; }
  if (errorMsg) errorMsg.style.display = 'none';

  // Stocker temporairement pour l'appel API
  localStorage.setItem('cp_user', userVal);
  localStorage.setItem('cp_pass', passVal);

  try {
    // La validation réelle est faite par le backend (checkAuth dans code.gs)
    await loadData();
    // Succès : masquer l'overlay
    const overlay = document.getElementById('login-overlay');
    if (overlay) overlay.style.display = 'none';
  } catch (err) {
    // Échec = identifiants rejetés par le backend ou erreur réseau
    localStorage.removeItem('cp_user');
    localStorage.removeItem('cp_pass');
    if (btn) { btn.disabled = false; btn.textContent = 'Se connecter'; }
    if (errorMsg) {
      const isAuthError = err.message === 'Identifiants invalides' || err.message === 'Authorization required';
      errorMsg.textContent = isAuthError
        ? '❌ Identifiant ou mot de passe incorrect.'
        : '⚠️ Connexion impossible. Vérifiez votre réseau et réessayez.';
      errorMsg.style.display = 'block';
    }
    // Secouer le formulaire pour feedback visuel
    const form = event.target;
    form.classList.add('login-shake');
    setTimeout(() => form.classList.remove('login-shake'), 500);
  }
}

document.getElementById('login-form')?.addEventListener('submit', handleLoginSubmit);

// ── Synchronisation multi-onglets via localStorage (todos + session) ──────────

window.addEventListener('storage', (e) => {
  // Todos : une tâche a changé dans un autre onglet → re-render la liste concernée
  if (e.key && e.key.startsWith('todos_')) {
    const rowId = parseInt(e.key.replace('todos_', ''), 10);
    if (!isNaN(rowId)) {
      try { if (typeof renderTodos === 'function') renderTodos(rowId); } catch {}
    }
  }

  // Session : connexion dans un autre onglet → charger les données
  if (e.key === 'cp_user' && e.newValue && !e.oldValue) {
    const overlay = document.getElementById('login-overlay');
    if (overlay) overlay.style.display = 'none';
    loadData().catch(() => {});
  }

  // Session : déconnexion dans un autre onglet → afficher le login
  if (e.key === 'cp_user' && !e.newValue) {
    localStorage.removeItem('cp_pass');
    stopBackgroundPolling();
    const overlay = document.getElementById('login-overlay');
    if (overlay) overlay.style.display = 'flex';
  }
});

// ── INIT ──

const savedUser = localStorage.getItem('cp_user');
const savedPass = localStorage.getItem('cp_pass');
if (savedUser && savedPass) {
  // Tentative de connexion automatique — le backend valide les credentials
  const overlay = document.getElementById('login-overlay');
  if (overlay) overlay.style.display = 'none';
  loadData().catch(() => {
    // Credentials stockés invalides → afficher le login
    localStorage.removeItem('cp_user');
    localStorage.removeItem('cp_pass');
    if (overlay) overlay.style.display = 'flex';
  });
} else {
  // Aucun credential stocké
}

// ── EXPORT ──

window.ChezPapi = {
  SheetsAPI, showPanel, toggleSidebar, showNotification, loadData, openEventModal, closeEventModal, deleteCurrentEvent, showKpiModal,
  loadVoicemails, openVoicemailModal, closeVoicemailModal, loadVoicemailAudio, markVoicemailRead, trashVoicemail, openVoicemailDemand,
  openVoicemailLinkModal, closeVoicemailLinkModal, renderVoicemailLinkCandidates, confirmVoicemailLink,
  renderHistorique, setHistoriqueFilter, applyHistoriqueDateRange, exportHistoriqueCSV,
  switchHistTab,
  renderAgenda, agendaPrevMonth, agendaNextMonth, agendaGoToday,
  toggleAgendaPicker, agendaPickerPrevYear, agendaPickerNextYear, selectAgendaMonth,
  addTodo, toggleTodo, deleteTodo, toggleFormMode, checkDateConflict,
  logout,
  async testConnection() {
    console.log('Test connexion →', CONFIG.SHEETS_URL);
    try {
      const user = localStorage.getItem('cp_user') || '';
      const pass = localStorage.getItem('cp_pass') || '';
      const res = await fetch(CONFIG.SHEETS_URL, {
        method: 'POST',
        redirect: 'follow',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: 'list', auth: { user, pass } })
      });
      const text = await res.text();
      console.log('Status :', res.status);
      console.log('Réponse (200 premiers chars) :', text.slice(0, 200));
      try { console.log('JSON parsé :', JSON.parse(text)); } catch { console.warn('Pas du JSON valide'); }
    } catch (e) { console.error('Erreur réseau :', e); }
  },
};
console.log('Chez Papi PWA initialized \u2713');
