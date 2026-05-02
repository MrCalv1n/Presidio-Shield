import time
import json
from selenium import webdriver
from selenium.webdriver.chrome.options import Options

def check_errors():
    chrome_options = Options()
    chrome_options.add_experimental_option("debuggerAddress", "localhost:9223")
    
    try:
        driver = webdriver.Chrome(options=chrome_options)
    except Exception as e:
        print(f"Error connecting: {e}")
        return

    print("Connected. Inspecting logs...")
    
    # We'll check all tabs for logs
    for handle in driver.window_handles:
        driver.switch_to.window(handle)
        url = driver.current_url
        print(f"\n--- Logs for {url} ---")
        
        # Get browser logs
        logs = driver.get_log('browser')
        for entry in logs:
            # Print logs that look like errors or are from our extension
            if entry['level'] == 'SEVERE' or 'Presidio' in entry['message']:
                print(f"[{entry['level']}] {entry['message']}")

    # Check if we can find the background script console
    # Usually we can't get background logs directly from get_log('browser') 
    # unless we are on the extension page itself.
    # But often errors propagate or are visible in the content script log if it's a message error.

if __name__ == "__main__":
    check_errors()
