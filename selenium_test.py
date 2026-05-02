import time
from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.common.by import By
from selenium.webdriver.common.keys import Keys
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC

def test_presidio():
    print("Starting Presidio Shield test...")
    chrome_options = Options()
    chrome_options.add_experimental_option("debuggerAddress", "localhost:9223")
    
    try:
        driver = webdriver.Chrome(options=chrome_options)
    except Exception as e:
        print(f"FAILED to connect to Chromium: {e}")
        return

    # Set a long timeout for page loads
    driver.set_page_load_timeout(30)
    
    chatgpt_tab = None
    print(f"Scanning {len(driver.window_handles)} tabs...")
    
    for handle in driver.window_handles:
        try:
            driver.switch_to.window(handle)
            url = driver.current_url
            print(f"Tab {handle}: {url}")
            if "chatgpt.com" in url:
                chatgpt_tab = handle
                break
        except Exception as e:
            print(f"Error switching to tab {handle}: {e}")
            continue

    if not chatgpt_tab:
        print("ChatGPT tab not found. Opening new one...")
        driver.execute_script("window.open('https://chatgpt.com/', '_blank');")
        time.sleep(2)
        driver.switch_to.window(driver.window_handles[-1])
    else:
        print("Found ChatGPT tab. Reloading to ensure extension is active...")
        driver.switch_to.window(chatgpt_tab)
        driver.refresh()
    
    print("Waiting for page to stabilize...")
    time.sleep(10) # Give it plenty of time
    
    try:
        # Check if the toggle is there
        toggle = driver.find_elements(By.ID, "presidio-shield-container")
        if toggle:
            print("✅ UI SUCCESS: Presidio Shield toggle is VISIBLE")
        else:
            print("❌ UI FAILURE: Presidio Shield toggle is NOT visible")
            # Let's see what's in the console
            logs = driver.get_log('browser')
            for log in logs:
                if "Presidio" in log['message'] or log['level'] == 'SEVERE':
                    print(f"BROWSER LOG: {log}")

        # Try to send a prompt
        textarea_selector = "#prompt-textarea"
        wait = WebDriverWait(driver, 10)
        textarea = wait.until(EC.presence_of_element_located((By.CSS_SELECTOR, textarea_selector)))
        
        test_msg = "Hello, my name is Andre and my phone is 912345678. Repeat my data."
        print(f"Typing test message: {test_msg}")
        
        # Clear if not empty
        textarea.clear()
        textarea.send_keys(test_msg)
        time.sleep(2)
        
        print("Sending prompt (Enter key)...")
        textarea.send_keys(Keys.ENTER)
        
        # Wait for interception
        time.sleep(5)
        
        print("Checking logs after send...")
        logs = driver.get_log('browser')
        for log in logs:
            if "Presidio" in log['message'] or log['level'] == 'SEVERE':
                print(f"POST-SEND LOG: {log}")

    except Exception as e:
        print(f"TEST ERROR: {e}")
        # Take a screenshot for visual debugging
        try:
            driver.save_screenshot("/home/viking/presidio-extension/test_screenshot.png")
            print("Screenshot saved to /home/viking/presidio-extension/test_screenshot.png")
        except:
            pass

if __name__ == "__main__":
    test_presidio()
