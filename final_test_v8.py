import time
import json
from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.common.keys import Keys
from selenium.webdriver.common.by import By
from selenium.webdriver.chrome.service import Service
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC

def run_test():
    print("Connecting to Chromium...")
    options = Options()
    options.debugger_address = "127.0.0.1:9223"
    service = Service('/usr/lib/chromium-browser/chromedriver')
    driver = webdriver.Chrome(service=service, options=options)

    # 1. Reload Extension
    print("Reloading extension...")
    driver.get("chrome://extensions")
    time.sleep(2)
    try:
        driver.execute_script('''
            const manager = document.querySelector("extensions-manager");
            const itemList = manager.shadowRoot.querySelector("extensions-item-list");
            const items = itemList.shadowRoot.querySelectorAll("extensions-item");
            items.forEach(item => {
                if(item.shadowRoot.querySelector("#name").innerText.includes("Presidio")) {
                    item.shadowRoot.querySelector("#dev-reload-button").click();
                }
            });
        ''')
        print("Reload clicked.")
    except Exception as e:
        print(f"Error reloading extension: {e}")
    
    time.sleep(2)
    
    # Check for Errors button
    has_errors = driver.execute_script('''
        const manager = document.querySelector("extensions-manager");
        const itemList = manager.shadowRoot.querySelector("extensions-item-list");
        const items = itemList.shadowRoot.querySelectorAll("extensions-item");
        for (let item of items) {
            if (item.shadowRoot.querySelector("#name").innerText.includes("Presidio")) {
                return !!item.shadowRoot.querySelector("#errors-button");
            }
        }
        return false;
    ''')
    if has_errors:
        print("❌ EXTENSION ERROR DETECTED on chrome://extensions")
        return
    else:
        print("✅ No extension errors visible.")

    # 2. Go to ChatGPT
    print("Navigating to ChatGPT...")
    driver.get("https://chatgpt.com")
    time.sleep(5)

    try:
        wait = WebDriverWait(driver, 20)
        textarea = wait.until(EC.presence_of_element_located((By.ID, "prompt-textarea")))
        
        test_msg = "My name is Carlos Andre and my phone is 912345678. Repeat my name and phone."
        print(f"Typing: {test_msg}")
        
        textarea.click()
        for char in test_msg:
            textarea.send_keys(char)
        
        time.sleep(1)
        textarea.send_keys(Keys.ENTER)
        
        print("Waiting for response...")
        time.sleep(15)
        
        # 3. Verify Restoration
        red_spans = driver.find_elements(By.CSS_SELECTOR, "span.presidio-restored")
        if red_spans:
            print(f"✅ SUCCESS: Found {len(red_spans)} restored elements.")
            for i, span in enumerate(red_spans):
                print(f"Restored {i+1}: {span.text} (HTML: {span.get_attribute('outerHTML')})")
                # Check for newlines
                if '\n' in span.get_attribute('outerHTML'):
                    print("⚠️ Found newline in HTML!")
        else:
            print("❌ FAILURE: No restored elements found.")
            # Check user message
            user_msgs = driver.find_elements(By.CSS_SELECTOR, "[data-message-author-role='user']")
            if user_msgs:
                print(f"Last user msg text: {user_msgs[-1].text}")

        # Dump debug logs
        logs_attr = driver.find_element(By.TAG_NAME, "html").get_attribute("data-presidio-debug")
        if logs_attr:
            print("\n--- Extension Debug Logs ---")
            logs = json.loads(logs_attr)
            for log in logs:
                print(log)

    except Exception as e:
        print(f"TEST ERROR: {e}")

if __name__ == "__main__":
    run_test()
