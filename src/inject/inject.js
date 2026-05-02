// src/inject/inject.js
(function() {
  const originalFetch = window.fetch;
  window.fetch = async (...args) => {
    const url = args[0];
    const options = args[1];

    if (url && typeof url === 'string' && url.includes('/backend-api/conversation')) {
      console.log('Presidio Extension: Intercepting ChatGPT conversation request');
      try {
        const body = JSON.parse(options.body);
        const originalText = body.messages[0].content.parts[0];
        
        // Use a CustomEvent to communicate with the content script for anonymization
        const anonymizedText = await new Promise((resolve) => {
          const event = new CustomEvent('presidio-anonymize-request', {
            detail: { text: originalText }
          });
          
          const responseHandler = (e) => {
            window.removeEventListener('presidio-anonymize-response', responseHandler);
            resolve(e.detail.text);
          };
          
          window.addEventListener('presidio-anonymize-response', responseHandler);
          window.dispatchEvent(event);
        });

        console.log('Presidio Extension: Request anonymized in background');
        body.messages[0].content.parts[0] = anonymizedText;
        options.body = JSON.stringify(body);
      } catch (e) {
        console.error('Presidio Extension: Failed to intercept/anonymize request:', e);
      }
    }

    return originalFetch(...args);
  };
  console.log('Presidio Extension: Fetch hook injected');
})();
