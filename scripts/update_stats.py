"""Забирает статистику FACEIT и Leetify при деплое и кладёт её в JSON для сайта.

Ключи берутся только из переменных окружения (GitHub Secrets):
  FACEIT_API_KEY   обязателен для FACEIT
  LEETIFY_API_KEY  необязателен (выше лимиты запросов)
"""
import json
import os
import sys
import urllib.request
from datetime import datetime, timezone

STEAM64 = "76561199251099069"
FACEIT = "https://open.faceit.com/data/v4"
LEETIFY = "https://api-public.cs-prod.leetify.com/v3/profile"


def get(url, headers):
    request = urllib.request.Request(url, headers={"User-Agent": "shompel.ru", **headers})
    with urllib.request.urlopen(request, timeout=30) as response:
        return json.load(response)


def save(name, data):
    with open(name, "w", encoding="utf-8") as file:
        json.dump(data, file, ensure_ascii=False)
    print(f"{name}: готово")


def number(value):
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def parse_match(item):
    s = item["stats"]
    return {
        "id": s.get("Match Id"),
        "map": str(s.get("Map") or "").replace("de_", ""),
        "win": str(s.get("Result")) == "1",
        "score": s.get("Score"),
        "kills": number(s.get("Kills")),
        "deaths": number(s.get("Deaths")),
        "assists": number(s.get("Assists")),
        "kd": number(s.get("K/D Ratio")),
        "adr": number(s.get("ADR")),
        "finished": number(s.get("Match Finished At")),
    }


def faceit(key):
    headers = {"Authorization": f"Bearer {key}"}
    player = get(f"{FACEIT}/players?game=cs2&game_player_id={STEAM64}", headers)
    game = player["games"]["cs2"]
    stats = get(f"{FACEIT}/players/{player['player_id']}/games/cs2/stats?limit=10", headers)
    matches = [parse_match(item) for item in stats["items"]]
    matches.sort(key=lambda m: m["finished"] or 0, reverse=True)
    save("faceit.json", {
        "level": game["skill_level"],
        "elo": game["faceit_elo"],
        "updated": datetime.now(timezone.utc).isoformat(),
        "matches": matches,
    })


def leetify(key):
    profile = get(f"{LEETIFY}?steam64_id={STEAM64}", {"_leetify_key": key} if key else {})
    save("leetify.json", {
        "aim": profile["rating"]["aim"],
        "utility": profile["rating"]["utility"],
        "premier": profile["ranks"]["premier"],
    })


def main():
    faceit_key = os.environ.get("FACEIT_API_KEY")
    jobs = [("Leetify", leetify, os.environ.get("LEETIFY_API_KEY"))]
    if faceit_key:
        jobs.append(("FACEIT", faceit, faceit_key))
    else:
        print("::warning::Секрет FACEIT_API_KEY не задан, FACEIT пропущен")
    for name, job, key in jobs:
        # сбой одного сервиса не должен останавливать деплой
        try:
            job(key)
        except Exception as error:
            print(f"::warning::{name}: {error}", file=sys.stderr)


if __name__ == "__main__":
    main()
