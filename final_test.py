import time
from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.common.keys import Keys
from selenium.webdriver.common.by import By
from selenium.webdriver.chrome.service import Service
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC

def run_test():
    print("Connecting to Chromium using user's pattern...")
    options = Options()
    options.debugger_address = "127.0.0.1:9223"
    
    # Path provided by user
    service = Service('/usr/lib/chromium-browser/chromedriver')
    
    try:
        driver = webdriver.Chrome(service=service, options=options)
    except Exception as e:
        print(f"FAILED to connect: {e}")
        return

    print("Connected successfully.")
    
    # Find ChatGPT tab
    chatgpt_handle = None
    for handle in driver.window_handles:
        driver.switch_to.window(handle)
        if "chatgpt.com" in driver.current_url:
            chatgpt_handle = handle
            break
    
    if not chatgpt_handle:
        print("ChatGPT tab not found! Opening a new one for testing.")
        driver.execute_script("window.open('https://chatgpt.com/', '_blank');")
        time.sleep(2)
        driver.switch_to.window(driver.window_handles[-1])
    else:
        print(f"Using existing ChatGPT tab: {driver.current_url}")
        # Refresh to ensure latest code is active
        # driver.refresh()
        # time.sleep(5)

    try:
        # 1. Check for UI Toggle
        print("Step 1: Checking for Presidio Shield UI...")
        try:
            wait = WebDriverWait(driver, 10)
            toggle = wait.until(EC.presence_of_element_located((By.ID, "presidio-shield-container")))
            print("✅ SUCCESS: Presidio Shield toggle found.")
        except:
            print("❌ FAILURE: Presidio Shield toggle NOT found.")
            # Let's dump the DOM part where it should be
            textarea = driver.find_elements(By.ID, "prompt-textarea")
            if textarea:
                parent = textarea[0].find_element(By.XPATH, "..")
                print(f"Parent of textarea HTML: {parent.get_attribute('outerHTML')[:200]}...")
            return

        # 2. Test Anonymization
        print("\nStep 2: Testing Anonymization...")
        textarea = driver.find_element(By.ID, "prompt-textarea")
        test_msg = "My name is Carlos and my email is carlos@test.com. Please repeat my data."
        print(f"Typing: {test_msg}")
        
        # We type slowly to avoid issues
        for char in test_msg:
            textarea.send_keys(char)
        
        time.sleep(1)
        print("Sending prompt (ENTER)...")
        textarea.send_keys(Keys.ENTER)
        
        # 3. Check for Interception logs and UI change
        time.sleep(2)
        logs = driver.get_log('browser')
        intercepted = any("Presidio Shield: Intercepting prompt submission..." in l['message'] for l in logs)
        if intercepted:
            print("✅ SUCCESS: Prompt interception detected in logs.")
        else:
            print("⚠️ WARNING: Prompt interception log not found. Checking UI status...")
            toggle_label = driver.find_element(By.ID, "presidio-shield-label")
            print(f"Toggle label text: {toggle_label.text}")

        # 4. Check for De-anonymization (Red highlight)
        print("\nStep 3: Waiting for response and checking for de-anonymization...")
        # We wait for a bit for ChatGPT to respond and extension to process
        time.sleep(10)
        
        # Look for messages containing tokens that should have been de-anonymized
        # or check if our red span is present
        red_spans = driver.find_elements(By.CSS_SELECTOR, "span[style*='color: red']")
        if red_spans:
            print(f"✅ SUCCESS: Found {len(red_spans)} restored PII elements (red spans).")
            for span in red_spans:
                print(f"Restored text: {span.text}")
        else:
            print("❌ FAILURE: No restored PII (red spans) found in the history.")
            # Print last message content for debug
            messages = driver.find_elements(By.CSS_SELECTOR, "article, [data-testid^='conversation-turn-']")
            if messages:
                print(f"Last message text: {messages[-1].text}")

    except Exception as e:
        print(f"An error occurred during testing: {e}")

if __name__ == "__main__":
    run_test()
