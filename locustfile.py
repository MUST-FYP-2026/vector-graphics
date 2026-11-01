from locust import HttpUser, task, between
import os

class VGUser(HttpUser):
    # 模拟用户操作间隔：1 到 3 秒
    wait_time = between(1, 3)
    
    def on_start(self):
        """每个虚拟用户启动时，先登录获取 Token"""
        response = self.client.post("/api/auth/login", json={
            "email": "111@qq.com",
            "password": "111111"
        })
        if response.status_code == 200:
            try:
                self.token = response.json()["data"]["token"]
            except:
                self.token = ""
        else:
            self.token = ""
            print(f"登录失败: {response.text}")

    @task(3)
    def view_community(self):
        """高并发读取：模拟频繁刷新社区列表"""
        headers = {"Authorization": f"Bearer {self.token}"}
        # name 参数是为了在图表里显示得好看点
        self.client.get("/api/community/posts?page=1&size=10", headers=headers, name="/api/community/posts")

    @task(1)
    def convert_image(self):
        """高并发计算：模拟用户上传图片并矢量化"""
        headers = {"Authorization": f"Bearer {self.token}"}
        
        # 使用项目自带的测试图片
        image_path = "test_image/simple-test.svg" # 如果没图，随便找个小的 jpg/png
        
        if not os.path.exists(image_path):
            # 兼容一下，如果你没有这张图，用备用路径
            image_path = "test_image/bebffe02bbee463d9ecfdd294de5c659_upscaled.png"
            
        if os.path.exists(image_path):
            with open(image_path, "rb") as f:
                files = {'file': (os.path.basename(image_path), f, 'image/png')}
                data = {"params": '{"color_precision":6,"layer_difference":16}'}
                # 这个接口非常耗时，千万不要设太高并发，否则电脑会卡死
                self.client.post("/api/conversions/convert", headers=headers, files=files, data=data, name="/api/conversions/convert")