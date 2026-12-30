"""Забирает статистику FACEIT и Leetify при деплое и кладёт её в JSON для сайта.

Ключи берутся только из переменных окружения (GitHub Secrets):
  FACEIT_API_KEY   обязателен для FACEIT
  LEETIFY_API_KEY  необязателен (выше лимиты запросов)
"""
import json
import os
import sys
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone

STEAM64 = "76561199251099069"
FACEIT = "https://open.faceit.com/data/v4"
LEETIFY = "https://api-public.cs-prod.leetify.com/v3/profile"
# прошлая опубликованная версия: из неё берётся накопленная история Elo
PUBLISHED = "https://shompel.ru/faceit.json"

# Elo после матчей 11–16.12 со страницы FACEIT: (карта, убийства, смерти) -> Elo
# (ассисты в API и на сайте FACEIT расходятся, поэтому по ним не сверяем)
SEED = {
    ("mirage", 14, 10): 1509,
    ("dust2", 8, 13): 1481,
    ("mirage", 6, 15): 1452,
    ("ancient", 21, 9): 1481,
    ("dust2", 18, 18): 1458,
    ("ancient", 21, 21): 1434,
    ("nuke", 18, 9): 1462,
    ("mirage", 15, 14): 1439,
}
# все матчи из SEED сыграны раньше этой отметки (мс)
SEED_BEFORE = 1797500000000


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
        "kr": number(s.get("K/R Ratio")),
        "hs": number(s.get("Headshots %")),
        "finished": number(s.get("Match Finished At")),
    }


def published():
    try:
        return get(f"{PUBLISHED}?t={int(time.time())}", {})
    except urllib.error.HTTPError as error:
        if error.code == 404:
            return None
        raise


def update_history(history, matches, elo):
    """Дополняет историю Elo. matches идут от новых к старым."""
    points = {point["id"]: point for point in history}
    used = set()
    for m in matches:
        key = (m["map"].lower(), m["kills"], m["deaths"])
        if key in SEED and key not in used and (m["finished"] or 0) < SEED_BEFORE:
            used.add(key)
            points.setdefault(m["id"], {"id": m["id"], "elo": SEED[key], "t": m["finished"]})
    result = sorted(points.values(), key=lambda p: p["t"] or 0)
    latest = matches[0] if matches else None
    # новый матч записываем, только когда FACEIT уже пересчитал Elo
    if latest and latest["id"] not in points and (not result or result[-1]["elo"] != elo):
        result.append({"id": latest["id"], "elo": elo, "t": latest["finished"]})
    return result


def faceit(key, previous):
    headers = {"Authorization": f"Bearer {key}"}
    player = get(f"{FACEIT}/players?game=cs2&game_player_id={STEAM64}", headers)
    game = player["games"]["cs2"]
    stats = get(f"{FACEIT}/players/{player['player_id']}/games/cs2/stats?limit=100", headers)
    matches = [parse_match(item) for item in stats["items"]]
    matches.sort(key=lambda m: m["finished"] or 0, reverse=True)
    save("faceit.json", {
        "level": game["skill_level"],
        "elo": game["faceit_elo"],
        "updated": datetime.now(timezone.utc).isoformat(),
        "matches": matches,
        "history": update_history((previous or {}).get("history", []), matches, game["faceit_elo"]),
    })


def leetify(key):
    profile = get(f"{LEETIFY}?steam64_id={STEAM64}", {"_leetify_key": key} if key else {})
    save("leetify.json", {
        "aim": profile["rating"]["aim"],
        "utility": profile["rating"]["utility"],
        "premier": profile["ranks"]["premier"],
    })


def main():
    # если прошлую версию не удалось прочитать, деплой останавливается:
    # старый сайт остаётся на месте и история Elo не теряется
    previous = published()

    try:
        leetify(os.environ.get("LEETIFY_API_KEY"))
    except Exception as error:
        print(f"::warning::Leetify: {error}", file=sys.stderr)

    try:
        key = os.environ.get("FACEIT_API_KEY")
        if not key:
            raise RuntimeError("секрет FACEIT_API_KEY не задан")
        faceit(key, previous)
    except Exception as error:
        print(f"::warning::FACEIT: {error}", file=sys.stderr)
        if previous:
            save("faceit.json", previous)


if __name__ == "__main__":
    main()
