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

    # Use the last handle
    h = driver.window_handles[-1]
    driver.switch_to.window(h)
    
    # Reload to apply changes
    print("Reloading page...")
    driver.refresh()
    time.sleep(10)

    try:
        # 1. Check for UI Toggle
        wait = WebDriverWait(driver, 20)
        toggle = wait.until(EC.presence_of_element_located((By.ID, "presidio-shield-container")))
        print("✅ UI SUCCESS: Toggle found.")

        # 2. Test Anonymization
        textarea = wait.until(EC.presence_of_element_located((By.ID, "prompt-textarea")))
        test_msg = "My name is Carlos and my phone is 912345678. Repeat my name and phone."
        print(f"Typing: {test_msg}")
        
        # Using execute_script to type more reliably for contenteditable
        driver.execute_script("arguments[0].innerText = arguments[1]; arguments[0].dispatchEvent(new Event('input', {bubbles:true}));", textarea, test_msg)
        time.sleep(1)
        
        print("Sending prompt (ENTER)...")
        textarea.send_keys(Keys.ENTER)
        
        # 3. Wait and check logs
        print("Waiting for response...")
        time.sleep(15)
        
        print("\n--- Presidio Debug Logs ---")
        debug_logs = driver.execute_script("return window.presidio_debug_logs || []")
        for log in debug_logs:
            print(log)

        # 4. Check for red spans
        red_spans = driver.find_elements(By.CSS_SELECTOR, "span[style*='color: red']")
        if red_spans:
            print(f"✅ SUCCESS: Found {len(red_spans)} restored PII elements.")
            for i, span in enumerate(red_spans):
                print(f"Restored {i+1}: {span.text}")
        else:
            print("❌ FAILURE: No red spans found.")
            # Check if tokens are visible
            body_text = driver.execute_script("return document.body.innerText")
            if "[PERSON_" in body_text:
                print("⚠️ Tokens visible but NOT de-anonymized.")

    except Exception as e:
        print(f"TEST ERROR: {e}")

if __name__ == "__main__":
    run_test()
