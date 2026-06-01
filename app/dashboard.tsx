"use client";

import Image from "next/image";
import { useMemo, useState } from "react";

type Team = {
  name: string;
  elo: number;
  storedElo: number;
  history: number[];
  storedHistoryEntries: number;
  historyWasNormalized: boolean;
  flag: string | null;
  color: string;
  historyDates: string[];
  played: number;
  wins: number;
  losses: number;
  draws: number;
};

type DashboardData = {
  meta: {
    format: string;
    matchCount: number;
    teamCount: number;
    normalizedTeamCount: number;
    note: string;
  };
  teams: Team[];
};

const WIDTH = 1080;
const HEIGHT = 430;
const MARGIN = { top: 24, right: 28, bottom: 52, left: 62 };
const DEFAULT_VISIBLE = ["Australia", "India", "South Africa", "England", "New Zealand"];

function Flag({ team, small = false }: { team: Team; small?: boolean }) {
  const size = small ? "flag flag-small" : "flag";

  return team.flag ? (
    <span className={size}>
      <Image src={team.flag} alt={`${team.name} flag`} width={56} height={38} />
    </span>
  ) : (
    <span className={`${size} flag-fallback`} aria-label={`${team.name} monogram`}>
      {team.name
        .split(" ")
        .map((part) => part[0])
        .join("")
        .slice(0, 3)}
    </span>
  );
}

function formatNumber(value: number) {
  return new Intl.NumberFormat("en-US").format(value);
}

function percent(value: number) {
  return `${(value * 100).toFixed(1)}%`;
}

function Chart({
  teams,
  selectedNames,
  activeName,
  onActivate,
}: {
  teams: Team[];
  selectedNames: string[];
  activeName: string;
  onActivate: (name: string) => void;
}) {
  const selectedTeams = teams.filter((team) => selectedNames.includes(team.name));
  const allValues = teams.flatMap((team) => team.history);
  const yMin = Math.floor(Math.min(...allValues) / 100) * 100;
  const yMax = Math.ceil(Math.max(...allValues) / 100) * 100;
  const allDates = teams.flatMap((team) => team.historyDates.map((value) => new Date(value).getTime()));
  const firstDate = Math.min(...allDates);
  const lastDate = Math.max(...allDates);
  const plotWidth = WIDTH - MARGIN.left - MARGIN.right;
  const plotHeight = HEIGHT - MARGIN.top - MARGIN.bottom;
  const scaleX = (value: string) =>
    MARGIN.left + ((new Date(value).getTime() - firstDate) / (lastDate - firstDate)) * plotWidth;
  const scaleY = (elo: number) =>
    MARGIN.top + ((yMax - elo) / (yMax - yMin)) * plotHeight;
  const yTicks = Array.from({ length: (yMax - yMin) / 100 + 1 }, (_, index) => yMin + index * 100);
  const firstYear = new Date(firstDate).getUTCFullYear();
  const lastYear = new Date(lastDate).getUTCFullYear();
  const tickStart = Math.ceil(firstYear / 25) * 25;
  const xTicks = Array.from(
    { length: Math.floor((lastYear - tickStart) / 25) + 1 },
    (_, index) => `${tickStart + index * 25}-01-01`,
  );

  return (
    <div className="chart-wrap">
      <svg
        className="elo-chart"
        role="img"
        aria-label="Line graph showing Test Elo rating history by calendar year"
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      >
        <defs>
          <linearGradient id="chartFade" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#2b5149" stopOpacity=".3" />
            <stop offset="100%" stopColor="#2b5149" stopOpacity="0" />
          </linearGradient>
        </defs>
        <rect
          x={MARGIN.left}
          y={MARGIN.top}
          width={plotWidth}
          height={plotHeight}
          rx="12"
          fill="url(#chartFade)"
        />
        {yTicks.map((tick) => (
          <g key={tick}>
            <line
              className="chart-grid"
              x1={MARGIN.left}
              x2={WIDTH - MARGIN.right}
              y1={scaleY(tick)}
              y2={scaleY(tick)}
            />
            <text className="chart-label" x={MARGIN.left - 16} y={scaleY(tick) + 4} textAnchor="end">
              {tick}
            </text>
          </g>
        ))}
        {xTicks.map((tick) => (
          <g key={tick}>
            <line
              className="chart-grid chart-grid-vertical"
              x1={scaleX(tick)}
              x2={scaleX(tick)}
              y1={MARGIN.top}
              y2={HEIGHT - MARGIN.bottom}
            />
            <text className="chart-label" x={scaleX(tick)} y={HEIGHT - 18} textAnchor="middle">
              {new Date(tick).getUTCFullYear()}
            </text>
          </g>
        ))}
        <text className="chart-axis-title" x={WIDTH / 2} y={HEIGHT - 2} textAnchor="middle">
          Calendar year
        </text>
        {selectedTeams.map((team) => {
          const path = team.history
            .map((elo, index) => `${index === 0 ? "M" : "L"} ${scaleX(team.historyDates[index]).toFixed(2)} ${scaleY(elo).toFixed(2)}`)
            .join(" ");
          const lastElo = team.history.at(-1) ?? team.elo;
          const isActive = team.name === activeName;

          return (
            <g key={team.name} className={isActive ? "chart-series active-series" : "chart-series"}>
              <path
                d={path}
                fill="none"
                stroke={team.color}
                strokeWidth={isActive ? 4 : 2.2}
                strokeLinejoin="round"
                strokeLinecap="round"
                onClick={() => onActivate(team.name)}
              />
              <circle
                cx={scaleX(team.historyDates.at(-1) ?? team.historyDates[0])}
                cy={scaleY(lastElo)}
                r={isActive ? 6 : 4}
                fill={team.color}
                stroke="#f6f1e7"
                strokeWidth="2"
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export default function Dashboard({ data }: { data: DashboardData }) {
  const { meta, teams } = data;
  const [activeName, setActiveName] = useState(teams[0].name);
  const [selectedNames, setSelectedNames] = useState(DEFAULT_VISIBLE);
  const activeTeam = teams.find((team) => team.name === activeName) ?? teams[0];
  const leader = teams[0];
  const activeRank = teams.findIndex((team) => team.name === activeTeam.name) + 1;
  const averageElo = useMemo(
    () => teams.reduce((sum, team) => sum + team.elo, 0) / teams.length,
    [teams],
  );

  function toggleTeam(name: string) {
    setSelectedNames((current) => {
      if (current.includes(name)) {
        return current.length === 1 ? current : current.filter((team) => team !== name);
      }
      return [...current, name];
    });
    setActiveName(name);
  }

  function focusTeam(name: string) {
    setActiveName(name);
    setSelectedNames((current) => (current.includes(name) ? current : [...current, name]));
  }

  return (
    <main>
      <header className="site-header">
        <a className="brand" href="#top">
          <span className="brand-mark">TC</span>
          <span>
            <strong>Test Cricket Index</strong>
            <small>Historic Elo archive</small>
          </span>
        </a>
        <nav aria-label="Primary navigation">
          <a href="#ratings">Ratings</a>
          <a href="#teams">Teams</a>
          <a href="#method">Method</a>
        </nav>
        <span className="live-pill"><i /> Database snapshot</span>
      </header>

      <section className="hero shell" id="top">
        <div className="hero-copy">
          <p className="eyebrow">The long game, measured</p>
          <h1>A living history of <em>Test cricket</em> strength.</h1>
          <p className="hero-text">
            Explore how international sides rose, dipped, and recovered across {formatNumber(meta.matchCount)} Tests.
            Every result transfers rating points. Every line tells a story.
          </p>
          <div className="hero-actions">
            <a className="primary-button" href="#ratings">Explore the ratings <span>↓</span></a>
            <span className="updated">Elo pool average <strong>{averageElo.toFixed(0)}</strong></span>
          </div>
        </div>
        <div className="hero-card">
          <p className="card-kicker">Current leader</p>
          <div className="leader-title">
            <Flag team={leader} />
            <div>
              <span>01</span>
              <h2>{leader.name}</h2>
            </div>
          </div>
          <strong className="leader-rating">{leader.elo.toFixed(0)}</strong>
          <span className="rating-caption">Elo rating</span>
          <div className="leader-stats">
            <span><strong>{leader.wins}</strong> wins</span>
            <span><strong>{percent(leader.wins / leader.played)}</strong> win rate</span>
          </div>
        </div>
      </section>

      <section className="quick-stats shell" aria-label="Dataset summary">
        <div><strong>{formatNumber(meta.matchCount)}</strong><span>Tests indexed</span></div>
        <div><strong>{meta.teamCount}</strong><span>International sides</span></div>
        <div><strong>{leader.elo.toFixed(0)}</strong><span>Highest current Elo</span></div>
        <div><strong>{teams.reduce((sum, team) => sum + team.draws, 0) / 2}</strong><span>Drawn or tied Tests</span></div>
      </section>

      <section className="ratings-section shell" id="ratings">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Rating trajectories</p>
            <h2>The shape of dominance.</h2>
          </div>
          <p>Select any side to compare its full Elo history across the calendar, from the earliest Tests to the modern era.</p>
        </div>
        <div className="chart-card">
          <div className="chart-toolbar">
            <div>
              <span className="toolbar-label">Compare teams</span>
              <div className="team-toggles">
                {teams.map((team) => (
                  <button
                    className={selectedNames.includes(team.name) ? "team-toggle selected" : "team-toggle"}
                    key={team.name}
                    onClick={() => toggleTeam(team.name)}
                    type="button"
                  >
                    <i style={{ background: team.color }} />
                    {team.name}
                  </button>
                ))}
              </div>
            </div>
            <label className="country-select">
              <span>Focus country</span>
              <select value={activeTeam.name} onChange={(event) => focusTeam(event.target.value)}>
                {teams.map((team) => (
                  <option key={team.name} value={team.name}>{team.name}</option>
                ))}
              </select>
            </label>
          </div>
          <Chart teams={teams} selectedNames={selectedNames} activeName={activeName} onActivate={setActiveName} />
          <p className="chart-note">The stored Elo history is normalized to one complete Test sequence when repeated notebook runs are detected.</p>
        </div>
      </section>

      <section className="teams-section shell" id="teams">
        <div className="section-heading compact-heading">
          <div>
            <p className="eyebrow">The table</p>
            <h2>Every side, at a glance.</h2>
          </div>
        </div>
        <div className="team-layout">
          <div className="ranking-card">
            <div className="ranking-header">
              <span>Rank &amp; team</span><span>Record</span><span>Elo</span>
            </div>
            {teams.map((team, index) => (
              <button
                className={team.name === activeTeam.name ? "ranking-row active" : "ranking-row"}
                key={team.name}
                onClick={() => setActiveName(team.name)}
                type="button"
              >
                <strong className="rank">{String(index + 1).padStart(2, "0")}</strong>
                <Flag team={team} small />
                <span className="team-name">{team.name}</span>
                <span className="record">{team.wins}W&nbsp; {team.draws}D&nbsp; {team.losses}L</span>
                <strong className="table-elo">{team.elo.toFixed(0)}</strong>
              </button>
            ))}
          </div>

          <aside className="profile-card">
            <div className="profile-top">
              <Flag team={activeTeam} />
              <span className="profile-rank">#{activeRank}</span>
            </div>
            <p className="card-kicker">Team profile</p>
            <h3>{activeTeam.name}</h3>
            <div className="profile-elo">
              <strong>{activeTeam.elo.toFixed(0)}</strong>
              <span>current Elo</span>
            </div>
            <div className="profile-grid">
              <span><strong>{activeTeam.played}</strong> Tests</span>
              <span><strong>{activeTeam.wins}</strong> Wins</span>
              <span><strong>{activeTeam.losses}</strong> Losses</span>
              <span><strong>{activeTeam.draws}</strong> Draws</span>
            </div>
            <div className="rate-row"><span>Win rate</span><strong>{percent(activeTeam.wins / activeTeam.played)}</strong></div>
            <div className="rate-bar"><i style={{ width: percent(activeTeam.wins / activeTeam.played) }} /></div>
            <div className="rate-row"><span>Unbeaten</span><strong>{percent((activeTeam.wins + activeTeam.draws) / activeTeam.played)}</strong></div>
            <div className="rate-bar secondary"><i style={{ width: percent((activeTeam.wins + activeTeam.draws) / activeTeam.played) }} /></div>
          </aside>
        </div>
      </section>

      <section className="method shell" id="method">
        <p className="eyebrow">A note on the model</p>
        <div>
          <h2>Relative strength,<br />not an absolute score.</h2>
          <p>
            Each side begins at 1200. A result moves points from one team to another, so the overall pool stays balanced.
            The rating is most useful as a comparative lens: who was strongest, for how long, and against whom.
          </p>
        </div>
      </section>

      <footer>
        <span>Test Cricket Index</span>
        <span>Built from {formatNumber(meta.matchCount)} historic Test results</span>
      </footer>
    </main>
  );
}
