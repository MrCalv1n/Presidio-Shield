// src/content/content.js
(function() {
  const debugLogs = [];
  function debug(msg) {
    console.log('Presidio Shield: ' + msg);
    debugLogs.push(new Date().toISOString() + ': ' + msg);
    if (document.documentElement) {
      document.documentElement.setAttribute('data-presidio-debug', JSON.stringify(debugLogs));
    }
  }

  debug('AI Anonymizer (v3.1) Active');

  const ADAPTERS = {
    'chatgpt.com': {
      inputSelector: '#prompt-textarea',
      // Broadened selector to catch messages more reliably
      messageSelector: '[data-message-author-role], div.group, article, .markdown',
      submitSelector: 'button[data-testid="send-button"], #composer-submit-button'
    }
  };

  let currentAdapter = null;
  let anonymizationEnabled = true;

  function injectStyles() {
    if (document.getElementById('presidio-styles')) return;
    
    // Safety: Wait until document head or body exists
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
      }
    `;
    (document.head || document.documentElement).appendChild(style);
    debug('Styles injected');
  }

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

  function updateInput(element, text) {
    if (!element) return;
    debug('Updating input with anonymized text');
    element.focus();
    if (element.tagName === 'TEXTAREA' || element.tagName === 'INPUT') {
      element.value = text;
    } else {
      element.innerText = text;
    }
    element.dispatchEvent(new Event('input', { bubbles: true }));
    element.dispatchEvent(new Event('change', { bubbles: true }));
  }

  async function protectAndSend(e, element) {
    const text = (element.innerText || element.value || '').trim();
    if (!text || element.dataset.processing === 'true') return;
    if (!anonymizationEnabled) return; 

    debug('Intercepting submission for anonymization...');
    
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();

    element.dataset.processing = 'true';
    setToggleStatus('🛡️ Scanning...', '#10a37f');

    try {
      const response = await new Promise((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error('Background timeout')), 10000);
        chrome.runtime.sendMessage({ type: 'ANONYMIZE', text: text }, (res) => {
          clearTimeout(timeout);
          if (chrome.runtime.lastError) reject(new Error(chrome.runtime.lastError.message));
          else resolve(res);
        });
      });

      const anonymizedText = response?.text || text;
      debug('Anonymization successful');
      
      updateInput(element, anonymizedText);

      setTimeout(() => {
        const submitBtn = document.querySelector(currentAdapter.submitSelector);
        if (submitBtn) {
          debug('Triggering send button');
          submitBtn.click();
        } else {
          const enterEvent = new KeyboardEvent('keydown', {
            key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true
          });
          element.dispatchEvent(enterEvent);
        }
        
        setTimeout(() => {
          delete element.dataset.processing;
          resetToggleStatus();
        }, 500);
      }, 300);

    } catch (err) {
      debug('Anonymization failed: ' + err.message);
      delete element.dataset.processing;
      setToggleStatus('🛡️ ERROR!', '#ef4444');
  function walkAndReplace(node) {
    if (node.nodeType === Node.TEXT_NODE) {
      const tokenRegex = /\[[A-Z_]+_\d+\]/g;
      const text = node.nodeValue;
      if (tokenRegex.test(text)) {
        if (node._presidio_locked) return;
        node._presidio_locked = true;
        
        debug("Token detected in text node");

        chrome.runtime.sendMessage({ type: "DEANONYMIZE_HTML", text: text }, (response) => {
          if (response && response.html && response.html !== text) {
            debug("Restoring data...");
            const temp = document.createElement("div");
            temp.innerHTML = response.html;
            
            const fragment = document.createDocumentFragment();
            while (temp.firstChild) {
              const child = temp.firstChild;
              if (child.nodeType === Node.ELEMENT_NODE && child.tagName === "SPAN") {
                child.className = "presidio-restored";
                child.textContent = child.textContent.trim();
              }
              fragment.appendChild(child);
            }

            if (node.parentNode) {
              node.parentNode.replaceChild(fragment, node);
            }
          } else {
            delete node._presidio_locked;
          }
        });
      }
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      if (node.classList.contains("presidio-restored")) return;
      if (["SCRIPT", "STYLE", "SVG", "PRE", "CODE"].includes(node.tagName)) return;
      
      const children = Array.from(node.childNodes);
      for (const child of children) walkAndReplace(child);
    }
  }
        });
      }
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      if (node.classList.contains('presidio-restored')) return;
      if (['SCRIPT', 'STYLE', 'SVG'].includes(node.tagName)) return;
      
      const children = Array.from(node.childNodes);
      for (const child of children) walkAndReplace(child);
    }
  }

  function injectToggle() {
    if (!currentAdapter || document.getElementById('presidio-shield-container')) return;
    const input = document.querySelector(currentAdapter.inputSelector);
    if (!input) return;

    const container = document.createElement('div');
    container.id = 'presidio-shield-container';
    container.style.cssText = 'display: flex; align-items: center; padding: 6px 12px; margin-bottom: 8px; font-size: 13px; font-family: sans-serif; border-radius: 8px; background: #ffffff; border: 1px solid #e5e5e5; z-index: 1000; cursor: pointer; user-select: none; width: fit-content;';

    const label = document.createElement('span');
    label.id = 'presidio-shield-label';
    label.innerText = anonymizationEnabled ? '🛡️ Shield: ON' : '🛡️ Shield: OFF';
    label.style.color = anonymizationEnabled ? '#10a37f' : '#666';
    label.style.fontWeight = 'bold';
    container.appendChild(label);

    container.onclick = (e) => {
      e.preventDefault();
      anonymizationEnabled = !anonymizationEnabled;
      label.innerText = anonymizationEnabled ? '🛡️ Shield: ON' : '🛡️ Shield: OFF';
      label.style.color = anonymizationEnabled ? '#10a37f' : '#666';
    };

    const target = input.closest('form') || input.parentElement;
    if (target) target.prepend(container);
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
      anonymizationEnabled ? '🛡️ Shield: ON' : '🛡️ Shield: OFF',
      anonymizationEnabled ? '#10a37f' : '#666'
    );
  }

  function initListeners() {
    // Capture Phase
    window.addEventListener('keydown', (e) => {
      if (!anonymizationEnabled || !currentAdapter) return;
      if (e.key === 'Enter' && !e.shiftKey) {
        const input = e.target.closest(currentAdapter.inputSelector);
        if (input) protectAndSend(e, input);
      }
    }, true);

    window.addEventListener('click', (e) => {
      if (!anonymizationEnabled || !currentAdapter) return;
      const submitBtn = e.target.closest(currentAdapter.submitSelector);
      if (submitBtn) {
        const input = document.querySelector(currentAdapter.inputSelector);
        if (input) protectAndSend(e, input);
      }
    }, true);

    const observer = new MutationObserver(() => {
      injectToggle();
      document.querySelectorAll(currentAdapter.messageSelector).forEach(walkAndReplace);
    });
    
    const targetNode = document.body || document.documentElement;
    if (targetNode) {
      observer.observe(targetNode, { childList: true, subtree: true, characterData: true });
    }
    debug('Interception listeners active (v3.1)');
  }

  if (detectSite()) {
    injectStyles();
    initListeners();
  }
})();
