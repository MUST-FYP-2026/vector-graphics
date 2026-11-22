import os

from locust import HttpUser, between, task


class NetworkQueryUser(HttpUser):
    """模拟高并发查询接口用户，供 Locust Web UI 实时观察网络指标。"""

    wait_time = between(0, 0)

    def on_start(self) -> None:
        token = os.getenv("LOCUST_TOKEN", "").strip()
        if not token:
            raise RuntimeError("未设置 LOCUST_TOKEN 环境变量")

        self.headers = {"Authorization": f"Bearer {token}"}
        if os.getenv("LOCUST_CONNECTION", "keep-alive").lower() == "close":
            self.headers["Connection"] = "close"

    @task
    def query_community_posts(self) -> None:
        """请求社区列表并校验 HTTP 状态与业务状态。"""

        with self.client.get(
            "/api/community/posts?page=1&size=10",
            headers=self.headers,
            name="GET /api/community/posts",
            catch_response=True,
        ) as response:
            if response.status_code != 200:
                response.failure(f"HTTP {response.status_code}")
                return

            try:
                payload = response.json()
            except ValueError:
                response.failure("响应不是有效 JSON")
                return

            if payload.get("code") != 0:
                response.failure(f"业务 code={payload.get('code')}")
                return

            response.success()
