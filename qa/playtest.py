"""End-to-end browser tests on local file. No services, network calls or signed-in profiles."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import csv,json,sys,os
root=Path(__file__).resolve().parents[1]
target=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else root/'dist/RICO-坦克对练.html'
url=target.as_uri()
err=[];calls=[]
def no_remote(r):
    if r.request.url.startswith(('file:','blob:','data:')):r.continue_()
    else:calls.append(r.request.url);r.abort()
def prepare(c):
    c.route('**/*',no_remote)
    p=c.new_page()
    p.on('pageerror',lambda e:err.append(str(e)[:200]))
    p.set_default_timeout(5500)
    p.goto(url,wait_until='load')
    return p
with sync_playwright() as pw:
    br=pw.chromium.launch(headless=True,channel=os.environ.get('RICO_CHANNEL','msedge' if os.name=='nt' else 'chromium'))
    c=br.new_context(viewport={'width':1400,'height':880},accept_downloads=True,device_scale_factor=1)
    p=prepare(c)
    click=lambda s:p.locator('#'+s).click()
    txt=lambda s:p.locator('#'+s).inner_text()
    assert txt('blueName')=='初始规则版' and txt('orangeName')=='RICO'
    click('sound');assert p.locator('#sound').get_attribute('aria-pressed')=='true';click('sound')
    click('play');assert p.locator('#cover').is_visible()
    click('resume');assert not p.locator('#cover').is_visible()
    click('rate');assert txt('rate')=='2×'
    click('insight');assert p.locator('#insight').get_attribute('aria-checked')=='true'
    p.locator('#review').click()
    assert p.locator('#replayMark').is_visible()
    click('review');assert not p.locator('#replayMark').is_visible()
    click('mapNo');p.locator('#seedInput').fill('-1');click('applySeed')
    assert '检查' in txt('errMap')
    p.locator('#seedInput').fill('437');p.keyboard.press('Enter')
    assert '0437' in txt('mapLabel')
    for value in ['neutral','evolved','plain','direct','chaser','rico','base']:
        p.locator('#opponent').select_option(value)
        assert p.locator('#opponent').input_value()==value
    click('reportBtn');assert p.locator('#modal tbody tr').count()==6
    click('trialBtn');click('trialBtn')
    assert p.locator('#testOp').is_enabled()
    p.locator('#testOp').select_option('neutral')
    click('trialBtn');p.locator('#trial').filter(has_text='完成').wait_for(timeout=16000)
    print('live test',txt('trial'),flush=True)
    with p.expect_download() as download:click('exportPolicy')
    j=json.loads(Path(download.value.path()).read_text(encoding='utf-8'))
    assert j==json.loads((root/'dist/rico-policy.json').read_text(encoding='utf8'))
    p.set_input_files('#policyFile',{'name':'bad.json','mimeType':'application/json','buffer':b'null'})
    p.locator('#trial').filter(has_text='失败').wait_for()
    p.set_input_files('#policyFile',root/'dist/rico-policy.json')
    p.locator('#dialog').wait_for(state='hidden')
    assert txt('blueName')=='导入的策略'
    click('human');assert txt('blueName')=='你'
    p.locator('#count').wait_for(state='hidden')
    box=p.locator('#pitch').bounding_box()
    p.mouse.move(box['x']+.53*box['width'],box['y']+.5*box['height'])
    before=p.locator('#pitch').screenshot()
    p.keyboard.down('d');p.mouse.down();p.wait_for_timeout(240)
    p.mouse.up();p.keyboard.up('d')
    assert p.locator('#blueAmmo').get_attribute('data-v')!='0'
    assert before!=p.locator('#pitch').screenshot()
    p.keyboard.press('p');assert p.locator('#cover').is_visible()
    p.keyboard.press('p');assert not p.locator('#cover').is_visible()
    p.keyboard.press('r');assert p.locator('#count').is_visible()
    p.keyboard.press('n');assert not '0437' in txt('mapLabel')
    click('watch');p.locator('#opponent').select_option('base')
    click('mapNo');p.locator('#seedInput').fill('460');click('applySeed')
    click('rate');p.locator('#endcard').wait_for(timeout=16000)
    print('real-time game:',txt('endtitle'),txt('endline'),flush=True)
    assert '反弹 2 次' in txt('endline') and 'RICO' in txt('endtitle')
    p.screenshot(path=root/'qa/finish.png',full_page=True)
    click('review');assert p.locator('#replayMark').is_visible()
    click('review');p.locator('#round').filter(has_text='2').wait_for(timeout=7000)
    p.locator('[data-open="help"]').click();p.keyboard.press('Escape')
    assert not p.locator('#dialog').is_visible()
    print('PASS control, rate, input, challenge, two-bounce result, replay, bot switch, trial, JSON import/export',flush=True)
    csvfile=root/'reports/heldout.csv'
    records=list(csv.DictReader(csvfile.open(encoding='utf8')))
    subset=records[:16]+records[1210:1220]+records[2410:2426]+records[4900:4912]+records[-10:]
    check=p.evaluate("""records=>records.map(r=>{const k=r.opponent,side=Number(r.side),s=Number(r.map);
    const v=side?Rico.run(s,k,'rico'):Rico.run(s,'rico',k);
    return [v.ticks,v.winner===2?0:v.winner===side?1:-1,v.bank,v.shots[side]]})""",subset)
    match=sum(v==[int(r['ticks']),int(r['result']),int(r['bounces']),int(r['shots'])] for v,r in zip(check,subset))
    assert match>=len(subset)-2,(match,len(subset))
    print('Browser vs CLI replay matches',match,'of',len(subset),flush=True)
    for w,h in [(1920,1080),(1440,900),(1366,768),(1280,720),(1024,690),(940,735),(820,1024),(768,1024),(621,850),(420,880),(390,844),(360,740),(320,640)]:
        p.set_viewport_size({'width':w,'height':h})
        p.wait_for_timeout(40)
        info=p.evaluate("""()=>[document.documentElement.scrollWidth,document.documentElement.scrollHeight,document.getElementById('pitch').getBoundingClientRect().height]""")
        print('layout',w,h,info)
        assert info[0]<=w+1
    c.close()
    touch=br.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,device_scale_factor=1.5)
    mob=prepare(touch)
    mob.locator('#mainAction').tap()
    assert mob.locator('#pads').is_visible()
    mob.locator('#count').wait_for(state='hidden')
    def control(name):
        box=mob.locator('#'+name).bounding_box()
        x=box['x']+.86*box['width'];y=box['y']+.49*box['height']
        mob.touchscreen.tap(x,y)
    def press_pair():
        cd=touch.new_cdp_session(mob)
        pts=[]
        for i,name in enumerate(('movePad','aimPad')):
            rect=mob.locator('#'+name).bounding_box()
            pts.append({'x':rect['x']+.86*rect['width'],'y':rect['y']+.53*rect['height'],'id':i})
        cd.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':pts})
        mob.wait_for_timeout(210)
        assert mob.locator('#blueAmmo').get_attribute('data-v')!='0'
        for name in ('movePad','aimPad'): assert mob.locator('#'+name+' i').evaluate('e=>e.style.transform.indexOf("translate")===0')
        cd.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
        mob.wait_for_timeout(100)
        for name in ('movePad','aimPad'):assert mob.locator('#'+name+' i').evaluate('e=>e.style.transform==="none"')
    press_pair()
    mob.set_viewport_size({'width':844,'height':390})
    mob.wait_for_timeout(200)
    for n in ('movePad','aimPad'):
        assert mob.locator('#'+n).evaluate('el=>{let r=el.getBoundingClientRect();return el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))}')
    mob.screenshot(path=root/'qa/landscape.png',full_page=True)
    assert mob.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
    print('PASS dual-touch joystick, shooting and landscape',flush=True)
    br.close()
assert not err and not calls,(err,calls)
print('PASS no page errors, no external requests')
