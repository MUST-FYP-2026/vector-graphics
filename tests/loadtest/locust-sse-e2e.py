import json
import os
import time
import uuid

from locust import HttpUser, between, task


IMAGE_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "asset", "sample.png")
TOKEN = os.getenv("LOCUST_TOKEN", "").strip()


class SseE2EUser(HttpUser):
    wait_time = between(2, 4)

    def on_start(self):
        if not TOKEN:
            raise RuntimeError("缺少 LOCUST_TOKEN")
        self.headers = {"Authorization": f"Bearer {TOKEN}"}

    @task
    def upload_and_wait_sse(self):
        task_id = f"locust-sse-{uuid.uuid4()}"
        start = time.perf_counter()

        with open(IMAGE_FILE, "rb") as image:
            files = {"file": ("sample.png", image, "image/png")}
            data = {
                "params": json.dumps({"color_precision": 6, "layer_difference": 16}),
                "taskId": task_id,
            }
            submit = self.client.post(
                "/api/conversions/convert",
                headers=self.headers,
                files=files,
                data=data,
                name="POST /api/conversions/convert [SSE submit]",
            )

        if submit.status_code != 200:
            return

        body = submit.json()
        if body.get("code") != 0 or body.get("data", {}).get("status") != "processing":
            return

        sse_url = f"/api/sse/progress/{task_id}?token={TOKEN}"
        with self.client.get(
            sse_url,
            name="GET /api/sse/progress/{taskId} [SSE]",
            stream=True,
            timeout=120,
            catch_response=True,
        ) as stream:
            if stream.status_code != 200:
                stream.failure(f"SSE HTTP {stream.status_code}")
                return

            done = False
            failed = False
            for raw_line in stream.iter_lines():
                if not raw_line:
                    continue
                line = raw_line.decode("utf-8", errors="replace") if isinstance(raw_line, bytes) else raw_line
                if not line.startswith("data:"):
                    continue
                try:
                    event = json.loads(line[5:].strip())
                except json.JSONDecodeError:
                    continue
                if event.get("stage") == "done" or event.get("percent") == 100:
                    done = True
                    break
                if "message" in event and event.get("stage") != "done":
                    failed = True
                    break

            elapsed_ms = (time.perf_counter() - start) * 1000
            if done and not failed:
                stream.success()
                self.environment.events.request.fire(
                    request_type="SSE",
                    name="end_to_end_conversion",
                    response_time=elapsed_ms,
                    response_length=0,
                    exception=None,
                )
            else:
                stream.failure("未收到 done 事件")
