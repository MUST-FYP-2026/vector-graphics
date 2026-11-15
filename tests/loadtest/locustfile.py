import os
import random
from locust import HttpUser, task, between

_SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
TOKEN_FILE = os.path.join(_SCRIPT_DIR, "token.txt")
IMAGE_FILE = os.path.join(_SCRIPT_DIR, "asset", "sample.png")

TEST_MODE = os.getenv("LOCUST_MODE", "convert").strip().lower()

with open(TOKEN_FILE, "r", encoding="utf-8") as f:
    TOKEN = f.read().strip()

print(f"[Locust] 启动模式: {TEST_MODE}")

class VGLoadTestUser(HttpUser):
    wait_time = between(1, 3)

    def on_start(self):
        self.headers = {"Authorization": f"Bearer {TOKEN}"}

    def _do_convert(self):
        with open(IMAGE_FILE, "rb") as f:
            files = {"file": (os.path.basename(IMAGE_FILE), f, "image/png")}
            data = {"params": '{"color_precision":6,"layer_difference":16}'}
            with self.client.post(
                "/api/conversions/convert",
                headers=self.headers,
                files=files,
                data=data,
                catch_response=True,
                name="[Convert] POST /api/conversions/convert",
            ) as resp:
                if resp.status_code == 200:
                    json_data = resp.json()
                    status = json_data.get("data", {}).get("status")
                    if json_data.get("code") == 0 and status in ("success", "processing"):
                        resp.success()
                    else:
                        resp.failure(f"Biz fail: {json_data.get('message')}")
                else:
                    resp.failure(f"HTTP {resp.status_code}")

    @task
    def route_task(self):
        if TEST_MODE == "convert":
            self._do_convert()