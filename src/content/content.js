// src/content/content.js
(function () {
  const debugLogs = [];
  function debug(msg) {
    console.log('Presidio Shield: ' + msg);
    debugLogs.push(new Date().toISOString() + ': ' + msg);
    if (document.documentElement) {
      document.documentElement.setAttribute(
        'data-presidio-debug',
        JSON.stringify(debugLogs)
      );
    }
  }

  debug('AI Anonymizer (v4.0) Active');

  const ADAPTERS = {
    'chatgpt.com': {
      inputSelector: '#prompt-textarea',
      messageSelector: '[data-message-author-role="assistant"] .markdown, [data-message-author-role="assistant"] p, [data-message-author-role="assistant"] li',
      submitSelector: 'button[data-testid="send-button"], #composer-submit-button'
    },
    'gemini.google.com': {
      inputSelector: 'div.ql-editor[role="textbox"]',
      messageSelector: 'message-content',
      submitSelector: 'button.send-button'
    },
    'copilot.microsoft.com': {
      inputSelector: '#userInput',
      messageSelector: '[data-content="ai-message"] p, [data-content="ai-message"] li, [data-testid="ai-message"] .break-words',
      submitSelector: 'button[aria-label*="Enviar"], button[aria-label*="Submit"], button[title*="Submit"], [data-testid="send-button"]'
    },
    'grok.com': {
      inputSelector: 'div.ProseMirror[contenteditable="true"]',
      messageSelector: '[data-testid="assistant-message"], .message-bubble',
      submitSelector: 'button[aria-label*="Enviar"], button[aria-label*="Send"], button[aria-label*="Grok"]'
    },
    'claude.ai': {
      inputSelector: 'div.ProseMirror[contenteditable="true"]',
      messageSelector: '.font-claude-response, [data-testid="user-message"], .font-user-message',
      submitSelector: 'button[aria-label*="Send message"], button[aria-label*="Enviar mensagem"]'
    }
  };

  let currentAdapter = null;
  let anonymizationEnabled = true;

  // ─── Styles ───────────────────────────────────────────────────────────────

  function injectStyles() {
    if (document.getElementById('presidio-styles')) return;
    if (!document.head && !document.documentElement) {
      setTimeout(injectStyles, 50);
      return;
    }
    const style = document.createElement('style');
    style.id = 'presidio-styles';
    style.textContent = `
      .presidio-restored {
        color: red !important;
        font-weight: bold !important;
        border-bottom: 1px dashed red !important;
        display: inline !important;
        margin: 0 !important;
        padding: 0 !important;
        white-space: pre-wrap !important;
        cursor: help !important;
      }
    `;
    (document.head || document.documentElement).appendChild(style);
    debug('Styles injected');
  }

  // ─── Site detection ───────────────────────────────────────────────────────

  function detectSite() {
    const host = window.location.hostname;
    for (const [key, adapter] of Object.entries(ADAPTERS)) {
      if (host.includes(key)) {
        currentAdapter = adapter;
        return true;
      }
    }
    return false;
  }

  // ─── Input updater (React-safe) ───────────────────────────────────────────

  function updateInput(element, text) {
    if (!element) return;
    debug('Updating input with anonymized text');
    element.focus();

    if (element.tagName === 'TEXTAREA' || element.tagName === 'INPUT') {
      // For real textarea/input: use React's native setter
      const nativeSetter = Object.getOwnPropertyDescriptor(
        window.HTMLTextAreaElement.prototype,
        'value'
      );
      if (nativeSetter && nativeSetter.set) {
        nativeSetter.set.call(element, text);
      } else {
        element.value = text;
      }
    } else {
      // For contenteditable div (ChatGPT):
      // document.execCommand('selectAll') selects all text inside the focused
      // contenteditable reliably in Chrome – better than manual range creation.
      document.execCommand('selectAll', false, null);
      const inserted = document.execCommand('insertText', false, text);
      if (!inserted) {
        // Last-resort fallback
        element.innerText = text;
      }
    }

    element.dispatchEvent(new Event('input', { bubbles: true }));
    element.dispatchEvent(new Event('change', { bubbles: true }));
  }

  // ─── Submission interceptor ───────────────────────────────────────────────

  async function protectAndSend(e, element) {
    const text = (element.innerText || element.value || '').trim();
    if (!text || element.dataset.processing === 'true') return;
    if (!anonymizationEnabled) return;

    debug('Intercepting submission for anonymization...');

    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();

    element.dataset.processing = 'true';
    setToggleStatus('\u{1F512} Scanning...', '#10a37f');

    try {
      const response = await new Promise((resolve, reject) => {
        const timeout = setTimeout(
          () => reject(new Error('Background timeout')),
          10000
        );
        chrome.runtime.sendMessage(
          { type: 'ANONYMIZE', text: text },
          (res) => {
            clearTimeout(timeout);
            if (chrome.runtime.lastError) {
              reject(new Error(chrome.runtime.lastError.message));
            } else {
              resolve(res);
            }
          }
        );
      });

      if (response && response.error) {
        throw new Error(response.error);
      }

      const anonymizedText = response?.text || text;
      debug('Anonymization successful: ' + anonymizedText);

      updateInput(element, anonymizedText);

      setTimeout(() => {
        const submitBtn = document.querySelector(currentAdapter.submitSelector);
        if (submitBtn) {
          debug('Triggering send button');
          submitBtn.click();
        } else {
          element.dispatchEvent(
            new KeyboardEvent('keydown', {
              key: 'Enter',
              code: 'Enter',
              keyCode: 13,
              which: 13,
              bubbles: true
            })
          );
        }
        setTimeout(() => {
          delete element.dataset.processing;
          resetToggleStatus();
        }, 500);
      }, 300);
    } catch (err) {
      debug('Anonymization failed: ' + err.message);
      delete element.dataset.processing;
      setToggleStatus('\u{1F512} ERROR!', '#ef4444');
      setTimeout(resetToggleStatus, 2000);
    }
  }

  // ─── DOM token replacement ─────────────────────────────────────────────────
  // walkAndReplace is at MODULE SCOPE so MutationObserver can call it freely.

  const pendingNodes = new WeakSet();

  function walkAndReplace(node) {
    if (!node) return;

    if (node.nodeType === Node.TEXT_NODE) {
      const tokenRegex = /\[[A-Z_]+_\d+\]/g;
      const text = node.nodeValue;

      if (!tokenRegex.test(text)) return;
      if (pendingNodes.has(node)) return;

      pendingNodes.add(node);
      debug('Token detected in text node: ' + text.substring(0, 80));

      chrome.runtime.sendMessage(
        { type: 'DEANONYMIZE_HTML', text: text },
        (response) => {
          if (
            response &&
            response.html &&
            response.html !== text &&
            node.parentNode
          ) {
            debug('Restoring data in DOM...');
            const temp = document.createElement('div');
            temp.innerHTML = response.html;

            const fragment = document.createDocumentFragment();
            while (temp.firstChild) {
              const child = temp.firstChild;
              if (
                child.nodeType === Node.ELEMENT_NODE &&
                child.tagName === 'SPAN'
              ) {
                child.className = 'presidio-restored';
              }
              fragment.appendChild(child);
            }

            node.parentNode.replaceChild(fragment, node);
          } else {
            // No replacement happened – allow retry if token appears again
            pendingNodes.delete(node);
          }
        }
      );
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      // Skip already-restored nodes and non-content elements
      if (node.classList.contains('presidio-restored')) return;
      if (['SCRIPT', 'STYLE', 'SVG', 'PRE', 'CODE', 'TEXTAREA'].includes(node.tagName)) return;

      // Walk children (snapshot so mutations mid-walk don't cause issues)
      const children = Array.from(node.childNodes);
      for (const child of children) {
        walkAndReplace(child);
      }
    }
  }

  // ─── Shield toggle UI ──────────────────────────────────────────────────────

  function injectToggle() {
    if (!currentAdapter) return;
    if (document.getElementById('presidio-shield-container')) return;
    const input = document.querySelector(currentAdapter.inputSelector);
    if (!input) return;

    const container = document.createElement('div');
    container.id = 'presidio-shield-container';
    container.style.cssText =
      'display:flex;align-items:center;padding:6px 12px;margin-bottom:8px;' +
      'font-size:13px;font-family:sans-serif;border-radius:8px;' +
      'background:#ffffff;border:1px solid #e5e5e5;z-index:1000;' +
      'cursor:pointer;user-select:none;width:fit-content;';

    const label = document.createElement('span');
    label.id = 'presidio-shield-label';
    label.innerText = anonymizationEnabled ? '\u{1F512} Privacy: ON' : '\u{1F512} Privacy: OFF';
    label.style.color = anonymizationEnabled ? '#10a37f' : '#666';
    label.style.fontWeight = 'bold';
    container.appendChild(label);

    container.onclick = (e) => {
      e.preventDefault();
      anonymizationEnabled = !anonymizationEnabled;
      label.innerText = anonymizationEnabled ? '\u{1F512} Privacy: ON' : '\u{1F512} Privacy: OFF';
      label.style.color = anonymizationEnabled ? '#10a37f' : '#666';
      debug('Shield toggled: ' + (anonymizationEnabled ? 'ON' : 'OFF'));
    };

    const target = input.closest('form') || input.parentElement;
    if (target) target.prepend(container);
    debug('Toggle injected');
  }

  function setToggleStatus(text, color) {
    const label = document.getElementById('presidio-shield-label');
    if (label) {
      label.innerText = text;
      label.style.color = color;
    }
  }

  function resetToggleStatus() {
    setToggleStatus(
      anonymizationEnabled ? '\u{1F512} Privacy: ON' : '\u{1F512} Privacy: OFF',
      anonymizationEnabled ? '#10a37f' : '#666'
    );
  }

  // ─── Event listeners & MutationObserver ───────────────────────────────────

  function initListeners() {
    // Capture phase – intercept Enter key on input
    window.addEventListener(
      'keydown',
      (e) => {
        if (!anonymizationEnabled || !currentAdapter) return;
        if (e.key === 'Enter' && !e.shiftKey) {
          const input = e.target.closest(currentAdapter.inputSelector);
          if (input) protectAndSend(e, input);
        }
      },
      true
    );

    // Capture phase – intercept click on submit button
    window.addEventListener(
      'click',
      (e) => {
        if (!anonymizationEnabled || !currentAdapter) return;
        const submitBtn = e.target.closest(currentAdapter.submitSelector);
        if (submitBtn) {
          const input = document.querySelector(currentAdapter.inputSelector);
          if (input) protectAndSend(e, input);
        }
      },
      true
    );

    // MutationObserver: on every DOM change, scan ALL assistant message nodes.
    // Using querySelectorAll is more reliable than addedNodes-only during streaming,
    // because ChatGPT updates existing text nodes (characterData) as tokens arrive.
    const observer = new MutationObserver(() => {
      injectToggle();
      document.querySelectorAll(currentAdapter.messageSelector).forEach((el) => {
        walkAndReplace(el);
      });
    });

    const targetNode = document.body || document.documentElement;
    if (targetNode) {
      observer.observe(targetNode, {
        childList: true,
        subtree: true,
        characterData: true
      });
    }

    debug('Interception listeners active (v4.0)');
  }

  // ─── Bootstrap ────────────────────────────────────────────────────────────

  if (detectSite()) {
    injectStyles();
    initListeners();
    debug('Extension initialised for: ' + window.location.hostname);
  }
})();
