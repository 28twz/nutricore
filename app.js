'use strict';

const formData = {
  activityLevel: null,
  goal: null
};

// Plancher de sécurité : l'objectif calorique ne descend jamais sous ce seuil.
const MIN_TARGET_CALORIES = 1200;

// Clé de sauvegarde locale du dernier bilan (réponses + résultat).
const STORAGE_KEY = 'nutricore:lastResult:v1';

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

let lastFocusedElement = null;
let currentResult = null; // dernier bilan affiché, pour la copie / le partage
let copyResetTimer = null;

// Partage natif réservé aux appareils tactiles (mobile) ; sinon copie presse-papiers.
const canShare = typeof navigator !== 'undefined'
  && typeof navigator.share === 'function'
  && window.matchMedia('(pointer: coarse)').matches;

if (canShare) {
  copyBtn.textContent = 'Partager mon bilan';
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
  progressHeader.hidden = false;
  goToStep(1, 'next');
}

function goToStep(stepNumber, direction = 'next') {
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

function renderDashboard(result) {
  currentResult = result;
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
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      savedAt: new Date().toISOString(),
      inputs,
      result
    }));
  } catch (e) {
    // Stockage indisponible (navigation privée, quota...) : on continue sans sauvegarder.
  }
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
  if (!saved) {
    savedActions.hidden = true;
    return;
  }
  const date = new Date(saved.savedAt);
  const dateText = Number.isNaN(date.getTime())
    ? ''
    : ` du ${date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}`;
  savedNote.textContent = `Vous avez un bilan sauvegardé${dateText} sur cet appareil.`;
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
  } catch (e) {
    // Rien à faire si le stockage est indisponible.
  }
  refreshSavedActions();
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
    `IMC : ${result.imc.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} (${result.imcCategory})`,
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
  const originalLabel = canShare ? 'Partager mon bilan' : 'Copier mon bilan';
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
    renderDashboard(result);
    goToStep('dashboard', 'next');
  }, 800);
}

function showLastResult() {
  const saved = loadSaved();
  if (!saved) return;
  progressHeader.hidden = true;
  renderDashboard(saved.result);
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
  const saved = loadSaved();
  if (saved) {
    prefillForm(saved.inputs);
  }
  refreshSavedActions();
})();

// --- Écouteurs d'événements (aucun handler inline) ---

el('btn-start').addEventListener('click', startWizard);
el('btn-reset').addEventListener('click', resetForm);
el('btn-last-result').addEventListener('click', showLastResult);
el('btn-clear-data').addEventListener('click', clearSavedData);
copyBtn.addEventListener('click', copyOrShareBilan);
errorCloseBtn.addEventListener('click', closeModal);

// Fermeture de la modale au clic sur le fond
errorModal.addEventListener('click', (event) => {
  if (event.target === errorModal) {
    closeModal();
  }
});

// Fermeture de la modale avec Échap
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !errorModal.hidden) {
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
