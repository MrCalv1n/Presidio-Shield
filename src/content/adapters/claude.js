window.PresidioAdapter = {
  id: 'claude',
  inputSelector: 'div.ProseMirror[contenteditable="true"]',
  messageSelector: '.font-claude-response, [data-testid="user-message"], .font-user-message',
  submitSelector: 'button[aria-label*="Send message"], button[aria-label*="Enviar mensagem"]'
};
