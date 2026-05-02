// src/background/background.js
console.log('Presidio Shield: Background Service Worker Loaded');

let piiRegistry = new Map(); // Token -> Original Value
let entityTypeCounts = {}; // EntityType -> Max Index
let auditLog = []; // [{timestamp, text, detected: []}]
let stateLoaded = false;

async function ensureStateLoaded() {
  if (stateLoaded) return;
  const result = await chrome.storage.local.get(['piiRegistry', 'entityTypeCounts', 'auditLog']);
  if (result.piiRegistry) {
    piiRegistry = new Map(JSON.parse(result.piiRegistry));
  }
  if (result.entityTypeCounts) {
    entityTypeCounts = result.entityTypeCounts;
  }
  if (result.auditLog) {
    auditLog = result.auditLog;
  }
  stateLoaded = true;
}

async function saveState() {
  await chrome.storage.local.set({
    piiRegistry: JSON.stringify(Array.from(piiRegistry.entries())),
    entityTypeCounts,
    auditLog
  });
}

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.type === 'ANONYMIZE') {
    ensureStateLoaded().then(() => {
      return handleAnonymize(request.text, request.language || 'en');
    }).then(async (res) => {
      await saveState();
      sendResponse(res);
    }).catch(error => {
      console.error('Presidio Shield: Anonymization error:', error);
      sendResponse({ error: error.message });
    });
    return true;
  }

  if (request.type === 'GET_AUDIT_LOG') {
    ensureStateLoaded().then(() => {
      sendResponse({ logs: auditLog });
    });
    return true;
  }
  
  if (request.type === 'DEANONYMIZE_HTML') {
    ensureStateLoaded().then(() => {
      try {
        const html = restorePIIWithHTML(request.text);
        sendResponse({ html: html });
      } catch (e) {
        sendResponse({ error: e.message });
      }
    });
    return true;
  }

  if (request.type === 'RESET_REGISTRY') {
    ensureStateLoaded().then(async () => {
      piiRegistry.clear();
      entityTypeCounts = {};
      await saveState();
      sendResponse({ success: true });
    });
    return true;
  }
});

async function getEndpoints() {
  const result = await chrome.storage.local.get(['analyzerUrl']);
  return {
    analyzerUrl: result.analyzerUrl || 'http://192.168.133.1:5002/analyze'
  };
}

async function handleAnonymize(text, language) {
  const { analyzerUrl } = await getEndpoints();

  // 1. Analyze the text to find PII
  const analyzeRes = await fetch(analyzerUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ 
        text, 
        language,
        score_threshold: 0.35 // Lower threshold to catch more potential PII
    })
  });
  
  if (!analyzeRes.ok) throw new Error(`Analyzer error: ${analyzeRes.status}`);
  const analysisResults = await analyzeRes.json();
  
  if (!analysisResults || analysisResults.length === 0) {
    return { text, tokens: {} };
  }

  // Remove overlapping spans – keep the highest-score (then longest) span for each group.
  // Without this, two entities sharing the same start position cause cascading index corruption.
  const resolved = resolveOverlaps(analysisResults);

  // Filter out implausible detections and trim bad context (e.g. NER model grabbing "João Silva e o meu email").
  const plausible = [];
  for (const r of resolved) {
    const cleaned = cleanSpan(r, text);
    if (cleaned) plausible.push(cleaned);
  }

  if (plausible.length === 0) {
    return { text, tokens: {} };
  }

  // Sort plausible results backwards to replace without affecting earlier indices
  const results = [...plausible].sort((a, b) => b.start - a.start);
  
  let anonymizedText = text;
  
  const logEntry = {
    timestamp: new Date().toISOString(),
    originalText: text,
    detected: []
  };

  for (const result of results) {
    const entityType = result.entity_type;
    const originalValue = text.substring(result.start, result.end);
    
    // Check if we already have a token for this value
    let token = [...piiRegistry.entries()].find(([k, v]) => v === originalValue)?.[0];
    
    if (!token) {
      entityTypeCounts[entityType] = (entityTypeCounts[entityType] || 0) + 1;
      token = `[${entityType}_${entityTypeCounts[entityType]}]`;
      piiRegistry.set(token, originalValue);
    }
    
    logEntry.detected.push({ token, entityType, value: originalValue });

    // Replace in the string
    anonymizedText = anonymizedText.substring(0, result.start) + token + anonymizedText.substring(result.end);
  }

  // Keep last 20 logs
  auditLog.unshift(logEntry);
  if (auditLog.length > 20) auditLog.pop();

  console.log('Presidio Shield: Text anonymized manually with tokens');
  return { 
    text: anonymizedText,
    tokens: Object.fromEntries(piiRegistry) 
  };
}

/**
 * Cleans and adjusts Presidio result spans, rejecting implausible ones.
 * For PERSON, it trims leading/trailing lowercase context (e.g. "João Silva e o").
 */
function cleanSpan(r, text) {
  let value = text.substring(r.start, r.end);

  if (r.entity_type === 'PERSON') {
    // 1. Find the first uppercase letter (names should start with one)
    const firstUpper = value.search(/[A-ZÀ-Ú]/);
    if (firstUpper === -1) return null;

    r.start += firstUpper;
    value = value.substring(firstUpper);

    // 2. Keep only up to the end of the last word containing an uppercase letter
    const lastMatch = value.match(/^.*[A-ZÀ-Ú][^\s]*/);
    if (lastMatch) {
      value = lastMatch[0];
      r.end = r.start + value.length;
    }

    // 3. Remove any trailing punctuation
    const trailingPunct = value.match(/[.,;:!?]+$/);
    if (trailingPunct) {
      value = value.substring(0, value.length - trailingPunct[0].length);
      r.end -= trailingPunct[0].length;
    }

    // 4. Reject if it's still too long (more than 10 words)
    if (value.split(/\s+/).length > 10) return null;
  }

  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed.length > 200) return null;

  if (r.entity_type === 'EMAIL_ADDRESS' && !trimmed.includes('@')) return null;
  if (r.entity_type === 'PHONE_NUMBER' && trimmed.replace(/[\d\s\-()+.]/g, '').length > 2) return null;
  if (r.entity_type === 'URL' && trimmed.includes(' ')) return null;

  return r;
}

/**
 * Resolves overlapping Presidio result spans.
 * For each group of overlapping spans, keeps only the one with the highest score
 * (ties broken by longest span). This prevents index corruption during replacement.
 */
function resolveOverlaps(results) {
  if (results.length <= 1) return results;

  // Sort by score desc, then by span length desc (prefer longer high-confidence matches)
  const sorted = [...results].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return (b.end - b.start) - (a.end - a.start);
  });

  const kept = [];
  for (const r of sorted) {
    const overlaps = kept.some(k => r.start < k.end && r.end > k.start);
    if (!overlaps) kept.push(r);
  }
  return kept;
}

function htmlEscape(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function restorePIIWithHTML(text) {
  let restored = text;
  // Sort tokens by length descending to avoid partial replacements (e.g. [PERSON_10] before [PERSON_1])
  const tokens = [...piiRegistry.keys()].sort((a, b) => b.length - a.length);
  
  for (const token of tokens) {
    const originalValue = piiRegistry.get(token);
    // Escape token for regex
    const escapedToken = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    
    // HTML-escape the value so special chars don't break markup
    const safeValue = htmlEscape(originalValue);

    // Create the red span replacement
    const replacement = `<span style="color: red; font-weight: bold; border-bottom: 1px dashed red; display: inline; cursor: help;" title="Original: ${safeValue}">${safeValue}</span>`;
    
    // Global replacement of the token
    restored = restored.replace(new RegExp(escapedToken, 'g'), replacement);
  }
  return restored;
}
