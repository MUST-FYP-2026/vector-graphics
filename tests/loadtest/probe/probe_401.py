"""
Locust 探针：验证 convert 401 的真实来源。

目的：
1. 每个用户登录时打印 HTTP 状态 + 业务 code + token 是否拿到
2. 每次 convert 打印 HTTP 状态 + 响应体前 300 字符
3. 不跑 community 场景（避免干扰）

用法：
    locust -f tests/loadtest/probe/probe_401.py --host=http://localhost:8080
    在 UI 上设置 5 用户、每秒 1 个，跑 2 分钟
"""
import os
from locust import HttpUser, task, between


class ProbeUser(HttpUser):
    """只跑 login + convert 的最小探针，用于定位 401 来源。"""

    wait_time = between(1, 2)

    def on_start(self):
        """登录并打印完整诊断信息。用 with 块，才能在 catch_response 下手动标记成败。"""
        tag = f"[LOGIN p{id(self) % 10000}]"
        with self.client.post(
            "/api/auth/login",
            json={"email": "111@qq.com", "password": "111111"},
            catch_response=True,
        ) as resp:
            print(f"{tag} http={resp.status_code} body={resp.text[:300]}")
            try:
                j = resp.json()
                if j.get("code") == 0 and j.get("data"):
                    self.token = j["data"]["token"]
                    print(f"{tag} OK token_len={len(self.token)}")
                    resp.success()
                else:
                    self.token = ""
                    print(f"{tag} FAIL code={j.get('code')} msg={j.get('message')}")
                    resp.failure(f"login business fail: code={j.get('code')}")
            except Exception as e:
                self.token = ""
                print(f"{tag} PARSE_ERR {e}")
                resp.failure(f"login parse fail: {e}")

    @task
    def convert(self):
        """发一次 convert，打印 HTTP 状态。"""
        headers = {"Authorization": f"Bearer {self.token}"} if self.token else {}
        image_path = "test_image/test.png"
        if not os.path.exists(image_path):
            print(f"[CONVERT] SKIP 缺文件 {image_path}")
            return
        with open(image_path, "rb") as f:
            files = {"file": (os.path.basename(image_path), f, "image/png")}
            data = {"params": '{"color_precision":6}'}
            with self.client.post(
                "/api/conversions/convert",
                headers=headers,
                files=files,
                data=data,
                catch_response=True,
            ) as r:
                if r.status_code == 401:
                    tk = "EMPTY" if not self.token else self.token[:16] + "..."
                    print(f"[CONVERT 401] token={tk} body={r.text[:300]}")
                    r.failure("401")
                elif r.status_code == 200:
                    try:
                        j = r.json()
                        if j.get("code") != 0:
                            print(f"[CONVERT code={j.get('code')}] msg={j.get('message')}")
                            r.failure(f"business code {j.get('code')}")
                        else:
                            r.success()
                    except Exception:
                        r.success()
                else:
                    print(f"[CONVERT http={r.status_code}] body={r.text[:200]}")
                    r.failure(f"http {r.status_code}")