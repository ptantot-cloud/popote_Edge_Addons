const POPOTE_DEFAULT_CFG = {
  householdCode: "FAMILLE-TANTOT",
  geminiApiKey: "",
  firebaseConfigJson: JSON.stringify({
    apiKey: "AIzaSyAhFmPcIqw6JNYzhn7GXu9Xb3odp7pMhi8",
    authDomain: "recettefamilletantot.firebaseapp.com",
    projectId: "recettefamilletantot",
    storageBucket: "recettefamilletantot.firebasestorage.app",
    messagingSenderId: "821728171463",
    appId: "1:821728171463:web:95dad5b19974e2c022b5e2",
    measurementId: "G-3MBF9MVVET"
  })
};

const POPOTE_MODEL_CACHE_TTL_MS = 1000 * 60 * 60 * 6;
let popoteCachedModelList = null;
let popoteCachedModelAt = 0;
const popoteQuotaExhaustedModels = new Set();

const POPOTE_RECIPES_CACHE_TTL_MS = 1000 * 20;
const POPOTE_CATALOG_SHARD_SIZE = 120;
let popoteCachedRecipesByKey = new Map();

function popoteGetSavedCfgSync() {
  try {
    const raw = localStorage.getItem("popoteExtCfg");
    const parsed = raw ? JSON.parse(raw) : {};
    return Object.assign({}, POPOTE_DEFAULT_CFG, parsed || {});
  } catch (e) {
    return Object.assign({}, POPOTE_DEFAULT_CFG);
  }
}

function popoteGetSavedCfgAsync() {
  return new Promise(function(resolve) {
    const fallback = popoteGetSavedCfgSync();
    try {
      if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
        chrome.storage.local.get(["popoteExtCfg"], function(res) {
          if (chrome.runtime && chrome.runtime.lastError) {
            resolve(fallback);
            return;
          }
          const stored = res && res.popoteExtCfg && typeof res.popoteExtCfg === "object" ? res.popoteExtCfg : {};
          resolve(Object.assign({}, POPOTE_DEFAULT_CFG, fallback, stored));
        });
        return;
      }
    } catch (e) {}
    resolve(fallback);
  });
}

function popoteSaveCfg(cfgInput) {
  const codeRaw = cfgInput && cfgInput.householdCode ? cfgInput.householdCode : "FAMILLE-TANTOT";
  const code = String(codeRaw).trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "-") || "FAMILLE-TANTOT";
  const geminiApiKey = cfgInput && cfgInput.geminiApiKey ? String(cfgInput.geminiApiKey).trim() : "";
  const firebaseConfigJson = cfgInput && cfgInput.firebaseConfigJson ? String(cfgInput.firebaseConfigJson).trim() : "";
  if (firebaseConfigJson) {
    JSON.parse(firebaseConfigJson);
  }
  const cfg = { householdCode: code, geminiApiKey: geminiApiKey, firebaseConfigJson: firebaseConfigJson };
  try {
    localStorage.setItem("popoteExtCfg", JSON.stringify(cfg));
  } catch (e) {}
  try {
    if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
      chrome.storage.local.set({ popoteExtCfg: cfg }, function() {});
    }
  } catch (e) {}
  popoteCachedRecipesByKey.clear();
  return cfg;
}

function popoteGuessAisle(ingredientName) {
  const n = String(ingredientName || "").toLowerCase();
  if (/poulet|dinde|bœuf|boeuf|porc|lardon|jambon|saucisse|canard|agneau|veau|saumon|cabillaud|thon|crevette|poisson|steak/.test(n)) return "Boucherie & Poissonnerie";
  if (/lait|crème|creme|beurre|fromage|parmesan|mozzarella|burrata|chèvre|chevre|feta|yaourt|œuf|oeuf/.test(n)) return "Crèmerie & Œufs";
  if (/pain|tortilla|brioche|gnocchi|pâte feuilletée|pate feuilletee|galette/.test(n)) return "Boulangerie & Frais";
  if (/sauce|soja|pesto|moutarde|vinaigre|huile|curry|épice|epice|paprika|cumin|sel|poivre|miel|teriyaki|bouillon/.test(n)) return "Sauces & Condiments";
  if (/riz|pâte|pate|nouille|spaghetti|penne|farine|sucre|sésame|sesame|lentille|pois chiche|haricot rouge|lait de coco/.test(n)) return "Épicerie & Pâtes";
  return "Fruits & Légumes";
}

function popoteInferRecipeTags(title, subtitle, ingredients, prepTime, existingCats) {
  const text = ((title || "") + " " + (subtitle || "") + " " + (ingredients || []).map(function(i) { return i.name; }).join(" ") + " " + (existingCats || []).join(" ")).toLowerCase();
  const tags = new Set();
  if (/poulet|dinde|volaille/.test(text)) tags.add("Volaille");
  if (/bœuf|boeuf|steak|veau/.test(text)) tags.add("Bœuf");
  if (/porc|lardon|jambon|saucisse|chorizo/.test(text)) tags.add("Porc");
  if (/canard/.test(text)) tags.add("Canard");
  if (/saumon|cabillaud|thon|truite|crevette|poisson/.test(text)) tags.add("Poisson");
  if (!tags.size) tags.add("Végétarien");
  if (/soja|teriyaki|thaï|thai|udon|nouille|wok|gingembre|sésame|sesame/.test(text)) tags.add("Asiatique");
  if (/parmesan|risotto|gnocchi|pesto|burrata|mozzarella|penne|spaghetti|tagliatelle|italien/.test(text)) tags.add("Italien");
  if (/tortilla|tacos|fajita|avocat|citron vert|mexicain/.test(text)) tags.add("Mexicain");
  if (/curry|naan|tikka|masala|indien/.test(text)) tags.add("Indien");
  if (Number(prepTime) <= 25) tags.add("Rapide");
  tags.add("Familial");
  return Array.from(tags);
}

function popoteCompactRecipeText(rawText) {
  const lines = String(rawText || "")
    .split(/\r?\n/)
    .map(function(l) { return l.replace(/\s+/g, " ").trim(); })
    .filter(Boolean);
  const filtered = lines.filter(function(l) {
    return !/cookies?|politique de confidentialité|conditions générales|mentions légales|s'inscrire|connexion|panier|votre box|livraison gratuite|suivez-nous|instagram|facebook|tiktok|pinterest|youtube/i.test(l);
  });
  return filtered.join("\n").slice(0, 18000);
}

async function popoteResolveGeminiModel(apiKey) {
  const now = Date.now();
  const preferredOrder = [
    "gemini-2.0-flash-lite",
    "gemini-2.0-flash",
    "gemini-2.5-flash-lite",
    "gemini-2.5-flash",
    "gemini-flash-lite-latest",
    "gemini-flash-latest"
  ];
  const defaults = preferredOrder.filter(function(m) { return !popoteQuotaExhaustedModels.has(m); });

  let available = preferredOrder;
  if (popoteCachedModelList && (now - popoteCachedModelAt) < POPOTE_MODEL_CACHE_TTL_MS) {
    available = popoteCachedModelList;
  } else {
    try {
      const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
      const timeoutId = controller ? setTimeout(function() { controller.abort(); }, 2500) : null;
      const res = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/models?key=" + encodeURIComponent(apiKey),
        controller ? { signal: controller.signal } : undefined
      );
      if (timeoutId) clearTimeout(timeoutId);
      if (res.ok) {
        const data = await res.json();
        const names = (data.models || [])
          .filter(function(m) { return (m.supportedGenerationMethods || []).includes("generateContent"); })
          .map(function(m) { return String(m.name || "").replace(/^models\//, ""); });
        const ordered = [];
        preferredOrder.forEach(function(pref) {
          if (names.includes(pref)) ordered.push(pref);
        });
        names.forEach(function(n) {
          if (
            n.includes("flash") &&
            !/image|tts|audio|live|computer|robotics|embedding|exp/i.test(n) &&
            !ordered.includes(n)
          ) {
            ordered.push(n);
          }
        });
        if (ordered.length > 0) {
          available = ordered.slice(0, 6);
          popoteCachedModelList = available;
          popoteCachedModelAt = now;
        }
      }
    } catch (e) {}
  }

  const active = available.filter(function(m) { return !popoteQuotaExhaustedModels.has(m); });
  return active.length > 0 ? active : (defaults.length > 0 ? defaults : available);
}

function popoteExtractIngredientsFromText(pageText) {
  const fractionValues = { "½": 0.5, "⅓": 1 / 3, "⅔": 2 / 3, "¼": 0.25, "¾": 0.75, "⅕": 0.2, "⅖": 0.4, "⅗": 0.6, "⅘": 0.8, "⅙": 1 / 6, "⅚": 5 / 6, "⅛": 0.125, "⅜": 0.375, "⅝": 0.625, "⅞": 0.875 };
  const parseAmount = function(value) {
    const text = String(value || "").trim();
    const mixed = text.match(/^(\d+)\s+([½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞])$/);
    if (mixed) return Number(mixed[1]) + fractionValues[mixed[2]];
    if (Object.prototype.hasOwnProperty.call(fractionValues, text)) return fractionValues[text];
    if (/^\d+\s*\/\s*\d+$/.test(text)) {
      const parts = text.split("/");
      return Number(parts[0]) / (Number(parts[1]) || 1);
    }
    return Number(text.replace(",", "."));
  };
  const normalizeIngredientName = function(name) {
    return String(name || "").trim().replace(/^Amandes\b/i, function(match) {
      return match[0] === "A" ? "Amande" : "amande";
    });
  };
  const normalizeIngredientUnit = function(unit) {
    return String(unit || "").trim().replace(/^sachet\(s\)$/i, "sachet");
  };
  const lines = String(pageText || "")
    .split(/\r?\n/)
    .map(function(l) { return l.replace(/\s+/g, " ").trim(); })
    .filter(Boolean);
  const startIdx = lines.findIndex(function(l) { return /^ingr[ée]dients\b/i.test(l); });
  if (startIdx === -1) return [];
  const endIdx = lines.findIndex(function(l, idx) {
    return idx > startIdx && /^(instructions|pr[ée]paration|[ée]tapes(?: de pr[ée]paration)?|ustensiles|allerg[èe]nes|valeurs nutritionnelles)\b/i.test(l);
  });
  const slice = lines.slice(startIdx + 1, endIdx !== -1 ? endIdx : Math.min(lines.length, startIdx + 50));
  const out = [];
  for (let i = 0; i < slice.length; i++) {
    const cur = slice[i];
    if (/^(2\s*pers\.?|4\s*pers\.?|portions?|ingr[ée]dients?)$/i.test(cur)) continue;
    const next = slice[i + 1] || "";
    const amountPattern = "\\d+(?:\\s+[½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞])?|[½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞]|\\d+\\s*\\/\\s*\\d+|\\d+(?:[.,]\\d+)?";
    const qtyUnit = next.match(new RegExp("^(" + amountPattern + ")\\s*([a-zA-Zéèêàâîïôùûç().'-]+)?$"));
    if (qtyUnit && cur.length > 1 && !/^\d/.test(cur)) {
      const q = parseAmount(qtyUnit[1]);
      out.push({
        name: normalizeIngredientName(cur),
        quantity: Number.isFinite(q) ? Math.round(q * 100) / 100 : 1,
        unit: normalizeIngredientUnit(qtyUnit[2] || "pièce(s)"),
        aisle: popoteGuessAisle(cur)
      });
      i++;
      continue;
    }
    const inlineM = cur.match(new RegExp("^(" + amountPattern + ")\\s*(g|kg|ml|cl|l|c\\.\\s*à\\s*[sc]\\.|pièce\\(s\\)|sachet\\(s\\)|gousse\\(s\\)|botte\\(s\\)|tranche\\(s\\))?\\s+(?:de |d['’])?(.+)$", "i"));
    if (inlineM) {
      const q = parseAmount(inlineM[1]);
      out.push({
        name: normalizeIngredientName(inlineM[3]),
        quantity: Number.isFinite(q) ? Math.round(q * 100) / 100 : 1,
        unit: normalizeIngredientUnit(inlineM[2] || "pièce(s)"),
        aisle: popoteGuessAisle(inlineM[3])
      });
    }
  }
  return out;
}

function popoteNormalizeNutrition(rawNutrition) {
  if (!rawNutrition || typeof rawNutrition !== "object") return null;
  const fields = {};
  const getValue = function(value) {
    if (value && typeof value === "object") {
      const amount = value.amount ?? value.value ?? value.quantity;
      const unit = value.unit || value.unitText || value.unitCode || "";
      return amount === undefined ? "" : String(amount) + " " + unit;
    }
    return String(value ?? "").trim();
  };
  const entries = Array.isArray(rawNutrition)
    ? rawNutrition.map(function(item) {
        const key = item && (item.name || item.label || item.nutrient || item.type);
        return [String(key || ""), item && (item.amount ?? item.value ?? item.quantity)];
      })
    : Object.entries(rawNutrition);
  const normalizedEntries = entries.map(function(entry) {
    return [
      String(entry[0]).toLowerCase().replace(/[^a-z0-9]/g, ""),
      getValue(entry[1])
    ];
  });
  const findValue = function(aliases) {
    const entry = normalizedEntries.find(function(item) { return aliases.includes(item[0]); });
    return entry ? entry[1] : "";
  };
  const normalizeNumericText = function(value) {
    return String(value || "")
      .replace(/(\d),(\d{3})(?=\D|$)/g, "$1$2")
      .replace(/,/g, ".");
  };
  const parseNumber = function(value, allowedUnits, defaultUnit, convert) {
    const text = normalizeNumericText(value);
    const matches = Array.from(text.matchAll(/(\d+(?:\.\d+)?)\s*(kcal|kj|mg|g|mcg|µg)?/gi));
    for (const match of matches) {
      const unit = (match[2] || defaultUnit).toLowerCase();
      if (!allowedUnits.includes(unit)) continue;
      const number = Number(match[1]);
      if (Number.isFinite(number)) return convert(number, unit);
    }
    return null;
  };

  const energy = findValue(["energy", "calories", "calorie", "energyvalue"]);
  const energyText = normalizeNumericText(energy);
  const energyMatches = Array.from(energyText.matchAll(/(\d+(?:\.\d+)?)\s*(kcal|kj)?/gi));
  for (const match of energyMatches) {
    const unit = (match[2] || "kcal").toLowerCase();
    const value = Number(match[1]);
    if (!Number.isFinite(value)) continue;
    if (unit === "kcal" && fields.energyKcal === undefined) fields.energyKcal = value;
    if (unit === "kj" && fields.energyKJ === undefined) fields.energyKJ = value;
  }
  [
    { field: "energyKcal", aliases: ["energykcal", "calorieskcal"], units: ["kcal"], defaultUnit: "kcal" },
    { field: "energyKJ", aliases: ["energykj", "calorieskj"], units: ["kj"], defaultUnit: "kj" },
    { field: "fatG", aliases: ["fat", "fatcontent", "fatg", "totalfat"], units: ["g", "mg"], defaultUnit: "g", mg: true },
    { field: "saturatedFatG", aliases: ["saturatedfat", "saturatedfatcontent", "saturatedfatg"], units: ["g", "mg"], defaultUnit: "g", mg: true },
    { field: "carbohydratesG", aliases: ["carbohydrates", "carbohydrate", "carbohydratecontent", "carbohydratesg", "carbs"], units: ["g", "mg"], defaultUnit: "g", mg: true },
    { field: "sugarsG", aliases: ["sugar", "sugars", "sugarcontent", "sugarsg"], units: ["g", "mg"], defaultUnit: "g", mg: true },
    { field: "fiberG", aliases: ["fiber", "fibre", "fibercontent", "fibrecontent", "fiberg"], units: ["g", "mg"], defaultUnit: "g", mg: true },
    { field: "proteinG", aliases: ["protein", "proteincontent", "proteing"], units: ["g", "mg"], defaultUnit: "g", mg: true },
    { field: "saltG", aliases: ["salt", "saltcontent", "saltg"], units: ["g", "mg"], defaultUnit: "g", mg: true },
    { field: "sodiumMg", aliases: ["sodium", "sodiumcontent", "sodiummg"], units: ["mg", "g"], defaultUnit: "mg", g: true }
  ].forEach(function(spec) {
    const rawValue = findValue(spec.aliases);
    const parsedValue = parseNumber(rawValue, spec.units, spec.defaultUnit, function(value, unit) {
      if (spec.mg && unit === "mg") return value / 1000;
      if (spec.g && unit === "g") return value * 1000;
      return value;
    });
    if (parsedValue !== null) fields[spec.field] = parsedValue;
  });

  const nutritionFields = Object.keys(fields);
  if (nutritionFields.length === 0) return null;
  fields.basis = String(rawNutrition.basis || "perServing");
  return fields;
}

function popoteCalculateHealthRating(nutrition) {
  if (!nutrition || nutrition.basis !== "perServing") return null;
  const energyKcal = Number.isFinite(nutrition.energyKcal)
    ? nutrition.energyKcal
    : (Number.isFinite(nutrition.energyKJ) ? nutrition.energyKJ / 4.184 : null);
  const saltG = Number.isFinite(nutrition.saltG)
    ? nutrition.saltG
    : (Number.isFinite(nutrition.sodiumMg) ? nutrition.sodiumMg * 2.5 / 1000 : null);
  const metrics = [
    { key: "energyKcal", value: energyKcal, thresholds: [[550, 0], [700, 10], [850, 20], [Infinity, 30]] },
    { key: "fatG", value: nutrition.fatG, thresholds: [[20, 0], [30, 5], [40, 10], [Infinity, 15]] },
    { key: "saturatedFatG", value: nutrition.saturatedFatG, thresholds: [[5, 0], [10, 10], [15, 20], [Infinity, 25]] },
    { key: "sugarsG", value: nutrition.sugarsG, thresholds: [[10, 0], [20, 5], [30, 10], [Infinity, 15]] },
    { key: "saltG", value: saltG, thresholds: [[1, 0], [1.5, 10], [2, 20], [Infinity, 25]] }
  ];
  const availableMetrics = metrics.filter(function(metric) {
    return Number.isFinite(metric.value) && metric.value >= 0;
  });
  if (!Number.isFinite(energyKcal) || availableMetrics.length < 3) return null;

  const deductions = {};
  let totalDeduction = 0;
  availableMetrics.forEach(function(metric) {
    const bracket = metric.thresholds.find(function(threshold) { return metric.value <= threshold[0]; });
    deductions[metric.key] = bracket[1];
    totalDeduction += bracket[1];
  });
  const score = Math.max(0, 100 - totalDeduction);
  return {
    score: score,
    label: score >= 85 ? "Sain" : (score >= 60 ? "Bon" : "À modérer"),
    basis: "perServing",
    coverage: availableMetrics.length,
    deductions: deductions,
    method: "popote-nutrition-v1"
  };
}

async function popoteStructureWithGemini(rawData, apiKey) {
  const cleanKey = String(apiKey || "").trim();
  if (!cleanKey) {
    throw new Error("Clé API Gemini manquante : renseignez-la dans Paramètres Firestore & Gemini.");
  }

  const compactText = popoteCompactRecipeText(rawData.pageText || "");
  const fallbackStepsArr = (rawData.structured && Array.isArray(rawData.structured.steps) && rawData.structured.steps.length > 0)
    ? rawData.structured.steps
    : (Array.isArray(rawData.domSteps) ? rawData.domSteps : []);
  const fallbackIngsArr = (rawData.structured && Array.isArray(rawData.structured.ingredients) && rawData.structured.ingredients.length > 0)
    ? rawData.structured.ingredients
    : (Array.isArray(rawData.domIngredients) ? rawData.domIngredients : []);
  const displayedIngsArr = Array.isArray(rawData.domIngredients)
    && rawData.domIngredients.length > 0
    && (!fallbackIngsArr.length || rawData.domIngredients.length >= fallbackIngsArr.length)
    ? rawData.domIngredients
    : fallbackIngsArr;
  const fallbackNutrition = popoteNormalizeNutrition(
    rawData.nutrition || (rawData.structured && rawData.structured.nutrition)
  );

  const stepsHint = fallbackStepsArr.length > 0
    ? "\nÉtapes détectées (à conserver et formater toutes) :\n" + fallbackStepsArr.join("\n\n")
    : "";
  const ingsHint = fallbackIngsArr.length > 0
    ? "\nIngrédients détectés (conserver ces quantités sans les recalculer) :\n" + fallbackIngsArr.map(function(i) {
        return "- " + (i.quantity == null ? "" : i.quantity + " ") + (i.unit || "") + " " + (i.name || "");
      }).join("\n")
    : "";

  const prompt = [
    "Tu es un extracteur de recettes HelloFresh. Extrais TOUT en JSON strict et conserve les quantités affichées.",
    "Règles obligatoires :",
    "0. Conserve exactement les quantités et unités affichées dans la recette. Ne multiplie ni ne divise les quantités selon le nombre de portions.",
    "1. Ne laisse JAMAIS `ingredients` vide : extrais tous les ingrédients (nom, quantité et unité).",
    '2. Ne laisse JAMAIS `steps` vide : garde TOUTES les étapes (1 à N), formatées en "**Titre**\\n• Action".',
    "3. Si des valeurs nutritionnelles sont présentes, extrais-les sans en inventer et exprime-les par portion. Champs possibles : energyKcal, energyKJ, fatG, saturatedFatG, carbohydratesG, sugarsG, fiberG, proteinG, saltG, sodiumMg.",
    "Schéma JSON attendu :",
    "{\"title\":\"\",\"subtitle\":\"\",\"prepTime\":30,\"ingredients\":[{\"name\":\"\",\"quantity\":1,\"unit\":\"\"}],\"steps\":[\"\"],\"nutrition\":{\"energyKcal\":null,\"fatG\":null,\"proteinG\":null,\"saltG\":null,\"basis\":\"perServing\"}}",
    "Contenu :",
    compactText + ingsHint + stepsHint +
      (fallbackNutrition ? "\nValeurs nutritionnelles structurées déjà détectées :\n" + JSON.stringify(fallbackNutrition) : "")
  ].join("\n");

  const candidates = await popoteResolveGeminiModel(cleanKey);
  let data = null;
  let lastStatus = 404;
  let lastDetail = "";

  for (let i = 0; i < candidates.length; i++) {
    const model = candidates[i];
    const configs = [
      { responseMimeType: "application/json", temperature: 0, maxOutputTokens: 4096 },
      { temperature: 0, maxOutputTokens: 4096 }
    ];
    for (let cIdx = 0; cIdx < configs.length; cIdx++) {
      const res = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model) + ":generateContent?key=" + encodeURIComponent(cleanKey),
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: configs[cIdx]
          })
        }
      );
      if (res.ok) {
        data = await res.json();
        popoteCachedModelList = [model].concat(candidates.filter(function(m) { return m !== model; }));
        popoteCachedModelAt = Date.now();
        break;
      }
      lastStatus = res.status;
      try {
        const errBody = await res.json();
        if (errBody && errBody.error && errBody.error.message) {
          lastDetail = errBody.error.message;
        }
      } catch (e) {}
      if (res.status === 400 && cIdx === 0) {
        continue;
      }
      break;
    }
    if (data) break;
    if (lastStatus === 429) {
      popoteQuotaExhaustedModels.add(model);
      continue;
    }
    if (lastStatus === 503) {
      await new Promise(function(r) { setTimeout(r, 600); });
      continue;
    }
    if (lastStatus !== 404 && lastStatus !== 400) break;
  }

  if (!data) {
    const suffix = lastDetail ? " — " + lastDetail : "";
    throw new Error("Erreur Gemini (" + lastStatus + ")" + suffix);
  }

  const txt = (data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts && data.candidates[0].content.parts[0] && data.candidates[0].content.parts[0].text) || "{}";
  const cleanedTxt = txt.replace(/^```json\s*/i, "").replace(/```\s*$/i, "").trim();
  const jsonStart = cleanedTxt.indexOf("{");
  const jsonEnd = cleanedTxt.lastIndexOf("}");
  const jsonSlice = (jsonStart !== -1 && jsonEnd > jsonStart) ? cleanedTxt.slice(jsonStart, jsonEnd + 1) : cleanedTxt;
  const parsed = JSON.parse(jsonSlice);

  let rawIngs = Array.isArray(displayedIngsArr) && displayedIngsArr.length > 0
    ? displayedIngsArr
    : (Array.isArray(parsed.ingredients) ? parsed.ingredients.filter(Boolean) : []);
  if (rawIngs.length === 0 && fallbackIngsArr.length > 0) {
    rawIngs = fallbackIngsArr;
  }
  if (rawIngs.length === 0) {
    rawIngs = popoteExtractIngredientsFromText(rawData.pageText || "");
  }

  const ings = rawIngs.map(function(i) {
    if (typeof i === "string") {
      return { name: i.trim(), quantity: 1, unit: "pièce(s)", aisle: popoteGuessAisle(i) };
    }
    return {
      name: (i && i.name) ? String(i.name).trim() : "Ingrédient",
      quantity: i && i.quantity === null ? null : (Number(i && i.quantity) || 1),
      unit: (i && i.unit) ? String(i.unit).trim() : "pièce(s)",
      aisle: popoteGuessAisle(i && i.name)
    };
  }).filter(function(i) { return i.name && i.name.length > 0; });

  if (ings.length === 0) {
    throw new Error("0 ingrédient détecté par Gemini sur cette fiche HelloFresh.");
  }

  let rawSteps = Array.isArray(parsed.steps) ? parsed.steps.filter(Boolean) : [];
  if (rawSteps.length === 0 && fallbackStepsArr.length > 0) {
    rawSteps = fallbackStepsArr;
  }

  const steps = rawSteps.map(function(st) {
    const s = String(st || "").trim();
    const tm = s.match(/(\d+)\s*min/i);
    return { text: s, timerMinutes: tm ? Number(tm[1]) : 0 };
  }).filter(function(st) { return st.text.length > 0; });

  if (steps.length === 0) {
    throw new Error("0 étape détectée par Gemini sur cette fiche HelloFresh.");
  }

  const nutrition = popoteNormalizeNutrition(parsed.nutrition) || fallbackNutrition;
  const healthRating = popoteCalculateHealthRating(nutrition);
  const recipe = {
    id: "hf-" + Date.now(),
    title: (parsed.title || rawData.title || "Recette HelloFresh").trim(),
    subtitle: (parsed.subtitle || "Importée via Gemini").trim(),
    prepTime: Number(parsed.prepTime) || 30,
    servings: 4,
    categories: popoteInferRecipeTags(parsed.title, parsed.subtitle, ings, parsed.prepTime, []),
    image: rawData.image || "",
    sourceUrl: rawData.url,
    ingredients: ings,
    steps: steps
  };
  if (nutrition) recipe.nutrition = nutrition;
  if (healthRating) recipe.healthRating = healthRating;
  return recipe;
}

function popoteToFirestoreValue(val) {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === "boolean") return { booleanValue: val };
  if (typeof val === "number") return Number.isInteger(val) ? { integerValue: String(val) } : { doubleValue: val };
  if (typeof val === "string") return { stringValue: val };
  if (Array.isArray(val)) return { arrayValue: { values: val.map(popoteToFirestoreValue) } };
  if (typeof val === "object") {
    const fields = {};
    for (const entry of Object.entries(val)) fields[entry[0]] = popoteToFirestoreValue(entry[1]);
    return { mapValue: { fields: fields } };
  }
  return { stringValue: String(val) };
}

function popoteFromFirestoreValue(node) {
  if (!node || typeof node !== "object") return null;
  if ("stringValue" in node) return node.stringValue;
  if ("integerValue" in node) return Number(node.integerValue);
  if ("doubleValue" in node) return Number(node.doubleValue);
  if ("booleanValue" in node) return Boolean(node.booleanValue);
  if ("nullValue" in node) return null;
  if ("arrayValue" in node) return (node.arrayValue && node.arrayValue.values ? node.arrayValue.values : []).map(popoteFromFirestoreValue);
  if ("mapValue" in node) {
    const obj = {};
    const fields = (node.mapValue && node.mapValue.fields) ? node.mapValue.fields : {};
    for (const entry of Object.entries(fields)) obj[entry[0]] = popoteFromFirestoreValue(entry[1]);
    return obj;
  }
  return null;
}

function popoteNormalizeTitleKey(t) {
  return String(t || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/['’`]/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function popoteSimilarityTokens(text) {
  const aliases = {
    aadess: "lentille",
    cairo: "egypte",
    caire: "egypte",
    chorba: "soupe",
    egyptien: "egypte",
    egyptienne: "egypte",
    lentilles: "lentille"
  };
  const ignored = new Set(["a", "au", "aux", "avec", "comme", "dans", "de", "des", "du", "en", "et", "la", "le", "les", "un", "une"]);
  return popoteNormalizeTitleKey(text).split(/\s+/).filter(Boolean).map(function(token) {
    if (token.length > 4 && token.endsWith("s")) token = token.slice(0, -1);
    return aliases[token] || token;
  }).filter(function(token) { return !ignored.has(token); });
}

function popoteSimilarityTokenOverlap(left, right) {
  const a = new Set(left);
  const b = new Set(right);
  let shared = 0;
  a.forEach(function(token) { if (b.has(token)) shared += 1; });
  return {
    shared: shared,
    containment: Math.min(a.size, b.size) ? shared / Math.min(a.size, b.size) : 0
  };
}

function popoteRecipeIngredientNames(recipe) {
  return (Array.isArray(recipe && recipe.ingredients) ? recipe.ingredients : [])
    .map(function(ingredient) {
      return typeof ingredient === "string" ? ingredient : ingredient && (ingredient.name || ingredient.ingredient);
    })
    .map(function(name) { return String(name || "").trim(); })
    .filter(Boolean);
}

const POPOTE_SUPPORTING_INGREDIENTS = new Set([
  "ail", "beurre", "bouillon", "cannelle", "coriandre", "cumin", "eau", "echalote",
  "herbe", "huile", "laurier", "muscade", "oignon", "origan", "paprika", "persil",
  "poivre", "romarin", "sel", "thym", "vinaigre"
]);

function popoteMainRecipeIngredientNames(recipe) {
  return popoteRecipeIngredientNames(recipe).filter(function(name) {
    return !popoteSimilarityTokens(name).some(function(token) {
      return POPOTE_SUPPORTING_INGREDIENTS.has(token);
    });
  });
}

function popoteFindSimilarRecipesInList(existingRecipes, candidate) {
  const candidateTitle = popoteSimilarityTokens(candidate && (candidate.title || candidate.name));
  const candidateIngredients = popoteMainRecipeIngredientNames(candidate);
  return (Array.isArray(existingRecipes) ? existingRecipes : []).map(function(recipe) {
    const titleOverlap = popoteSimilarityTokenOverlap(
      candidateTitle,
      popoteSimilarityTokens(recipe && (recipe.title || recipe.name))
    );
    const existingIngredients = popoteMainRecipeIngredientNames(recipe);
    const ingredientPairs = [];
    candidateIngredients.forEach(function(candidateIngredient, candidateIndex) {
      const candidateTokens = popoteSimilarityTokens(candidateIngredient);
      existingIngredients.forEach(function(existingIngredient, existingIndex) {
        const overlap = popoteSimilarityTokenOverlap(candidateTokens, popoteSimilarityTokens(existingIngredient));
        if (overlap.shared >= 1 && overlap.containment >= 0.6) {
          ingredientPairs.push({ candidateIndex: candidateIndex, existingIndex: existingIndex, score: overlap.containment });
        }
      });
    });
    ingredientPairs.sort(function(a, b) { return b.score - a.score; });
    const matchedCandidateIngredients = new Set();
    const matchedExistingIngredients = new Set();
    ingredientPairs.forEach(function(pair) {
      if (matchedCandidateIngredients.has(pair.candidateIndex) || matchedExistingIngredients.has(pair.existingIndex)) return;
      matchedCandidateIngredients.add(pair.candidateIndex);
      matchedExistingIngredients.add(pair.existingIndex);
    });
    const ingredientMatches = matchedCandidateIngredients.size;
    const ingredientContainment = Math.max(candidateIngredients.length, existingIngredients.length)
      ? ingredientMatches / Math.max(candidateIngredients.length, existingIngredients.length)
      : 0;
    const titleMatch = titleOverlap.shared >= 2 && titleOverlap.containment >= 0.67;
    const ingredientsAvailable = candidateIngredients.length >= 2 && existingIngredients.length >= 2;
    const ingredientMatch = ingredientMatches >= 2 && ingredientContainment >= 0.75;
    if (!titleMatch || !ingredientsAvailable || !ingredientMatch) return null;
    return {
      recipe: recipe,
      titleScore: titleOverlap.containment,
      ingredientScore: ingredientContainment,
      score: Math.max(titleOverlap.containment, ingredientContainment)
    };
  }).filter(Boolean).sort(function(a, b) {
    return b.score - a.score;
  }).slice(0, 3);
}

function popoteNormalizeUrlKey(u) {
  const raw = String(u || "").trim();
  if (!raw) return "";
  try {
    const parsed = new URL(raw);
    const p = parsed.pathname.replace(/\/+$/, "").replace(/-[a-f0-9]{12,}$/i, "");
    return parsed.hostname.replace(/^www\./i, "").toLowerCase() + p.toLowerCase();
  } catch (e) {
    return raw.split("?")[0].replace(/\/+$/, "").toLowerCase();
  }
}

function popoteRecipeSourceId(u) {
  const normalizedUrl = String(u || "").trim().split(/[?#]/)[0].replace(/\/+$/, "");
  const lastSegment = normalizedUrl.slice(normalizedUrl.lastIndexOf("/") + 1);
  const match = lastSegment.match(/-([a-f0-9]{12,})$/i);
  return match ? match[1].toLowerCase() : "";
}

function popoteIsSameRecipe(a, b) {
  if (!a || !b) return false;
  const ta = popoteNormalizeTitleKey(a.title);
  const tb = popoteNormalizeTitleKey(b.title);
  if (ta && tb && ta === tb) {
    const ua = popoteNormalizeUrlKey(a.sourceUrl);
    const ub = popoteNormalizeUrlKey(b.sourceUrl);
    const isCatalogueUrl = function(u) { return !u || /\/store(\/|$|\?)/i.test(u) || /\/week\//i.test(u); };
    if (isCatalogueUrl(ua) || isCatalogueUrl(ub)) {
      return true;
    }
    return ua === ub;
  }
  return false;
}

let popoteCachedAuthToken = "";
let popoteCachedAuthExp = 0;

async function popoteGetFirebaseHeaders(fbCfg) {
  const headers = { "Content-Type": "application/json" };
  const now = Date.now();
  if (popoteCachedAuthToken && now < popoteCachedAuthExp) {
    headers.Authorization = "Bearer " + popoteCachedAuthToken;
    return headers;
  }
  try {
    const authRes = await fetch("https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=" + encodeURIComponent(fbCfg.apiKey), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ returnSecureToken: true })
    });
    if (authRes.ok) {
      const authData = await authRes.json();
      if (authData.idToken) {
        popoteCachedAuthToken = authData.idToken;
        popoteCachedAuthExp = now + (Number(authData.expiresIn || 3600) - 60) * 1000;
        headers.Authorization = "Bearer " + popoteCachedAuthToken;
      }
    }
  } catch (e) {}
  return headers;
}

function popoteGetHouseholdCacheKey(fbCfg, householdCode) {
  return String(fbCfg.projectId || "") + "::global_catalog::" + String(householdCode || "FAMILLE-TANTOT");
}

function popoteGetFirestoreBaseUrl(fbCfg) {
  return "https://firestore.googleapis.com/v1/projects/" + encodeURIComponent(fbCfg.projectId) + "/databases/(default)/documents";
}

async function popoteFetchHouseholdRecipes(cfg, options) {
  const opts = options || {};
  const activeCfg = cfg || (await popoteGetSavedCfgAsync());
  if (!activeCfg || !activeCfg.firebaseConfigJson) return [];
  let fbCfg = null;
  try {
    fbCfg = JSON.parse(activeCfg.firebaseConfigJson);
  } catch (e) {
    return [];
  }
  if (!fbCfg || !fbCfg.projectId) return [];
  const householdCode = activeCfg.householdCode || "FAMILLE-TANTOT";
  const cacheKey = popoteGetHouseholdCacheKey(fbCfg, householdCode);
  const now = Date.now();
  const cached = popoteCachedRecipesByKey.get(cacheKey);
  if (!opts.forceRefresh && cached && (now - cached.at) < POPOTE_RECIPES_CACHE_TTL_MS && Array.isArray(cached.recipes) && cached.recipes.length > 0) {
    return cached.recipes;
  }

  const headers = await popoteGetFirebaseHeaders(fbCfg);
  const baseUrl = popoteGetFirestoreBaseUrl(fbCfg);
  const catalogUrl = baseUrl + "/popote_global/catalog";

  try {
    const catalogRes = await fetch(catalogUrl, { headers: headers });
    if (catalogRes.ok) {
      const catalogJson = await catalogRes.json();
      const meta = popoteFromFirestoreValue({ mapValue: { fields: catalogJson.fields || {} } }) || {};

      if (meta.sharded && Number(meta.shardCount) > 0) {
        const shardCount = Number(meta.shardCount);
        const shardPromises = [];
        for (let i = 0; i < shardCount; i++) {
          const shardUrl = baseUrl + "/popote_global/catalog_shard_" + i;
          shardPromises.push(
            fetch(shardUrl, { headers: headers })
              .then(function(r) {
                if (!r.ok) throw new Error("Erreur Firestore catalog shard " + i + " (" + r.status + ")");
                return r.json();
              })
              .then(function(j) {
                const parsed = popoteFromFirestoreValue({ mapValue: { fields: j.fields || {} } }) || {};
                if (!Array.isArray(parsed.recipes)) {
                  throw new Error("Données invalides dans un shard du catalogue Firestore");
                }
                return parsed.recipes;
              })
          );
        }
        let shardArrays;
        try {
          shardArrays = await Promise.all(shardPromises);
        } catch (e) {
          if (cached && Array.isArray(cached.recipes) && cached.recipes.length > 0) return cached.recipes;
          throw e;
        }
        const merged = [];
        for (let i = 0; i < shardArrays.length; i++) {
          if (Array.isArray(shardArrays[i])) {
            for (let j = 0; j < shardArrays[i].length; j++) {
              merged.push(shardArrays[i][j]);
            }
          }
        }
        if (Number.isFinite(Number(meta.totalRecipes)) && merged.length !== Number(meta.totalRecipes)) {
          throw new Error("Catalogue Firestore incomplet : " + merged.length + " recettes chargées sur " + meta.totalRecipes);
        }
        if (merged.length > 0) {
          popoteCachedRecipesByKey.set(cacheKey, { at: now, recipes: merged });
          return merged;
        }
      } else if (Array.isArray(meta.recipes) && meta.recipes.length > 0) {
        popoteCachedRecipesByKey.set(cacheKey, { at: now, recipes: meta.recipes });
        return meta.recipes;
      }
    }

    const docUrl = baseUrl + "/popote_households/" + encodeURIComponent(householdCode);
    const getRes = await fetch(docUrl, { headers: headers });
    let existingRecipes = [];
    if (getRes.ok) {
      const docJson = await getRes.json();
      const parsedDoc = popoteFromFirestoreValue({ mapValue: { fields: docJson.fields || {} } }) || {};
      if (Array.isArray(parsedDoc.recipes)) existingRecipes = parsedDoc.recipes;
    }
    popoteCachedRecipesByKey.set(cacheKey, { at: now, recipes: existingRecipes });
    return existingRecipes;
  } catch (e) {
    if (cached && Array.isArray(cached.recipes) && cached.recipes.length > 0) return cached.recipes;
    throw e;
  }
}

async function popoteSaveCatalogSharded(fbCfg, headers, recipesArray) {
  const baseUrl = popoteGetFirestoreBaseUrl(fbCfg);
  const safeRecipes = Array.isArray(recipesArray) ? recipesArray : [];
  const shardCount = Math.max(1, Math.ceil(safeRecipes.length / POPOTE_CATALOG_SHARD_SIZE));
  const nowIso = new Date().toISOString();

  const writes = [];
  for (let i = 0; i < shardCount; i++) {
    const chunk = safeRecipes.slice(i * POPOTE_CATALOG_SHARD_SIZE, (i + 1) * POPOTE_CATALOG_SHARD_SIZE);
    const shardUrl = baseUrl + "/popote_global/catalog_shard_" + i + "?updateMask.fieldPaths=shardIndex&updateMask.fieldPaths=recipes&updateMask.fieldPaths=updatedAt";
    writes.push(
      fetch(shardUrl, {
        method: "PATCH",
        headers: headers,
        body: JSON.stringify({
          fields: {
            shardIndex: popoteToFirestoreValue(i),
            recipes: popoteToFirestoreValue(chunk),
            updatedAt: popoteToFirestoreValue(nowIso)
          }
        })
      }).then(function(r) {
        if (!r.ok) throw new Error("Erreur Firestore shard " + i + " (" + r.status + ")");
      })
    );
  }
  await Promise.all(writes);

  const metaUrl = baseUrl + "/popote_global/catalog?updateMask.fieldPaths=sharded&updateMask.fieldPaths=shardCount&updateMask.fieldPaths=totalRecipes&updateMask.fieldPaths=recipes&updateMask.fieldPaths=updatedAt";
  const metaRes = await fetch(metaUrl, {
    method: "PATCH",
    headers: headers,
    body: JSON.stringify({
      fields: {
        sharded: popoteToFirestoreValue(true),
        shardCount: popoteToFirestoreValue(shardCount),
        totalRecipes: popoteToFirestoreValue(safeRecipes.length),
        recipes: popoteToFirestoreValue([]),
        updatedAt: popoteToFirestoreValue(nowIso)
      }
    })
  });
  if (!metaRes.ok) {
    throw new Error("Erreur Firestore catalog (" + metaRes.status + ")");
  }
}

function popoteFindMatchingRecipeInList(existingRecipes, candidate) {
  const list = Array.isArray(existingRecipes) ? existingRecipes : [];
  const exact = list.find(function(r) { return popoteIsSameRecipe(r, candidate); });
  if (exact) return exact;

  const candidateSourceId = popoteRecipeSourceId(candidate && candidate.sourceUrl);
  if (candidateSourceId) {
    const bySourceId = list.find(function(recipe) {
      return popoteRecipeSourceId(recipe && recipe.sourceUrl) === candidateSourceId;
    });
    if (bySourceId) return bySourceId;
  }

  const candTitle = popoteNormalizeTitleKey(candidate && candidate.title);
  if (candTitle && candTitle.length >= 4) {
    const byTitle = list.find(function(r) {
      const rt = popoteNormalizeTitleKey(r && (r.title || r.name));
      if (!rt) return false;
      if (rt === candTitle) return true;
      if (rt.length >= 10 && candTitle.length >= 10 && (rt.includes(candTitle) || candTitle.includes(rt))) return true;
      return false;
    });
    if (byTitle) return byTitle;
  }

  const candUrl = popoteNormalizeUrlKey(candidate && candidate.sourceUrl);
  const isCatalogueUrl = function(u) { return !u || /\/store(\/|$|\?)/i.test(u) || /\/week\//i.test(u); };
  if (candUrl && !isCatalogueUrl(candUrl)) {
    const byUrl = list.find(function(r) {
      return popoteNormalizeUrlKey(r && r.sourceUrl) === candUrl;
    });
    if (byUrl) return byUrl;
  }
  return null;
}

async function popoteCheckRecipeExistsInDb(candidate, cfg, options) {
  const opts = options || {};
  const activeCfg = cfg || (await popoteGetSavedCfgAsync());
  const existingRecipes = await popoteFetchHouseholdRecipes(activeCfg, { forceRefresh: !!opts.forceRefresh });
  const matched = popoteFindMatchingRecipeInList(existingRecipes, candidate);
  const similarRecipes = matched ? [] : popoteFindSimilarRecipesInList(existingRecipes, candidate);
  return {
    exists: !!matched,
    matchedRecipe: matched || null,
    similarRecipes: similarRecipes,
    recipes: existingRecipes
  };
}

async function popotePushRecipeToFirestore(recipe, cfg, options) {
  const opts = options || {};
  const fbCfg = JSON.parse(cfg.firebaseConfigJson);
  const headers = await popoteGetFirebaseHeaders(fbCfg);
  const existingRecipes = await popoteFetchHouseholdRecipes(cfg, { forceRefresh: true });
  const matched = popoteFindMatchingRecipeInList(existingRecipes, recipe);
  if (matched && !opts.forceUpdate) {
    return { duplicateFound: true, existingRecipe: matched };
  }
  const similarRecipes = matched ? [] : popoteFindSimilarRecipesInList(existingRecipes, recipe);
  if (similarRecipes.length > 0 && !opts.allowSimilar && !opts.forceUpdate) {
    return { similarFound: true, similarRecipes: similarRecipes };
  }
  const nowIso = new Date().toISOString();
  const finalRecipe = Object.assign(
    {},
    matched || {},
    recipe,
    {
      id: matched ? matched.id : recipe.id,
      createdAt: (matched && matched.createdAt) || recipe.createdAt || nowIso,
      updatedAt: nowIso
    }
  );
  const nextRecipes = [finalRecipe].concat(existingRecipes.filter(function(r) { return r !== matched && !popoteIsSameRecipe(r, recipe); }));

  await popoteSaveCatalogSharded(fbCfg, headers, nextRecipes);

  const cacheKey = popoteGetHouseholdCacheKey(fbCfg, cfg.householdCode);
  popoteCachedRecipesByKey.set(cacheKey, { at: Date.now(), recipes: nextRecipes });
  return { updated: !!matched, recipe: finalRecipe };
}

async function popoteBuildAndPushRecipe(rawData, cfg, options) {
  const opts = options || {};
  const activeCfg = cfg || (await popoteGetSavedCfgAsync());
  const recipe = await popoteStructureWithGemini(rawData, activeCfg.geminiApiKey);
  const syncInfo = await popotePushRecipeToFirestore(recipe, activeCfg, opts);
  return { recipe: recipe, syncInfo: syncInfo, cfg: activeCfg };
}