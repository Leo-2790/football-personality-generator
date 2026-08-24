from pathlib import Path
import re

from playwright.sync_api import sync_playwright


BASE = "http://127.0.0.1:4173/?lang=en"
HAN = re.compile(r"[\u3400-\u9fff]")


def finish_quiz(page):
    page.goto(BASE)
    page.wait_for_load_state("networkidle")
    page.locator("#nickname").fill("Alex")
    page.locator("#startButton").click()
    for _ in range(6):
        skip = page.locator("#skipAnimation")
        if skip.is_visible():
            skip.click()
        page.locator("#scenarioOptions [data-option]").first.click()
    page.locator("#self-result.active").wait_for()


with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    owner_context = browser.new_context(accept_downloads=True)
    owner_context.grant_permissions(["clipboard-read", "clipboard-write"])
    owner = owner_context.new_page()
    errors = []
    owner.on("pageerror", lambda error: errors.append(str(error)))

    finish_quiz(owner)
    assert owner.locator("#self-result .kicker").text_content().strip() == "Self scouting report"
    owner.locator("#openInviteCenter").click()
    owner.locator("#shareRemoteFriend").click()
    invite_url = owner.evaluate("navigator.clipboard.readText()")
    assert "?lang=en#invite=" in invite_url

    friend_context = browser.new_context()
    friend = friend_context.new_page()
    friend.goto(invite_url)
    friend.wait_for_load_state("networkidle")
    assert "Judge five short on-pitch statements" in friend.locator("#friend-intro .description").text_content()
    friend.locator("#friendName").fill("College teammate")
    friend.locator("#startVerify").click()
    for _ in range(5):
        friend.locator("#verifyOptions [data-level]").first.click()
    friend.locator("#friend-done.active").wait_for()
    response_url = friend.locator("#returnLink").input_value()
    assert "?lang=en#response=" in response_url

    owner.goto(response_url)
    owner.wait_for_load_state("networkidle")
    assert "Response received" in owner.locator("#case-dashboard").inner_text()
    owner.locator("#viewReport").click()
    report_text = owner.locator("#final").inner_text()
    assert "Largest perception gap" in report_text
    assert "Verification completeness" in report_text

    owner.evaluate("""() => {
      window.__cardText = [];
      const original = CanvasRenderingContext2D.prototype.fillText;
      CanvasRenderingContext2D.prototype.fillText = function(text, ...args) {
        window.__cardText.push(String(text));
        return Reflect.apply(original, this, [text, ...args]);
      };
    }""")
    with owner.expect_download() as download_info:
        owner.locator("#saveFinalCard").click()
    download = download_info.value
    assert download.suggested_filename.startswith("football-personality_")
    card_text = owner.evaluate("window.__cardText.join(' | ')")
    assert not HAN.search(card_text), card_text

    invalid = owner_context.new_page()
    invalid.goto(BASE + "#invite=broken")
    invalid.wait_for_load_state("networkidle")
    assert "Unable to read shared link" in invalid.locator("#link-error").inner_text()

    mobile = owner_context.new_page()
    mobile.set_viewport_size({"width": 390, "height": 844})
    mobile.goto(BASE)
    mobile.wait_for_load_state("networkidle")
    overflow = mobile.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth")
    assert not overflow
    assert not errors, errors

    friend_context.close()
    owner_context.close()
    browser.close()
    print("English self, remote return, card, error and mobile flows passed")
