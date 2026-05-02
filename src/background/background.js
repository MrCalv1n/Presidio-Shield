// src/background/background.js
console.log('Presidio Shield: Background Service Worker Loaded');

let piiRegistry = new Map(); // Token -> Original Value
let entityTypeCounts = {}; // EntityType -> Max Index
let auditLog = []; // [{timestamp, text, detected: []}]

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.type === 'ANONYMIZE') {
    handleAnonymize(request.text, request.language || 'en')
      .then(sendResponse)
      .catch(error => {
        console.error('Presidio Shield: Anonymization error:', error);
        sendResponse({ error: error.message });
      });
    return true;
  }

  if (request.type === 'GET_AUDIT_LOG') {
    sendResponse({ logs: auditLog });
    return false;
  }
  
  if (request.type === 'DEANONYMIZE_HTML') {
    try {
      const html = restorePIIWithHTML(request.text);
      sendResponse({ html: html });
    } catch (e) {
      sendResponse({ error: e.message });
    }
    return false;
  }

  if (request.type === 'RESET_REGISTRY') {
    piiRegistry.clear();
    entityTypeCounts = {};
    sendResponse({ success: true });
    return false;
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

  // 2. Sort results backwards to replace without affecting indices
  const results = [...analysisResults].sort((a, b) => b.start - a.start);
  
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

function restorePIIWithHTML(text) {
  let restored = text;
  // Sort tokens by length descending to avoid partial replacements (e.g. [PERSON_10] before [PERSON_1])
  const tokens = [...piiRegistry.keys()].sort((a, b) => b.length - a.length);
  
  for (const token of tokens) {
    const originalValue = piiRegistry.get(token);
    // Escape token for regex
    const escapedToken = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    
    // Create the red span replacement
    const replacement = `<span style="color: red; font-weight: bold; border-bottom: 1px dashed red; display: inline; cursor: help;" title="Original: ${originalValue}">${originalValue}</span>`;
    
    // Global replacement of the token
    restored = restored.replace(new RegExp(escapedToken, 'g'), replacement);
  }
  return restored;
}
