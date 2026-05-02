import time
import json
from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.chrome.service import Service
from selenium.webdriver.common.by import By

def inspect_errors():
    options = Options()
    options.debugger_address = "127.0.0.1:9223"
    service = Service('/usr/lib/chromium-browser/chromedriver')
    driver = webdriver.Chrome(service=service, options=options)
    
    driver.get('chrome://extensions')
    time.sleep(3)
    
    # Locate Presidio extension and click Errors if present
    script = """
    const manager = document.querySelector("extensions-manager");
    const itemList = manager.shadowRoot.querySelector("extensions-item-list");
    const items = itemList.shadowRoot.querySelectorAll("extensions-item");
    for (let item of items) {
        if (item.shadowRoot.querySelector("#name").innerText.includes("Presidio")) {
            const btn = item.shadowRoot.querySelector("#errors-button");
            if (btn) {
                btn.click();
                return true;
            }
        }
    }
    return false;
    """
    
    has_errors = driver.execute_script(script)
    
    if has_errors:
        print("Extension has errors. Reading messages...")
        time.sleep(2)
        error_script = """
        const page = document.querySelector("extensions-manager").shadowRoot.querySelector("extensions-error-page");
        const entries = page.shadowRoot.querySelectorAll(".error-item");
        let results = [];
        entries.forEach(e => {
            const msg = e.querySelector(".error-message").innerText;
            const src = e.querySelector(".error-source") ? e.querySelector(".error-source").innerText : "unknown";
            results.append({message: msg, source: src});
        });
        return results;
        """
        # simplified version if querySelectorAll fails in complex shadow DOM
        messages = driver.execute_script("""
            const errors = document.querySelector("extensions-manager").shadowRoot.querySelector("extensions-error-page").shadowRoot.querySelectorAll(".error-message");
            return Array.from(errors).map(e => e.innerText);
        """)
        print("Detected Errors:")
        for m in messages:
            print(f"- {m}")
    else:
        print("No 'Errors' button found for Presidio extension.")

if __name__ == "__main__":
    inspect_errors()
