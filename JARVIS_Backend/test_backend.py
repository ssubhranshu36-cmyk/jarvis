import sys
import os
import time
import subprocess
import json

def test_endpoints():
    import urllib.request
    
    print("Testing http://127.0.0.1:8000/ ...")
    with urllib.request.urlopen("http://127.0.0.1:8000/") as resp:
        print("Root response:", resp.read().decode())

    print("\nTesting http://127.0.0.1:8000/api/status ...")
    with urllib.request.urlopen("http://127.0.0.1:8000/api/status") as resp:
        status_data = json.loads(resp.read().decode())
        print(f"Status CPU: {status_data['cpu']['percent']}%, RAM: {status_data['memory']['percent']}%, Battery: {status_data['battery']['percent']}%")

    print("\nTesting POST http://127.0.0.1:8000/api/chat ...")
    req = urllib.request.Request(
        "http://127.0.0.1:8000/api/chat",
        data=json.dumps({"message": "JARVIS status report", "client": "desktop", "speak": False}).encode(),
        headers={"Content-Type": "application/json"}
    )
    with urllib.request.urlopen(req) as resp:
        chat_data = json.loads(resp.read().decode())
        print("Chat response:", chat_data["reply"])

    print("\nTesting POST http://127.0.0.1:8000/api/memory ...")
    req = urllib.request.Request(
        "http://127.0.0.1:8000/api/memory",
        data=json.dumps({"key": "suit_protocol", "value": "Mark VII Active", "client": "android"}).encode(),
        headers={"Content-Type": "application/json"}
    )
    with urllib.request.urlopen(req) as resp:
        mem_data = json.loads(resp.read().decode())
        print("Memory save response:", mem_data)

    print("\nTesting GET http://127.0.0.1:8000/api/memory ...")
    with urllib.request.urlopen("http://127.0.0.1:8000/api/memory") as resp:
        print("All memories:", resp.read().decode())

    print("\nALL BACKEND ENDPOINTS VERIFIED AND PASSING!")

if __name__ == "__main__":
    test_endpoints()
