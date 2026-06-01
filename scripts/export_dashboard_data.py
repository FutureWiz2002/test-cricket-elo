#!/usr/bin/env python3
"""Export a browser-friendly snapshot from the Test cricket Elo SQLite database."""

from __future__ import annotations

import json
import re
import sqlite3
from collections import defaultdict
from datetime import date
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
DATABASE_PATH = ROOT.parent / "mydatabase.db"
OUTPUT_PATH = ROOT / "app" / "data" / "dashboard.json"

FLAG_PATHS = {
    "Afghanistan": "/flags/afganistan.svg",
    "Australia": "/flags/australia.svg",
    "Bangladesh": "/flags/bangladesh.svg",
    "England": "/flags/england.svg",
    "India": "/flags/india.svg",
    "Ireland": "/flags/ireland.svg",
    "Pakistan": "/flags/pakistan.svg",
    "South Africa": "/flags/southafrica.svg",
    "Sri Lanka": "/flags/Flag_of_Sri_Lanka.svg",
}

TEAM_COLORS = {
    "Australia": "#f7c948",
    "India": "#ff8b3d",
    "South Africa": "#54c79f",
    "England": "#ef6f83",
    "New Zealand": "#b9c3cf",
    "Sri Lanka": "#68a2ff",
    "Pakistan": "#42b883",
    "ICC World XI": "#cf9cff",
    "West Indies": "#d16d86",
    "Bangladesh": "#ef5b5b",
    "Ireland": "#7ed957",
    "Afghanistan": "#62b2ff",
    "Zimbabwe": "#f08b65",
}


MONTHS = {
    "Jan": 1,
    "Feb": 2,
    "Mar": 3,
    "Apr": 4,
    "May": 5,
    "Jun": 6,
    "Jul": 7,
    "Aug": 8,
    "Sep": 9,
    "Oct": 10,
    "Nov": 11,
    "Dec": 12,
}


def parse_match_date(raw_date: str) -> str:
    """Use the final day of a Test as its timeline date."""
    year_match = re.search(r"(\d{4})$", raw_date)
    month_matches = re.findall(r"\b(" + "|".join(MONTHS) + r")\b", raw_date)
    day_matches = re.findall(r"\b(\d{1,2})\b", raw_date.rsplit(",", 1)[0])
    if not year_match or not month_matches or not day_matches:
        raise ValueError(f"Could not parse match date: {raw_date!r}")
    return date(
        int(year_match.group(1)),
        MONTHS[month_matches[-1]],
        int(day_matches[-1]),
    ).isoformat()


def load_match_stats(
    conn: sqlite3.Connection,
) -> tuple[dict[str, dict[str, int]], dict[str, list[str]], int]:
    matches = conn.execute(
        """
        SELECT "Team 1", "Team 2", Winner, "Match Date"
        FROM allgames
        WHERE TRIM(Format) = 'Test'
        ORDER BY CAST(SUBSTR(Scorecard, 8) AS INTEGER)
        """
    ).fetchall()
    stats: dict[str, dict[str, int]] = defaultdict(
        lambda: {"played": 0, "wins": 0, "losses": 0, "draws": 0}
    )
    history_dates: dict[str, list[str]] = defaultdict(list)

    for first, second, winner, raw_date in matches:
        match_date = parse_match_date(raw_date)
        for team in (first, second):
            history_dates[team].append(match_date)
            stats[team]["played"] += 1
            if winner == team:
                stats[team]["wins"] += 1
            elif winner in {"drawn", "tied"}:
                stats[team]["draws"] += 1
            else:
                stats[team]["losses"] += 1

    return stats, history_dates, len(matches)


def export_snapshot() -> None:
    with sqlite3.connect(DATABASE_PATH) as conn:
        stats, history_dates, match_count = load_match_stats(conn)
        stored_rows = conn.execute(
            """
            SELECT team_name, elo, games_played, elo_history
            FROM team_stats
            ORDER BY elo DESC
            """
        ).fetchall()

    teams = []
    normalized_team_count = 0
    for name, stored_elo, stored_games, encoded_history in stored_rows:
        history = json.loads(encoded_history)
        played = stats[name]["played"]
        normalized_history = history[:played] if played else history
        history_was_normalized = len(history) != len(normalized_history)
        normalized_team_count += int(history_was_normalized)
        elo = normalized_history[-1] if normalized_history else stored_elo
        team_stats = stats[name]
        teams.append(
            {
                "name": name,
                "elo": round(elo, 2),
                "storedElo": round(stored_elo, 2),
                "history": [round(value, 2) for value in normalized_history],
                "historyDates": history_dates[name],
                "storedHistoryEntries": len(history),
                "historyWasNormalized": history_was_normalized,
                "flag": FLAG_PATHS.get(name),
                "color": TEAM_COLORS.get(name, "#d6b46c"),
                **team_stats,
            }
        )

    teams.sort(key=lambda team: team["elo"], reverse=True)
    output = {
        "meta": {
            "format": "Test",
            "matchCount": match_count,
            "teamCount": len(teams),
            "normalizedTeamCount": normalized_team_count,
            "note": (
                "Chart histories use the first complete Test sequence when the stored "
                "history contains repeated notebook runs."
            ),
        },
        "teams": teams,
    }
    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT_PATH.write_text(json.dumps(output, indent=2) + "\n")
    print(f"Wrote {len(teams)} teams to {OUTPUT_PATH.relative_to(ROOT)}")


if __name__ == "__main__":
    export_snapshot()
