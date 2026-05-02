import time
import json
from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.common.keys import Keys
from selenium.webdriver.common.by import By
from selenium.webdriver.chrome.service import Service
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC

def run_diagnostic():
    print("Connecting to Chromium for DOM diagnostics...")
    options = Options()
    options.debugger_address = "127.0.0.1:9223"
    service = Service('/usr/lib/chromium-browser/chromedriver')
    driver = webdriver.Chrome(service=service, options=options)

    # Find ChatGPT tab
    chatgpt_handle = None
    for handle in driver.window_handles:
        driver.switch_to.window(handle)
        if "chatgpt.com" in driver.current_url:
            chatgpt_handle = handle
            break
    
    if not chatgpt_handle:
        print("ChatGPT tab not found.")
        return

    try:
        # Check current state of messages
        print("\n--- Inspecting Assistant Messages ---")
        # ChatGPT messages usually have a specific class or structure
        messages = driver.find_elements(By.CSS_SELECTOR, "[data-message-author-role='assistant']")
        
        for i, msg in enumerate(messages):
            print(f"\nMessage {i+1}:")
            print(f"Text Content: {msg.text!r}")
            # Get raw HTML to see if there are unexpected <p> or <br> tags around our spans
            html = msg.get_attribute('innerHTML')
            print(f"HTML Structure Snippet: {html[:500]}...")
            
            # Specifically look for our spans
            spans = msg.find_elements(By.CSS_SELECTOR, "span[style*='color: red']")
            for j, span in enumerate(spans):
                parent = span.find_element(By.XPATH, "..")
                print(f"  Span {j+1} Parent Tag: {parent.tag_name}")
                print(f"  Span {j+1} OuterHTML: {span.get_attribute('outerHTML')}")

    except Exception as e:
        print(f"Diagnostic Error: {e}")

if __name__ == "__main__":
    run_diagnostic()
