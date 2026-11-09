import os
import random
from locust import HttpUser, task, between

# 支持通过环境变量切换模式：read(只读) / convert(算力) / mixed(混合)
TEST_MODE = os.getenv("LOCUST_MODE", "mixed")

class VGLoadTestUser(HttpUser):
    wait_time = between(1, 3)

    def on_start(self):
        # 压测工程规范：打散登录请求，避免瞬间并发压垮鉴权
        import time
        time.sleep(random.uniform(1.0, 3.0))
        
        # 伪造 IP，绕过针对单 IP 的限流策略
        self.fake_ip = f"10.0.0.{random.randint(1, 254)}"
        self.headers = {"X-Forwarded-For": self.fake_ip, "X-Real-IP": self.fake_ip}

        with self.client.post("/api/auth/login", json={"email": "111@qq.com", "password": "111111"}, headers=self.headers, catch_response=True) as resp:
            try:
                data = resp.json()
                if resp.status_code == 200 and data.get("code") == 0:
                    self.token = data["data"]["token"]
                    self.headers["Authorization"] = f"Bearer {self.token}"
                    resp.success()
                else:
                    resp.failure(f"Login failed: HTTP {resp.status_code}, Code {data.get('code')}")
            except Exception as e:
                resp.failure(f"Login exception: {e}")

    def _do_convert(self):
        image_path = "test_image/test.png"
        if not os.path.exists(image_path): return
        with open(image_path, "rb") as f:
            files = {"file": (os.path.basename(image_path), f, "image/png")}
            data = {"params": '{"color_precision":6,"layer_difference":16}'}
            with self.client.post("/api/conversions/convert", headers=self.headers, files=files, data=data, catch_response=True, name="[Write] /api/conversions/convert") as resp:
                if resp.status_code == 200:
                    json_data = resp.json()
                    if json_data.get("code") == 0 and json_data.get("data", {}).get("status") in ["success", "processing"]:
                        resp.success()
                    else:
                        resp.failure(f"Convert biz fail: {json_data.get('message')}")
                else:
                    resp.failure(f"HTTP {resp.status_code}")

    def _do_read(self):
        with self.client.get("/api/community/posts?page=1&size=10", headers=self.headers, catch_response=True, name="[Read] /api/community/posts") as resp:
            if resp.status_code == 200:
                if resp.json().get("code") == 0: resp.success()
                else: resp.failure(f"Biz error")
            else:
                resp.failure(f"HTTP {resp.status_code}")

    @task
    def route_task(self):
        if not hasattr(self, 'token'): return
        if TEST_MODE == "read":
            self._do_read()
        elif TEST_MODE == "convert":
            self._do_convert()
        else:
            if random.random() < 0.75: self._do_read()
            else: self._do_convert()