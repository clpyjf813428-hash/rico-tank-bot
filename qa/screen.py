from playwright.sync_api import sync_playwright
from pathlib import Path; import os
base=Path(__file__).resolve().parents[1]
out=base/'qa'
with sync_playwright() as p:
 b=p.chromium.launch(headless=True,channel=os.environ.get('RICO_CHANNEL','msedge' if os.name=='nt' else 'chromium'))
 tab=b.new_page(viewport={'width':1440,'height':900})
 tab.on('pageerror',lambda e:print('PAGE ERROR',str(e)[:230]))
 tab.on('console',lambda m:print('Console',m.text[:185]) if m.type=='error' else None)
 tab.goto((base/'dist/RICO-坦克对练.html').as_uri())
 tab.set_default_timeout(4000)
 def ss(n):
    print(n,tab.evaluate('({width:innerWidth, height:innerHeight, sw:document.documentElement.scrollWidth,sh:document.documentElement.scrollHeight, canvas:document.querySelector("canvas").getBoundingClientRect().toJSON()})'))
    tab.screenshot(path=out/(n+'.png'),full_page=True)
 tab.wait_for_timeout(910)
 ss('first')
 tab.locator('#insight').click()
 tab.wait_for_timeout(1750)
 ss('combat')
 tab.locator('#reportBtn').click()
 tab.locator('#trialBtn').click()
 tab.locator('#trial').filter(has_text="完成").wait_for(state="visible",timeout=14000)
 ss('report')
 tab.keyboard.press('Escape')
 tab.locator('#mainAction').click()
 tab.wait_for_timeout(1510)
 tab.mouse.move(700,380)
 ss('human')
 for n,w,h in [('laptop',1366,768),('ipad',820,1024),('mobile',390,844),('narrow',320,660)]:
    tab.set_viewport_size({'width':w,'height':h})
    tab.wait_for_timeout(175)
    ss(n)
 b.close()
