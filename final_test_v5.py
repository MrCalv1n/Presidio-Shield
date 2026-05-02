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

    h = driver.window_handles[-1]
    driver.switch_to.window(h)
    
    print(f"Testing on: {driver.current_url}")
    print("Reloading page...")
    driver.refresh()
    time.sleep(10)

    try:
        # 1. Check for UI Toggle
        wait = WebDriverWait(driver, 20)
        toggle = wait.until(EC.presence_of_element_located((By.ID, "presidio-shield-container")))
        print("✅ UI SUCCESS: Toggle found.")

        # 2. Test Anonymization
        textarea = wait.until(EC.presence_of_element_located((By.CSS_SELECTOR, "#prompt-textarea")))
        test_msg = "My name is Carlos and my phone is 912345678. Repeat my data."
        print(f"Typing: {test_msg}")
        
        # Focus and type
        textarea.click()
        # textarea.clear() # clear() might not work on contenteditable div
        
        # Send keys character by character to trigger keydown
        for char in test_msg:
            textarea.send_keys(char)
        
        time.sleep(2)
        print("Sending prompt (ENTER)...")
        textarea.send_keys(Keys.ENTER)
        
        # 3. Wait for response
        print("Waiting 15s for response...")
        time.sleep(15)
        
        # 4. Check Exposed Logs
        print("\n--- Presidio Extension Logs (from DOM) ---")
        try:
            logs_attr = driver.find_element(By.TAG_NAME, "html").get_attribute("data-presidio-debug")
            if logs_attr:
                logs = json.loads(logs_attr)
                for log in logs:
                    print(log)
            else:
                print("No extension logs found in DOM.")
        except:
            print("Could not retrieve logs from DOM.")

        # 5. Check for red spans
        red_spans = driver.find_elements(By.CSS_SELECTOR, "span[style*='color: red']")
        if red_spans:
            print(f"✅ SUCCESS: Found {len(red_spans)} restored PII elements.")
            for i, span in enumerate(red_spans):
                print(f"Restored {i+1}: {span.text} (HTML: {span.get_attribute('outerHTML')})")
        else:
            print("❌ FAILURE: No red spans found.")
            # Check for tokens
            body_text = driver.execute_script("return document.body.innerText")
            if "[PERSON_" in body_text or "[PHONE_NUMBER_" in body_text:
                print("⚠️ Tokens visible but NOT de-anonymized. The extension detected them but failed to replace.")
            else:
                print("No tokens found either. Did the prompt send?")

    except Exception as e:
        print(f"TEST ERROR: {e}")

if __name__ == "__main__":
    run_test()
