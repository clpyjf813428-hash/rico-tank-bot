"""Drive real mouse events in a fresh local browser. Observe the renderer's public frame object."""
from pathlib import Path
import sys, os
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
url=sys.argv[1] if len(sys.argv)>1 else (root/'dist/RICO-坦克对练.html').as_uri()
with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True,channel=os.environ.get('RICO_CHANNEL','msedge' if os.name=='nt' else 'chromium'))
    p=browser.new_page(viewport={'width':1420,'height':906})
    errors=[]
    p.on('pageerror',lambda exc:errors.append(str(exc)[:180]))
    p.goto(url,wait_until='load',timeout=60000)
    p.set_default_timeout(4800)
    p.evaluate("""()=>{const frame=Pitch.frame;Pitch.frame=(...args)=>{const s=frame(...args);window.lastPose=s.units[0];return s}}""")
    def pos():return p.evaluate('()=>window.lastPose')
    def xy(x,y):
        r=p.locator('#pitch').bounding_box()
        return (r['x']+(x+14)*r['width']/988,r['y']+(y+14)*r['height']/668)
    def order(x,y):p.mouse.click(*xy(x,y),button='right')
    def start():p.locator('#count').wait_for(state='hidden')
    def own():v=pos();order(v['x'],v['y'])
    def brake(expected=True):p.locator('#brake').filter(has_text='已停' if expected else '停车').wait_for()
    order(200,280)
    assert p.locator('#blueName').inner_text()=='你'
    start()
    p.mouse.move(*xy(210,158))
    brake()
    u=pos()
    print('Move only',round(u['x'],2),round(u['y'],2),u['shots'])
    assert abs(u['x']-200)<1.7 and abs(u['y']-280)<1.7 and not u['shots']
    order(120,280);brake(False);own();brake()
    p.locator('#restart').click()
    order(710,240);start();p.mouse.move(*xy(272,294))
    p.mouse.down(button='left')
    p.wait_for_timeout(175)
    u=pos()
    assert u['shots'] and u['x']>124 and not p.locator('#brake').is_disabled(),u
    p.screenshot(path=root/'qa/mouse.png',full_page=False)
    # Issue another right-click order while the left button is still down.
    order(200,280)
    p.mouse.move(*xy(268,290))
    p.wait_for_timeout(355)
    assert pos()['shots']>=2,pos()
    p.mouse.up(button='left')
    if p.locator('#brake').is_enabled():p.locator('#brake').click()
    brake()
    p.locator('#restart').click();start()
    p.mouse.move(*xy(430,306));p.mouse.down(button='right')
    p.mouse.move(*xy(535,222),steps=6);p.mouse.up(button='right')
    p.mouse.move(*xy(780,140))
    brake(False)
    p.wait_for_timeout(225)
    p.screenshot(path=root/'qa/route.png')
    p.mouse.click(*xy(315,135),button='middle');brake()
    u=pos();p.wait_for_timeout(90)
    assert abs(pos()['x']-u['x'])<.01 and abs(pos()['y']-u['y'])<.01
    order(120,120);brake(False);p.keyboard.down('d')
    p.wait_for_timeout(140);p.keyboard.up('d');brake()
    p.locator('#watch').click();p.locator('#human').click();start()
    # Point at the close wall, recoil into our own shell, click into the next round.
    p.mouse.click(*xy(120,350),button='left')
    p.mouse.move(*xy(120,350));p.mouse.down(button='left')
    p.locator('#endcard').wait_for(timeout=4000)
    p.mouse.up(button='left')
    p.mouse.click(*xy(520,310))
    p.locator('#count').wait_for()
    assert '2' in p.locator('#round').inner_text()
    assert not errors,errors
    print('PASS right click, move + aim, sustained fire, mixed buttons, reroute, three ways to stop, keyboard override, mouse-only next round')
    browser.close()
