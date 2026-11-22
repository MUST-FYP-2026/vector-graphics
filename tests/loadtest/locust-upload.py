import json
import os
import uuid

from locust import HttpUser, between, task


IMAGE_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "asset", "sample.png")
TOKEN = os.getenv("LOCUST_TOKEN", "").strip()


class UploadUser(HttpUser):
    wait_time = between(1, 3)

    def on_start(self):
        if not TOKEN:
            raise RuntimeError("缺少 LOCUST_TOKEN")
        self.headers = {"Authorization": f"Bearer {TOKEN}"}

    @task
    def upload_and_submit(self):
        task_id = f"locust-upload-{uuid.uuid4()}"
        params = json.dumps({"color_precision": 6, "layer_difference": 16})

        with open(IMAGE_FILE, "rb") as image:
            files = {
                "file": ("sample.png", image, "image/png"),
            }
            data = {
                "params": params,
                "taskId": task_id,
            }

            with self.client.post(
                "/api/conversions/convert",
                headers=self.headers,
                files=files,
                data=data,
                name="POST /api/conversions/convert [upload]",
                catch_response=True,
            ) as response:
                if response.status_code != 200:
                    response.failure(f"HTTP {response.status_code}")
                    return

                try:
                    body = response.json()
                except Exception:
                    response.failure("响应不是 JSON")
                    return

                accepted = (
                    body.get("code") == 0
                    and body.get("data", {}).get("status") == "processing"
                )

                if accepted:
                    response.success()
                else:
                    response.failure(f"业务受理失败: {body}")
