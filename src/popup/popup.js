// src/popup/popup.js

function updateLogs() {
  chrome.runtime.sendMessage({ type: 'GET_AUDIT_LOG' }, (response) => {
    const container = document.getElementById('log-container');
    if (response && response.logs && response.logs.length > 0) {
      container.innerHTML = response.logs.map(log => `
        <div style="border-bottom: 1px solid #ddd; padding: 4px 0;">
          <strong>${new Date(log.timestamp).toLocaleTimeString()}</strong><br/>
          ${log.detected.map(d => `<span style="color:red">[${d.entityType}]</span> ${d.value}`).join(', ')}
        </div>
      `).join('');
    } else {
      container.innerHTML = 'No PII detected yet.';
    }
  });
}

document.addEventListener('DOMContentLoaded', updateLogs);

document.getElementById('reset').addEventListener('click', () => {
  chrome.runtime.sendMessage({ type: 'RESET_REGISTRY' }, (response) => {
    if (response && response.success) {
      updateLogs();
    }
  });
});

document.getElementById('options').addEventListener('click', () => {
  chrome.runtime.openOptionsPage();
});
