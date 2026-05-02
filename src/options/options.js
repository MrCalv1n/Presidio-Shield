// src/options/options.js

function save_options() {
  const analyzerUrl = document.getElementById('analyzerUrl').value;
  const anonymizerUrl = document.getElementById('anonymizerUrl').value;
  
  chrome.storage.local.set({
    analyzerUrl: analyzerUrl,
    anonymizerUrl: anonymizerUrl
  }, function() {
    const status = document.getElementById('status');
    status.style.display = 'block';
    setTimeout(function() {
      status.style.display = 'none';
    }, 1000);
  });
}

function restore_options() {
  chrome.storage.local.get({
    analyzerUrl: 'http://192.168.133.1:5002/analyze',
    anonymizerUrl: 'http://192.168.133.1:5001/anonymize'
  }, function(items) {
    document.getElementById('analyzerUrl').value = items.analyzerUrl;
    document.getElementById('anonymizerUrl').value = items.anonymizerUrl;
  });
}

async function testConnection(url, statusId, method = 'POST', body = {}) {
  const statusEl = document.getElementById(statusId);
  statusEl.innerText = 'Testing...';
  statusEl.style.color = 'orange';

  try {
    const options = {
      method: method,
      headers: { 'Content-Type': 'application/json' }
    };
    if (method === 'POST') {
      options.body = JSON.stringify(body);
    }

    const res = await fetch(url, options);
    if (res.ok || res.status === 405) {
      statusEl.innerText = `🛡️ Success! (Status: ${res.status})`;
      statusEl.style.color = 'green';
    } else {
      statusEl.innerText = `⚠️ Error: ${res.status} ${res.statusText}`;
      statusEl.style.color = 'red';
    }
  } catch (e) {
    statusEl.innerText = `❌ Connection Failed: ${e.message}`;
    statusEl.style.color = 'red';
  }
}

document.addEventListener('DOMContentLoaded', restore_options);
document.getElementById('save').addEventListener('click', save_options);

document.getElementById('testAnalyzer').addEventListener('click', () => {
  const url = document.getElementById('analyzerUrl').value;
  testConnection(url, 'analyzerStatus', 'POST', { text: "test", language: "en" });
});

document.getElementById('testAnonymizer').addEventListener('click', () => {
  const url = document.getElementById('anonymizerUrl').value;
  testConnection(url, 'anonymizerStatus', 'POST', { text: "test", analyzer_results: [] });
});
