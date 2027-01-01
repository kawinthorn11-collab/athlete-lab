"""Steps shared by the browser tests."""
from playwright.sync_api import expect


def keep_camera(p):
    """Download the camera model the way a person does before going offline."""
    p.locator('[data-do="profile"]').first.click()
    p.locator('#pack [data-do="pack"]').click()
    expect(p.locator("#pack")).to_contain_text("กล้องนับครั้งใช้ออฟไลน์ได้แล้ว", timeout=90000)
    p.locator('dialog [data-do="close"]').first.click()
