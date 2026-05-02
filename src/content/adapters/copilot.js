window.PresidioAdapter = {
  id: 'copilot',
  inputSelector: '#userInput',
  messageSelector: '[data-content="ai-message"] p, [data-content="ai-message"] li, [data-testid="ai-message"] .break-words',
  submitSelector: 'button[aria-label*="Enviar"], button[aria-label*="Submit"], button[title*="Submit"], [data-testid="send-button"]'
};
