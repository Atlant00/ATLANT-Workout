from selenium import webdriver
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.common.by import By
from selenium.webdriver.safari.service import Service
from time import sleep
driver = webdriver.Safari(service=Service(executable_path='/usr/bin/safaridriver'))
wait = WebDriverWait(driver, 15)
def find(selector):
    return driver.find_element(By.CSS_SELECTOR,selector)
def ready():
    wait.until(lambda d:d.execute_script("return !document.querySelector('#splash') && !!document.querySelector('nav button')"))
try:
    print('QA Safari',driver.capabilities['browserVersion'],flush=True)
    for name in ['Workout','Finance']:
        w = name=='Workout'
        driver.get('http://127.0.0.1:8765/'+name+'/')
        ready()
        selector = '[data-tab="profile"]' if w else '[data-a="go:4"]'
        find(selector).click()
        find('[data-action="editprofile"]' if w else '[data-a="profile"]').click()
        inp=find('form [name="name"]')
        inp.clear()
        inp.send_keys('Demo'+name)
        find('form button.primary').click()
        wait.until(lambda d:'Demo'+name in find('main').text)
        sleep(.4)
        driver.refresh()
        ready()
        find(selector).click()
        assert 'Demo'+name in find('main').text
        print('QA PASS',name,'Safari guest launch, edit, IndexedDB persistence',flush=True)
        print('QA Safari capabilities',name,driver.execute_script("return [!!navigator.serviceWorker,!!window.crypto.subtle,document.documentElement.scrollWidth <= innerWidth+1]"),flush=True)
finally:
    driver.quit()
