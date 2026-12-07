CREATE TABLE IF NOT EXISTS anomalias (
    id          SERIAL PRIMARY KEY,
    talhao_id   INTEGER NOT NULL,
    sensor_id   INTEGER NOT NULL,
    tipo        TEXT NOT NULL,
    unidade     TEXT NOT NULL,
    media       DOUBLE PRECISION NOT NULL,
    nivel       TEXT,
    acao        TEXT,
    recebido_em TIMESTAMPTZ NOT NULL DEFAULT now()
);
