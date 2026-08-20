from pathlib import Path
from playwright.sync_api import sync_playwright

BASE="http://localhost:4173/"
ROOT=Path(__file__).resolve().parents[1]

def answer_scene(page, choice=0):
    skip=page.locator("#skipAnimation")
    if skip.is_visible(): skip.click()
    page.locator("#scenarioOptions .option").nth(choice).click()
    page.wait_for_timeout(1100)

def finish_six(page, choices=(0,1,2,1,0,3)):
    for choice in choices: answer_scene(page, choice)
    page.wait_for_selector("#self-result.active")

def verify_friend(browser, invite_url, friend_name, choices=(0,1,2,3,0)):
    context=browser.new_context(viewport={"width":390,"height":844})
    page=context.new_page();page.goto(invite_url,wait_until="networkidle")
    page.locator("#friendName").fill(friend_name);page.locator("#startVerify").click()
    for choice in choices: page.locator("#verifyOptions .option").nth(choice).click()
    page.wait_for_selector("#friend-done.active")
    link=page.locator("#returnLink").input_value()
    context.close();return link

def verify_local(page, friend_name, choices=(0,1,2,3,0)):
    page.locator("#localFriendName").fill(friend_name);page.locator("#startLocalVerify").click()
    for choice in choices: page.locator("#localVerifyOptions .option").nth(choice).click()
    page.wait_for_selector("#local-friend-done.active")
    assert page.locator("#returnLink").is_hidden()
    assert "#response=" not in page.url
    page.wait_for_selector("#final.active")

with sync_playwright() as p:
    browser=p.chromium.launch(headless=True)
    owner=browser.new_context(viewport={"width":1440,"height":1000},accept_downloads=True,permissions=["clipboard-read","clipboard-write"])
    page=owner.new_page();errors=[];bad=[]
    page.on("console",lambda msg: errors.append(msg.text) if msg.type=="error" else None)
    page.on("pageerror",lambda exc: errors.append(str(exc)))
    page.on("response",lambda res: bad.append((res.status,res.url)) if res.status>=400 else None)
    page.goto(BASE,wait_until="networkidle")
    page.locator("#nickname").fill("阿杰");page.locator("#startButton").click()
    answer_scene(page,0)
    page.reload(wait_until="networkidle");page.locator("#resumeButton").click()
    assert "场景 2" in page.locator("#questionNumber").inner_text()
    page.locator("#backQuestion").click();assert "场景 1" in page.locator("#questionNumber").inner_text()
    answer_scene(page,1)
    for choice in (1,2,1,0,3):answer_scene(page,choice)
    page.wait_for_selector("#self-result.active")
    with page.expect_download() as download_info:page.locator("#saveSelfCard").click()
    download_info.value.save_as(ROOT/"work/self-card-test.png")
    page.locator("#startLocalFromSelf").click();page.wait_for_selector("#local-friend-intro.active")
    page.locator("#localFriendName").fill("中途朋友");page.locator("#startLocalVerify").click()
    page.locator("#localVerifyOptions .option").nth(0).click();page.locator("#localVerifyOptions .option").nth(1).click()
    page.reload(wait_until="networkidle");page.wait_for_selector("#case-dashboard.active")
    assert page.locator("#dashboardFriends").inner_text()=="0 / 3"
    page.locator("#startLocalFromDashboard").click();page.wait_for_selector("#local-friend-intro.active")
    verify_local(page,"身边队友")
    assert "初步" in page.locator("#reportStageKicker").inner_text()
    assert "身边队友" in page.locator("#reportWitnesses").inner_text()
    assert page.locator(".verify-meta").filter(has_text="样本较少").count()==5
    page.locator("#reportInvites").click();page.wait_for_selector("#case-dashboard.active")
    assert page.locator("#dashboardFriends").inner_text()=="1 / 3"

    response_links=[]
    for slot,name in ((1,"远程球友"),(2,"老队长")):
        page.locator(f"[data-invite-slot='{slot}']").click()
        invite=page.evaluate("navigator.clipboard.readText()")
        response=verify_friend(browser,invite,name,(slot%4,(slot+1)%4,(slot+2)%4,(slot+3)%4,slot%4));response_links.append(response)
        page.goto(response,wait_until="networkidle");page.wait_for_selector("#case-dashboard.active")
        assert page.locator("#dashboardFriends").inner_text()==f"{slot+1} / 3"

    page.goto(response_links[0],wait_until="networkidle")
    assert page.locator("#dashboardFriends").inner_text()=="3 / 3"
    page.locator("#startLocalFromDashboard").click()
    assert page.locator("#dashboardFriends").inner_text()=="3 / 3"
    page.locator("#viewReport").click();page.wait_for_selector("#final.active")
    assert "最终" in page.locator("#reportStageKicker").inner_text()
    assert page.locator(".compare-row .unverified").count()==0
    with page.expect_download() as download_info:page.locator("#saveFinalCard").click()
    download_info.value.save_as(ROOT/"work/final-card-test.png")
    page.evaluate("document.querySelector('.topbar').style.position='static'")
    page.screenshot(path=ROOT/"docs/v03-desktop.png",full_page=True)
    page.evaluate("document.querySelector('.topbar').style.position=''")
    assert page.evaluate("document.documentElement.scrollWidth <= document.documentElement.clientWidth")

    invalid=browser.new_page(viewport={"width":390,"height":844});invalid.goto(BASE+"#invite=broken",wait_until="networkidle")
    assert invalid.locator("#link-error.active").count()==1;invalid.close()

    mobile=browser.new_context(viewport={"width":390,"height":844})
    mp=mobile.new_page();mp.goto(BASE,wait_until="networkidle");mp.locator("#nickname").fill("手机边锋");mp.locator("#startButton").click();finish_six(mp,(2,0,1,2,3,1))
    assert mp.evaluate("document.documentElement.scrollWidth <= document.documentElement.clientWidth")
    mp.screenshot(path=ROOT/"docs/v03-mobile.png",full_page=True);mobile.close()

    for path in (ROOT/"work/self-card-test.png",ROOT/"work/final-card-test.png"):
        assert path.exists() and path.stat().st_size>10000
        assert path.read_bytes()[:8]==b"\x89PNG\r\n\x1a\n"
    print({"console_errors":errors,"http_errors":bad,"owner_friends":page.locator("#confidenceHint").inner_text(),"screenshots":["docs/v03-desktop.png","docs/v03-mobile.png"]})
    assert not errors
    assert not bad
    owner.close();browser.close()
