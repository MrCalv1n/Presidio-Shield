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
    options = Options()
    options.debugger_address = "127.0.0.1:9223"
    service = Service('/usr/lib/chromium-browser/chromedriver')
    driver = webdriver.Chrome(service=service, options=options)

    try:
        print("\nChecking ChatGPT response...")
        messages = driver.find_elements(By.CSS_SELECTOR, "article")
        if messages:
            last_msg = messages[-1].text
            print(f"Last message content: {last_msg}")
            if "[PERSON_" in last_msg or "[PHONE_NUMBER_" in last_msg:
                print("Tokens are PRESENT in the response.")
            else:
                print("Tokens are NOT present in the response.")
        else:
            print("No messages found.")

        # Check debug logs again
        logs_attr = driver.find_element(By.TAG_NAME, "html").get_attribute("data-presidio-debug")
        if logs_attr:
            print("\nLatest logs:")
            logs = json.loads(logs_attr)
            for log in logs[-5:]:
                print(log)

    except Exception as e:
        print(f"Error: {e}")

if __name__ == "__main__":
    run_test()
