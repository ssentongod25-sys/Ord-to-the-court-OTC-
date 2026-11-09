-- VOLLEYWORLD PRO — PostgreSQL Persistent Online Schema
CREATE TABLE IF NOT EXISTS player_accounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    display_name VARCHAR(32) NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    elo_rating INTEGER NOT NULL DEFAULT 1500,
    ranked_wins INTEGER NOT NULL DEFAULT 0,
    ranked_losses INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS career_profiles (
    account_id UUID PRIMARY KEY REFERENCES player_accounts(id) ON DELETE CASCADE,
    athlete_json JSONB NOT NULL,
    club_team_id VARCHAR(64) NOT NULL,
    season_number INTEGER NOT NULL DEFAULT 1,
    volley_points INTEGER NOT NULL DEFAULT 250,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS match_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    home_account_id UUID REFERENCES player_accounts(id),
    away_account_id UUID REFERENCES player_accounts(id),
    home_team_code VARCHAR(8) NOT NULL,
    away_team_code VARCHAR(8) NOT NULL,
    sets_home SMALLINT NOT NULL,
    sets_away SMALLINT NOT NULL,
    server_validated BOOLEAN NOT NULL DEFAULT TRUE,
    played_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_leaderboard_elo ON player_accounts (elo_rating DESC);
