from locust import HttpUser, task, between

class ContestTeam(HttpUser):
    # Simulates real students: waits 2–5 seconds between actions
    wait_time = between(0.5,1.5)

    def on_start(self):
        res = self.client.post("/api/auth/login", json={
            "team_code": "OXX3",
            "pin": "226622"
        })
        if res.status_code == 200:
            data = res.json()
            token = data.get("access_token") or data.get("token")
            self.headers = {"Authorization": f"Bearer {token}"}
        else:
            print(f"Login failed: {res.status_code} {res.text}")
            self.headers = {}

    @task(4)
    def poll_game_state(self):
        self.client.get("/api/game/state", headers=self.headers)

    @task(1)
    def run_room1_code(self):
        self.client.post(
            "/api/game/rooms/debug/run",
            json={
                "language": "python",
                "code": "def sum_array(arr):\n    return sum(arr)\n"
            },
            headers=self.headers,
        )