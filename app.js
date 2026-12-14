'use strict';

const formData = {
  activityLevel: null,
  goal: null
};

// Plancher de sécurité : l'objectif calorique ne descend jamais sous ce seuil.
const MIN_TARGET_CALORIES = 1200;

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

let lastFocusedElement = null;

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

function submitOnboarding() {
  if (!formData.goal) {
    showError('Veuillez sélectionner votre objectif principal.');
    return;
  }

  progressHeader.hidden = true;
  goToStep('loading', 'next');

  const gender = el('gender').value;
  const age = parseInt(el('age').value, 10);
  const heightCm = parseInt(el('height').value, 10);
  const weightKg = parseFloat(el('weight').value);

  // 1. Calcul du BMR (Mifflin-St Jeor)
  let bmr = (10 * weightKg) + (6.25 * heightCm) - (5 * age);
  bmr += (gender === 'male') ? 5 : -161;

  // 2. Facteurs de TDEE
  const activityMultipliers = {
    sedentary: 1.2,
    lightly_active: 1.375,
    moderately_active: 1.55,
    very_active: 1.725
  };
  const tdee = bmr * (activityMultipliers[formData.activityLevel] || 1.2);

  // 3. Objectif & texte dynamique
  let targetCalories = tdee;
  let goalText = 'votre objectif';

  if (formData.goal === 'cut_extreme') {
    targetCalories -= 800;
    goalText = 'votre sèche / perte de gras excessive';
  } else if (formData.goal === 'cut') {
    targetCalories -= 500;
    goalText = 'votre sèche / perte de gras';
  } else if (formData.goal === 'maintain') {
    goalText = 'votre maintien du poids';
  } else if (formData.goal === 'bulk') {
    targetCalories += 300;
    goalText = 'votre prise de masse';
  } else if (formData.goal === 'bulk_extreme') {
    targetCalories += 600;
    goalText = 'votre prise de masse excessive';
  }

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

  setTimeout(() => {
    el('res-target-cal').textContent = `${Math.round(targetCalories)} kcal`;
    let subtext = `C'est le nombre total de calories que vous devez consommer par jour pour atteindre ${goalText}.`;
    if (floorApplied) {
      subtext += ` Par sécurité, cet objectif a été relevé au minimum de ${MIN_TARGET_CALORIES} kcal par jour : descendre en dessous serait dangereux pour votre santé.`;
    }
    el('res-target-subtext').textContent = subtext;
    el('res-bmr').textContent = `${Math.round(bmr)} kcal`;
    el('res-tdee').textContent = `${Math.round(tdee)} kcal`;
    el('res-prot').textContent = `${proteinGrams} g`;
    el('res-fat').textContent = `${fatGrams} g`;
    el('res-carbs').textContent = `${carbGrams} g`;

    goToStep('dashboard', 'next');
  }, 800);
}

function resetForm() {
  formData.activityLevel = null;
  formData.goal = null;
  document.querySelectorAll('.option-card').forEach((card) => {
    card.classList.remove('selected');
    card.setAttribute('aria-pressed', 'false');
  });
  form.reset();

  progressHeader.hidden = true;
  goToStep('home', 'prev');
}

// --- Écouteurs d'événements (aucun handler inline) ---

el('btn-start').addEventListener('click', startWizard);
el('btn-reset').addEventListener('click', resetForm);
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
