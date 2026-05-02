import time
from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.common.by import By
from selenium.webdriver.common.keys import Keys
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC

def test_extension():
    chrome_options = Options()
    chrome_options.add_experimental_option("debuggerAddress", "localhost:9223")
    
    # We don't need a specific executable path if we are connecting to a remote debugger
    # but we might need the driver to be compatible.
    try:
        driver = webdriver.Chrome(options=chrome_options)
    except Exception as e:
        print(f"Error connecting: {e}")
        return

    print(f"Connected to browser. Current tabs: {[w for w in driver.window_handles]}")
    
    # Find the ChatGPT tab
    chatgpt_handle = None
    for handle in driver.window_handles:
        driver.switch_to.window(handle)
        if "chatgpt.com" in driver.current_url:
            chatgpt_handle = handle
            break
    
    if not chatgpt_handle:
        print("ChatGPT tab not found!")
        driver.quit()
        return

    print(f"Testing on: {driver.current_url}")
    
    # Reload the page to ensure the new content script is loaded
    print("Reloading page to apply extension changes...")
    driver.refresh()
    time.sleep(5) # Wait for page and extension to load

    try:
        # Wait for the prompt textarea
        wait = WebDriverWait(driver, 20)
        input_selector = "#prompt-textarea"
        textarea = wait.until(EC.presence_of_element_located((By.CSS_SELECTOR, input_selector)))
        
        # Check if the toggle is present
        toggle = driver.find_elements(By.ID, "presidio-shield-container")
        if toggle:
            print("✅ Presidio Shield toggle found in UI")
        else:
            print("❌ Presidio Shield toggle NOT found")

        # Input sensitive text
        test_text = "Hello, my name is John Doe and my email is john.doe@example.com. My phone is 555-0123."
        print(f"Typing sensitive text: {test_text}")
        
        # We use execute_script to set the value more reliably for contenteditable if needed,
        # but here it's a textarea usually.
        textarea.send_keys(test_text)
        time.sleep(1)
        
        # Trigger 'Enter'
        print("Pressing Enter to trigger interception...")
        textarea.send_keys(Keys.ENTER)
        
        # Since it's intercepted, we expect the UI to show "Scanning..." 
        # or the text to change to [PERSON_1] etc.
        # We'll check the logs
        time.sleep(2)
        logs = driver.get_log('browser')
        found_interception_log = False
        for entry in logs:
            if "Presidio Shield: Intercepting prompt submission..." in entry['message']:
                found_interception_log = True
                print(f"✅ Found interception log: {entry['message']}")
            if "Presidio Shield: Anonymization complete" in entry['message']:
                print(f"✅ Found completion log: {entry['message']}")

        if not found_interception_log:
            print("❌ Interception log NOT found in console")

    except Exception as e:
        print(f"An error occurred during test: {e}")

    # No driver.quit() because we want to keep the session alive as requested by user's setup
    # driver.quit() 

if __name__ == "__main__":
    test_extension()
