import time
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
    
    try:
        driver = webdriver.Chrome(service=service, options=options)
    except Exception as e:
        print(f"FAILED to connect: {e}")
        return

    # Use the last handle (should be the one we just created or the most recent)
    h = driver.window_handles[-1]
    driver.switch_to.window(h)
    print(f"Testing on tab: {driver.current_url}")

    try:
        # 1. Check for UI Toggle
        print("Step 1: Checking for Presidio Shield UI...")
        wait = WebDriverWait(driver, 20)
        try:
            toggle = wait.until(EC.presence_of_element_located((By.ID, "presidio-shield-container")))
            print("✅ SUCCESS: Presidio Shield toggle found.")
        except:
            print("❌ FAILURE: Presidio Shield toggle NOT found. Extension might not be loaded on this page.")
            return

        # 2. Test Anonymization
        print("\nStep 2: Testing Anonymization...")
        textarea = wait.until(EC.presence_of_element_located((By.ID, "prompt-textarea")))
        test_msg = "My name is Carlos and my phone is 912345678. Repeat my name and phone."
        print(f"Typing: {test_msg}")
        
        textarea.send_keys(test_msg)
        time.sleep(1)
        print("Sending prompt (ENTER)...")
        textarea.send_keys(Keys.ENTER)
        
        # 3. Check for Interception
        print("Waiting for anonymization and response...")
        time.sleep(15) # Give plenty of time for Presidio + ChatGPT response
        
        # 4. Check for De-anonymization (Red highlight)
        print("\nStep 3: Checking for de-anonymization (red spans)...")
        # ChatGPT might have several messages, we look for the restored ones
        red_spans = driver.find_elements(By.CSS_SELECTOR, "span[style*='color: red']")
        
        if red_spans:
            print(f"✅ SUCCESS: Found {len(red_spans)} restored PII elements.")
            for i, span in enumerate(red_spans):
                print(f"Restored element {i+1}: {span.text}")
        else:
            print("❌ FAILURE: No red spans found.")
            # Let's check if the tokens are there at least
            page_text = driver.execute_script("return document.body.innerText")
            if "[PERSON_" in page_text or "[PHONE_NUMBER_" in page_text:
                print("⚠️ Tokens found but NOT de-anonymized. Check background script and content script logs.")
            else:
                print("Last message text for debug:")
                msgs = driver.find_elements(By.CSS_SELECTOR, "article")
                if msgs:
                    print(msgs[-1].text)

        # Check console logs for errors
        print("\n--- Browser Logs ---")
        for entry in driver.get_log('browser'):
            if "Presidio" in entry['message'] or entry['level'] == 'SEVERE':
                print(f"[{entry['level']}] {entry['message']}")

    except Exception as e:
        print(f"TEST ERROR: {e}")

if __name__ == "__main__":
    run_test()
