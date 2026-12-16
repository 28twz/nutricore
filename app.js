'use strict';

// Version de l'application, alignée avec les ?v= de index.html et le cache
// du service worker. Affichée dans Paramètres pour savoir quelle version
// l'appli installée fait réellement tourner.
const APP_VERSION = '20261216-9';

const formData = {
  activityLevel: null,
  goal: null
};

// Plancher de sécurité : l'objectif calorique ne descend jamais sous ce seuil.
const MIN_TARGET_CALORIES = 1200;

// Clé de sauvegarde locale du dernier bilan (réponses + résultat).
const STORAGE_KEY = 'nutricore:lastResult:v1';

// Clé de l'historique complet des bilans (suivi).
const HISTORY_KEY = 'nutricore:history:v1';

// Profil local optionnel (prénom, photo, mensurations) : rien ne quitte l'appareil.
const PROFILE_KEY = 'nutricore:profile:v1';

// Nombre maximal de bilans conservés (évite de saturer le stockage local).
const HISTORY_MAX_ENTRIES = 200;

// Fenêtre anti-doublon : un bilan identique régénéré dans ce délai n'est pas ré-ajouté.
const DEDUPE_WINDOW_MS = 30000;

const ACTIVITY_LABELS = {
  sedentary: 'Sédentaire',
  lightly_active: 'Légèrement actif',
  moderately_active: 'Modérément actif',
  very_active: 'Très actif'
};

const GOAL_LABELS = {
  cut_extreme: 'Sèche excessive',
  cut: 'Sèche',
  maintain: 'Maintien',
  bulk: 'Prise de masse',
  bulk_extreme: 'Prise de masse excessive'
};

const el = (id) => document.getElementById(id);

const errorModal = el('error-modal');
const errorMessage = el('error-message');
const errorCloseBtn = el('error-close');
const progressHeader = el('progress-header');
const progressBar = el('progress-bar');
const progressBarWrap = el('progress-bar-wrap');
const percentLabel = el('percent-label');
const stepLabel = el('step-label');
const form = el('onboarding-form');
const savedActions = el('saved-actions');
const savedNote = el('saved-note');
const copyBtn = el('btn-copy');
const copyFeedback = el('copy-feedback');
const confirmModal = el('confirm-modal');
const confirmTitle = el('confirm-title');
const confirmMessage = el('confirm-message');
const confirmOkBtn = el('confirm-ok');
const confirmCancelBtn = el('confirm-cancel');
const historyFeedback = el('history-feedback');

// --- Paramètres de confort visuel (thème, accent, logo, langue, texte, animations) ---
// Clé dédiée : ne touche ni au profil, ni aux bilans, ni au suivi.
const SETTINGS_KEY = 'nutricore:settings:v1';
const SETTINGS_DEFAULTS = {
  theme: 'soft', accent: 'yellow', accentCustom: '#f5c518', logo: 'bolt',
  lang: 'fr', textSize: 'normal', motion: 'full'
};
const SETTINGS_CHOICES = {
  theme: ['soft', 'contrast', 'light'],
  accent: ['yellow', 'orange', 'green', 'blue', 'pink', 'custom'],
  logo: ['bolt', 'nc', 'dumbbell'],
  lang: ['fr', 'en'],
  textSize: ['normal', 'large'],
  motion: ['full', 'reduced']
};
const THEME_COLORS = { soft: '#1a1c1e', contrast: '#000000', light: '#f4f1e8' };
const LOGO_SVG = {
  bolt: '<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false"><path d="M55 4 L20 58 L43 58 L36 96 L80 38 L55 38 Z"/></svg>',
  nc: '<span class="brand-nc" aria-hidden="true">NC</span>',
  dumbbell: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M2.5 9v6h2.6V9Zm3.4-2.5v11h2.6v-11Zm9.6 0v11h2.6v-11Zm3.4 2.5v6h2.6V9ZM8.5 10.6h7v2.8h-7Z"/></svg>'
};

// Traduction anglaise de l'interface principale (textes statiques exacts).
// Les fiches Conseils et les descriptions des boutiques restent en français.
const I18N_EN = {
  'Accueil': 'Home', 'Suivi': 'Tracking', 'Conseils': 'Tips', 'Boutiques': 'Shops', 'Profil': 'Profile',
  'Bienvenue chez': 'Welcome to',
  'Calculez précisément vos besoins caloriques, votre métabolisme de base (BMR) et votre répartition en macronutriments en moins de 2 minutes.':
    'Calculate your daily calorie needs, basal metabolic rate (BMR) and macronutrient split in under 2 minutes.',
  'Commencer mon bilan': 'Start my assessment', 'Revoir mon dernier bilan': 'View my latest assessment',
  'Mon suivi': 'My tracking', 'Effacer mes données sauvegardées': 'Delete my saved data',
  "Installer l'application": 'Install the app',
  '1. Vos Mensurations': '1. Your measurements', 'Sexe': 'Sex',
  'Sélectionnez votre sexe': 'Select your sex', 'Homme': 'Male', 'Femme': 'Female',
  'Âge (ans)': 'Age (years)', 'Taille (cm)': 'Height (cm)', 'Poids (kg)': 'Weight (kg)',
  'Continuer': 'Continue', 'Retour': 'Back',
  '2. Activité Physique': '2. Physical activity', 'Sédentaire': 'Sedentary',
  'Bureau / Peu ou pas de sport': 'Desk job / little or no sport',
  'Légèrement actif': 'Lightly active', '1 à 3 séances / sem': '1 to 3 sessions / week',
  'Modérément actif': 'Moderately active', '3 à 5 séances / sem': '3 to 5 sessions / week',
  'Très actif': 'Very active', '5 à 6 séances / sem': '5 to 6 sessions / week',
  '3. Votre Objectif': '3. Your goal',
  'Sèche / Perte de gras excessive': 'Extreme cut / fat loss', '(Déconseillé)': '(Not recommended)',
  'Sèche / Perte de gras': 'Cut / fat loss', 'Sèche excessive': 'Extreme cut',
  'Maintien du poids': 'Maintain weight', 'Prise de masse': 'Muscle gain',
  'Prise de masse excessive': 'Extreme muscle gain', 'Générer mon bilan': 'Generate my assessment',
  'Calcul de votre profil énergétique en cours...': 'Calculating your energy profile...',
  'Votre Bilan Nutritionnel': 'Your nutrition assessment',
  'Objectif Calorique Journalier': 'Daily calorie target',
  "C'est le nombre total de calories que vous devez consommer par jour pour atteindre votre objectif.":
    'This is the total number of calories to eat each day to reach your goal.',
  'Métabolisme de base (BMR)': 'Basal metabolic rate (BMR)',
  'Ce que votre corps brûle au repos total, sans rien faire de la journée.':
    'What your body burns at complete rest, doing nothing all day.',
  'Dépense Totale (TDEE)': 'Total expenditure (TDEE)',
  'Ce que vous brûlez au total par jour en comptant vos activités et votre sport.':
    'What you burn in total each day, including activity and sport.',
  'Indice de masse corporelle (IMC) · PDC': 'Body mass index (BMI) · BW',
  "L'IMC est un simple indicateur de référence calculé depuis votre taille et votre poids : il ne tient pas compte de la masse musculaire.":
    'BMI is a simple reference indicator from your height and weight: it does not account for muscle mass.',
  'Répartition des Nutriments': 'Nutrient breakdown',
  'Voici les quantités exactes à consommer par jour, avec la part de chaque nutriment dans vos calories. Vous pouvez librement les répartir sur 2, 3 ou 4 repas selon votre choix.':
    'Here are the exact amounts to eat each day, with each nutrient share of your calories. Split them over 2, 3 or 4 meals as you like.',
  'Protéines': 'Protein', 'Lipides': 'Fat', 'Glucides': 'Carbs',
  'Copier mon bilan': 'Copy my assessment', 'Partager mon bilan': 'Share my assessment',
  'Recalculer': 'Recalculate', 'Avis global': 'Overall feedback',
  'Évolution du poids': 'Weight trend', 'Date': 'Date', 'Poids': 'Weight', 'Objectif': 'Goal',
  'Calories cibles': 'Target calories', 'Macros (P / L / G)': 'Macros (P / F / C)',
  'IMC · PDC': 'BMI · BW', 'Actions': 'Actions', 'Exporter en CSV': 'Export as CSV',
  "Retour à l'accueil": 'Back to home', 'Tout effacer': 'Delete all',
  'Conseils nutrition': 'Nutrition tips',
  'Questions fréquentes': 'Frequently asked questions', 'Contact': 'Contact',
  'Écrire au support': 'Write to support',
  'Toutes': 'All', 'Vêtements': 'Clothing', 'Chaussures': 'Shoes', 'Nutrition': 'Nutrition',
  'Compléments': 'Supplements', 'Accessoires': 'Accessories', 'Équipement': 'Equipment',
  'Parcourir tout': 'Browse all',
  'Mon profil': 'My profile',
  'Renseignez vos infos si vous le souhaitez : elles restent sur cet appareil, sans compte ni envoi, et pré-rempliront votre bilan.':
    'Fill in your details if you wish: they stay on this device, with no account and nothing sent, and will pre-fill your assessment.',
  'Choisir une photo': 'Choose a photo', 'Retirer la photo': 'Remove photo',
  'Photo redimensionnée et gardée uniquement sur cet appareil.': 'Photo resized and kept only on this device.',
  'Prénom (optionnel)': 'First name (optional)', 'Non renseigné': 'Not set', 'Non renseignée': 'Not set',
  'Activité physique': 'Physical activity', 'Enregistrer mon profil': 'Save my profile',
  'Dernier bilan': 'Latest assessment', 'Exporter mon suivi en CSV': 'Export my tracking as CSV',
  'Effacer mes données': 'Delete my data',
  'Paramètres': 'Settings',
  'Confort visuel et langue, gardés uniquement sur cet appareil.': 'Visual comfort and language, kept only on this device.',
  'Thème': 'Theme', 'Sombre adouci': 'Soft dark', 'Sombre contrasté': 'High-contrast dark', 'Clair': 'Light',
  "Couleur d'accent": 'Accent colour', 'Jaune': 'Yellow', 'Orange': 'Orange', 'Vert': 'Green',
  'Bleu': 'Blue', 'Rose': 'Pink', 'Personnalisée': 'Custom', 'Palette libre': 'Free palette',
  "La couleur choisie colore le fond derrière la carte. Si elle rend le texte illisible, NutriCore ajuste automatiquement la variante utilisée pour les textes et boutons.":
    'Your chosen colour tints the background behind the card. If it would make text unreadable, NutriCore automatically adjusts the variant used for text and buttons.', "Logo dans l'application": 'Logo in the app',
  'Éclair': 'Lightning bolt', 'Monogramme NC': 'NC monogram', 'Haltère': 'Dumbbell',
  'Langue': 'Language', 'Français': 'Français',
  "L'anglais couvre l'interface principale ; les fiches Conseils et les descriptions des boutiques restent en français pour le moment.":
    'English covers the main interface; Tips articles and shop descriptions remain in French for now.',
  'Taille du texte': 'Text size', 'Normale': 'Normal', 'Grande': 'Large',
  'Animations': 'Animations', 'Activées': 'On', 'Réduites': 'Reduced',
  "Liaison avec l'appli Santé d'Apple : non disponible dans cette version web de NutriCore. Espace amis et partage de données : pas encore disponibles, ils demanderaient des comptes et un serveur.":
    'Apple Health link: not available in this web version of NutriCore. Friends area and data sharing: not yet available, they would need accounts and a server.',
  'Réinitialiser les paramètres': 'Reset settings',
  'Version de l\'application': 'App version',
  'Vérifier les mises à jour': 'Check for updates',
  'Champ requis ou invalide': 'Required or invalid field', 'Compris': 'Got it',
  'Confirmer': 'Confirm', 'Annuler': 'Cancel', 'Supprimer': 'Delete'
};
const I18N_EN_ATTRS = {
  'Ouvrir mon profil': 'Open my profile',
  'Rechercher une boutique': 'Search for a shop',
  'Votre prénom': 'Your first name',
  'Navigation principale': 'Main navigation',
  "Choisir une couleur d'accent personnalisée": 'Choose a custom accent colour'
};

let currentSettings = { ...SETTINGS_DEFAULTS };
let i18nOriginals = null; // [{node, fr}] pour restaurer le français

function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...SETTINGS_DEFAULTS };
    const parsed = JSON.parse(raw);
    const clean = { ...SETTINGS_DEFAULTS };
    Object.keys(SETTINGS_CHOICES).forEach((key) => {
      if (SETTINGS_CHOICES[key].includes(parsed[key])) clean[key] = parsed[key];
    });
    if (typeof parsed.accentCustom === 'string' && /^#[0-9a-f]{6}$/i.test(parsed.accentCustom)) {
      clean.accentCustom = parsed.accentCustom.toLowerCase();
    }
    return clean;
  } catch (e) {
    return { ...SETTINGS_DEFAULTS };
  }
}

function saveSettings() {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(currentSettings));
  } catch (e) { /* stockage plein ou bloqué : les réglages restent appliqués pour la session */ }
}

function collectI18nOriginals() {
  if (i18nOriginals) return;
  i18nOriginals = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let node = walker.nextNode();
  while (node) {
    const fr = node.nodeValue.trim();
    if (fr && I18N_EN[fr]) i18nOriginals.push({ node, fr, raw: node.nodeValue });
    node = walker.nextNode();
  }
  document.querySelectorAll('[placeholder], [aria-label]').forEach((elm) => {
    ['placeholder', 'aria-label'].forEach((attr) => {
      const fr = elm.getAttribute(attr);
      if (fr && I18N_EN_ATTRS[fr]) i18nOriginals.push({ elm, attr, fr });
    });
  });
}

function applyLanguage(lang) {
  collectI18nOriginals();
  i18nOriginals.forEach((item) => {
    if (item.node) {
      item.node.nodeValue = lang === 'en' ? item.raw.replace(item.fr, I18N_EN[item.fr]) : item.raw;
    } else {
      item.elm.setAttribute(item.attr, lang === 'en' ? I18N_EN_ATTRS[item.fr] : item.fr);
    }
  });
  document.documentElement.lang = lang;
  if (typeof refreshHomePersonalization === 'function') refreshHomePersonalization();
}


// --- Couleur d'accent : presets, palette libre et contraste automatique ---
const ACCENT_PRESETS = {
  yellow: '#f5c518', orange: '#e07a3f', green: '#7fb069', blue: '#5da9e9', pink: '#e87ea1'
};
const THEME_CARD_BG = { soft: '#24272a', contrast: '#101010', light: '#fffdf7' };

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}
function rgbToHex(r, g, b) {
  const part = (v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0');
  return `#${part(r)}${part(g)}${part(b)}`;
}
function relativeLuminance({ r, g, b }) {
  const channel = (v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}
function contrastRatio(hexA, hexB) {
  const la = relativeLuminance(hexToRgb(hexA));
  const lb = relativeLuminance(hexToRgb(hexB));
  const [hi, lo] = la >= lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}
// Mélange vers le blanc (amount > 0) ou le noir (amount < 0), teinte conservée.
function shiftLightness(hex, amount) {
  const { r, g, b } = hexToRgb(hex);
  const target = amount >= 0 ? 255 : 0;
  const t = Math.abs(amount);
  return rgbToHex(r + (target - r) * t, g + (target - g) * t, b + (target - b) * t);
}
// Variante lisible pour textes/boutons : éclaircie sur thèmes sombres,
// assombrie sur thème clair, jusqu'à un contraste d'au moins 4,5:1
// avec le fond de carte. La couleur choisie reste telle quelle pour
// le fond décoratif derrière la carte.
function readableAccent(hex, theme) {
  const cardBg = THEME_CARD_BG[theme] || THEME_CARD_BG.soft;
  const direction = theme === 'light' ? -1 : 1;
  let candidate = hex;
  for (let step = 0; step <= 20 && contrastRatio(candidate, cardBg) < 4.5; step += 1) {
    candidate = shiftLightness(hex, direction * step * 0.05);
  }
  return candidate;
}

function applyAccent() {
  const root = document.documentElement;
  const chosen = currentSettings.accent === 'custom'
    ? currentSettings.accentCustom
    : (ACCENT_PRESETS[currentSettings.accent] || ACCENT_PRESETS.yellow);
  const { r, g, b } = hexToRgb(chosen);
  const textVariant = readableAccent(chosen, currentSettings.theme);
  root.style.setProperty('--primary-yellow', chosen);
  root.style.setProperty('--accent-rgb', `${r} ${g} ${b}`);
  root.style.setProperty('--accent-text', textVariant);
  // Texte posé sur un fond accent (boutons, pastilles) : noir ou blanc,
  // celui qui contraste le mieux avec la variante lisible.
  root.style.setProperty('--on-accent',
    contrastRatio(textVariant, '#000000') >= contrastRatio(textVariant, '#ffffff') ? '#141414' : '#ffffff');
  const input = el('settings-accent-color');
  if (input && input.value.toLowerCase() !== currentSettings.accentCustom) {
    input.value = currentSettings.accentCustom;
  }
  const valueLabel = el('settings-accent-value');
  if (valueLabel) valueLabel.textContent = currentSettings.accentCustom.toUpperCase();
  const customDot = el('swatch-custom-dot');
  if (customDot) customDot.style.background = currentSettings.accentCustom;
}

function applySettings() {
  const root = document.documentElement;
  root.dataset.theme = currentSettings.theme;
  root.dataset.accent = currentSettings.accent;
  root.dataset.logo = currentSettings.logo;
  root.dataset.textSize = currentSettings.textSize;
  root.dataset.motion = currentSettings.motion;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', THEME_COLORS[currentSettings.theme]);
  applyAccent();
  const brand = el('brand-logo');
  if (brand) brand.innerHTML = LOGO_SVG[currentSettings.logo];
  document.querySelectorAll('[data-setting]').forEach((btn) => {
    const active = currentSettings[btn.dataset.setting] === btn.dataset.value;
    btn.setAttribute('aria-checked', String(active));
  });
  applyLanguage(currentSettings.lang);
}

function updateSetting(key, value) {
  if (!SETTINGS_CHOICES[key] || !SETTINGS_CHOICES[key].includes(value)) return;
  currentSettings = { ...currentSettings, [key]: value };
  saveSettings();
  applySettings();
}

function resetSettings() {
  currentSettings = { ...SETTINGS_DEFAULTS };
  saveSettings();
  applySettings();
  const feedback = el('settings-feedback');
  if (feedback) {
    feedback.textContent = currentSettings.lang === 'en' ? 'Settings reset.' : 'Paramètres réinitialisés.';
    setTimeout(() => { feedback.textContent = ''; }, 2600);
  }
}

currentSettings = loadSettings();
applySettings();


let lastFocusedElement = null;
let currentResult = null; // dernier bilan affiché, pour la copie / le partage
let copyResetTimer = null;
let confirmCallback = null; // action à exécuter si l'utilisateur confirme
let historyFeedbackTimer = null;

// Partage natif réservé aux appareils tactiles (mobile) ; sinon copie presse-papiers.
const canShare = typeof navigator !== 'undefined'
  && typeof navigator.share === 'function'
  && window.matchMedia('(pointer: coarse)').matches;

if (canShare) {
  copyBtn.textContent = currentSettings.lang === 'en' ? 'Share my assessment' : 'Partager mon bilan';
}

// --- PWA : installation gratuite et fonctionnement hors ligne ---

// Choix de ne plus voir l'encadré d'installation, mémorisé sur l'appareil.
const INSTALL_HINT_KEY = 'nutricore:installHintDismissed:v1';

// Événement d'installation différé (Android / Chrome), quand disponible.
let deferredInstallPrompt = null;

function isStandaloneApp() {
  return window.matchMedia('(display-mode: standalone)').matches
    || window.navigator.standalone === true; // iOS Safari
}

function isIosDevice() {
  return /iphone|ipad|ipod/i.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

function isAndroidDevice() {
  return /android/i.test(navigator.userAgent);
}

function installHintDismissed() {
  try {
    return localStorage.getItem(INSTALL_HINT_KEY) === '1';
  } catch (e) {
    return false;
  }
}

// Encadré discret sur l'accueil : instructions iPhone, bouton Android quand
// le navigateur propose l'installation. Masqué si déjà installée ou refermé.
function refreshInstallHint() {
  const hint = el('install-hint');
  const text = el('install-hint-text');
  const installBtn = el('btn-install');
  if (!hint) return;

  if (isStandaloneApp() || installHintDismissed()) {
    hint.hidden = true;
    return;
  }

  if (isIosDevice()) {
    text.textContent = 'Ajoutez NutriCore à votre écran d\'accueil : touchez Partager, puis « Sur l\'écran d\'accueil ». L\'application fonctionnera ensuite hors ligne, gratuitement.';
    installBtn.hidden = true;
    hint.hidden = false;
  } else if (deferredInstallPrompt) {
    text.textContent = 'Installez NutriCore sur votre appareil pour l\'ouvrir comme une application, même hors ligne. C\'est gratuit.';
    installBtn.hidden = false;
    hint.hidden = false;
  } else if (isAndroidDevice()) {
    text.textContent = 'Ajoutez NutriCore à votre écran d\'accueil depuis le menu ⋮ de votre navigateur (« Installer l\'application » ou « Ajouter à l\'écran d\'accueil »). Elle fonctionnera ensuite hors ligne, gratuitement.';
    installBtn.hidden = true;
    hint.hidden = false;
  } else {
    hint.hidden = true;
  }
}

async function installApp() {
  if (!deferredInstallPrompt) return;
  const promptEvent = deferredInstallPrompt;
  deferredInstallPrompt = null;
  try {
    await promptEvent.prompt();
    await promptEvent.userChoice;
  } catch (e) {
    // Installation refusée ou indisponible : on masque simplement l'encadré.
  }
  refreshInstallHint();
}

function dismissInstallHint() {
  try {
    localStorage.setItem(INSTALL_HINT_KEY, '1');
  } catch (e) {
    // Stockage indisponible : l'encadré réapparaîtra à la prochaine visite.
  }
  el('install-hint').hidden = true;
}

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  deferredInstallPrompt = event;
  refreshInstallHint();
});

window.addEventListener('appinstalled', () => {
  deferredInstallPrompt = null;
  el('install-hint').hidden = true;
});

// Service worker : chemin relatif (sous-chemin GitHub Pages), uniquement en
// contexte sécurisé (https ou localhost), échec silencieux sinon.
//
// Mise à jour automatique renforcée (l'appli installée iOS restait bloquée
// sur l'ancien cache malgré fermetures/réouvertures) :
// - updateViaCache: 'none' : le script du service worker n'est jamais servi
//   depuis le cache HTTP, la vérification voit toujours la vraie version.
// - Vérification à l'ouverture, au retour au premier plan (visibilitychange,
//   pageshow, focus) et toutes les 30 minutes : iOS en mode standalone
//   restaure souvent la page sans vrai rechargement, donc sans nouveau
//   contrôle si on ne vérifie qu'au chargement initial.
// - Quand un nouveau service worker prend le contrôle, rechargement unique.
//   Garde anti-boucle par fenêtre de temps (sessionStorage) : elle bloque
//   un rechargement en boucle, mais n'empêche pas la mise à jour suivante
//   quelques minutes plus tard. Jamais à la première installation.
// - Rechargement différé pendant le formulaire en 3 étapes, pour ne pas
//   perdre une saisie en cours : il s'applique au retour sur un écran sûr.
let swRegistration = null;
let swReloadPending = false;

function swIsMidForm() {
  return ['step-1', 'step-2', 'step-3', 'step-loading'].some((id) => {
    const step = el(id);
    return step && step.classList.contains('active');
  });
}

function swReloadForUpdate() {
  if (swIsMidForm()) { swReloadPending = true; return; }
  try {
    const last = Number(sessionStorage.getItem('nutricore:swReloadAt') || 0);
    if (Date.now() - last < 15000) return; // anti-boucle, pas anti-mise-à-jour
    sessionStorage.setItem('nutricore:swReloadAt', String(Date.now()));
  } catch (e) { /* sessionStorage bloqué : on recharge quand même une fois */ }
  window.location.reload();
}

// Appelé quand on arrive sur un écran sûr : applique un rechargement différé.
function swApplyPendingReload() {
  if (swReloadPending && !swIsMidForm()) {
    swReloadPending = false;
    swReloadForUpdate();
  }
}

function checkForSwUpdate() {
  if (swRegistration) swRegistration.update().catch(() => {});
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  const isLocalhost = ['localhost', '127.0.0.1', '::1'].includes(window.location.hostname);
  if (window.location.protocol !== 'https:' && !isLocalhost) return;
  const hadController = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) return; // première installation : pas de rechargement
    swReloadForUpdate();
  });
  navigator.serviceWorker.register('service-worker.js', { updateViaCache: 'none' })
    .then((registration) => {
      swRegistration = registration;
      checkForSwUpdate();
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') checkForSwUpdate();
      });
      window.addEventListener('pageshow', checkForSwUpdate);
      window.addEventListener('focus', checkForSwUpdate);
      setInterval(checkForSwUpdate, 30 * 60 * 1000);
    })
    .catch(() => {
      // Hors ligne indisponible : le site continue de fonctionner normalement.
    });
}

// Bouton « Vérifier les mises à jour » dans Paramètres : force un contrôle
// immédiat. Si une nouvelle version existe, le nouveau service worker
// s'installe, prend le contrôle et la page se recharge via controllerchange.
function manualCheckForUpdate() {
  const feedback = el('settings-feedback');
  const en = currentSettings.lang === 'en';
  if (!swRegistration) {
    if (feedback) feedback.textContent = en
      ? 'Updates are not available in this context.'
      : 'Mises à jour non disponibles dans ce contexte.';
    return;
  }
  if (feedback) feedback.textContent = en ? 'Checking for updates…' : 'Recherche de mise à jour…';
  swRegistration.update()
    .then((registration) => {
      if (registration.installing || registration.waiting) {
        if (feedback) feedback.textContent = en
          ? 'Update found, reloading…'
          : 'Mise à jour trouvée, rechargement…';
        // controllerchange déclenchera le rechargement ; filet de sécurité
        // si le nouveau SW était déjà en attente sans changement de contrôle.
        setTimeout(() => window.location.reload(), 3000);
      } else if (feedback) {
        feedback.textContent = en
          ? `You are on the latest version (${APP_VERSION}).`
          : `Vous êtes sur la dernière version (${APP_VERSION}).`;
      }
    })
    .catch(() => {
      if (feedback) feedback.textContent = en
        ? 'Could not check for updates (offline?).'
        : 'Vérification impossible (hors ligne ?).';
    });
}

function showError(msg) {
  errorMessage.textContent = msg;
  lastFocusedElement = document.activeElement;
  errorModal.hidden = false;
  errorCloseBtn.focus();
}

function closeModal() {
  errorModal.hidden = true;
  if (lastFocusedElement && typeof lastFocusedElement.focus === 'function') {
    lastFocusedElement.focus();
  }
}

function startWizard() {
  // Les infos du profil pré-remplissent le bilan au moment de le démarrer.
  applyProfileToForm();
  progressHeader.hidden = false;
  goToStep(1, 'next');
}

// Barre de navigation « glass » : visible sur les écrans principaux,
// masquée pendant le formulaire en 3 étapes et le chargement.
const GLASS_TAB_BY_STEP = {
  home: 'home',
  dashboard: 'home',
  history: 'history',
  tips: 'tips',
  shops: 'shops',
  profile: 'profile'
};

function updateGlassNav(stepNumber) {
  swApplyPendingReload();
  const nav = el('glass-nav');
  if (!nav) return;
  const activeTab = GLASS_TAB_BY_STEP[stepNumber] || null;
  nav.hidden = !activeTab;
  document.body.classList.toggle('has-glass-nav', Boolean(activeTab));
  nav.querySelectorAll('.glass-tab').forEach((tab) => {
    const isActive = tab.dataset.tab === activeTab;
    tab.classList.toggle('is-active', isActive);
    if (isActive) {
      tab.setAttribute('aria-current', 'page');
    } else {
      tab.removeAttribute('aria-current');
    }
  });
}

function goToStep(stepNumber, direction = 'next') {
  updateGlassNav(stepNumber);
  document.querySelectorAll('.step').forEach((step) => {
    step.classList.remove('active', 'slide-in-right', 'slide-in-left');
  });

  if (typeof stepNumber === 'number') {
    const percent = Math.round((stepNumber / 3) * 100);
    progressBar.style.width = `${percent}%`;
    progressBarWrap.setAttribute('aria-valuenow', String(percent));
    percentLabel.textContent = `${percent}%`;
    stepLabel.textContent = `Étape ${stepNumber} sur 3`;
  }

  // La carte s'élargit pour le bilan (deux colonnes) et le tableau de suivi, plus lisibles sur desktop.
  document.querySelector('.app-card').classList.toggle('app-card-wide', stepNumber === 'history' || stepNumber === 'dashboard');

  const targetEl = el(`step-${stepNumber}`);
  if (targetEl) {
    targetEl.classList.add('active');
    targetEl.classList.add(direction === 'prev' ? 'slide-in-left' : 'slide-in-right');
  }
}

function validateAndGoTo(nextStep, direction) {
  if (nextStep === 2) {
    const gender = el('gender').value;
    const age = parseFloat(el('age').value);
    const height = parseFloat(el('height').value);
    const weight = parseFloat(el('weight').value);

    if (!gender) {
      showError('Veuillez sélectionner votre sexe.');
      return;
    }
    if (Number.isNaN(age) || age < 1 || age > 120) {
      showError('Veuillez saisir un âge valide (entre 1 et 120 ans).');
      return;
    }
    if (Number.isNaN(height) || height < 50 || height > 280) {
      showError('Veuillez saisir une taille valide en cm (entre 50 cm et 280 cm).');
      return;
    }
    if (Number.isNaN(weight) || weight < 20 || weight > 600) {
      showError('Veuillez saisir un poids valide en kg (entre 20 kg et 600 kg).');
      return;
    }
  }

  if (nextStep === 3 && !formData.activityLevel) {
    showError("Veuillez sélectionner votre niveau d'activité physique.");
    return;
  }

  goToStep(nextStep, direction);
}

function selectOption(button, groupSelector) {
  button.closest(groupSelector)
    .querySelectorAll('.option-card')
    .forEach((card) => {
      card.classList.remove('selected');
      card.setAttribute('aria-pressed', 'false');
    });
  button.classList.add('selected');
  button.setAttribute('aria-pressed', 'true');
}

// --- Calculs ---

function imcCategory(imc) {
  if (imc < 18.5) return 'insuffisance pondérale';
  if (imc < 25) return 'corpulence normale';
  if (imc < 30) return 'surpoids';
  return 'obésité';
}

// Notion musculation « PDC + X » : écart entre le poids (kg) et la taille
// en cm moins 100. Ex. 1m80 et 88 kg → +8 (« PDC+8 »), 80 kg → 0 (« PDC »),
// 75 kg → −5 (« PDC−5 »). Calculée à la volée depuis les réponses, donc
// valable aussi pour les anciens bilans de l'historique, sans migration.
function pdcValue(inputs) {
  if (!inputs) return null;
  const weightKg = Number(inputs.weightKg);
  const heightCm = Number(inputs.heightCm);
  if (Number.isNaN(weightKg) || Number.isNaN(heightCm)) return null;
  return Math.round((weightKg - (heightCm - 100)) * 10) / 10;
}

// Format : « PDC+8 », « PDC−5 » (vrai signe moins), « PDC » si zéro.
// Une décimale seulement si nécessaire (ex. « PDC+7,5 »).
function formatPdcValue(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '';
  const rounded = Math.round(Number(value) * 10) / 10;
  if (rounded === 0) return 'PDC';
  const amount = Math.abs(rounded).toLocaleString('fr-FR', { maximumFractionDigits: 1 });
  return rounded > 0 ? `PDC+${amount}` : `PDC\u2212${amount}`;
}

function formatPdc(inputs) {
  return formatPdcValue(pdcValue(inputs));
}

// Micro-explication affichée sous l'IMC dans le dashboard.
function pdcExplanation(inputs) {
  const value = pdcValue(inputs);
  if (value === null) return '';
  const label = formatPdcValue(value);
  if (value === 0) {
    return `${label} : votre poids correspond exactement à votre taille en cm moins 100.`;
  }
  const amount = Math.abs(value).toLocaleString('fr-FR', { maximumFractionDigits: 1 });
  const position = value > 0 ? 'au-dessus de' : 'en dessous de';
  return `${label} : ${amount} kg ${position} votre taille en cm moins 100.`;
}

function computeResult(inputs) {
  const { gender, age, heightCm, weightKg, activityLevel, goal } = inputs;

  // 1. BMR (Mifflin-St Jeor)
  let bmr = (10 * weightKg) + (6.25 * heightCm) - (5 * age);
  bmr += (gender === 'male') ? 5 : -161;

  // 2. TDEE
  const activityMultipliers = {
    sedentary: 1.2,
    lightly_active: 1.375,
    moderately_active: 1.55,
    very_active: 1.725
  };
  const tdee = bmr * (activityMultipliers[activityLevel] || 1.2);

  // 3. Objectif
  const goalAdjustments = {
    cut_extreme: { delta: -800, text: 'votre sèche / perte de gras excessive' },
    cut: { delta: -500, text: 'votre sèche / perte de gras' },
    maintain: { delta: 0, text: 'votre maintien du poids' },
    bulk: { delta: 300, text: 'votre prise de masse' },
    bulk_extreme: { delta: 600, text: 'votre prise de masse excessive' }
  };
  const adjustment = goalAdjustments[goal] || { delta: 0, text: 'votre objectif' };
  let targetCalories = tdee + adjustment.delta;

  // 4. Plancher de sécurité
  const floorApplied = targetCalories < MIN_TARGET_CALORIES;
  if (floorApplied) {
    targetCalories = MIN_TARGET_CALORIES;
  }

  // 5. Macronutriments (glucides jamais négatifs)
  const proteinGrams = Math.round(weightKg * 2);
  const fatGrams = Math.round(weightKg * 1);
  const carbCalories = targetCalories - ((proteinGrams * 4) + (fatGrams * 9));
  const carbGrams = Math.max(0, Math.round(carbCalories / 4));

  // 6. IMC
  const heightM = heightCm / 100;
  const imc = weightKg / (heightM * heightM);

  return {
    targetCalories: Math.round(targetCalories),
    bmr: Math.round(bmr),
    tdee: Math.round(tdee),
    proteinGrams,
    fatGrams,
    carbGrams,
    imc: Math.round(imc * 10) / 10,
    imcCategory: imcCategory(imc),
    pdc: pdcValue(inputs),
    goalText: adjustment.text,
    floorApplied
  };
}

// Parts caloriques des macros, en % du total des calories des macros affichées
// (pour que les trois pourcentages totalisent 100 %).
function macroPercents(result) {
  const protKcal = result.proteinGrams * 4;
  const fatKcal = result.fatGrams * 9;
  const carbKcal = result.carbGrams * 4;
  const total = protKcal + fatKcal + carbKcal;
  if (total <= 0) return { prot: 0, fat: 0, carbs: 0 };
  const prot = Math.round((protKcal / total) * 100);
  const fat = Math.round((fatKcal / total) * 100);
  return { prot, fat, carbs: Math.max(0, 100 - prot - fat) };
}

function renderDashboard(result, inputs) {
  // PDC recalculé depuis les réponses si l'ancien bilan sauvegardé ne l'a pas.
  const pdc = inputs ? pdcValue(inputs) : result.pdc;
  currentResult = { ...result, pdc };
  const pct = macroPercents(result);

  el('res-target-cal').textContent = `${result.targetCalories} kcal`;
  let subtext = `C'est le nombre total de calories que vous devez consommer par jour pour atteindre ${result.goalText}.`;
  if (result.floorApplied) {
    subtext += ` Par sécurité, cet objectif a été relevé au minimum de ${MIN_TARGET_CALORIES} kcal par jour : descendre en dessous serait dangereux pour votre santé.`;
  }
  el('res-target-subtext').textContent = subtext;
  el('res-bmr').textContent = `${result.bmr} kcal`;
  el('res-tdee').textContent = `${result.tdee} kcal`;
  el('res-imc').textContent = result.imc.toLocaleString('fr-FR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1
  });
  el('res-imc-category').textContent = `· ${result.imcCategory}`;
  el('res-pdc').textContent = formatPdcValue(pdc);
  el('res-pdc-explain').textContent = inputs ? pdcExplanation(inputs) : '';

  el('res-prot').textContent = `${result.proteinGrams} g`;
  el('res-fat').textContent = `${result.fatGrams} g`;
  el('res-carbs').textContent = `${result.carbGrams} g`;
  el('pct-prot').textContent = `· ${pct.prot} % des calories`;
  el('pct-fat').textContent = `· ${pct.fat} % des calories`;
  el('pct-carbs').textContent = `· ${pct.carbs} % des calories`;

  // Animation des barres : repartir de 0 puis appliquer la largeur cible.
  const bars = [
    ['bar-prot', pct.prot],
    ['bar-fat', pct.fat],
    ['bar-carbs', pct.carbs]
  ];
  bars.forEach(([id]) => { el(id).style.width = '0%'; });
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      bars.forEach(([id, value]) => { el(id).style.width = `${value}%`; });
    });
  });
}

// --- Sauvegarde locale ---

function saveResult(inputs, result) {
  const savedAt = new Date().toISOString();
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ savedAt, inputs, result }));
  } catch (e) {
    // Stockage indisponible (navigation privée, quota...) : on continue sans sauvegarder.
  }
  addToHistory(inputs, result, savedAt);
  refreshSavedActions();
}

function loadSaved() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || !data.inputs || !data.result) return null;
    return data;
  } catch (e) {
    return null;
  }
}

function refreshSavedActions() {
  const saved = loadSaved();
  const history = loadHistory();
  if (!saved && history.length === 0) {
    savedActions.hidden = true;
    return;
  }
  if (history.length > 1) {
    savedNote.textContent = `Vous avez ${history.length} bilans enregistrés dans votre suivi, sur cet appareil.`;
  } else {
    const date = saved ? new Date(saved.savedAt) : null;
    const dateText = date && !Number.isNaN(date.getTime())
      ? ` du ${date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}`
      : '';
    savedNote.textContent = `Vous avez un bilan sauvegardé${dateText} sur cet appareil.`;
  }
  savedActions.hidden = false;
}

function prefillForm(inputs) {
  if (inputs.gender) el('gender').value = inputs.gender;
  if (inputs.age) el('age').value = inputs.age;
  if (inputs.heightCm) el('height').value = inputs.heightCm;
  if (inputs.weightKg) el('weight').value = inputs.weightKg;

  if (inputs.activityLevel) {
    formData.activityLevel = inputs.activityLevel;
    const btn = document.querySelector(`[data-activity="${inputs.activityLevel}"]`);
    if (btn) selectOption(btn, '.option-grid');
  }
  if (inputs.goal) {
    formData.goal = inputs.goal;
    const btn = document.querySelector(`[data-goal="${inputs.goal}"]`);
    if (btn) selectOption(btn, '.option-grid');
  }
}

function clearSavedData() {
  try {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(HISTORY_KEY);
    localStorage.removeItem(PROFILE_KEY);
  } catch (e) {
    // Rien à faire si le stockage est indisponible.
  }
  refreshSavedActions();
  refreshHomePersonalization();
  fillProfileForm(loadProfile());
}

// --- Historique des bilans (suivi) ---

function makeHistoryEntry(inputs, result, savedAt) {
  return {
    id: `${Date.parse(savedAt) || Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    savedAt,
    inputs,
    result: { ...result, macroPercents: macroPercents(result) }
  };
}

function loadHistory() {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const data = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    return data.filter((entry) => entry && entry.inputs && entry.result && entry.savedAt);
  } catch (e) {
    return [];
  }
}

function storeHistory(history) {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(-HISTORY_MAX_ENTRIES)));
  } catch (e) {
    // Stockage indisponible : le suivi reste en mémoire pour la session.
  }
}

// Migration douce : l'ancien bilan unique devient la première entrée du suivi.
function migrateLegacyResult() {
  if (loadHistory().length > 0) return;
  const saved = loadSaved();
  if (!saved) return;
  const savedAt = saved.savedAt && !Number.isNaN(Date.parse(saved.savedAt))
    ? saved.savedAt
    : new Date().toISOString();
  storeHistory([makeHistoryEntry(saved.inputs, saved.result, savedAt)]);
}

function sameInputs(a, b) {
  return a && b
    && a.gender === b.gender
    && Number(a.age) === Number(b.age)
    && Number(a.heightCm) === Number(b.heightCm)
    && Number(a.weightKg) === Number(b.weightKg)
    && a.activityLevel === b.activityLevel
    && a.goal === b.goal;
}

function addToHistory(inputs, result, savedAt) {
  const history = loadHistory();
  const last = history[history.length - 1];
  if (last && sameInputs(last.inputs, inputs)) {
    const gap = Date.parse(savedAt) - Date.parse(last.savedAt);
    if (gap >= 0 && gap < DEDUPE_WINDOW_MS) {
      return; // doublon exact régénéré à quelques secondes d'intervalle
    }
  }
  history.push(makeHistoryEntry(inputs, result, savedAt));
  storeHistory(history);
}

function formatKg(value) {
  return `${Number(value).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} kg`;
}

function formatSignedKg(delta) {
  const sign = delta > 0 ? '+' : '';
  return `${sign}${delta.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} kg`;
}

function formatEntryDate(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Date inconnue';
  return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })
    + ' · ' + date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

// Avis automatique, neutre et encourageant, pour un bilan donné.
// prev = bilan précédent (chronologiquement), ou null pour le premier.
function generateAvis(entry, prev) {
  const { inputs, result } = entry;
  const parts = [];

  if (prev) {
    const delta = Math.round((inputs.weightKg - prev.inputs.weightKg) * 10) / 10;
    if (delta === 0) {
      parts.push(`Poids stable depuis votre bilan précédent (${formatKg(inputs.weightKg)}).`);
    } else {
      const direction = delta > 0 ? 'en hausse' : 'en baisse';
      parts.push(`Poids ${direction} de ${formatSignedKg(delta)} depuis votre bilan précédent, à ${formatKg(inputs.weightKg)}.`);
      const goal = inputs.goal;
      if ((goal === 'cut' || goal === 'cut_extreme') && delta < 0) {
        parts.push('Cela va dans le sens de votre objectif de sèche, continuez à votre rythme.');
      } else if ((goal === 'bulk' || goal === 'bulk_extreme') && delta > 0) {
        parts.push('Cela va dans le sens de votre objectif de prise de masse, continuez à votre rythme.');
      } else if (goal === 'maintain' && Math.abs(delta) <= 1) {
        parts.push('Vous restez proche de votre poids de maintien, bel équilibre.');
      }
    }
  } else {
    parts.push(`Premier bilan enregistré à ${formatKg(inputs.weightKg)} : c'est votre point de départ, les prochains bilans permettront de suivre l'évolution.`);
  }

  // Cohérence objectif / IMC, formulée sans jugement.
  if ((inputs.goal === 'cut' || inputs.goal === 'cut_extreme') && result.imc < 18.5) {
    parts.push("Votre IMC est dans la zone d'insuffisance pondérale : un objectif de perte de poids mérite d'être envisagé avec prudence, idéalement avec un professionnel de santé.");
  } else if ((inputs.goal === 'bulk' || inputs.goal === 'bulk_extreme') && result.imc >= 30) {
    parts.push('Votre IMC est dans la zone d\'obésité : une prise de masse mérite d\'être envisagée avec prudence, idéalement avec un professionnel de santé.');
  } else if (inputs.goal === 'cut_extreme' || inputs.goal === 'bulk_extreme') {
    parts.push('Objectif ambitieux : pensez à écouter votre corps et à ajuster si la fatigue s\'installe.');
  }

  if (result.floorApplied) {
    parts.push(`Votre objectif calorique a été relevé au minimum de sécurité de ${MIN_TARGET_CALORIES} kcal.`);
  }

  parts.push(`Pensez à viser vos ${result.proteinGrams} g de protéines par jour pour soutenir vos muscles.`);
  return parts.join(' ');
}

// Avis global en tête du suivi, basé sur l'ensemble de l'historique.
function generateGlobalAvis(history) {
  if (history.length === 0) {
    return 'Aucun bilan pour le moment : générez votre premier bilan pour commencer votre suivi.';
  }
  const latest = history[history.length - 1];
  const first = history[0];
  const parts = [];

  if (history.length === 1) {
    parts.push(generateAvis(latest, null));
  } else {
    const delta = Math.round((latest.inputs.weightKg - first.inputs.weightKg) * 10) / 10;
    const firstDate = new Date(first.savedAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
    if (delta === 0) {
      parts.push(`Sur ${history.length} bilans depuis le ${firstDate}, votre poids est resté stable à ${formatKg(latest.inputs.weightKg)}.`);
    } else {
      parts.push(`Sur ${history.length} bilans depuis le ${firstDate}, votre poids a évolué de ${formatSignedKg(delta)}, pour arriver à ${formatKg(latest.inputs.weightKg)}.`);
    }
    parts.push(generateAvis(latest, history[history.length - 2]));
  }
  return parts.join(' ');
}

// Mini graphique SVG de l'évolution du poids.
function renderWeightChart(history) {
  const card = el('history-chart-card');
  const container = el('weight-chart');
  const summary = el('weight-chart-summary');
  container.textContent = '';

  if (history.length < 2) {
    card.hidden = true;
    return;
  }
  card.hidden = false;

  const weights = history.map((entry) => Number(entry.inputs.weightKg));
  const min = Math.min(...weights);
  const max = Math.max(...weights);
  // Marge d'échelle : au moins ±1 kg autour des valeurs, pour que la ligne
  // reste centrée et lisible même quand tous les poids sont identiques.
  const scalePad = Math.max(1, (max - min) * 0.15);
  const lo = min - scalePad;
  const hi = max + scalePad;
  const width = 460;
  const height = 150;
  const padX = 40;
  const padTop = 18;
  const padBottom = 26;
  const x = (i) => padX + (i * (width - padX * 2)) / (weights.length - 1);
  const y = (w) => padTop + (1 - (w - lo) / (hi - lo)) * (height - padTop - padBottom);

  const delta = Math.round((weights[weights.length - 1] - weights[0]) * 10) / 10;
  const summaryText = `Poids passé de ${formatKg(weights[0])} à ${formatKg(weights[weights.length - 1])} `
    + `(${formatSignedKg(delta)}) sur ${history.length} bilans. `
    + `Minimum ${formatKg(min)}, maximum ${formatKg(max)}.`;
  summary.textContent = summaryText;

  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.setAttribute('class', 'weight-chart-svg');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', `Graphique d'évolution du poids. ${summaryText}`);

  const points = weights.map((w, i) => `${x(i).toFixed(1)},${y(w).toFixed(1)}`).join(' ');
  const polyline = document.createElementNS(svgNS, 'polyline');
  polyline.setAttribute('points', points);
  polyline.setAttribute('class', 'weight-chart-line');
  svg.appendChild(polyline);

  weights.forEach((w, i) => {
    const circle = document.createElementNS(svgNS, 'circle');
    circle.setAttribute('cx', x(i).toFixed(1));
    circle.setAttribute('cy', y(w).toFixed(1));
    circle.setAttribute('r', '4');
    circle.setAttribute('class', 'weight-chart-point');
    const title = document.createElementNS(svgNS, 'title');
    title.textContent = `${formatEntryDate(history[i].savedAt)} : ${formatKg(w)}`;
    circle.appendChild(title);
    svg.appendChild(circle);
  });

  const labels = [];
  if (max === min) {
    // Une seule étiquette, au-dessus de la ligne, sans chevaucher le point.
    labels.push({ text: formatKg(max), x: 2, y: y(max) - 8, anchor: 'start' });
  } else {
    labels.push({ text: formatKg(max), x: 2, y: y(max) - 6, anchor: 'start' });
    labels.push({ text: formatKg(min), x: 2, y: y(min) + 14, anchor: 'start' });
  }
  labels.push(
    {
      text: new Date(history[0].savedAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }),
      x: x(0), y: height - 6, anchor: 'start'
    },
    {
      text: new Date(history[history.length - 1].savedAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }),
      x: x(weights.length - 1), y: height - 6, anchor: 'end'
    }
  );
  labels.forEach((label) => {
    const text = document.createElementNS(svgNS, 'text');
    text.setAttribute('x', label.x);
    text.setAttribute('y', label.y);
    text.setAttribute('text-anchor', label.anchor);
    text.setAttribute('class', 'weight-chart-label');
    text.textContent = label.text;
    svg.appendChild(text);
  });

  container.appendChild(svg);
}

function renderHistory() {
  const history = loadHistory();
  el('history-avis').textContent = generateGlobalAvis(history);
  renderWeightChart(history);

  const tbody = el('history-tbody');
  tbody.textContent = '';
  el('history-empty').hidden = history.length > 0;
  el('history-table-wrap').hidden = history.length === 0;
  el('btn-export-csv').hidden = history.length === 0;
  el('btn-clear-history').hidden = history.length === 0;

  // Affichage du plus récent au plus ancien, avis calculé par rapport au bilan précédent.
  for (let i = history.length - 1; i >= 0; i -= 1) {
    const entry = history[i];
    const prev = i > 0 ? history[i - 1] : null;
    const pct = entry.result.macroPercents || macroPercents(entry.result);

    const row = document.createElement('tr');
    const cells = [
      formatEntryDate(entry.savedAt),
      formatKg(entry.inputs.weightKg),
      GOAL_LABELS[entry.inputs.goal] || entry.inputs.goal,
      `${entry.result.targetCalories} kcal`,
      `${entry.result.proteinGrams} g · ${entry.result.fatGrams} g · ${entry.result.carbGrams} g`,
      `${entry.result.imc.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} (${entry.result.imcCategory}) · ${formatPdc(entry.inputs)}`
    ];
    const cellLabels = ['Date', 'Poids', 'Objectif', 'Calories cibles', 'Macros (P / L / G)', 'IMC · PDC'];
    cells.forEach((text, index) => {
      const td = document.createElement('td');
      td.textContent = text;
      td.dataset.label = cellLabels[index];
      if (index === 4) {
        td.title = `Protéines ${pct.prot} % · Lipides ${pct.fat} % · Glucides ${pct.carbs} % des calories`;
      }
      row.appendChild(td);
    });

    const actionTd = document.createElement('td');
    actionTd.className = 'history-action-cell';
    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className = 'history-delete-btn';
    deleteBtn.textContent = '×';
    deleteBtn.setAttribute('aria-label', `Supprimer le bilan du ${formatEntryDate(entry.savedAt)}`);
    deleteBtn.addEventListener('click', () => confirmDeleteEntry(entry));
    actionTd.appendChild(deleteBtn);
    row.appendChild(actionTd);
    tbody.appendChild(row);

    const avisRow = document.createElement('tr');
    avisRow.className = 'history-avis-row';
    const avisTd = document.createElement('td');
    avisTd.colSpan = 7;
    avisTd.textContent = generateAvis(entry, prev);
    avisRow.appendChild(avisTd);
    tbody.appendChild(avisRow);
  }
}

function showHistory() {
  progressHeader.hidden = true;
  renderHistory();
  goToStep('history', 'next');
}

function showHome() {
  progressHeader.hidden = true;
  refreshSavedActions();
  refreshHomePersonalization();
  goToStep('home', 'prev');
}

function showTips() {
  progressHeader.hidden = true;
  goToStep('tips', 'next');
}

function showShops() {
  progressHeader.hidden = true;
  refreshShopsHeader();
  filterShops();
  goToStep('shops', 'next');
}

// --- Écran Boutiques inspiré de Shop : recherche + catégories ---
// Accès uniquement : aucun prix, aucun produit, aucune note inventée.

let activeShopFilter = 'all';

// Images officielles des boutiques : si une image externe ne charge pas,
// on la retire et le dégradé noir/jaune de la tuile reste affiché.
document.querySelectorAll('.shop-tile-img').forEach((img) => {
  img.addEventListener('error', () => img.remove());
});

// Logos officiels des marques dans le rond de chaque boutique : si un logo
// ne charge pas, on le retire et l'initiale jaune reste affichée.
document.querySelectorAll('.shop-logo-img').forEach((img) => {
  img.addEventListener('error', () => img.remove());
});

function normalizeShopText(text) {
  return String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function refreshShopsHeader() {
  const profile = loadProfile();
  renderAvatar('shops-avatar-img', 'shops-avatar-initials', profile);
  el('btn-shops-avatar').setAttribute('aria-label',
    profile.firstName
      ? (currentSettings.lang === 'en' ? `Open ${profile.firstName}'s profile` : `Ouvrir le profil de ${profile.firstName}`)
      : (currentSettings.lang === 'en' ? 'Open my profile' : 'Ouvrir mon profil'));
}

// Ordre d'origine des tuiles, mémorisé pour le filtre « Toutes ».
document.querySelectorAll('#shop-list .shop-card').forEach((card) => {
  card.querySelectorAll('.shop-tile').forEach((tile, index) => {
    tile.dataset.shopTileOrder = String(index);
  });
});

// Quand une catégorie est choisie, chaque carte ne montre que ses tuiles
// de cette catégorie (ex. pas d'image nutrition dans Vêtements, et
// inversement), remises en premier dans leur ordre d'origine. En
// « Toutes », toutes les tuiles reviennent dans l'ordre d'origine.
function arrangeShopTiles(card) {
  const tilesWrap = card.querySelector('.shop-tiles');
  if (!tilesWrap) return;
  const tiles = Array.from(tilesWrap.querySelectorAll('.shop-tile'))
    .sort((a, b) => Number(a.dataset.shopTileOrder || 0) - Number(b.dataset.shopTileOrder || 0));
  if (activeShopFilter === 'all') {
    tiles.forEach((tile) => { tile.hidden = false; tilesWrap.appendChild(tile); });
    return;
  }
  const matching = tiles.filter((tile) =>
    (tile.dataset.tileCategories || '').split(/\s+/).includes(activeShopFilter));
  // Repli : si une boutique n'a aucune tuile de la catégorie, on garde
  // ses tuiles plutôt qu'une rangée vide.
  const shown = matching.length ? matching : tiles;
  shown.forEach((tile) => { tile.hidden = false; tilesWrap.appendChild(tile); });
  tiles.forEach((tile) => { if (!shown.includes(tile)) tile.hidden = true; });
  tilesWrap.scrollLeft = 0;
}

function filterShops() {
  const query = normalizeShopText(el('shops-search').value);
  const tokens = query ? query.split(/\s+/) : [];
  let visibleCount = 0;

  document.querySelectorAll('#shop-list .shop-card').forEach((card) => {
    const categories = (card.dataset.shopCategories || '').split(/\s+/);
    const matchesCategory = activeShopFilter === 'all' || categories.includes(activeShopFilter);
    const haystack = normalizeShopText([
      card.dataset.shopName,
      card.dataset.shopSearch,
      card.textContent
    ].join(' '));
    const matchesSearch = tokens.every((token) => haystack.includes(token));
    const visible = matchesCategory && matchesSearch;
    card.hidden = !visible;
    if (visible) {
      visibleCount += 1;
      arrangeShopTiles(card);
    }
  });

  el('shops-empty').hidden = visibleCount !== 0;
  el('shops-results-count').textContent = visibleCount === 1
    ? '1 boutique affichée'
    : `${visibleCount} boutiques affichées`;
}

function selectShopFilter(button) {
  activeShopFilter = button.dataset.shopFilter || 'all';
  document.querySelectorAll('.shop-chip').forEach((chip) => {
    const isActive = chip === button;
    chip.classList.toggle('is-active', isActive);
    chip.setAttribute('aria-pressed', String(isActive));
  });
  filterShops();
}


// --- Profil local et accueil personnalisé ---

const PROFILE_GENDERS = ['male', 'female'];
const PROFILE_ACTIVITIES = Object.keys(ACTIVITY_LABELS);
const PROFILE_GOALS = Object.keys(GOAL_LABELS);

function cleanProfileNumber(value, min, max) {
  if (value === null || value === undefined || value === '') return null;
  const number = Number(value);
  if (Number.isNaN(number) || number < min || number > max) return null;
  return number;
}

// Aucun prénom par défaut : le nom affiché est uniquement celui saisi
// par l'utilisateur dans le Profil.
function loadProfile() {
  const empty = {
    firstName: '', photo: null, gender: null, age: null,
    heightCm: null, weightKg: null, activityLevel: null, goal: null
  };
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return empty;
    const data = JSON.parse(raw);
    if (!data || typeof data !== 'object') return empty;
    return {
      firstName: typeof data.firstName === 'string' ? data.firstName.trim().slice(0, 40) : '',
      photo: typeof data.photo === 'string' && data.photo.startsWith('data:image/') ? data.photo : null,
      gender: PROFILE_GENDERS.includes(data.gender) ? data.gender : null,
      age: cleanProfileNumber(data.age, 1, 120),
      heightCm: cleanProfileNumber(data.heightCm, 50, 280),
      weightKg: cleanProfileNumber(data.weightKg, 20, 600),
      activityLevel: PROFILE_ACTIVITIES.includes(data.activityLevel) ? data.activityLevel : null,
      goal: PROFILE_GOALS.includes(data.goal) ? data.goal : null
    };
  } catch (e) {
    return empty;
  }
}

// Retourne false si le stockage refuse (quota plein, navigation privée...).
function saveProfile(profile) {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    return true;
  } catch (e) {
    return false;
  }
}

function profileInitials(firstName) {
  const words = String(firstName || '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'NC';
  return words.slice(0, 2).map((word) => word[0].toLocaleUpperCase('fr-FR')).join('');
}

function renderAvatar(imgId, initialsId, profile) {
  const img = el(imgId);
  const initials = el(initialsId);
  if (!img || !initials) return;
  if (profile.photo) {
    img.src = profile.photo;
    img.alt = profile.firstName ? `Photo de profil de ${profile.firstName}` : 'Photo de profil';
    img.hidden = false;
    initials.hidden = true;
  } else {
    img.removeAttribute('src');
    img.alt = '';
    img.hidden = true;
    initials.textContent = profileInitials(profile.firstName);
    initials.hidden = false;
  }
}

function greetingText(firstName) {
  const hour = new Date().getHours();
  const en = currentSettings.lang === 'en';
  const hello = hour >= 18 || hour < 5 ? (en ? 'Good evening' : 'Bonsoir') : (en ? 'Hello' : 'Bonjour');
  return firstName ? `${hello} ${firstName}` : hello;
}

// Accueil façon App Store « Aujourd'hui » : date, grand « Bonjour [Prénom] »
// et avatar rond en haut à droite, qui mène au Profil.
function refreshHomePersonalization() {
  const profile = loadProfile();
  const locale = currentSettings.lang === 'en' ? 'en-GB' : 'fr-FR';
  const dateText = new Date().toLocaleDateString(locale, {
    weekday: 'long', day: 'numeric', month: 'long'
  });
  el('home-date').textContent = dateText.charAt(0).toLocaleUpperCase(locale) + dateText.slice(1);
  el('home-greeting').textContent = greetingText(profile.firstName);
  renderAvatar('home-avatar-img', 'home-avatar-initials', profile);
  el('btn-home-avatar').setAttribute('aria-label',
    profile.firstName ? `Ouvrir le profil de ${profile.firstName}` : 'Ouvrir mon profil');
}

function fillProfileForm(profile) {
  el('profile-first-name').value = profile.firstName || '';
  el('profile-gender').value = profile.gender || '';
  el('profile-age').value = profile.age === null ? '' : profile.age;
  el('profile-height').value = profile.heightCm === null ? '' : profile.heightCm;
  el('profile-weight-input').value = profile.weightKg === null ? '' : profile.weightKg;
  el('profile-activity').value = profile.activityLevel || '';
  el('profile-goal-input').value = profile.goal || '';
  renderAvatar('profile-avatar-img', 'profile-avatar-initials', profile);
  el('btn-profile-photo-remove').hidden = !profile.photo;
}

function profileFieldNumber(id, label, min, max) {
  const raw = el(id).value.trim();
  if (raw === '') return { value: null };
  const number = Number(raw.replace(',', '.'));
  if (Number.isNaN(number) || number < min || number > max) {
    return { error: `${label} doit être entre ${min} et ${max}, ou laissez le champ vide.` };
  }
  return { value: number };
}

function submitProfileForm(event) {
  event.preventDefault();
  const age = profileFieldNumber('profile-age', "L'âge", 1, 120);
  const height = profileFieldNumber('profile-height', 'La taille', 50, 280);
  const weight = profileFieldNumber('profile-weight-input', 'Le poids', 20, 600);
  const invalid = [age, height, weight].find((field) => field.error);
  if (invalid) {
    showProfileFeedback(invalid.error);
    return;
  }
  const profile = {
    ...loadProfile(),
    firstName: el('profile-first-name').value.trim().slice(0, 40),
    gender: el('profile-gender').value || null,
    age: age.value === null ? null : Math.round(age.value),
    heightCm: height.value === null ? null : Math.round(height.value),
    weightKg: weight.value,
    activityLevel: el('profile-activity').value || null,
    goal: el('profile-goal-input').value || null
  };
  if (!saveProfile(profile)) {
    showProfileFeedback("Impossible d'enregistrer : le stockage de l'appareil est plein ou indisponible.");
    return;
  }
  fillProfileForm(profile);
  refreshHomePersonalization();
  showProfileFeedback('Profil enregistré sur cet appareil.');
}

// Photo : recadrage carré, redimensionnement et compression dans le
// navigateur avant stockage, pour ne pas saturer le quota localStorage.
async function fileToProfilePhoto(file) {
  let bitmap = null;
  let objectUrl = null;
  try {
    if (typeof createImageBitmap === 'function') {
      try {
        bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      } catch (e) {
        bitmap = await createImageBitmap(file);
      }
    } else {
      objectUrl = URL.createObjectURL(file);
      bitmap = await new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = objectUrl;
      });
    }
    const sourceWidth = bitmap.width || bitmap.naturalWidth;
    const sourceHeight = bitmap.height || bitmap.naturalHeight;
    const side = Math.min(sourceWidth, sourceHeight);
    const sx = (sourceWidth - side) / 2;
    const sy = (sourceHeight - side) / 2;

    // On réduit taille/qualité jusqu'à obtenir une image légère.
    const attempts = [
      [256, 0.82], [256, 0.68], [192, 0.68], [160, 0.6], [128, 0.55]
    ];
    for (const [size, quality] of attempts) {
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#24272a';
      ctx.fillRect(0, 0, size, size);
      ctx.drawImage(bitmap, sx, sy, side, side, 0, 0, size, size);
      const dataUrl = canvas.toDataURL('image/jpeg', quality);
      if (dataUrl.length <= 180000) return dataUrl;
    }
    throw new Error('photo-too-large');
  } finally {
    if (bitmap && typeof bitmap.close === 'function') bitmap.close();
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }
}

async function handleProfilePhotoChange(event) {
  const input = event.target;
  const file = input.files && input.files[0];
  input.value = ''; // permet de re-choisir la même photo ensuite
  if (!file) return;
  if (!file.type.startsWith('image/')) {
    showProfileFeedback('Choisissez un fichier image.');
    return;
  }
  try {
    const photo = await fileToProfilePhoto(file);
    const profile = { ...loadProfile(), photo };
    if (!saveProfile(profile)) {
      showProfileFeedback("Photo trop lourde pour le stockage de l'appareil : essayez une image plus petite, ou effacez d'anciennes données.");
      return;
    }
    fillProfileForm(profile);
    refreshHomePersonalization();
    showProfileFeedback('Photo de profil enregistrée sur cet appareil.');
  } catch (e) {
    showProfileFeedback("Impossible de traiter cette photo : essayez une autre image, plus petite si possible.");
  }
}

function removeProfilePhoto() {
  const profile = { ...loadProfile(), photo: null };
  saveProfile(profile);
  fillProfileForm(profile);
  refreshHomePersonalization();
  showProfileFeedback('Photo de profil retirée.');
}

// Les infos du profil pré-remplissent le bilan, uniquement les champs
// renseignés, et seulement au démarrage du formulaire.
function applyProfileToForm() {
  const profile = loadProfile();
  const inputs = {};
  if (profile.gender) inputs.gender = profile.gender;
  if (profile.age !== null) inputs.age = profile.age;
  if (profile.heightCm !== null) inputs.heightCm = profile.heightCm;
  if (profile.weightKg !== null) inputs.weightKg = profile.weightKg;
  if (profile.activityLevel) inputs.activityLevel = profile.activityLevel;
  if (profile.goal) inputs.goal = profile.goal;
  prefillForm(inputs);
}

// Profil : résumé du dernier bilan et du suivi, depuis les données locales.
function renderProfile() {
  fillProfileForm(loadProfile());
  const history = loadHistory();
  const latest = history[history.length - 1];
  const saved = loadSaved();
  const inputs = latest ? latest.inputs : (saved ? saved.inputs : null);
  const result = latest ? latest.result : (saved ? saved.result : null);
  const savedAt = latest ? latest.savedAt : (saved ? saved.savedAt : null);

  el('profile-empty').hidden = Boolean(result);
  el('profile-content').hidden = !result;
  if (!result || !inputs) return;

  el('profile-date').textContent = savedAt ? formatEntryDate(savedAt) : 'Date inconnue';
  el('profile-weight').textContent = formatKg(inputs.weightKg);
  el('profile-goal').textContent = GOAL_LABELS[inputs.goal] || inputs.goal;
  el('profile-calories').textContent = `${result.targetCalories} kcal / jour`;
  el('profile-imc').textContent = `${result.imc.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} (${result.imcCategory}) · ${formatPdc(inputs)}`;
  el('profile-count').textContent = history.length > 1
    ? `${history.length} bilans enregistrés dans votre suivi, sur cet appareil.`
    : '1 bilan enregistré dans votre suivi, sur cet appareil.';
  el('btn-profile-export').hidden = history.length === 0;
}

function showProfile() {
  progressHeader.hidden = true;
  renderProfile();
  goToStep('profile', 'next');
}

let profileFeedbackTimer = null;

function showProfileFeedback(message) {
  const feedback = el('profile-feedback');
  feedback.textContent = message;
  clearTimeout(profileFeedbackTimer);
  profileFeedbackTimer = setTimeout(() => { feedback.textContent = ''; }, 2600);
}

function confirmClearProfileData() {
  askConfirm(
    'Effacer mes données ?',
    'Tout votre suivi (historique des bilans, dernier bilan sauvegardé) ainsi que votre profil local (prénom, photo et infos renseignées) seront définitivement supprimés de cet appareil.',
    'Tout effacer',
    () => {
      clearSavedData();
      renderProfile();
      showProfileFeedback('Données effacées.');
    }
  );
}

function showHistoryFeedback(message) {
  historyFeedback.textContent = message;
  clearTimeout(historyFeedbackTimer);
  historyFeedbackTimer = setTimeout(() => { historyFeedback.textContent = ''; }, 2600);
}

// --- Confirmation (suppression) ---

function askConfirm(title, message, okLabel, callback) {
  confirmTitle.textContent = title;
  confirmMessage.textContent = message;
  confirmOkBtn.textContent = okLabel;
  confirmCallback = callback;
  lastFocusedElement = document.activeElement;
  confirmModal.hidden = false;
  confirmCancelBtn.focus();
}

function closeConfirm() {
  confirmModal.hidden = true;
  confirmCallback = null;
  if (lastFocusedElement && typeof lastFocusedElement.focus === 'function') {
    lastFocusedElement.focus();
  }
}

function confirmDeleteEntry(entry) {
  askConfirm(
    'Supprimer ce bilan ?',
    `Le bilan du ${formatEntryDate(entry.savedAt)} (${formatKg(entry.inputs.weightKg)}) sera définitivement retiré de votre suivi sur cet appareil.`,
    'Supprimer',
    () => {
      const history = loadHistory().filter((item) => item.id !== entry.id);
      storeHistory(history);
      // Si on supprime le dernier bilan, aligner aussi l'ancien emplacement unique.
      const saved = loadSaved();
      if (saved && saved.savedAt === entry.savedAt) {
        const latest = history[history.length - 1];
        try {
          if (latest) {
            localStorage.setItem(STORAGE_KEY, JSON.stringify({
              savedAt: latest.savedAt, inputs: latest.inputs, result: latest.result
            }));
          } else {
            localStorage.removeItem(STORAGE_KEY);
          }
        } catch (e) { /* stockage indisponible */ }
      }
      renderHistory();
      refreshSavedActions();
      showHistoryFeedback('Bilan supprimé.');
    }
  );
}

function confirmClearHistory() {
  askConfirm(
    'Tout effacer ?',
    'Tout votre suivi (historique des bilans, dernier bilan sauvegardé) ainsi que votre profil local (prénom, photo et infos renseignées) seront définitivement supprimés de cet appareil.',
    'Tout effacer',
    () => {
      clearSavedData();
      renderHistory();
      showHistoryFeedback('Suivi effacé.');
    }
  );
}

// --- Export CSV ---

function csvCell(value) {
  const text = String(value === null || value === undefined ? '' : value);
  return /[";\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function exportHistoryCsv() {
  const history = loadHistory();
  if (history.length === 0) return;

  const headers = [
    'date', 'sexe', 'age', 'taille_cm', 'poids_kg', 'activite', 'objectif',
    'calories_cibles', 'bmr', 'tdee', 'imc', 'categorie_imc', 'pdc',
    'proteines_g', 'lipides_g', 'glucides_g',
    'proteines_pct', 'lipides_pct', 'glucides_pct', 'avis'
  ];
  const lines = [headers.join(';')];

  history.forEach((entry, i) => {
    const prev = i > 0 ? history[i - 1] : null;
    const pct = entry.result.macroPercents || macroPercents(entry.result);
    lines.push([
      entry.savedAt,
      entry.inputs.gender === 'male' ? 'Homme' : 'Femme',
      entry.inputs.age,
      entry.inputs.heightCm,
      String(entry.inputs.weightKg).replace('.', ','),
      ACTIVITY_LABELS[entry.inputs.activityLevel] || entry.inputs.activityLevel,
      GOAL_LABELS[entry.inputs.goal] || entry.inputs.goal,
      entry.result.targetCalories,
      entry.result.bmr,
      entry.result.tdee,
      String(entry.result.imc).replace('.', ','),
      entry.result.imcCategory,
      formatPdc(entry.inputs),
      entry.result.proteinGrams,
      entry.result.fatGrams,
      entry.result.carbGrams,
      pct.prot,
      pct.fat,
      pct.carbs,
      generateAvis(entry, prev)
    ].map(csvCell).join(';'));
  });

  // BOM UTF-8 + point-virgule : ouverture propre dans Excel en français.
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'nutricore-suivi.csv';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showHistoryFeedback('Historique exporté en CSV.');
}

// --- Copie / partage du bilan ---

function bilanText(result) {
  const pct = macroPercents(result);
  const lines = [
    '⚡ Mon bilan NutriCore',
    '',
    `Objectif calorique : ${result.targetCalories} kcal / jour`,
    `Métabolisme de base (BMR) : ${result.bmr} kcal`,
    `Dépense totale (TDEE) : ${result.tdee} kcal`,
    `IMC : ${result.imc.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} (${result.imcCategory})${formatPdcValue(result.pdc) ? ` · ${formatPdcValue(result.pdc)}` : ''}`,
    '',
    'Macronutriments par jour :',
    `- Protéines : ${result.proteinGrams} g (${pct.prot} % des calories)`,
    `- Lipides : ${result.fatGrams} g (${pct.fat} % des calories)`,
    `- Glucides : ${result.carbGrams} g (${pct.carbs} % des calories)`
  ];
  if (result.floorApplied) {
    lines.push('', `Objectif relevé au minimum de sécurité de ${MIN_TARGET_CALORIES} kcal / jour.`);
  }
  return lines.join('\n');
}

function showCopyFeedback(message) {
  copyFeedback.textContent = message;
  const originalLabel = currentSettings.lang === 'en'
    ? (canShare ? 'Share my assessment' : 'Copy my assessment')
    : (canShare ? 'Partager mon bilan' : 'Copier mon bilan');
  copyBtn.textContent = message;
  clearTimeout(copyResetTimer);
  copyResetTimer = setTimeout(() => {
    copyBtn.textContent = originalLabel;
    copyFeedback.textContent = '';
  }, 2200);
}

async function copyToClipboard(text) {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    await navigator.clipboard.writeText(text);
    return;
  }
  // Repli pour les navigateurs sans Clipboard API
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  try {
    document.execCommand('copy');
  } finally {
    document.body.removeChild(textarea);
  }
}

async function copyOrShareBilan() {
  if (!currentResult) return;
  const text = bilanText(currentResult);

  if (canShare) {
    try {
      await navigator.share({ title: 'Mon bilan NutriCore', text });
      showCopyFeedback('Partagé !');
      return;
    } catch (e) {
      if (e && e.name === 'AbortError') return; // partage annulé par l'utilisateur
      // Sinon, on retombe sur la copie ci-dessous.
    }
  }

  try {
    await copyToClipboard(text);
    showCopyFeedback('Copié !');
  } catch (e) {
    showCopyFeedback('Copie impossible sur ce navigateur');
  }
}

// --- Flux principal ---

function submitOnboarding() {
  if (!formData.goal) {
    showError('Veuillez sélectionner votre objectif principal.');
    return;
  }

  progressHeader.hidden = true;
  goToStep('loading', 'next');

  const inputs = {
    gender: el('gender').value,
    age: parseInt(el('age').value, 10),
    heightCm: parseInt(el('height').value, 10),
    weightKg: parseFloat(el('weight').value),
    activityLevel: formData.activityLevel,
    goal: formData.goal
  };
  const result = computeResult(inputs);
  saveResult(inputs, result);

  setTimeout(() => {
    renderDashboard(result, inputs);
    goToStep('dashboard', 'next');
  }, 800);
}

function showLastResult() {
  const history = loadHistory();
  const latest = history[history.length - 1];
  const saved = loadSaved();
  const result = latest ? latest.result : (saved ? saved.result : null);
  const inputs = latest ? latest.inputs : (saved ? saved.inputs : null);
  if (!result) return;
  progressHeader.hidden = true;
  renderDashboard(result, inputs);
  goToStep('dashboard', 'next');
}

function resetForm() {
  // On garde les réponses pré-remplies pour pouvoir ajuster et recalculer ;
  // le bilan sauvegardé reste disponible sur l'accueil.
  progressHeader.hidden = true;
  refreshSavedActions();
  goToStep('home', 'prev');
}

// --- Initialisation : pré-remplissage depuis la sauvegarde locale ---

(function init() {
  migrateLegacyResult();
  const history = loadHistory();
  const latest = history[history.length - 1];
  const saved = loadSaved();
  if (latest) {
    prefillForm(latest.inputs);
  } else if (saved) {
    prefillForm(saved.inputs);
  }
  refreshSavedActions();
  refreshHomePersonalization();
  refreshInstallHint();
  updateGlassNav('home');
  registerServiceWorker();
})();

// --- Écouteurs d'événements (aucun handler inline) ---

el('btn-start').addEventListener('click', startWizard);
el('btn-reset').addEventListener('click', resetForm);
el('btn-last-result').addEventListener('click', showLastResult);
el('btn-clear-data').addEventListener('click', () => {
  askConfirm(
    'Effacer mes données ?',
    'Tout votre suivi (historique des bilans, dernier bilan sauvegardé) ainsi que votre profil local (prénom, photo et infos renseignées) seront définitivement supprimés de cet appareil.',
    'Tout effacer',
    clearSavedData
  );
});
el('btn-history-home').addEventListener('click', showHistory);
el('btn-history-dashboard').addEventListener('click', showHistory);
el('btn-history-back').addEventListener('click', resetForm);
el('btn-export-csv').addEventListener('click', exportHistoryCsv);
el('btn-profile-last').addEventListener('click', showLastResult);
el('btn-profile-export').addEventListener('click', () => {
  exportHistoryCsv();
  showProfileFeedback('Historique exporté en CSV.');
});
el('btn-profile-clear').addEventListener('click', confirmClearProfileData);
document.querySelectorAll('[data-setting]').forEach((btn) => {
  btn.addEventListener('click', () => updateSetting(btn.dataset.setting, btn.dataset.value));
});
el('btn-settings-reset').addEventListener('click', resetSettings);
el('btn-check-update').addEventListener('click', manualCheckForUpdate);
el('app-version-value').textContent = APP_VERSION;
el('settings-accent-color').addEventListener('input', (event) => {
  const value = String(event.target.value || '').toLowerCase();
  if (!/^#[0-9a-f]{6}$/.test(value)) return;
  currentSettings = { ...currentSettings, accent: 'custom', accentCustom: value };
  saveSettings();
  applySettings();
});
el('profile-form').addEventListener('submit', submitProfileForm);
el('profile-photo-input').addEventListener('change', handleProfilePhotoChange);
el('btn-profile-photo-remove').addEventListener('click', removeProfilePhoto);
el('btn-home-avatar').addEventListener('click', showProfile);
el('btn-shops-avatar').addEventListener('click', showProfile);
el('shops-search').addEventListener('input', filterShops);
document.querySelectorAll('.shop-chip').forEach((chip) => {
  chip.addEventListener('click', () => selectShopFilter(chip));
});

// Fiches Conseils dépliables (plusieurs peuvent rester ouvertes)
document.querySelectorAll('.tip-toggle').forEach((toggle) => {
  toggle.addEventListener('click', () => {
    const panel = el(toggle.getAttribute('aria-controls'));
    const willOpen = toggle.getAttribute('aria-expanded') !== 'true';
    toggle.setAttribute('aria-expanded', String(willOpen));
    if (panel) panel.hidden = !willOpen;
  });
});

// Onglets de la barre de navigation « glass »
document.querySelectorAll('.glass-tab').forEach((tab) => {
  tab.addEventListener('click', () => {
    if (tab.dataset.tab === 'home') showHome();
    else if (tab.dataset.tab === 'history') showHistory();
    else if (tab.dataset.tab === 'tips') showTips();
    else if (tab.dataset.tab === 'shops') showShops();
    else if (tab.dataset.tab === 'profile') showProfile();
  });
});
el('btn-clear-history').addEventListener('click', confirmClearHistory);
copyBtn.addEventListener('click', copyOrShareBilan);
el('btn-install').addEventListener('click', installApp);
el('btn-install-dismiss').addEventListener('click', dismissInstallHint);
errorCloseBtn.addEventListener('click', closeModal);
confirmCancelBtn.addEventListener('click', closeConfirm);
confirmOkBtn.addEventListener('click', () => {
  const callback = confirmCallback;
  closeConfirm();
  if (callback) callback();
});
confirmModal.addEventListener('click', (event) => {
  if (event.target === confirmModal) {
    closeConfirm();
  }
});

// Fermeture de la modale au clic sur le fond
errorModal.addEventListener('click', (event) => {
  if (event.target === errorModal) {
    closeModal();
  }
});

// Fermeture des modales avec Échap
document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  if (!confirmModal.hidden) {
    closeConfirm();
  } else if (!errorModal.hidden) {
    closeModal();
  }
});

// Boutons "Retour" (data-go-to) et "Continuer" (data-validate-to)
document.querySelectorAll('[data-go-to]').forEach((button) => {
  button.addEventListener('click', () => {
    goToStep(parseInt(button.dataset.goTo, 10), 'prev');
  });
});

document.querySelectorAll('[data-validate-to]').forEach((button) => {
  button.addEventListener('click', () => {
    validateAndGoTo(parseInt(button.dataset.validateTo, 10), 'next');
  });
});

// Cartes d'options : activité et objectif
document.querySelectorAll('[data-activity]').forEach((button) => {
  button.addEventListener('click', () => {
    formData.activityLevel = button.dataset.activity;
    selectOption(button, '.option-grid');
  });
});

document.querySelectorAll('[data-goal]').forEach((button) => {
  button.addEventListener('click', () => {
    formData.goal = button.dataset.goal;
    selectOption(button, '.option-grid');
  });
});

// Soumission réelle du formulaire (bouton "Générer mon bilan", type submit)
form.addEventListener('submit', (event) => {
  event.preventDefault();
  submitOnboarding();
});
