function setStatus(msg, isError) {
  const box = document.getElementById("status-box");
  if (!box) return;
  box.textContent = msg;
  box.className = "status " + (isError ? "err" : "ok");
}

function setPopupImportButtonInDb(exists, existingRecipe, similarRecipes) {
  const btn = document.getElementById("btn-import");
  if (!btn) return;
  if (exists) {
    const recipe = existingRecipe && typeof existingRecipe === "object" ? existingRecipe : {};
    const title = typeof existingRecipe === "string" ? existingRecipe : recipe.title;
    const updatedAt = recipe.updatedAt || recipe.modifiedAt || recipe.lastModifiedAt || recipe.dateModified;
    const createdAt = recipe.createdAt || recipe.dateCreated;
    const dateValue = updatedAt || createdAt;
    const date = dateValue && typeof dateValue === "object" && Number.isFinite(dateValue.seconds)
      ? new Date(dateValue.seconds * 1000)
      : dateValue ? new Date(dateValue) : null;
    const dateLabel = updatedAt ? "modifiée le" : "ajoutée le";
    const formattedDate = date && Number.isFinite(date.getTime()) ? date.toLocaleDateString("fr-FR") : "";
    btn.classList.add("in-db");
    btn.style.setProperty("background", "#dc2626", "important");
    btn.style.setProperty("color", "#ffffff", "important");
    btn.textContent = "Envoyer vers Popote · Déjà en base" + (formattedDate ? " · " + dateLabel + " " + formattedDate : "");
    btn.title = "Déjà présente dans Firestore" + (title ? " : " + title : "")
      + (formattedDate ? " · " + dateLabel + " " + date.toLocaleString("fr-FR") : "");
  } else if (similarRecipes && similarRecipes.length > 0) {
    const titles = similarRecipes.map(function(match) {
      const recipe = match.recipe || {};
      return recipe.title || recipe.name || "Recette sans titre";
    });
    btn.classList.remove("in-db");
    btn.style.setProperty("background", "#d97706", "important");
    btn.style.setProperty("color", "#ffffff", "important");
    btn.textContent = "Envoyer vers Popote · Suspicion de doublon";
    btn.title = "Recette possiblement similaire à : " + titles.join(", ");
  } else {
    btn.classList.remove("in-db");
    btn.style.setProperty("background", "#4f46e5", "important");
    btn.style.setProperty("color", "#ffffff", "important");
    btn.textContent = "Envoyer vers Popote";
    btn.title = "";
  }
}

function loadSettingsIntoForm() {
  const cfg = popoteGetSavedCfgSync();
  const codeEl = document.getElementById("household-code");
  const gemEl = document.getElementById("gemini-key");
  const fbEl = document.getElementById("firebase-config");
  if (codeEl) codeEl.value = cfg.householdCode || "FAMILLE-TANTOT";
  if (gemEl) gemEl.value = cfg.geminiApiKey || "";
  if (fbEl) fbEl.value = cfg.firebaseConfigJson || POPOTE_DEFAULT_CFG.firebaseConfigJson;
  return cfg;
}

function saveSettingsFromForm() {
  const codeEl = document.getElementById("household-code");
  const gemEl = document.getElementById("gemini-key");
  const fbEl = document.getElementById("firebase-config");
  const cfg = popoteSaveCfg({
    householdCode: codeEl ? codeEl.value : "FAMILLE-TANTOT",
    geminiApiKey: gemEl ? gemEl.value : "",
    firebaseConfigJson: fbEl ? fbEl.value : ""
  });
  if (codeEl) codeEl.value = cfg.householdCode;
  return cfg;
}

function queryActiveTab() {
  return new Promise(function(resolve, reject) {
    chrome.tabs.query({ active: true, currentWindow: true }, function(tabs) {
      if (chrome.runtime && chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
        return;
      }
      resolve(tabs && tabs[0] ? tabs[0] : null);
    });
  });
}

function sendMessageToTab(tabId, payload) {
  return new Promise(function(resolve, reject) {
    chrome.tabs.sendMessage(tabId, payload, function(res) {
      if (chrome.runtime && chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
        return;
      }
      resolve(res);
    });
  });
}

function injectContentScript(tabId) {
  return new Promise(function(resolve, reject) {
    chrome.scripting.executeScript({ target: { tabId: tabId }, files: ["popote-core.js", "content.js"] }, function() {
      if (chrome.runtime && chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
        return;
      }
      resolve();
    });
  });
}

async function getActiveHelloFreshData() {
  const tab = await queryActiveTab();
  if (!tab || !tab.id || !tab.url || !/hellofresh\.(fr|com)/i.test(tab.url)) {
    throw new Error("Ouvrez d'abord une recette sur hellofresh.fr dans l'onglet actif.");
  }
  let res;
  try {
    res = await sendMessageToTab(tab.id, { type: "EXTRACT_HELLOFRESH_PAGE" });
  } catch (e) {
    await injectContentScript(tab.id);
    await new Promise(function(r) { setTimeout(r, 120); });
    res = await sendMessageToTab(tab.id, { type: "EXTRACT_HELLOFRESH_PAGE" });
  }
  if (!res || !res.ok || !res.extracted) {
    throw new Error((res && res.error) ? res.error : "Impossible de lire la page HelloFresh.");
  }
  const titleEl = document.getElementById("page-preview-title");
  const metaEl = document.getElementById("page-preview-meta");
  if (titleEl) titleEl.textContent = res.extracted.title || "Recette détectée";
  if (metaEl) {
    const ingCount = res.extracted.structured?.ingredients?.length ?? res.extracted.domIngredients?.length ?? 0;
    const stepCount = res.extracted.structured?.steps?.length ?? res.extracted.domSteps?.length ?? 0;
    const autoTag = res.extracted.servingClicked ? " · 4 parts (auto)" : " · 4 parts";
    metaEl.textContent = ingCount + " ingrédients · " + stepCount + " étapes" + autoTag;
  }
  try {
    const cfg = await popoteGetSavedCfgAsync();
    const extractedIngredients = res.extracted.structured?.ingredients || res.extracted.domIngredients || [];
    const check = await popoteCheckRecipeExistsInDb(
      { title: res.extracted.title, sourceUrl: res.extracted.url, ingredients: extractedIngredients },
      cfg,
      { forceRefresh: true }
    );
    setPopupImportButtonInDb(check.exists, check.matchedRecipe, check.similarRecipes);
    showSimilarPreview(check.similarRecipes || []);
  } catch (e) {}
  return res.extracted;
}

let pendingPopupDuplicate = null;
let pendingPopupSimilar = null;

function hideDuplicateChoice() {
  pendingPopupDuplicate = null;
  const box = document.getElementById("dup-choice-box");
  if (box) box.style.display = "none";
}

function hideSimilarChoice() {
  pendingPopupSimilar = null;
  const box = document.getElementById("similar-choice-box");
  if (box) box.style.display = "none";
}

function showSimilarPreview(similarRecipes) {
  const box = document.getElementById("similar-preview-box");
  const txt = document.getElementById("similar-preview-text");
  if (!similarRecipes.length) {
    if (box) box.style.display = "none";
    return;
  }
  const titles = similarRecipes.map(function(match) {
    const existing = match.recipe || {};
    const reasons = [];
    if (match.titleScore >= 0.67) reasons.push("titre proche");
    if (match.ingredientScore >= 0.75) reasons.push("ingrédients principaux proches");
    return "« " + (existing.title || existing.name || "Recette sans titre") + " » (" + reasons.join(" et ") + ")";
  });
  if (txt) txt.textContent = "⚠️ Recette possiblement similaire à " + titles.join(", ") + ".";
  if (box) box.style.display = "block";
}

function confirmSimilarBeforeAnalysis(similarRecipes) {
  if (!similarRecipes.length) return true;
  showSimilarPreview(similarRecipes);
  const titles = similarRecipes.map(function(match) {
    const recipe = match.recipe || {};
    return "« " + (recipe.title || recipe.name || "Recette sans titre") + " »";
  });
  return window.confirm("⚠️ Avant l'analyse : cette recette semble proche de " + titles.join(", ")
    + ". Voulez-vous lancer l'analyse quand même ?");
}

function showDuplicateChoice(recipe, existingTitle, cfg) {
  pendingPopupDuplicate = { recipe: recipe, cfg: cfg };
  const box = document.getElementById("dup-choice-box");
  const txt = document.getElementById("dup-choice-text");
  if (txt) txt.textContent = "« " + (existingTitle || recipe.title) + " » existe déjà. Voulez-vous remplacer la recette existante ?";
  if (box) box.style.display = "block";
}

function showSimilarChoice(recipe, similarRecipes, cfg) {
  pendingPopupSimilar = { recipe: recipe, cfg: cfg };
  setPopupImportButtonInDb(false, null, similarRecipes);
  const box = document.getElementById("similar-choice-box");
  const txt = document.getElementById("similar-choice-text");
  const titles = similarRecipes.map(function(match) {
    const existing = match.recipe || {};
    const reasons = [];
    if (match.titleScore >= 0.67) reasons.push("titre proche");
    if (match.ingredientScore >= 0.75) reasons.push("ingrédients principaux proches");
    return "« " + (existing.title || existing.name || "Recette sans titre") + " » (" + reasons.join(" et ") + ")";
  });
  if (txt) txt.textContent = "⚠️ Recette possiblement similaire à " + titles.join(", ") + ". Vérifiez avant de l'ajouter.";
  if (box) box.style.display = "block";
}

function initPopup() {
  loadSettingsIntoForm();
  getActiveHelloFreshData().catch(function(err) {
    const titleEl = document.getElementById("page-preview-title");
    const metaEl = document.getElementById("page-preview-meta");
    if (titleEl) titleEl.textContent = "En attente d'une page HelloFresh";
    if (metaEl) metaEl.textContent = (err && err.message) ? err.message : "Ouvrez une fiche recette sur hellofresh.fr";
  });
}

document.addEventListener("click", async function(e) {
  const saveBtn = e.target.closest("#btn-save-cfg");
  if (saveBtn) {
    e.preventDefault();
    try {
      const cfg = saveSettingsFromForm();
      setStatus("✅ Paramètres enregistrés pour le foyer " + cfg.householdCode + " !");
      getActiveHelloFreshData().catch(function() {});
    } catch (err) {
      setStatus("❌ JSON Firebase invalide : " + (err && err.message ? err.message : err), true);
    }
    return;
  }

  const readBtn = e.target.closest("#btn-read-only");
  if (readBtn) {
    e.preventDefault();
    try {
      setStatus("Lecture de la page HelloFresh...");
      await getActiveHelloFreshData();
      setStatus("✅ Page relue avec succès.");
    } catch (err) {
      setStatus("❌ " + (err && err.message ? err.message : err), true);
    }
    return;
  }

  const importBtn = e.target.closest("#btn-import");
  if (importBtn) {
    e.preventDefault();
    hideDuplicateChoice();
    hideSimilarChoice();
    importBtn.disabled = true;
    try {
      const cfg = saveSettingsFromForm();
      if (!cfg.geminiApiKey) {
        throw new Error("Clé API Gemini requise : ouvrez Paramètres Firestore & Gemini pour saisir votre clé.");
      }
      setStatus("Lecture de la page et recherche de recettes similaires...");
      const rawData = await getActiveHelloFreshData();
      const candidateIngredients = rawData.structured?.ingredients || rawData.domIngredients || [];
      const preflight = await popoteCheckRecipeExistsInDb({
        title: rawData.title,
        sourceUrl: rawData.url,
        ingredients: candidateIngredients
      }, cfg, { forceRefresh: true });
      setPopupImportButtonInDb(preflight.exists, preflight.matchedRecipe, preflight.similarRecipes);
      if (!confirmSimilarBeforeAnalysis(preflight.similarRecipes || [])) {
        setStatus("Analyse annulée : vérifiez la recette similaire avant de continuer.");
        return;
      }
      setStatus("1/2 · Sélection 4 parts, lecture & Gemini...");
      const res = await popoteBuildAndPushRecipe(rawData, cfg, { forceUpdate: false });
      if (res.syncInfo && res.syncInfo.duplicateFound) {
        setPopupImportButtonInDb(true, res.syncInfo.existingRecipe || res.recipe);
        showDuplicateChoice(res.recipe, res.syncInfo.existingRecipe ? res.syncInfo.existingRecipe.title : res.recipe.title, cfg);
        setStatus("⚠️ Doublon détecté : confirmez pour remplacer.", false);
      } else if (res.syncInfo && res.syncInfo.similarFound) {
        showSimilarChoice(res.recipe, res.syncInfo.similarRecipes, cfg);
        setStatus("⚠️ Une recette proche a été trouvée. Vérifiez avant de continuer.", false);
      } else {
        setPopupImportButtonInDb(true, res.syncInfo.recipe || res.recipe);
        setStatus("✅ « " + res.recipe.title + " » envoyée (4 parts · " + res.recipe.steps.length + " étapes) !");
      }
    } catch (err) {
      setStatus("❌ " + (err && err.message ? err.message : err), true);
    } finally {
      importBtn.disabled = false;
    }
    return;
  }

  const similarAddBtn = e.target.closest("#btn-similar-add");
  if (similarAddBtn) {
    e.preventDefault();
    if (!pendingPopupSimilar) return;
    const payload = pendingPopupSimilar;
    hideSimilarChoice();
    const mainBtn = document.getElementById("btn-import");
    if (mainBtn) mainBtn.disabled = true;
    try {
      setStatus("Ajout de la recette après confirmation...");
      const saved = await popotePushRecipeToFirestore(payload.recipe, payload.cfg, { allowSimilar: true });
      setPopupImportButtonInDb(true, saved.recipe || payload.recipe);
      setStatus("✅ « " + payload.recipe.title + " » ajoutée malgré la suspicion.");
    } catch (err) {
      setStatus("❌ " + (err && err.message ? err.message : err), true);
    } finally {
      if (mainBtn) mainBtn.disabled = false;
    }
    return;
  }

  const similarCancelBtn = e.target.closest("#btn-similar-cancel");
  if (similarCancelBtn) {
    e.preventDefault();
    hideSimilarChoice();
    setStatus("Ajout annulé : la recette similaire a été conservée.");
    return;
  }

  const dupUpdateBtn = e.target.closest("#btn-dup-update");
  if (dupUpdateBtn) {
    e.preventDefault();
    if (!pendingPopupDuplicate) return;
    const payload = pendingPopupDuplicate;
    const confirmed = window.confirm("Confirmer le remplacement de la recette « " + payload.recipe.title + " » dans le foyer " + payload.cfg.householdCode + " ?");
    if (!confirmed) {
      setStatus("Remplacement annulé.");
      return;
    }
    hideDuplicateChoice();
    const mainBtn = document.getElementById("btn-import");
    if (mainBtn) mainBtn.disabled = true;
    try {
      setStatus("Remplacement de « " + payload.recipe.title + " » dans Firestore...");
      const saved = await popotePushRecipeToFirestore(payload.recipe, payload.cfg, { forceUpdate: true });
      setPopupImportButtonInDb(true, saved.recipe || payload.recipe);
      setStatus("🔄 « " + payload.recipe.title + " » remplacée !");
    } catch (err) {
      setStatus("❌ " + (err && err.message ? err.message : err), true);
    } finally {
      if (mainBtn) mainBtn.disabled = false;
    }
    return;
  }

  const dupCancelBtn = e.target.closest("#btn-dup-cancel");
  if (dupCancelBtn) {
    e.preventDefault();
    hideDuplicateChoice();
    setStatus("Import annulé : la recette existante a été conservée.");
  }
});

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initPopup);
} else {
  initPopup();
}