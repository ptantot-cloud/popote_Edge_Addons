function cleanText(txt) {
  return String(txt || "").replace(/\s+/g, " ").trim();
}

function formatStepWithTitleAndBullets(stepRaw, fallbackTitle = "") {
  const rawStr = String(stepRaw || "").trim();
  if (!rawStr) return "";
  let title = cleanText(fallbackTitle).replace(/^étape\s*\d+\s*[:\-–.]?\s*/i, "").trim();
  let bodyRaw = rawStr;
  const blockLines = rawStr
    .split(/\r?\n|<br\s*\/?>|<\/li>|<\/p>|<\/h[1-6]>/i)
    .map((l) => l.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim())
    .filter(Boolean);
  if (!title && blockLines.length > 1 && blockLines[0].length <= 65 && !/[.!?]$/.test(blockLines[0])) {
    title = blockLines[0].replace(/^étape\s*\d+\s*[:\-–.]?\s*/i, "").trim();
    bodyRaw = blockLines.slice(1).join("\n");
  }
  const rawLines = bodyRaw
    .split(/\r?\n|<br\s*\/?>|<\/li>|<\/p>/i)
    .map((l) => l.replace(/<[^>]+>/g, " ").replace(/^[•\-*\d.\)\s]+/, "").replace(/\s+/g, " ").trim())
    .filter((l) => l.length > 3);
  const bullets = [];
  if (rawLines.length > 1) {
    for (const line of rawLines) {
      const sub = line
        .split(/(?<=[.!?])\s+(?=[A-ZÉÈÊÀÂÎÏÔÙÛÇ0-9])/)
        .map((s) => s.replace(/^[•\-*\s]+/, "").trim())
        .filter((s) => s.length > 3);
      if (sub.length > 1) bullets.push(...sub.map((s) => "• " + s));
      else bullets.push("• " + line);
    }
  } else {
    const cleanedBody = bodyRaw.replace(/<[^>]+>/g, " ").replace(/[*#_]/g, "").replace(/\s+/g, " ").trim();
    const sentences = cleanedBody
      .split(/(?<=[.!?])\s+(?=[A-ZÉÈÊÀÂÎÏÔÙÛÇ0-9])/)
      .map((s) => s.replace(/^[•\-*\s]+/, "").trim())
      .filter((s) => s.length > 3);
    bullets.push(...sentences.map((s) => "• " + s));
  }
  return title ? "**" + title + "**\n" + bullets.join("\n") : bullets.join("\n");
}

function removeSubscriptionAndPricePerServingDivs() {
  const corePriceEls = Array.from(document.querySelectorAll('[data-test-id="product-core-price"]'));
  for (const priceEl of corePriceEls) {
    if (!priceEl || !priceEl.parentElement) continue;
    if (priceEl.closest(".popote-card-wrap, #popote-modal-bar, #popote-recipe-bar, .popote-box-banner")) continue;
    priceEl.dataset.popoteZeroWidthPrice = "1";
    priceEl.style.setProperty("width", "0px", "important");
    priceEl.style.setProperty("min-width", "0px", "important");
    priceEl.style.setProperty("max-width", "0px", "important");
    priceEl.style.setProperty("overflow", "hidden", "important");
    priceEl.style.setProperty("padding", "0px", "important");
    priceEl.style.setProperty("margin", "0px", "important");
    priceEl.style.setProperty("flex", "0 0 0px", "important");
    priceEl.style.setProperty("opacity", "0", "important");
    priceEl.style.setProperty("pointer-events", "none", "important");
  }

  const hiddenCtas = Array.from(document.querySelectorAll(
    '[data-test-id="recipe-preview-cta"], [data-test-id*="recipe-preview-cta"], [class*="recipe-preview-cta"]'
  ));
  for (const ctaEl of hiddenCtas) {
    if (!ctaEl || !ctaEl.parentElement) continue;
    if (ctaEl.closest(".popote-card-wrap, #popote-modal-bar, #popote-recipe-bar, .popote-box-banner, .popote-db-badge")) continue;
    if (ctaEl.querySelector(".popote-card-wrap, #popote-modal-bar, #popote-recipe-bar, .popote-box-banner, .popote-db-badge")) continue;
    ctaEl.dataset.popoteHiddenCta = "1";
    ctaEl.style.setProperty("display", "none", "important");
  }

  const footerBgEls = Array.from(document.querySelectorAll(
    '[data-test-id="product-selected-footer"], [data-test-id*="product-selected-footer"], [class*="product-selected-footer"]'
  ));
  for (const bgEl of footerBgEls) {
    if (!bgEl || !bgEl.parentElement) continue;
    if (bgEl.closest(".popote-card-wrap, #popote-modal-bar, #popote-recipe-bar, .popote-box-banner, .popote-db-badge")) continue;
    bgEl.dataset.popoteClearedFooterBg = "1";
    bgEl.style.setProperty("background", "transparent", "important");
    bgEl.style.setProperty("background-color", "transparent", "important");
    bgEl.style.setProperty("background-image", "none", "important");
  }

  const targetedSelectors = Array.from(document.querySelectorAll(
    '[data-test-id*="product-selected-footer"], [class*="product-core-price"], [class*="product-selected-footer"]'
  ));
  for (const targetEl of targetedSelectors) {
    if (!targetEl || !targetEl.parentElement) continue;
    if (targetEl.closest(".popote-card-wrap, #popote-modal-bar, #popote-recipe-bar, .popote-box-banner")) continue;
    if (targetEl.querySelector(".popote-card-wrap, #popote-modal-bar, #popote-recipe-bar, .popote-box-banner")) continue;
    if (targetEl.querySelector('button, [role="button"], a[href*="/recipes/"], a[href*="/recipe/"], img')) continue;
    targetEl.dataset.popoteHiddenPrice = "1";
    targetEl.style.setProperty("display", "none", "important");
  }

  const allEls = Array.from(document.querySelectorAll("div, span, p, small, label, strong"));
  for (const el of allEls) {
    if (!el || !el.parentElement) continue;
    if (el.closest(".popote-card-wrap, #popote-modal-bar, #popote-recipe-bar, .popote-box-banner") || isInsideModalDialog(el)) continue;
    if (el.querySelector(".popote-card-wrap, #popote-modal-bar, #popote-recipe-bar, .popote-box-banner")) continue;
    if (el.querySelector("button, [role='button'], a")) continue;
    if (el.querySelector("div, section, article, ul, ol")) continue;

    const txt = cleanText(el.innerText || el.textContent || "");
    if (!txt || txt.length > 90) continue;

    const isIncludedInSub = /compris dans l['’]abonnement/i.test(txt);
    const isPlusEuroBadge = /^\+\s*[\d?.,]+\s*€(?:\s*(?:par\s*portion|\/portion|par\s*pers\.?|\/pers\.?))?$/i.test(txt)
      || /\+\s*[\d?.,]+\s*€/.test(txt);
    const isPerServingPrice = /(?:[\d?.,]+\s*€?\s*)?(?:par\s*portion|\/portion|par\s*pers\.?|\/pers\.?)/i.test(txt)
      && (/[?€]/.test(txt) || /^(?:\+\s*)?[\d?.,]+\s*(?:€\s*)?(?:par\s*portion|\/portion|par\s*pers\.?|\/pers\.?)$/i.test(txt));
    const isRemoveDishPrompt = /supprimer\s+un\s+plat\s+pour\s+pouvoir\s+ajouter/i.test(txt);

    if (isIncludedInSub || isPlusEuroBadge || isPerServingPrice || isRemoveDishPrompt) {
      el.dataset.popoteHiddenPrice = "1";
      el.style.setProperty("display", "none", "important");
    }
  }
}

function isRecipeDetailPage() {
  return /\/recipes\/[^/?#]+/i.test(window.location.pathname) && !/\/store(\/|$)/i.test(window.location.pathname);
}

function getCurrentServingsFromScope(scopeRoot) {
  const scope = scopeRoot || document;
  const activeEls = Array.from(scope.querySelectorAll(
    'button[aria-pressed="true"], button[aria-checked="true"], [role="radio"][aria-checked="true"], [data-test-id*="serving"][aria-pressed="true"], [aria-selected="true"], [data-state="checked"], [class*="active" i], [class*="selected" i]'
  ));
  for (const el of activeEls) {
    if (el.closest(".popote-card-wrap, #popote-modal-bar, #popote-recipe-bar, .popote-box-banner")) continue;
    const t = cleanText([
      el.getAttribute("aria-label"),
      el.innerText || el.textContent,
      el.getAttribute("data-test-id")
    ].filter(Boolean).join(" "));
    const m = t.match(/\b([246])\b/);
    if (m) return Number(m[1]);
  }
  return null;
}

function isFourServingLabel(value) {
  const text = cleanText(value).toLowerCase();
  return /^(?:4|4\s*(?:pers(?:onnes?)?\.?|personnes|portions?|servings?))$/i.test(text)
    || /\b4\s*(?:pers(?:onnes?)?\.?|personnes|portions?|servings?)\b/i.test(text);
}

async function ensureFourServingsSelected(containerRoot) {
  if (!isRecipeDetailPage()) return { clicked: false, servings: null };
  const scope = containerRoot && containerRoot !== document.body ? containerRoot : document;
  if (getCurrentServingsFromScope(scope) === 4) {
    return { clicked: false, servings: 4 };
  }

  const candidates = Array.from(scope.querySelectorAll('button, [role="button"], [role="radio"], label, a'));
  const targetBtn = candidates.find((el) => {
    if (el.closest(".popote-card-wrap, #popote-modal-bar, #popote-recipe-bar, .popote-box-banner, .popote-db-badge")) return false;
    if (el.offsetParent === null) return false;
    const testId = (el.getAttribute("data-test-id") || "").toLowerCase();
    const ariaLabel = cleanText(el.getAttribute("aria-label") || "").toLowerCase();
    const txt = cleanText(el.innerText || el.textContent || "").toLowerCase();
    const looksLikeServingControl =
      /serving|portion|pers|person/i.test(testId) ||
      /serving|portion|pers|person/i.test(ariaLabel) ||
      isFourServingLabel(txt);
    if (!looksLikeServingControl) return false;
    return isFourServingLabel(txt) || isFourServingLabel(ariaLabel) || /4[-_]?servings?|4[-_]?portions?|4[-_]?persons?/.test(testId);
  });

  if (!targetBtn) {
    throw new Error("Impossible de trouver le bouton « 4 personnes » sur cette recette HelloFresh.");
  }

  const pressed = targetBtn.getAttribute("aria-pressed") || targetBtn.getAttribute("aria-checked");
  if (pressed === "true") {
    return { clicked: false, servings: 4 };
  }

  try {
    targetBtn.scrollIntoView({ block: "nearest", behavior: "instant" });
    targetBtn.click();
    for (let attempt = 0; attempt < 10; attempt++) {
      await new Promise((r) => setTimeout(r, 150));
      if (getCurrentServingsFromScope(scope) === 4) {
        return { clicked: true, servings: 4 };
      }
    }
    throw new Error("HelloFresh n'a pas confirmé la sélection de « 4 personnes ».");
  } catch (e) {
    if (e instanceof Error && e.message.indexOf("HelloFresh n'a pas confirmé") === 0) throw e;
    throw new Error("Impossible de sélectionner « 4 personnes » sur cette recette HelloFresh.");
  }
}

async function ensureAllStepsExpanded(containerRoot) {
  const scope = containerRoot && containerRoot !== document.body ? containerRoot : document;
  const candidates = Array.from(scope.querySelectorAll("button, a, [role='button']"));
  const startBtn = candidates.find((el) => {
    const txt = cleanText(el.innerText || el.textContent || "").toLowerCase();
    if (!txt || txt.length > 45) return false;
    return /commencer la recette|voir toutes les étapes|mode cuisine|start cooking|afficher les étapes/.test(txt);
  });
  if (startBtn) {
    try {
      startBtn.click();
      await new Promise((r) => setTimeout(r, 220));
    } catch (e) {}
  }
}

function findActiveRecipeContainer() {
  const dialogs = Array.from(document.querySelectorAll('[role="dialog"], [aria-modal="true"], [data-test-id*="modal"], [class*="Modal"]'))
    .filter((el) => el.offsetParent !== null && (el.innerText || "").trim().length > 180);
  if (dialogs.length > 0) {
    dialogs.sort((a, b) => (b.innerText || "").length - (a.innerText || "").length);
    return dialogs[0];
  }
  return document.querySelector("main") || document.body;
}

function isModalContainer(containerRoot) {
  return Boolean(containerRoot && containerRoot !== document.body && containerRoot.tagName !== "MAIN");
}

function pickBestImageUrl(imgEl) {
  if (!imgEl) return "";
  const srcset = imgEl.getAttribute("srcset") || imgEl.getAttribute("data-srcset") || "";
  if (srcset) {
    const parts = srcset.split(",").map((p) => p.trim()).filter(Boolean);
    if (parts.length > 0) {
      const lastUrl = parts[parts.length - 1].split(/\s+/)[0];
      if (lastUrl && /^https?:\/\//i.test(lastUrl)) return lastUrl;
    }
  }
  return imgEl.currentSrc || imgEl.src || imgEl.getAttribute("data-src") || "";
}

function normalizeHelloFreshImageUrl(url) {
  const clean = String(url || "").trim();
  if (!clean) return "";
  return clean.replace(/([/,_])w_\d+(?=[/,_]|$)/i, "$1w_1200");
}

function extractHeroDishImage(containerRoot, recipeTitle = "") {
  const scope = containerRoot || document;
  const titleTokens = cleanText(recipeTitle)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 4);

  const candidates = [];

  const imgs = Array.from(scope.querySelectorAll("img"));
  for (const img of imgs) {
    const src = pickBestImageUrl(img);
    if (!src || !/^https?:\/\//i.test(src)) continue;

    const lowerSrc = src.toLowerCase();
    if (/logo|icon|badge|avatar|sprite|flag|nutrition|utensil|ingredient|step|promo|banner/i.test(lowerSrc)) {
      continue;
    }
    if (img.closest('header, nav, footer, aside, [data-test-id*="related"], [data-test-id*="carousel"], [class*="Related"], [class*="Carousel"], [class*="upsell"], [class*="Upsell"]')) {
      continue;
    }

    const rect = img.getBoundingClientRect();
    const w = Math.max(rect.width || 0, img.naturalWidth || 0);
    const h = Math.max(rect.height || 0, img.naturalHeight || 0);
    if ((w > 0 && w < 220) || (h > 0 && h < 140)) continue;

    let score = (w * h) / 1500;
    if (/recipes\/image|hellofresh_s3|media\.hellofresh\.com/i.test(lowerSrc)) score += 500;
    if (/hero|dish|recipe|main/i.test(lowerSrc)) score += 120;

    const altNorm = cleanText(img.alt || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
    let matchedTokens = 0;
    for (const tok of titleTokens) {
      if (altNorm.includes(tok)) matchedTokens += 1;
    }
    score += matchedTokens * 180;

    if (rect.top >= -100 && rect.top < 900) score += 200;
    else if (rect.top >= 900) score -= 250;

    candidates.push({ url: normalizeHelloFreshImageUrl(src), score, matchedTokens });
  }

  candidates.sort((a, b) => b.score - a.score);
  if (candidates.length > 0 && candidates[0].score > 200) {
    return candidates[0].url;
  }

  try {
    const ldScripts = Array.from(document.querySelectorAll('script[type="application/ld+json"]'));
    for (const s of ldScripts) {
      const parsed = JSON.parse(s.textContent || "null");
      const items = Array.isArray(parsed) ? parsed : (parsed && parsed["@graph"]) ? parsed["@graph"] : [parsed];
      const rec = items.find((it) => it && (it["@type"] === "Recipe" || (Array.isArray(it["@type"]) && it["@type"].includes("Recipe"))));
      if (rec && rec.image) {
        const ldImg = Array.isArray(rec.image) ? (rec.image[0]?.url || rec.image[0]) : (rec.image?.url || rec.image);
        if (typeof ldImg === "string" && /^https?:\/\//i.test(ldImg)) {
          return normalizeHelloFreshImageUrl(ldImg);
        }
      }
    }
  } catch (e) {}

  const ogImgEl = document.querySelector('meta[property="og:image"], meta[name="twitter:image"]');
  const ogImgUrl = ogImgEl ? cleanText(ogImgEl.getAttribute("content") || ogImgEl.content || "") : "";
  if (ogImgUrl && /^https?:\/\//i.test(ogImgUrl) && !/logo|icon|avatar|sprite|1x1/i.test(ogImgUrl)) {
    return normalizeHelloFreshImageUrl(ogImgUrl);
  }

  return candidates[0]?.url || "";
}

function normalizeTitleForMatch(s) {
  return String(s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function isRecipeObjectCandidate(obj) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return false;
  const hasName = typeof (obj.name || obj.title) === "string" && (obj.name || obj.title).trim().length >= 3;
  const hasSteps = Array.isArray(obj.steps) && obj.steps.length > 0;
  const hasIngs = Array.isArray(obj.ingredients) && obj.ingredients.length > 0;
  return hasName && (hasSteps || hasIngs);
}

function findRecipeInObjectGraph(rootObj, targetTitleOrSlug = "", maxDepth = 12) {
  if (!rootObj || typeof rootObj !== "object") return null;
  const normTarget = normalizeTitleForMatch(targetTitleOrSlug);
  const visited = new WeakSet();
  let bestWithSteps = null;
  let bestFallback = null;

  function scoreCandidate(node) {
    let score = 0;
    if (Array.isArray(node.steps) && node.steps.length > 0) score += 100 + node.steps.length * 5;
    if (Array.isArray(node.ingredients) && node.ingredients.length > 0) score += 30;
    const nodeName = normalizeTitleForMatch(node.name || node.title || "");
    const nodeSlug = normalizeTitleForMatch(node.slug || node.id || "");
    if (normTarget) {
      if (nodeName && (nodeName === normTarget || nodeName.includes(normTarget) || normTarget.includes(nodeName))) {
        score += 200;
      } else if (nodeSlug && (nodeSlug.includes(normTarget) || normTarget.includes(nodeSlug))) {
        score += 180;
      } else {
        score -= 80;
      }
    }
    return score;
  }

  function walk(node, depth) {
    if (!node || typeof node !== "object" || depth > maxDepth) return;
    if (visited.has(node)) return;
    visited.add(node);

    if (isRecipeObjectCandidate(node)) {
      const sc = scoreCandidate(node);
      if (Array.isArray(node.steps) && node.steps.length > 0) {
        if (!bestWithSteps || sc > bestWithSteps.score) {
          bestWithSteps = { node, score: sc };
        }
      } else if (!bestFallback || sc > bestFallback.score) {
        bestFallback = { node, score: sc };
      }
    }

    if (Array.isArray(node)) {
      for (let i = 0; i < Math.min(node.length, 80); i++) {
        walk(node[i], depth + 1);
      }
    } else {
      const keys = Object.keys(node);
      for (let i = 0; i < Math.min(keys.length, 80); i++) {
        const k = keys[i];
        if (k === "_owner" || k === "stateNode" || k === "return" || k === "alternate" || k === "child" || k === "sibling") continue;
        walk(node[k], depth + 1);
      }
    }
  }

  walk(rootObj, 0);
  if (bestWithSteps && (!normTarget || bestWithSteps.score > 50)) return bestWithSteps.node;
  if (bestFallback && (!normTarget || bestFallback.score > 50)) return bestFallback.node;
  return bestWithSteps ? bestWithSteps.node : null;
}

function extractRecipeFromReactFiber(domEl, targetTitle = "") {
  if (!domEl) return null;
  let cur = domEl;
  for (let up = 0; up < 8 && cur && cur !== document.body; up++) {
    try {
      const keys = Object.keys(cur);
      for (const k of keys) {
        if (k.startsWith("__reactProps$") || k.startsWith("__reactFiber$")) {
          const val = cur[k];
          const found = findRecipeInObjectGraph(val, targetTitle, 10);
          if (found && Array.isArray(found.steps) && found.steps.length > 0) {
            return found;
          }
          if (found && !cur.__popotePartialRecipe) {
            cur.__popotePartialRecipe = found;
          }
        }
      }
    } catch (e) {}
    cur = cur.parentElement;
  }
  return null;
}

function extractFromNextDataFromDoc(docRoot, targetSlugOrTitle = "") {
  try {
    const scope = docRoot || document;
    const scriptEl = scope.getElementById("__NEXT_DATA__");
    if (scriptEl) {
      const data = JSON.parse(scriptEl.textContent || "{}");
      const found = findRecipeInObjectGraph(data, targetSlugOrTitle, 14);
      if (found) return found;
    }

    const scripts = Array.from(scope.querySelectorAll("script"));
    for (const s of scripts) {
      const txt = s.textContent || "";
      if (!txt || txt.length < 100 || txt.length > 2500000) continue;
      if (s.type === "application/ld+json") {
        try {
          const ld = JSON.parse(txt);
          const items = Array.isArray(ld) ? ld : (ld && ld["@graph"] ? ld["@graph"] : [ld]);
          const rec = items.find((it) => it && (it["@type"] === "Recipe" || (Array.isArray(it["@type"]) && it["@type"].includes("Recipe"))));
          if (rec && Array.isArray(rec.recipeInstructions) && rec.recipeInstructions.length > 0) {
            return {
              name: rec.name || "",
              headline: rec.description || "",
              prepTime: rec.totalTime || rec.prepTime || "30",
              imageUrl: Array.isArray(rec.image) ? (rec.image[0]?.url || rec.image[0]) : (rec.image?.url || rec.image || ""),
              nutrition: rec.nutrition || rec.nutritionInformation || null,
              ingredients: (rec.recipeIngredient || []).map((line, idx) => ({ id: String(idx), name: String(line) })),
              yields: [{ yields: 4, ingredients: (rec.recipeIngredient || []).map((line, idx) => ({ id: String(idx), name: String(line), amount: 1, unit: "" })) }],
              steps: rec.recipeInstructions.map((st, idx) => ({
                index: idx + 1,
                title: typeof st === "object" ? (st.name || "") : "",
                instructions: typeof st === "string" ? st : (st.text || st.description || "")
              }))
            };
          }
        } catch (e) {}
      } else if (txt.includes('"steps"') && txt.includes('"ingredients"')) {
        try {
          const firstBrace = txt.indexOf("{");
          const lastBrace = txt.lastIndexOf("}");
          if (firstBrace !== -1 && lastBrace > firstBrace) {
            const parsed = JSON.parse(txt.slice(firstBrace, lastBrace + 1));
            const found = findRecipeInObjectGraph(parsed, targetSlugOrTitle, 14);
            if (found && Array.isArray(found.steps) && found.steps.length > 0) return found;
          }
        } catch (e) {}
      }
    }
    return null;
  } catch (e) { return null; }
}

function parseNextRecipeToStructured(nextRecipe, fallbackTitle, fallbackImage) {
  if (!nextRecipe) return null;
  const yields4 = (nextRecipe.yields || []).find((y) => Number(y.yields) === 4) || (nextRecipe.yields || [])[0];
  const ingMap = new Map();
  for (const ing of nextRecipe.ingredients || []) {
    if (ing && (ing.id || ing.name)) ingMap.set(ing.id || ing.name, ing.name || ing.title || "");
  }
  const rawYieldIngs = (yields4 && Array.isArray(yields4.ingredients) && yields4.ingredients.length > 0)
    ? yields4.ingredients
    : (nextRecipe.ingredients || []).map((ing) => ({ id: ing.id, name: ing.name, amount: ing.amount || 1, unit: ing.unit || "pièce(s)" }));

  const ingredients = rawYieldIngs.map((yi) => {
    const parsedAmount = parseHelloFreshIngredientAmount(yi.amount);
    return {
      name: normalizeHelloFreshIngredientName(ingMap.get(yi.id) || yi.name || "Ingrédient"),
      quantity: parsedAmount ? parsedAmount.quantity : 1,
      unit: normalizeHelloFreshIngredientUnit((parsedAmount && parsedAmount.unit) || yi.unit || "pièce(s)")
    };
  });
  const steps = (nextRecipe.steps || []).map((st) => {
    if (typeof st === "string") return formatStepWithTitleAndBullets(st, "");
    const rawStep = Array.isArray(st.instructions)
      ? st.instructions.join("\n")
      : (st.instructions || st.description || st.text || st.body || "");
    return formatStepWithTitleAndBullets(rawStep, st.title || st.heading || st.name || "");
  }).filter(Boolean);
  const imgPath = nextRecipe.imagePath ? "https://media.hellofresh.com/q_100,w_1200,f_auto,c_limit,fl_lossy" + nextRecipe.imagePath : "";
  const imgUrl = nextRecipe.imageUrl || nextRecipe.image || imgPath || fallbackImage || "";
  return {
    title: nextRecipe.name || nextRecipe.title || fallbackTitle || "Recette HelloFresh",
    subtitle: nextRecipe.headline || nextRecipe.subtitle || "",
    prepTime: parseInt(String(nextRecipe.prepTime || "30").replace(/\D/g, ""), 10) || 30,
    servings: 4,
    image: imgUrl,
    categories: (nextRecipe.cuisines || []).map((c) => c.name || c).filter(Boolean),
    ingredients,
    steps,
    nutrition: typeof popoteNormalizeNutrition === "function"
      ? popoteNormalizeNutrition(nextRecipe.nutrition || nextRecipe.nutritionInformation || nextRecipe.nutritionalInformation || nextRecipe.nutritionPerServing)
      : null
  };
}

function parseHelloFreshIngredientAmount(value) {
  const qualitative = String(value == null ? "" : value).match(/selon\s+le\s+go[uû]t|(?:à|au)\s+votre\s+go[uû]t|(?:à|au)\s+go[uû]t/i);
  if (qualitative) return { quantity: null, unit: "selon le goût" };

  const fractionValues = { "½": 0.5, "⅓": 1 / 3, "⅔": 2 / 3, "¼": 0.25, "¾": 0.75, "⅕": 0.2, "⅖": 0.4, "⅗": 0.6, "⅘": 0.8, "⅙": 1 / 6, "⅚": 5 / 6, "⅛": 0.125, "⅜": 0.375, "⅝": 0.625, "⅞": 0.875 };
  const text = String(value == null ? "" : value).trim();
  const amountWithUnit = text.match(/^(\d+(?:\s+[½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞])?|[½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞]|\d+\s*\/\s*\d+|\d+(?:[.,]\d+)?)(?:\s+(.+))?$/);
  if (!amountWithUnit) return null;
  const amountText = amountWithUnit[1].trim();
  const unit = cleanText(amountWithUnit[2] || "").replace(/^sachet\(s\)$/i, "sachet");
  const mixed = amountText.match(/^(\d+)\s+([½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞])$/);
  if (mixed) return { quantity: Number(mixed[1]) + fractionValues[mixed[2]], unit: unit };
  const fraction = amountText.match(/^(\d+)\s*\/\s*(\d+)$/);
  if (fraction) return { quantity: Number(fraction[1]) / Number(fraction[2]), unit: unit };
  if (Object.prototype.hasOwnProperty.call(fractionValues, amountText)) {
    return { quantity: fractionValues[amountText], unit: unit };
  }
  return {
    quantity: Number(amountText.replace(",", ".")),
    unit: unit
  };
}

function normalizeHelloFreshIngredientName(name) {
  return cleanText(name).replace(/^Amandes\b/i, function(match) {
    return match[0] === "A" ? "Amande" : "amande";
  });
}

function normalizeHelloFreshIngredientUnit(unit) {
  return cleanText(unit).replace(/^sachet\(s\)$/i, "sachet");
}

function splitHelloFreshIngredientUnit(name, fallbackUnit) {
  const match = String(name || "").match(/^(sachet(?:\(s\)|s)?)\s+(.+)$/i);
  if (!match) return { name: normalizeHelloFreshIngredientName(name), unit: fallbackUnit };
  return {
    name: normalizeHelloFreshIngredientName(match[2]),
    unit: normalizeHelloFreshIngredientUnit(match[1])
  };
}

function extractStructuredDomIngredients(containerRoot) {
  const scope = containerRoot || document;
  const results = [];
  const seen = new Set();

  const nodes = Array.from(scope.querySelectorAll(
    '[data-test-id*="ingredient-item"], [data-test-id*="ingredients-list"] li, [class*="IngredientItem"], [class*="ingredient-item"]'
  ));
  for (const node of nodes) {
    if (node.closest(".popote-card-wrap, #popote-modal-bar, #popote-recipe-bar, .popote-box-banner")) continue;
    const parts = Array.from(node.querySelectorAll("p, span, div"))
      .filter((el) => el.children.length === 0)
      .map((el) => cleanText(el.textContent || ""))
      .filter(Boolean);
    const line = parts.length >= 2 ? parts.join(" — ") : cleanText(node.textContent || "");
    if (!line || line.length < 2 || line.length > 160) continue;
    if (/^(ingrédients|ingredients|portions?)$/i.test(line)) continue;

    let quantity = 1;
    let unit = "pièce(s)";
    let name = line;

    if (parts.length >= 2) {
      const amountPartIndex = parts.findIndex(function(part) {
        return parseHelloFreshIngredientAmount(part) !== null;
      });
      if (amountPartIndex !== -1) {
        const parsedAmount = parseHelloFreshIngredientAmount(parts[amountPartIndex]);
        quantity = parsedAmount.quantity;
        unit = normalizeHelloFreshIngredientUnit(parsedAmount.unit || "pièce(s)");
        const nameAndUnit = splitHelloFreshIngredientUnit(
          parts.filter(function(_part, index) { return index !== amountPartIndex; }).join(" "),
          unit
        );
        name = nameAndUnit.name;
        unit = nameAndUnit.unit;
      }
    }

    if (name === line) {
      const inline = line.match(/^(\d+\s*\/\s*\d+|[½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞]|\d+(?:[.,]\d+)?(?:\s+[½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞])?)(?:\s*(g|kg|ml|cl|l|c\.\s*à\s*[sc]\.|pièce(?:\(s\)|s)?|gousse(?:\(s\)|s)?|sachet(?:\(s\)|s)?|botte(?:\(s\)|s)?|tranche(?:\(s\)|s)?))?\s+(.+)$/i);
      if (inline) {
        const parsedAmount = parseHelloFreshIngredientAmount(inline[1]);
        if (parsedAmount) {
          quantity = parsedAmount.quantity;
          unit = normalizeHelloFreshIngredientUnit(inline[2] || "pièce(s)");
          name = normalizeHelloFreshIngredientName(inline[3]);
        }
      } else {
        const parsedAmount = parseHelloFreshIngredientAmount(line);
        if (parsedAmount && parsedAmount.quantity === null) {
          quantity = null;
          unit = parsedAmount.unit;
          name = cleanText(line.replace(/selon\s+le\s+go[uû]t|(?:à|au)\s+votre\s+go[uû]t|(?:à|au)\s+go[uû]t/i, ""));
        }
      }
    }

    const key = normalizeTitleForMatch(name) + "|" + quantity + "|" + unit.toLowerCase();
    if (!name || seen.has(key)) continue;
    seen.add(key);
    results.push({
      name,
      quantity: quantity === null ? null : Math.round(quantity * 100) / 100,
      unit
    });
  }
  return results;
}

function extractStructuredDomSteps(containerRoot) {
  const scope = containerRoot || document;
  const results = [];
  const seen = new Set();

  function addStep(rawHtmlOrText, titleHint = "") {
    const formatted = formatStepWithTitleAndBullets(rawHtmlOrText, titleHint);
    if (formatted && formatted.length > 15 && !seen.has(formatted)) {
      seen.add(formatted);
      results.push(formatted);
    }
  }

  const stepNodes = Array.from(scope.querySelectorAll(
    '[data-test-id*="instruction-step"], [data-test-id*="recipe-step"], [data-test-id*="cooking-step"], [class*="InstructionStep"], [class*="instruction-step"], [class*="RecipeStep"]'
  ));
  for (const node of stepNodes) {
    const headingEl = node.querySelector("h2, h3, h4, strong, [data-test-id*='title']");
    const stepTitle = headingEl ? cleanText(headingEl.textContent) : "";
    addStep(node.innerHTML || node.innerText || "", stepTitle);
  }
  if (results.length > 0) return results;

  const headings = Array.from(scope.querySelectorAll("h1, h2, h3, h4, p, div, span"));
  const prepHeading = headings.find((el) => {
    if (el.children && el.children.length > 2) return false;
    const t = cleanText(el.textContent || "");
    return /^(instructions|préparation|étapes de préparation|étapes)$/i.test(t);
  });
  if (prepHeading) {
    let section = prepHeading.parentElement;
    for (let i = 0; i < 4 && section && section !== scope && section !== document.body; i++) {
      const lis = Array.from(section.querySelectorAll("ol > li, ul > li"));
      if (lis.length >= 2) {
        for (const li of lis) {
          const h = li.querySelector("h3, h4, strong");
          addStep(li.innerHTML || li.innerText || "", h ? cleanText(h.textContent) : "");
        }
        if (results.length > 0) return results;
      }
      const blocks = Array.from(section.children || []).filter((ch) => ch !== prepHeading && cleanText(ch.innerText || "").length > 35);
      if (blocks.length >= 2 && blocks.length <= 12) {
        for (const blk of blocks) {
          const h = blk.querySelector("h3, h4, strong");
          addStep(blk.innerHTML || blk.innerText || "", h ? cleanText(h.textContent) : "");
        }
        if (results.length > 0) return results;
      }
      section = section.parentElement;
    }
  }

  return results;
}

async function extractHelloFreshPage(preferredTitle = "") {
  const activeContainer = findActiveRecipeContainer();
  const servingState = await ensureFourServingsSelected(activeContainer);
  await ensureAllStepsExpanded(activeContainer);
  const refreshedContainer = findActiveRecipeContainer();
  const modalActive = isModalContainer(refreshedContainer);
  const h1 = refreshedContainer.querySelector("h1, h2") || document.querySelector("h1");
  const title = cleanText(preferredTitle || (h1 ? h1.textContent : document.title.replace(/\|.*$/, "")));
  const pathParts = window.location.pathname.split("/").filter(Boolean);
  const lastSeg = (pathParts[pathParts.length - 1] || "").replace(/[^a-z0-9-]/gi, "");
  const slugGuess = (!modalActive && lastSeg && !/^store$/i.test(lastSeg)) ? lastSeg : "";

  const fiberRecipe = extractRecipeFromReactFiber(refreshedContainer, title);
  const nextRecipe = fiberRecipe || extractFromNextDataFromDoc(document, slugGuess || title);
  const heroImage = extractHeroDishImage(refreshedContainer, title) || extractHeroDishImage(document, title);
  const structured = parseNextRecipeToStructured(nextRecipe, title, heroImage);
  const domSteps = extractStructuredDomSteps(refreshedContainer);
  const domIngredients = extractStructuredDomIngredients(refreshedContainer);

  let finalStructured = structured;
  if (!finalStructured && (domIngredients.length > 0 || domSteps.length > 0)) {
    finalStructured = {
      title,
      subtitle: "",
      prepTime: 30,
      servings: 4,
      image: heroImage,
      categories: [],
      ingredients: domIngredients,
      steps: domSteps
    };
  } else if (finalStructured) {
    finalStructured.servings = 4;
    if (domSteps.length > (finalStructured.steps || []).length) finalStructured.steps = domSteps;
    if (domIngredients.length >= (finalStructured.ingredients || []).length && domIngredients.length > 0) {
      finalStructured.ingredients = domIngredients;
    }
    if (heroImage) finalStructured.image = heroImage;
  }

  const rawText = (refreshedContainer.innerText || document.body.innerText || "");
  const pageText = typeof popoteCompactRecipeText === "function" ? popoteCompactRecipeText(rawText) : rawText.slice(0, 22000);
  return {
    url: window.location.href,
    title: finalStructured?.title || title,
    image: finalStructured?.image || heroImage,
    servings: 4,
    servingClicked: servingState.clicked,
    domSteps,
    domIngredients,
    structured: finalStructured,
    pageText
  };
}

function setPopoteActionButtonState(btn, exists, opts) {
  if (!btn) return;
  const options = opts || {};
  const defaultLabel = options.defaultLabel || "Envoyer vers Popote";
  const existsLabel = options.existsLabel || "Envoyer vers Popote · Déjà en base";
  const matchedTitle = options.matchedTitle || "";
  if (exists) {
    const matchedRecipe = options.matchedRecipe || {};
    const updatedAt = matchedRecipe.updatedAt
      || matchedRecipe.modifiedAt
      || matchedRecipe.lastModifiedAt
      || matchedRecipe.dateModified;
    const createdAt = matchedRecipe.createdAt || matchedRecipe.dateCreated;
    const dateValue = updatedAt || createdAt;
    const date = dateValue && typeof dateValue === "object" && Number.isFinite(dateValue.seconds)
      ? new Date(dateValue.seconds * 1000)
      : dateValue ? new Date(dateValue) : null;
    const dateLabel = updatedAt ? "modifiée le" : "ajoutée le";
    const formattedDate = date && Number.isFinite(date.getTime()) ? date.toLocaleDateString("fr-FR") : "";
    btn.dataset.popoteInDb = "1";
    btn.style.setProperty("background", "#dc2626", "important");
    btn.style.setProperty("background-color", "#dc2626", "important");
    btn.style.setProperty("color", "#ffffff", "important");
    btn.textContent = existsLabel + (formattedDate ? " · " + dateLabel + " " + formattedDate : "");
    btn.title = "Déjà présente dans Firestore" + (matchedTitle ? " : " + matchedTitle : "")
      + (formattedDate ? " · " + dateLabel + " " + date.toLocaleString("fr-FR") : "");
  } else if (options.similarRecipes && options.similarRecipes.length > 0) {
    const similarTitle = options.similarRecipes[0].recipe?.title || options.similarRecipes[0].recipe?.name || "";
    btn.dataset.popoteInDb = "similar";
    btn.style.setProperty("background", "#d97706", "important");
    btn.style.setProperty("background-color", "#d97706", "important");
    btn.style.setProperty("color", "#ffffff", "important");
    btn.textContent = "Envoyer vers Popote · Suspicion de doublon";
    btn.title = describePopoteSimilarRecipes(options.similarRecipes)
      + (similarTitle ? " Première correspondance : " + similarTitle : "");
  } else {
    btn.dataset.popoteInDb = "0";
    btn.style.setProperty("background", "#4f46e5", "important");
    btn.style.setProperty("background-color", "#4f46e5", "important");
    btn.style.setProperty("color", "#ffffff", "important");
    btn.textContent = defaultLabel;
    btn.title = "";
  }
}

function describePopoteSimilarRecipes(similarRecipes) {
  return "⚠️ Recette possiblement similaire à " + similarRecipes.map(function(match) {
    const recipe = match.recipe || {};
    const reasons = [];
    if (match.titleScore >= 0.67) reasons.push("titre proche");
    if (match.ingredientScore >= 0.75) reasons.push("ingrédients principaux proches");
    return "« " + (recipe.title || recipe.name || "Recette sans titre") + " » (" + reasons.join(" et ") + ")";
  }).join(", ") + ".";
}

function attachDuplicateConfirmation(opts) {
  const { dupBox, dupText, btnUpdate, btnCancel, statusSpan, actionBtn, actionBtnOpts, onDone } = opts;
  let pendingDup = null;

  function hideDup() {
    pendingDup = null;
    dupBox.style.display = "none";
  }

  function showDup(payload) {
    pendingDup = payload;
    btnUpdate.textContent = "🔄 Remplacer";
    const label = payload.syncInfo && payload.syncInfo.existingRecipe && payload.syncInfo.existingRecipe.title
      ? payload.syncInfo.existingRecipe.title
      : payload.recipe.title;
    dupText.textContent = "« " + label + " » existe déjà. Remplacer la recette ?";
    dupBox.style.display = "block";
    if (actionBtn) {
      setPopoteActionButtonState(actionBtn, true, Object.assign({}, actionBtnOpts || {}, {
        matchedTitle: label,
        matchedRecipe: payload.syncInfo && payload.syncInfo.existingRecipe
      }));
    }
  }

  function showSimilar(payload) {
    pendingDup = Object.assign({ similar: true }, payload);
    const titles = (payload.syncInfo.similarRecipes || []).map(function(match) {
      const recipe = match.recipe || {};
      const reasons = [];
      if (match.titleScore >= 0.67) reasons.push("titre proche");
      if (match.ingredientScore >= 0.75) reasons.push("ingrédients principaux proches");
      return "« " + (recipe.title || recipe.name || "Recette sans titre") + " » (" + reasons.join(" et ") + ")";
    });
    dupText.textContent = "⚠️ Recette possiblement similaire à " + titles.join(", ") + ". L'ajouter quand même ?";
    btnUpdate.textContent = "Ajouter quand même";
    dupBox.style.display = "block";
    if (actionBtn) {
      setPopoteActionButtonState(actionBtn, false, Object.assign({}, actionBtnOpts || {}, {
        similarRecipes: payload.syncInfo.similarRecipes
      }));
    }
  }

  btnCancel.addEventListener("click", function(ev) {
    ev.preventDefault();
    ev.stopPropagation();
    const wasSimilar = pendingDup && pendingDup.similar;
    hideDup();
    statusSpan.textContent = wasSimilar
      ? "Ajout annulé : la recette similaire a été conservée."
      : "Remplacement annulé.";
  });

  btnUpdate.addEventListener("click", async function(ev) {
    ev.preventDefault();
    ev.stopPropagation();
    if (!pendingDup) return;
    const payload = pendingDup;
    if (!payload.similar) {
      const confirmed = window.confirm("Confirmer le remplacement de « " + payload.recipe.title + " » dans le foyer " + payload.cfg.householdCode + " ?");
      if (!confirmed) {
        statusSpan.textContent = "Remplacement annulé.";
        return;
      }
    }
    hideDup();
    statusSpan.textContent = payload.similar ? "Ajout après confirmation..." : "Remplacement en cours...";
    try {
      const saved = await popotePushRecipeToFirestore(payload.recipe, payload.cfg, payload.similar ? { allowSimilar: true } : { forceUpdate: true });
      statusSpan.textContent = payload.similar
        ? "✅ « " + payload.recipe.title + " » ajoutée malgré la suspicion."
        : "🔄 « " + payload.recipe.title + " » remplacée !";
      if (actionBtn) {
        setPopoteActionButtonState(actionBtn, true, Object.assign({}, actionBtnOpts || {}, {
          matchedTitle: payload.recipe.title,
          matchedRecipe: saved.recipe
        }));
      }
      if (typeof onDone === "function") onDone(true);
    } catch (err) {
      statusSpan.textContent = "❌ " + (err && err.message ? err.message : err);
      if (typeof onDone === "function") onDone(false);
    }
  });

  return { showDup: showDup, showSimilar: showSimilar, hideDup: hideDup };
}

function buildUnifiedPopoteContainer(config) {
  const opts = config || {};
  const isCardOrBox = opts.boxClass === "popote-card-wrap" || opts.boxClass === "popote-box-banner";
  const box = document.createElement("div");
  box.className = opts.boxClass || "popote-unified-box";
  if (opts.id) box.id = opts.id;
  box.style.cssText = isCardOrBox
    ? "display:flex;flex-direction:column;align-items:stretch;justify-content:center;gap:6px;margin:8px 0 0 0;padding:8px;border-radius:10px;background:#eff6ff;border:1px solid #bfdbfe;color:#1e1b4b;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;width:100%;box-sizing:border-box;position:relative;z-index:2;text-align:center;"
    : "display:flex;flex-direction:column;align-items:center;justify-content:center;gap:7px;margin:10px 0;padding:10px 12px;border-radius:10px;background:#eff6ff;border:1px solid #bfdbfe;color:#1e1b4b;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;width:100%;box-sizing:border-box;position:relative;z-index:2;text-align:center;";

  const row = document.createElement("div");
  row.style.cssText = isCardOrBox
    ? "display:flex;flex-direction:column;align-items:stretch;justify-content:center;gap:6px;width:100%;box-sizing:border-box;"
    : "display:flex;align-items:center;justify-content:center;gap:8px;flex-wrap:wrap;width:100%;";

  const btn = document.createElement("button");
  btn.type = "button";
  if (opts.btnId) btn.id = opts.btnId;
  if (opts.btnClass) btn.className = opts.btnClass;
  btn.textContent = "Envoyer vers Popote";
  btn.style.cssText = isCardOrBox
    ? "background:#4f46e5;color:#fff;border:none;border-radius:8px;padding:8px 12px;font-size:12px;font-weight:700;cursor:pointer;transition:background 0.15s ease;width:100%;box-sizing:border-box;display:block;"
    : "background:#4f46e5;color:#fff;border:none;border-radius:8px;padding:8px 12px;font-size:12px;font-weight:700;cursor:pointer;transition:background 0.15s ease;";

  const statusSpan = document.createElement("span");
  if (opts.statusId) statusSpan.id = opts.statusId;
  if (opts.statusClass) statusSpan.className = opts.statusClass;
  statusSpan.style.cssText = "font-size:11px;font-weight:600;color:#1e3a8a;";

  const dupBox = document.createElement("div");
  if (opts.dupBoxId) dupBox.id = opts.dupBoxId;
  dupBox.style.cssText = "display:none;padding:7px 9px;border-radius:8px;background:#fffbeb;border:1px solid #fcd34d;color:#78350f;font-size:11px;";

  const dupText = document.createElement("div");
  if (opts.dupTextId) dupText.id = opts.dupTextId;
  dupText.style.cssText = "font-weight:700;margin-bottom:5px;";

  const dupBtns = document.createElement("div");
  dupBtns.style.cssText = "display:flex;align-items:center;justify-content:center;gap:6px;flex-wrap:wrap;";

  const btnUpdate = document.createElement("button");
  if (opts.dupUpdateId) btnUpdate.id = opts.dupUpdateId;
  btnUpdate.type = "button";
  btnUpdate.textContent = "🔄 Remplacer";
  btnUpdate.style.cssText = "background:#d97706;color:#fff;border:none;border-radius:6px;padding:5px 9px;font-size:11px;font-weight:700;cursor:pointer;";

  const btnCancel = document.createElement("button");
  if (opts.dupCancelId) btnCancel.id = opts.dupCancelId;
  btnCancel.type = "button";
  btnCancel.textContent = "Annuler";
  btnCancel.style.cssText = "background:#e2e8f0;color:#1e293b;border:none;border-radius:6px;padding:5px 9px;font-size:11px;font-weight:700;cursor:pointer;";

  const btnOpts = { defaultLabel: "Envoyer vers Popote", existsLabel: "Envoyer vers Popote · Déjà en base" };
  const dupCtrl = attachDuplicateConfirmation({
    dupBox: dupBox,
    dupText: dupText,
    btnUpdate: btnUpdate,
    btnCancel: btnCancel,
    statusSpan: statusSpan,
    actionBtn: btn,
    actionBtnOpts: btnOpts,
    onDone: function() { btn.disabled = false; }
  });

  btn.addEventListener("click", async function(ev) {
    ev.preventDefault();
    ev.stopPropagation();
    dupCtrl.hideDup();
    btn.disabled = true;
    statusSpan.textContent = "⚡ Lecture de la recette et vérification des similitudes...";
    try {
      const rawData = await (typeof opts.getRawData === "function" ? opts.getRawData() : extractHelloFreshPage());
      const candidateIngredients = rawData.structured?.ingredients || rawData.domIngredients || [];
      const preflight = await popoteCheckRecipeExistsInDb({
        title: rawData.title,
        sourceUrl: rawData.url,
        ingredients: candidateIngredients
      }, null, { forceRefresh: true });
      setPopoteActionButtonState(btn, preflight.exists, Object.assign({}, btnOpts, {
        matchedTitle: preflight.matchedRecipe && preflight.matchedRecipe.title,
        matchedRecipe: preflight.matchedRecipe,
        similarRecipes: preflight.similarRecipes
      }));
      if (preflight.similarRecipes && preflight.similarRecipes.length > 0) {
        statusSpan.textContent = describePopoteSimilarRecipes(preflight.similarRecipes);
        const titles = preflight.similarRecipes.map(function(match) {
          const recipe = match.recipe || {};
          return "« " + (recipe.title || recipe.name || "Recette sans titre") + " »";
        });
        if (!window.confirm("⚠️ Avant l'analyse : cette recette semble proche de " + titles.join(", ")
          + ". Voulez-vous lancer l'analyse quand même ?")) {
          statusSpan.textContent = "Analyse annulée : vérifiez la recette similaire avant de continuer.";
          return;
        }
      }
      statusSpan.textContent = "⚡ Analyse Gemini en cours...";
      const res = await popoteBuildAndPushRecipe(rawData, null, { forceUpdate: false });
      if (res.syncInfo && res.syncInfo.duplicateFound) {
        dupCtrl.showDup({ recipe: res.recipe, cfg: res.cfg, syncInfo: res.syncInfo });
        statusSpan.textContent = "⚠️ Doublon détecté : confirmez pour remplacer.";
      } else if (res.syncInfo && res.syncInfo.similarFound) {
        dupCtrl.showSimilar({ recipe: res.recipe, cfg: res.cfg, syncInfo: res.syncInfo });
        statusSpan.textContent = "⚠️ Une recette proche a été trouvée. Vérifiez avant de continuer.";
      } else {
        setPopoteActionButtonState(btn, true, Object.assign({}, btnOpts, {
          matchedTitle: res.recipe.title,
          matchedRecipe: res.syncInfo && res.syncInfo.recipe
        }));
        statusSpan.textContent = "✅ « " + res.recipe.title + " » envoyée (4 parts · " + res.recipe.steps.length + " étapes) !";
      }
    } catch (err) {
      statusSpan.textContent = "❌ " + (err && err.message ? err.message : err);
    } finally {
      btn.disabled = false;
    }
  });

  dupBtns.appendChild(btnUpdate);
  dupBtns.appendChild(btnCancel);
  dupBox.appendChild(dupText);
  dupBox.appendChild(dupBtns);
  row.appendChild(btn);
  row.appendChild(statusSpan);
  box.appendChild(row);
  box.appendChild(dupBox);
  box.__popoteBtn = btn;
  box.__popoteBtnOpts = btnOpts;
  return box;
}

function setPopoteDbBadgeState(badge, exists, opts) {
  if (!badge) return;
  const options = opts || {};
  const matchedTitle = options.matchedTitle || "";
  if (!exists && options.similarRecipes && options.similarRecipes.length > 0) {
    badge.dataset.popoteInDb = "similar";
    badge.style.setProperty("background", "#fffbeb", "important");
    badge.style.setProperty("border-color", "#fcd34d", "important");
    badge.style.setProperty("color", "#92400e", "important");
    badge.textContent = "⚠️ Recette possiblement similaire";
    badge.title = describePopoteSimilarRecipes(options.similarRecipes);
    return;
  }
  if (exists) {
    const updatedAt = options.matchedRecipe?.updatedAt
      || options.matchedRecipe?.modifiedAt
      || options.matchedRecipe?.lastModifiedAt
      || options.matchedRecipe?.dateModified
      || "";
    const createdAt = options.matchedRecipe?.createdAt
      || options.matchedRecipe?.dateCreated
      || "";
    const dateValue = updatedAt || createdAt;
    const date = dateValue && typeof dateValue === "object" && Number.isFinite(dateValue.seconds)
      ? new Date(dateValue.seconds * 1000)
      : dateValue ? new Date(dateValue) : null;
    const formattedDate = date && Number.isFinite(date.getTime())
      ? date.toLocaleDateString("fr-FR")
      : "";
    const dateLabel = updatedAt ? "modifiée le" : "ajoutée le";
    badge.dataset.popoteInDb = "1";
    badge.style.setProperty("background", "#dcfce7", "important");
    badge.style.setProperty("border-color", "#86efac", "important");
    badge.style.setProperty("color", "#166534", "important");
    badge.textContent = "✅ Dans la base Popote" + (formattedDate ? " · " + dateLabel + " " + formattedDate : " · date non renseignée");
    badge.title = "Présente dans Firestore" + (matchedTitle ? " : " + matchedTitle : "")
      + (formattedDate ? " · " + dateLabel + " " + date.toLocaleString("fr-FR") : " · dates de création/modification indisponibles");
  } else {
    badge.dataset.popoteInDb = "0";
    badge.style.setProperty("background", "#f1f5f9", "important");
    badge.style.setProperty("border-color", "#cbd5e1", "important");
    badge.style.setProperty("color", "#475569", "important");
    badge.textContent = "○ Pas dans la base Popote";
    badge.title = "Absente de Firestore";
  }
}

function createPopoteDbBadge(extraClass) {
  const badge = document.createElement("div");
  badge.className = "popote-db-badge " + (extraClass || "popote-card-db-badge");
  badge.setAttribute("role", "status");
  badge.style.cssText = "display:inline-flex!important;align-items:center;justify-content:center;gap:6px;padding:7px 11px;min-height:34px;border-radius:8px;background:#f8fafc;border:1px solid #cbd5e1;color:#475569;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:12px;font-weight:700;line-height:1.2;box-sizing:border-box;width:100%;text-align:center;user-select:none;visibility:visible!important;opacity:1!important;";
  badge.textContent = "⏳ Vérification base Popote...";
  return badge;
}

function replaceModalAddButtonWithDbInfo(containerRoot) {
  if (!containerRoot) return;
  const btns = Array.from(containerRoot.querySelectorAll('[data-test-id="product-add-button"], [data-test-id*="product-add-button"], [class*="product-add-button"], button, [role="button"]'));
  for (const el of btns) {
    if (el.closest("#popote-modal-bar, #popote-recipe-bar, .popote-card-wrap, .popote-box-banner, .popote-db-badge")) continue;
    const testId = (el.getAttribute("data-test-id") || "").toLowerCase();
    const cls = typeof el.className === "string" ? el.className.toLowerCase() : "";
    const ariaLabel = cleanText(el.getAttribute("aria-label") || "").toLowerCase();
    const txt = cleanText(el.innerText || el.textContent || "").toLowerCase();
    const isProductAddBtn = testId.includes("product-add-button") || cls.includes("product-add-button");
    const isAdd = isProductAddBtn || /^(ajouter|add|\+)$/.test(txt) || /\bajouter\b|\badd\b/.test(ariaLabel);
    if (!isAdd) continue;
    if (!el.parentElement) continue;
    const badge = createPopoteDbBadge("popote-modal-db-badge");
    el.replaceWith(badge);
  }
  const modalBoxEls = Array.from(containerRoot.querySelectorAll("div, section, span, p"));
  for (const el of modalBoxEls) {
    if (el.closest("#popote-modal-bar, #popote-recipe-bar, .popote-db-badge")) continue;
    if (el.querySelector("#popote-modal-bar, #popote-recipe-bar, .popote-db-badge")) continue;
    const txt = cleanText(el.innerText || el.textContent || "");
    if (!txt || txt.length > 110) continue;
    if (/dans votre box\s*:\s*\d+/i.test(txt)) {
      let target = el;
      let parent = el.parentElement;
      for (let i = 0; i < 3 && parent && parent !== containerRoot; i++) {
        const pTxt = cleanText(parent.innerText || "");
        const pRect = parent.getBoundingClientRect ? parent.getBoundingClientRect() : { height: 0 };
        if (pTxt.length <= 130 && /dans votre box/i.test(pTxt) && !parent.querySelector("img, #popote-modal-bar, .popote-db-badge") && pRect.height < 180) {
          target = parent;
          parent = parent.parentElement;
        } else {
          break;
        }
      }
      if (!target.querySelector(".popote-modal-db-badge")) {
        const badge = createPopoteDbBadge("popote-modal-db-badge");
        target.replaceWith(badge);
      }
    }
  }
}

function isInsideModalDialog(el) {
  if (!el || !el.closest) return false;
  return Boolean(el.closest('[role="dialog"], [aria-modal="true"], [data-test-id*="modal"], [class*="modal" i], [class*="Modal"]'));
}

function mountModalComponent(containerRoot) {
  if (!isModalContainer(containerRoot)) return;
  Array.from(containerRoot.querySelectorAll(".popote-card-wrap, .popote-box-banner")).forEach(function(stray) {
    stray.remove();
  });
  if (containerRoot.querySelector("#popote-modal-bar")) return;

  const anchor = containerRoot.querySelector("h1, h2, h3, [data-test-id*='title'], [data-test-id*='heading']");
  const bar = buildUnifiedPopoteContainer({
    id: "popote-modal-bar",
    btnId: "popote-modal-send-btn",
    statusId: "popote-modal-status",
    dupBoxId: "popote-modal-dup-box",
    dupTextId: "popote-modal-dup-text",
    dupUpdateId: "popote-modal-dup-update",
    dupCancelId: "popote-modal-dup-cancel",
    getRawData: extractHelloFreshPage
  });

  if (anchor && anchor.parentElement) {
    anchor.insertAdjacentElement("afterend", bar);
  } else {
    containerRoot.prepend(bar);
  }

  replaceModalAddButtonWithDbInfo(containerRoot);

  if (typeof popoteCheckRecipeExistsInDb === "function") {
    const h1 = containerRoot.querySelector("h1, h2") || document.querySelector("h1");
    const candidateTitle = cleanText(h1 ? h1.textContent : "");
    const candidateIngredients = extractStructuredDomIngredients(containerRoot);
    popoteCheckRecipeExistsInDb({
      title: candidateTitle,
      sourceUrl: window.location.href,
      ingredients: candidateIngredients
    }, null, { forceRefresh: true })
      .then(function(check) {
        const exists = Boolean(check && check.exists);
        const matchedTitle = check && check.matchedRecipe ? check.matchedRecipe.title : candidateTitle;
        if (exists && bar.__popoteBtn) {
          setPopoteActionButtonState(bar.__popoteBtn, true, Object.assign({}, bar.__popoteBtnOpts, {
            matchedTitle: matchedTitle,
            matchedRecipe: check && check.matchedRecipe
          }));
        }
        Array.from(containerRoot.querySelectorAll(".popote-modal-db-badge")).forEach(function(b) {
          setPopoteDbBadgeState(b, exists, {
            matchedTitle: matchedTitle,
            matchedRecipe: check && check.matchedRecipe,
            similarRecipes: check && check.similarRecipes
          });
        });
        if (!exists && check && check.similarRecipes && check.similarRecipes.length > 0) {
          if (bar.__popoteBtn) {
            setPopoteActionButtonState(bar.__popoteBtn, false, Object.assign({}, bar.__popoteBtnOpts, {
              similarRecipes: check.similarRecipes
            }));
          }
          const status = bar.querySelector("#popote-modal-status");
          if (status) status.textContent = describePopoteSimilarRecipes(check.similarRecipes);
        }
      })
      .catch(function() {});
  }
}

function mountRecipePageBar() {
  if (!isRecipeDetailPage()) return;
  const root = document.querySelector("main") || document.body;
  if (!root || root.querySelector("#popote-recipe-bar, #popote-modal-bar")) return;
  const anchor = root.querySelector("h1");
  if (!anchor || !anchor.parentElement) return;

  const bar = buildUnifiedPopoteContainer({
    id: "popote-recipe-bar",
    btnId: "popote-recipe-send-btn",
    statusId: "popote-recipe-status",
    dupBoxId: "popote-recipe-dup-box",
    dupTextId: "popote-recipe-dup-text",
    dupUpdateId: "popote-recipe-dup-update",
    dupCancelId: "popote-recipe-dup-cancel",
    getRawData: extractHelloFreshPage
  });
  anchor.insertAdjacentElement("afterend", bar);

  if (typeof popoteCheckRecipeExistsInDb === "function") {
    const candidateTitle = cleanText(anchor.textContent || "");
    const candidateIngredients = extractStructuredDomIngredients(root);
    popoteCheckRecipeExistsInDb({
      title: candidateTitle,
      sourceUrl: window.location.href,
      ingredients: candidateIngredients
    }, null, { forceRefresh: true })
      .then(function(check) {
        if (check && check.exists && bar.__popoteBtn) {
          setPopoteActionButtonState(
            bar.__popoteBtn,
            true,
            Object.assign({}, bar.__popoteBtnOpts, {
              matchedTitle: check.matchedRecipe?.title || candidateTitle,
              matchedRecipe: check.matchedRecipe
            })
          );
        } else if (check && check.similarRecipes && check.similarRecipes.length > 0) {
          setPopoteActionButtonState(bar.__popoteBtn, false, Object.assign({}, bar.__popoteBtnOpts, {
            similarRecipes: check.similarRecipes
          }));
          const status = bar.querySelector("#popote-recipe-status");
          if (status) status.textContent = describePopoteSimilarRecipes(check.similarRecipes);
        }
      })
      .catch(function() {});
  }
}

function createPopoteBannerBar() {
  return createPopoteDbBadge("popote-card-db-badge popote-box-db-badge");
}

function replaceBoxCounterAndStepperWithPopote() {
  const allEls = Array.from(document.querySelectorAll("div, section, span, p"));
  for (const el of allEls) {
    if (el.closest(".popote-card-wrap, #popote-modal-bar, #popote-recipe-bar, .popote-box-banner, .popote-db-badge") || isInsideModalDialog(el)) continue;
    if (el.dataset.popoteReplacedCounter === "1") continue;

    const txt = cleanText(el.innerText || el.textContent || "");
    if (!txt || txt.length > 110) continue;

    const hasBoxCounterText = /dans votre box\s*:\s*\d+/i.test(txt) || /\(\s*\d+\s*portions?\s*\)/i.test(txt);
    if (!hasBoxCounterText) continue;

    const btns = Array.from(el.querySelectorAll("button, [role='button']"));
    const hasMinus = btns.some((b) => {
      const bt = cleanText(b.innerText || b.textContent || b.getAttribute("aria-label") || "");
      return bt === "-" || bt === "−" || /moins|decrease|remove|diminuer/i.test(bt);
    });
    const hasPlus = btns.some((b) => {
      const bt = cleanText(b.innerText || b.textContent || b.getAttribute("aria-label") || "");
      return bt === "+" || /plus|increase|add|augmenter/i.test(bt);
    });

    if (hasMinus || hasPlus || /dans votre box\s*:\s*\d+/i.test(txt)) {
      let target = el;
      let parent = el.parentElement;
      for (let i = 0; i < 3 && parent && parent !== document.body; i++) {
        const pTxt = cleanText(parent.innerText || "");
        const pRect = parent.getBoundingClientRect ? parent.getBoundingClientRect() : { height: 0 };
        if (pTxt.length <= 130 && /dans votre box/i.test(pTxt) && !parent.querySelector("img") && pRect.height < 220) {
          target = parent;
          parent = parent.parentElement;
        } else {
          break;
        }
      }

      if (target.dataset.popoteReplacedCounter === "1") continue;
      target.dataset.popoteReplacedCounter = "1";

      Array.from(target.children).forEach((child) => {
        if (!child.classList.contains("popote-box-banner") && !child.classList.contains("popote-db-badge") && !child.querySelector(".popote-card-wrap, .popote-box-banner, .popote-db-badge")) {
          child.style.setProperty("display", "none", "important");
        }
      });
      if (!target.querySelector(".popote-box-banner, .popote-db-badge")) {
        target.appendChild(createPopoteBannerBar());
      }
    }
  }
}

function isAddActionButton(el) {
  if (!el || !el.parentElement) return false;
  if (el.closest(".popote-card-wrap, #popote-modal-bar, #popote-recipe-bar, .popote-box-banner, .popote-db-badge") || isInsideModalDialog(el)) return false;
  const testId = (el.getAttribute("data-test-id") || "").toLowerCase();
  const cls = typeof el.className === "string" ? el.className.toLowerCase() : "";
  if (testId.includes("product-add-button") || cls.includes("product-add-button")) {
    return true;
  }
  const tag = (el.tagName || "").toLowerCase();
  const role = (el.getAttribute("role") || "").toLowerCase();
  const ariaLabel = cleanText(el.getAttribute("aria-label") || "").toLowerCase();
  const titleAttr = cleanText(el.getAttribute("title") || "").toLowerCase();
  const txt = cleanText(el.innerText || el.textContent || "").toLowerCase();
  if (!txt && !ariaLabel && !titleAttr) return false;
  if (/popote/.test(txt) || /popote/.test(ariaLabel)) return false;

  const isClickable = tag === "button" || tag === "a" || role === "button" || Boolean(testId) || ariaLabel.includes("ajouter") || ariaLabel.includes("add");
  if (!isClickable) return false;

  const matchesText = /^(?:\+\s*)?(?:ajouter|add)(?:\s+(?:à|au|a|la|le|les|ma|mon|mes)\b.*)?$/i.test(txt) || txt === "+";
  const matchesLabel = /\bajouter\b|\badd\b/.test(ariaLabel) || /\bajouter\b|\badd\b/.test(titleAttr);
  return matchesText || matchesLabel;
}

function findRecipeCardContainers() {
  const cards = new Set();
  const actionEls = Array.from(document.querySelectorAll('[data-test-id="product-add-button"], [data-test-id*="product-add-button"], [class*="product-add-button"], button, [role="button"], a')).filter(isAddActionButton);

  for (const el of actionEls) {
    let cur = el.parentElement;
    for (let i = 0; i < 8 && cur && cur !== document.body; i++) {
      const hasImg = Boolean(cur.querySelector("img"));
      const hasText = cleanText(cur.innerText || "").length > 15;
      const rect = cur.getBoundingClientRect();
      if (hasImg && hasText && rect.height > 100 && rect.width > 120 && !isInsideModalDialog(cur) && !isModalContainer(cur)) {
        cards.add(cur);
        break;
      }
      cur = cur.parentElement;
    }
  }

  if (/\/store(?:\/|$)/i.test(window.location.pathname)) {
    const recipeLinks = Array.from(document.querySelectorAll('a[href*="/recipes/"], a[href*="/recipe/"]'));
    for (const link of recipeLinks) {
      if (!link.href || isInsideModalDialog(link)) continue;
      let cur = link.parentElement;
      for (let depth = 0; depth < 8 && cur && cur !== document.body; depth++) {
        if (isInsideModalDialog(cur) || cur.closest(".popote-db-badge, .popote-card-wrap, .popote-box-banner")) break;
        const overlapsExistingCard = Array.from(cards).some((existing) =>
          existing === cur || existing.contains?.(cur) || cur.contains?.(existing)
        );
        if (overlapsExistingCard) break;
        const recipeUrls = new Set(
          Array.from(cur.querySelectorAll('a[href*="/recipes/"], a[href*="/recipe/"]'))
            .map((recipeLink) => recipeLink.href)
        );
        const rect = cur.getBoundingClientRect();
        if (
          recipeUrls.size === 1 &&
          cur.querySelector("img") &&
          cleanText(cur.innerText || "").length > 15 &&
          rect.height > 100 &&
          rect.width > 120
        ) {
          cards.add(cur);
          break;
        }
        cur = cur.parentElement;
      }
    }

    const cardCandidates = Array.from(document.querySelectorAll(
      'article, li, [data-test-id*="card" i], [data-testid*="card" i], [class*="card" i]'
    )).sort((a, b) => {
      const rectA = a.getBoundingClientRect();
      const rectB = b.getBoundingClientRect();
      return rectA.width * rectA.height - rectB.width * rectB.height;
    });
    for (const card of cardCandidates) {
      if (isInsideModalDialog(card) || card.closest(".popote-db-badge, .popote-card-wrap, .popote-box-banner")) continue;
      const overlapsExistingCard = Array.from(cards).some((existing) =>
        existing === card || existing.contains?.(card) || card.contains?.(existing)
      );
      if (overlapsExistingCard) continue;

      const rect = card.getBoundingClientRect();
      if (rect.height < 100 || rect.width < 120) continue;
      const media = card.querySelector("img, picture, [style*='background-image' i]");
      if (!media) continue;
      const cardText = cleanText(card.innerText || "");
      if (cardText.length < 15 || cardText.length > 1200) continue;
      const marker = [
        card.getAttribute("data-test-id"),
        card.getAttribute("data-testid"),
        typeof card.className === "string" ? card.className : ""
      ].join(" ");
      const hasRecipeMarker = /(?:recipe|product|meal|dish).{0,16}card|card.{0,16}(?:recipe|product|meal|dish)/i.test(marker);
      const hasRecipeLink = Boolean(card.querySelector('a[href*="/recipes/"], a[href*="/recipe/"]'));
      const hasHeading = Boolean(card.querySelector("h1, h2, h3, h4, [data-test-id*='title' i], [data-testid*='title' i], [class*='title' i]"));
      const hasPrepTime = /\b\d+\s*(?:min(?:ute)?s?)\b/i.test(cardText);
      if (hasRecipeLink || (hasHeading && (hasRecipeMarker || hasPrepTime))) cards.add(card);
    }
  }

  return Array.from(cards);
}

function findReplaceableTargetsInCard(cardEl) {
  const targets = [];
  const productFooters = Array.from(cardEl.querySelectorAll(
    '[data-test-id="product-unselected-footer"], [data-test-id*="product-unselected-footer"], [class*="product-unselected-footer"]'
  )).filter(function(el) {
    return !el.closest(".popote-db-badge, .popote-card-wrap, #popote-modal-bar, #popote-recipe-bar, .popote-box-banner")
      && !isInsideModalDialog(el);
  });
  if (productFooters.length > 0) {
    return productFooters;
  }
  const productAddBtns = Array.from(cardEl.querySelectorAll('[data-test-id="product-add-button"], [data-test-id*="product-add-button"], [class*="product-add-button"]'))
    .filter(function(el) { return !el.closest(".popote-db-badge, .popote-card-wrap, #popote-modal-bar, #popote-recipe-bar, .popote-box-banner") && !isInsideModalDialog(el); });
  if (productAddBtns.length > 0) {
    return productAddBtns;
  }
  const allEls = Array.from(cardEl.querySelectorAll("button, [role='button'], a, div, span"));
  for (const el of allEls) {
    if (el.closest(".popote-db-badge, .popote-card-wrap, #popote-modal-bar, #popote-recipe-bar, .popote-box-banner")) continue;
    if (isAddActionButton(el)) {
      const hasInnerAdd = Array.from(el.querySelectorAll("button, [role='button'], a, div, span")).some(isAddActionButton);
      if (!hasInnerAdd) targets.push(el);
    }
  }
  return targets;
}

function extractCardFallbackData(cardEl) {
  const linkEl = cardEl.querySelector('a[href*="/recipes/"], a[href*="/recipe/"]');
  const href = linkEl ? new URL(linkEl.getAttribute("href"), window.location.origin).href : window.location.href;
  const imgEl = cardEl.querySelector("img");

  const isBadgeOrNoise = function(s) {
    const t = cleanText(s);
    if (!t || t.length < 3) return true;
    return /^(ajouter|add|\+|compris dans|voir la recette|nouveau|populaire|rapide|végétarien|veggie|épicé|plus de goût|gourmet|famille|familial|sans gluten|faible en calories|envoyer vers popote)/i.test(t)
      || /^\+?\s*[\d.,]+\s*€/.test(t)
      || /^\d+\s*min$/i.test(t);
  };

  const headingCandidates = Array.from(cardEl.querySelectorAll("h1, h2, h3, h4, [data-test-id*='title'], [data-test-id*='name'], [class*='title'], [class*='Title']"))
    .map((el) => cleanText(el.textContent || ""))
    .filter((t) => !isBadgeOrNoise(t));

  let rawTitle = headingCandidates[0] || "";
  if (!rawTitle && linkEl) {
    const linkTitle = cleanText(linkEl.getAttribute("title") || linkEl.getAttribute("aria-label") || linkEl.textContent || "");
    if (!isBadgeOrNoise(linkTitle)) rawTitle = linkTitle;
  }
  if (!rawTitle && imgEl) {
    const altTitle = cleanText(imgEl.alt || "");
    if (!isBadgeOrNoise(altTitle)) rawTitle = altTitle;
  }
  if (!rawTitle) {
    const lines = String(cardEl.innerText || "")
      .split(/\r?\n/)
      .map((l) => cleanText(l))
      .filter((l) => !isBadgeOrNoise(l) && !/€/.test(l) && !/\bmin\b/i.test(l));
    if (lines.length > 0) rawTitle = lines[0];
  }
  const image = normalizeHelloFreshImageUrl(pickBestImageUrl(imgEl));
  const cardText = cleanText(cardEl.innerText || "");
  return {
    url: href,
    title: rawTitle || "Recette HelloFresh",
    image: image,
    domSteps: [],
    domIngredients: [],
    structured: null,
    pageText: (rawTitle + "\n" + cardText).slice(0, 8000)
  };
}

async function tryExtractFromOpenedCardModal(cardEl, fallbackTitle) {
  const trigger = cardEl.querySelector('a[href*="/recipes/"], a[href*="/recipe/"], img, h2, h3, h4, [role="button"]');
  if (!trigger) return null;
  const hadDialogBefore = Boolean(document.querySelector('[role="dialog"], [aria-modal="true"]'));
  if (hadDialogBefore) return null;

  try {
    trigger.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: window }));
    let modalEl = null;
    for (let attempt = 0; attempt < 18; attempt++) {
      await new Promise((r) => setTimeout(r, 150));
      const candidate = findActiveRecipeContainer();
      if (isModalContainer(candidate) && (candidate.innerText || "").trim().length > 250) {
        modalEl = candidate;
        break;
      }
    }
    if (!modalEl) return null;
    const extracted = await extractHelloFreshPage(fallbackTitle);
    const closeBtn = modalEl.querySelector('button[aria-label*="fermer" i], button[aria-label*="close" i], [data-test-id*="close"]');
    if (closeBtn) {
      closeBtn.click();
    } else {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true }));
    }
    return extracted;
  } catch (e) {
    return null;
  }
}

async function loadRecipeFromCard(cardEl) {
  const fallback = extractCardFallbackData(cardEl);

  const fiberRecipe = extractRecipeFromReactFiber(cardEl, fallback.title);
  if (fiberRecipe && Array.isArray(fiberRecipe.steps) && fiberRecipe.steps.length > 0) {
    const structured = parseNextRecipeToStructured(fiberRecipe, fallback.title, fallback.image);
    return {
      url: fallback.url,
      title: structured?.title || fallback.title,
      image: structured?.image || fallback.image,
      domSteps: structured?.steps || [],
      domIngredients: structured?.ingredients || [],
      structured: structured,
      pageText: [
        structured?.title || fallback.title,
        structured?.subtitle || "",
        "Ingrédients :",
        ...(structured?.ingredients || []).map((i) => "- " + i.quantity + " " + i.unit + " " + i.name),
        "Étapes :",
        ...(structured?.steps || [])
      ].join("\n")
    };
  }

  const linkEl = cardEl.querySelector('a[href*="/recipes/"], a[href*="/recipe/"]');
  if (linkEl) {
    const recipeUrl = new URL(linkEl.getAttribute("href"), window.location.origin).href;
    try {
      const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
      const timeoutId = controller ? setTimeout(function() { controller.abort(); }, 10000) : null;
      const resp = await fetch(
        recipeUrl,
        Object.assign({ credentials: "include" }, controller ? { signal: controller.signal } : {})
      );
      if (timeoutId) clearTimeout(timeoutId);
      if (resp.ok) {
        const html = await resp.text();
        const doc = new DOMParser().parseFromString(html, "text/html");

        const h1 = doc.querySelector("h1, h2");
        const title = cleanText(h1 ? h1.textContent : fallback.title);
        const ogImg = doc.querySelector('meta[property="og:image"], meta[name="twitter:image"]');
        const ogUrl = ogImg ? cleanText(ogImg.getAttribute("content") || "") : "";
        const docImg = doc.querySelector("main img, article img, img");
        const imgUrl = normalizeHelloFreshImageUrl(ogUrl || pickBestImageUrl(docImg) || fallback.image);

        const urlPathParts = new URL(recipeUrl).pathname.split("/").filter(Boolean);
        const slugGuess = (urlPathParts[urlPathParts.length - 1] || "").replace(/[^a-z0-9-]/gi, "");
        const nextRecipe = extractFromNextDataFromDoc(doc, slugGuess || title);
        const structured = parseNextRecipeToStructured(nextRecipe, title, imgUrl);
        const domSteps = extractStructuredDomSteps(doc);
        const domIngredients = extractStructuredDomIngredients(doc);
        if (structured) {
          if (domSteps.length > (structured.steps || []).length) structured.steps = domSteps;
          if (domIngredients.length >= (structured.ingredients || []).length && domIngredients.length > 0) {
            structured.ingredients = domIngredients;
          }
          if (imgUrl) structured.image = imgUrl;
        }

        const rawBodyText = doc.body ? doc.body.innerText : "";
        const pageText = (typeof popoteCompactRecipeText === "function" ? popoteCompactRecipeText(rawBodyText) : cleanText(rawBodyText).slice(0, 22000)) || fallback.pageText;
        const hasSteps = (structured && structured.steps && structured.steps.length > 0) || domSteps.length > 0 || /étape|instructions|préparation/i.test(pageText);
        if (hasSteps) {
          return {
            url: recipeUrl,
            title: structured?.title || title || fallback.title,
            image: structured?.image || imgUrl,
            domSteps: domSteps,
            domIngredients: domIngredients,
            structured: structured,
            pageText: pageText
          };
        }
      }
    } catch (e) {}
  }

  const modalExtracted = await tryExtractFromOpenedCardModal(cardEl, fallback.title);
  if (modalExtracted && ((modalExtracted.domSteps && modalExtracted.domSteps.length > 0) || (modalExtracted.structured && modalExtracted.structured.steps && modalExtracted.structured.steps.length > 0) || (modalExtracted.pageText && modalExtracted.pageText.length > 350))) {
    if (!modalExtracted.image && fallback.image) modalExtracted.image = fallback.image;
    return modalExtracted;
  }

  return fallback;
}

let popoteLastDbSyncAt = 0;

function extractRecipeCandidatesFromBanner(bannerEl) {
  const candidates = [];
  const seen = new Set();

  function addCandidate(title, url) {
    const cleanT = cleanText(title || "");
    const cleanU = String(url || "").trim();
    const key = (cleanT.toLowerCase() + "|" + cleanU.toLowerCase()).trim();
    if (!cleanT && !cleanU) return;
    if (seen.has(key)) return;
    seen.add(key);
    candidates.push({ title: cleanT, url: cleanU });
  }

  let cur = bannerEl ? bannerEl.parentElement : null;
  for (let depth = 0; depth < 7 && cur && cur !== document.body; depth++) {
    const links = Array.from(cur.querySelectorAll('a[href*="/recipes/"], a[href*="/recipe/"]'));
    for (const a of links) {
      const href = a.getAttribute("href") ? new URL(a.getAttribute("href"), window.location.origin).href : "";
      const heading = a.querySelector("h1, h2, h3, h4, [data-test-id*='title'], [class*='title'], [class*='Title']")
        || cur.querySelector("h1, h2, h3, h4, [data-test-id*='title'], [class*='title'], [class*='Title']");
      const img = a.querySelector("img") || cur.querySelector("img");
      const title = cleanText(
        (heading ? heading.textContent : "") ||
        a.getAttribute("aria-label") ||
        (img ? img.alt : "") ||
        a.textContent
      );
      if (title || href) addCandidate(title, href);
    }

    const headings = Array.from(cur.querySelectorAll("h1, h2, h3, h4, [data-test-id*='title']"));
    for (const h of headings) {
      const t = cleanText(h.textContent || "");
      if (t && t.length >= 4 && !/dans votre box/i.test(t)) {
        addCandidate(t, window.location.href);
      }
    }

    if (candidates.length > 0) break;
    cur = cur.parentElement;
  }

  if (candidates.length === 0) {
    const h1 = document.querySelector("h1");
    const h1Text = cleanText(h1 ? h1.textContent : "");
    if (h1Text && !/dans votre box/i.test(h1Text)) {
      addCandidate(h1Text, window.location.href);
    }
  }

  return candidates;
}

function findCardScopeForWrap(wrap) {
  if (!wrap) return null;
  let cur = wrap.parentElement;
  let best = cur;
  for (let i = 0; i < 8 && cur && cur !== document.body; i++) {
    const hasLink = Boolean(cur.querySelector('a[href*="/recipes/"], a[href*="/recipe/"]'));
    const hasHeading = Boolean(cur.querySelector('h1, h2, h3, h4, [data-test-id*="title"], [class*="title"], [class*="Title"]'));
    const hasImg = Boolean(cur.querySelector("img"));
    if ((hasLink || hasHeading) && hasImg) {
      return cur;
    }
    if (hasLink || hasHeading) {
      best = cur;
    }
    cur = cur.parentElement;
  }
  return best;
}

async function refreshStoreCardsPresenceInDb(force) {
  if (typeof popoteFetchHouseholdRecipes !== "function" || typeof popoteFindMatchingRecipeInList !== "function") return;
  const wraps = Array.from(document.querySelectorAll(".popote-card-wrap"));
  const banners = Array.from(document.querySelectorAll(".popote-box-banner"));
  const dbBadges = Array.from(document.querySelectorAll('.popote-card-db-badge'));
  if (!wraps.length && !banners.length && !dbBadges.length) return;
  const now = Date.now();
  if (!force && (now - popoteLastDbSyncAt) < 1500) return;
  popoteLastDbSyncAt = now;
  try {
    const cfg = typeof popoteGetSavedCfgAsync === "function" ? await popoteGetSavedCfgAsync() : null;
    const existingRecipes = await popoteFetchHouseholdRecipes(cfg, { forceRefresh: !!force });
    if (!Array.isArray(existingRecipes)) return;

    for (const wrap of wraps) {
      const cardEl = findCardScopeForWrap(wrap);
      if (!cardEl) continue;
      const fallback = extractCardFallbackData(cardEl);
      let matched = popoteFindMatchingRecipeInList(existingRecipes, { title: fallback.title, sourceUrl: fallback.url });
      if (!matched) {
        const extraTexts = Array.from(cardEl.querySelectorAll("h1, h2, h3, h4, p, span, a"))
          .map((el) => cleanText(el.textContent || ""))
          .filter((t) => t.length >= 6 && t.length <= 120 && t !== fallback.title);
        for (const candTitle of extraTexts) {
          matched = popoteFindMatchingRecipeInList(existingRecipes, { title: candTitle, sourceUrl: fallback.url });
          if (matched) break;
        }
      }
      const btn = wrap.__popoteBtn || wrap.querySelector(".popote-card-btn, button");
      const btnOpts = wrap.__popoteBtnOpts || { defaultLabel: "Envoyer vers Popote", existsLabel: "Envoyer vers Popote · Déjà en base" };
      if (btn) {
        setPopoteActionButtonState(btn, !!matched, Object.assign({}, btnOpts, {
          matchedTitle: matched ? matched.title : "",
          matchedRecipe: matched
        }));
      }
      Array.from(cardEl.querySelectorAll(".popote-card-db-badge")).forEach(function(badge) {
        setPopoteDbBadgeState(badge, !!matched, { matchedTitle: matched ? matched.title : "", matchedRecipe: matched });
      });
    }

    const standaloneBadges = Array.from(document.querySelectorAll(".popote-card-db-badge")).filter(function(b) {
      const sc = findCardScopeForWrap(b);
      return !sc || !sc.querySelector(".popote-card-wrap");
    });
    for (const badge of standaloneBadges) {
      const cardEl = findCardScopeForWrap(badge);
      let matched = null;
      if (cardEl) {
        const fallback = extractCardFallbackData(cardEl);
        matched = popoteFindMatchingRecipeInList(existingRecipes, { title: fallback.title, sourceUrl: fallback.url });
        if (!matched) {
          const extraTexts = Array.from(cardEl.querySelectorAll("h1, h2, h3, h4, p, span, a"))
            .map((el) => cleanText(el.textContent || ""))
            .filter((t) => t.length >= 6 && t.length <= 120 && t !== fallback.title);
          for (const candTitle of extraTexts) {
            matched = popoteFindMatchingRecipeInList(existingRecipes, { title: candTitle, sourceUrl: fallback.url });
            if (matched) break;
          }
        }
      }
      if (!matched) {
        const bannerCands = extractRecipeCandidatesFromBanner(badge);
        for (const cand of bannerCands) {
          matched = popoteFindMatchingRecipeInList(existingRecipes, { title: cand.title, sourceUrl: cand.url });
          if (matched) break;
        }
      }
      setPopoteDbBadgeState(badge, !!matched, { matchedTitle: matched ? matched.title : "", matchedRecipe: matched });
    }

    for (const banner of banners) {
      const candidates = extractRecipeCandidatesFromBanner(banner);
      let matched = null;
      for (const cand of candidates) {
        matched = popoteFindMatchingRecipeInList(existingRecipes, { title: cand.title, sourceUrl: cand.url });
        if (matched) break;
      }
      const btn = banner.__popoteBtn || banner.querySelector(".popote-banner-send-btn, button");
      const btnOpts = banner.__popoteBtnOpts || { defaultLabel: "Envoyer vers Popote", existsLabel: "Envoyer vers Popote · Déjà en base" };
      if (btn) {
        setPopoteActionButtonState(btn, !!matched, Object.assign({}, btnOpts, {
          matchedTitle: matched ? matched.title : "",
          matchedRecipe: matched
        }));
      }
    }
  } catch (e) {}
}

function ensureFullWidthCardWraps() {
  if (!/\/store/i.test(window.location.pathname)) return;
  const wraps = Array.from(document.querySelectorAll(".popote-card-wrap, .popote-box-banner"));
  for (const wrap of wraps) {
    if (!wrap) continue;
    wrap.style.setProperty("width", "100%", "important");
    wrap.style.setProperty("box-sizing", "border-box", "important");
    const btn = wrap.querySelector("button");
    if (btn) {
      btn.style.setProperty("width", "100%", "important");
      btn.style.setProperty("box-sizing", "border-box", "important");
    }
  }
}

function mountStoreCardButtons() {
  const cards = findRecipeCardContainers();
  if (!/\/store/i.test(window.location.pathname) && cards.length === 0) return;
  replaceBoxCounterAndStepperWithPopote();
  let addedNewWrap = false;

  for (const card of cards) {
    let fullCard = card;
    if (!fullCard.querySelector('a[href*="/recipes/"], a[href*="/recipe/"]')) {
      let up = fullCard.parentElement;
      for (let k = 0; k < 5 && up && up !== document.body; k++) {
        if (up.querySelector('a[href*="/recipes/"], a[href*="/recipe/"]')) {
          fullCard = up;
          break;
        }
        up = up.parentElement;
      }
    }

    if (isInsideModalDialog(card) || isInsideModalDialog(fullCard)) continue;
    if (fullCard.querySelector(".popote-card-db-badge")) continue;
    const dbBadge = createPopoteDbBadge("popote-card-db-badge");
    const targets = findReplaceableTargetsInCard(card).filter(function(t) { return !isInsideModalDialog(t); });

    if (targets.length > 0 && targets[0].parentElement) {
      targets[0].replaceWith(dbBadge);
      for (let i = 1; i < targets.length; i++) {
        targets[i].remove();
      }
    } else {
      fullCard.appendChild(dbBadge);
    }
    addedNewWrap = true;
  }

  const unhandledProductFooters = Array.from(document.querySelectorAll(
    '[data-test-id="product-unselected-footer"], [data-test-id*="product-unselected-footer"], [class*="product-unselected-footer"]'
  )).filter(function(footer) {
    return !footer.closest(".popote-db-badge, .popote-card-wrap, #popote-modal-bar, #popote-recipe-bar, .popote-box-banner")
      && !isInsideModalDialog(footer);
  });
  for (const footer of unhandledProductFooters) {
    const cardScope = findCardScopeForWrap(footer);
    const existingBadge = cardScope && cardScope.querySelector(".popote-card-db-badge");
    const badge = existingBadge || createPopoteDbBadge("popote-card-db-badge");
    footer.replaceWith(badge);
    addedNewWrap = true;
  }

  ensureFullWidthCardWraps();
  refreshStoreCardsPresenceInDb(addedNewWrap);
}

function startStoreCardsObserver() {
  if (window.__POPOTE_STORE_OBSERVER_READY__) return;
  window.__POPOTE_STORE_OBSERVER_READY__ = true;
  let timer = null;
  const run = function() {
    if (timer) clearTimeout(timer);
    timer = setTimeout(function() {
      removeSubscriptionAndPricePerServingDivs();
      const container = findActiveRecipeContainer();
      mountModalComponent(container);
      mountRecipePageBar();
      mountStoreCardButtons();
    }, 300);
  };
  const obs = new MutationObserver(run);
  obs.observe(document.body || document.documentElement, { childList: true, subtree: true });
  run();
}

if (!window.__POPOTE_CONTENT_LISTENER_READY__) {
  window.__POPOTE_CONTENT_LISTENER_READY__ = true;
  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg && msg.type === "EXTRACT_HELLOFRESH_PAGE") {
      extractHelloFreshPage()
        .then((extracted) => sendResponse({ ok: true, extracted }))
        .catch((err) => sendResponse({ ok: false, error: err && err.message ? err.message : String(err) }));
      return true;
    }
  });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", startStoreCardsObserver);
} else {
  startStoreCardsObserver();
}