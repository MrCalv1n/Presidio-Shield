<p align="center">
  <img src="logo.png" alt="Presidio Shield Logo" width="300"/>
</p>

<h1 align="center">🛡️ Presidio Shield</h1>
<p align="center">
  <strong>Real-Time Privacy Protection and Anonymization for AI Chats</strong>
</p>

## 📌 About the Project

**Presidio Shield** is a browser extension designed to ensure your privacy when interacting with Artificial Intelligence models (ChatGPT, Google Gemini, Microsoft Copilot, Grok, and Claude). 
The extension intercepts your messages before they leave your browser, sends them to a local server (Microsoft Presidio) to detect Personally Identifiable Information (PII), and replaces them with generic markers (e.g., `[PERSON_1]`, `[PHONE_NUMBER_1]`). When the AI responds, the extension visually reconstructs your screen, restoring the red color and the original text, so the conversation makes sense without exposing your real data to the AI cloud!

## ⚙️ Dependencies

For the extension to work, you need to have a local instance of **Microsoft Presidio** running on your machine. Presidio is divided into two services:
- **Analyzer:** Analyzes text and detects sensitive entities (names, emails, phones, addresses, etc.).
- **Anonymizer:** Replaces the detected entities with anonymization markers.

## 🚀 How to Install Presidio (Backend)

The recommended method to run Presidio is via **Docker**. We have created a configuration that supports **7 native languages** (*English, Spanish, Portuguese, Italian, French, German, and Dutch*).

### Recommended Method: Docker Compose

1. Ensure you have [Docker](https://www.docker.com/) installed on your machine.
2. In the root of the project, run the following terminal command to build and start the services:

```bash
docker-compose up -d --build
```

*(Docker will handle downloading the base image, installing the 7 isolated spaCy language models, and starting the local servers on ports `5001` and `5002`)*.

---
### Other Installation Methods (Python/Pip)

If you cannot use Docker, you can run the servers manually by installing them via Python pip:

```bash
# 1. Install Presidio core packages and spaCy
pip install presidio-analyzer presidio-anonymizer spacy

# 2. Install the necessary language models
python -m spacy download en_core_web_lg
python -m spacy download pt_core_news_lg
python -m spacy download es_core_news_lg
python -m spacy download it_core_news_lg
python -m spacy download fr_core_news_lg
python -m spacy download de_core_news_lg
python -m spacy download nl_core_news_lg
```
> **Note:** You will then need to expose the REST API services of the analyzer and anonymizer through a web server (like Flask or FastAPI) pointing to ports 5001/5002. For this reason, **we strongly recommend using our Docker solution**.

## 🧩 How to Install the Extension (Browser)

1. Open your Chromium-based browser (Chrome, Edge, Brave, etc).
2. Go to the Extensions page by navigating to `chrome://extensions/` or `edge://extensions/`.
3. Enable **"Developer mode"** using the toggle in the top right corner.
4. Click **"Load unpacked"**.
5. Select the folder where you cloned this repository (where the `manifest.json` file is located).
6. The extension will be active and the Presidio Shield icon will appear in the top bar!

## 🛠️ How Does the Extension Work?

When you enter one of the supported AI platforms (ChatGPT, Gemini, Copilot, Grok, or Claude), you will immediately see a **🔒 Privacy: ON** toggle next to the text input box.

1. **Write normally** your message with sensitive data (e.g., *"My email is test@gmail.com and my name is Antonio"*).
2. **Press Enter** or click send.
3. The extension momentarily blocks the original submission, accesses your `localhost:5002`, receives the anonymized text, and injects it into the box: *"My email is [EMAIL_ADDRESS_1] and my name is [PERSON_1]"*. The submission is then automatically completed.
4. **Visualization:** The extension does not lose context! When the AI replies to you (e.g., *"Hello [PERSON_1]"*), the text in your browser is visually replaced by a red highlight with the original value (e.g., <span style="color:red">**Antonio**</span>). Only your eyes see this, the AI cloud never knew the truth!

## 🔧 Optional Settings
By clicking the extension icon in the browser and entering "Options", you can change the local addresses (`localhost`) where the Analyzer and Anonymizer servers are hosted, in case you are using non-standard ports or hosting the firewall on another PC on the network.
