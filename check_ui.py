import time
from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.common.keys import Keys
from selenium.webdriver.common.by import By
from selenium.webdriver.chrome.service import Service
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC

def run_test():
    options = Options()
    options.debugger_address = "127.0.0.1:9223"
    service = Service('/usr/lib/chromium-browser/chromedriver')
    driver = webdriver.Chrome(service=service, options=options)

    h = driver.window_handles[-1]
    driver.switch_to.window(h)
    print(f"Testing on tab: {driver.current_url}")

    try:
        # Check toggle
        toggle = driver.find_elements(By.ID, "presidio-shield-container")
        print(f"Toggle present: {len(toggle) > 0}")

        # Check textarea
        textarea = driver.find_element(By.ID, "prompt-textarea")
        print(f"Textarea found. Current value: '{textarea.get_attribute('value') or textarea.text}'")
        
        # Type something
        textarea.send_keys("Testing Presidio 123")
        time.sleep(1)
        print(f"Value after typing: '{textarea.get_attribute('value') or textarea.text}'")
        
        # Check logs for ANY Presidio message
        print("\nAll Presidio logs:")
        logs = driver.get_log('browser')
        for entry in logs:
            if "Presidio" in entry['message']:
                print(f"LOG: {entry['message']}")

    except Exception as e:
        print(f"Error: {e}")

if __name__ == "__main__":
    run_test()
