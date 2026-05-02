window.PresidioAdapter = {
  id: 'chatgpt',
  inputSelector: '#prompt-textarea',
  messageSelector: '[data-message-author-role="assistant"] .markdown, [data-message-author-role="assistant"] p, [data-message-author-role="assistant"] li',
  submitSelector: 'button[data-testid="send-button"], #composer-submit-button'
};
