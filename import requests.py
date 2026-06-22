import requests

url = "https://api.elevenlabs.io/v1/voices"

headers = {
    "xi-api-key": "0b5e69d1a721229171e253b4d0daceda1821234b30c29fa44b5eeff1fd16184a"
}

response = requests.get(url, headers=headers)
voices = response.json()["voices"]

for voice in voices:
    print(f"{voice['voice_id']} - {voice['name']}")