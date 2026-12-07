import pg from 'pg';
import {banco} from './config.ts';
import type {Anomalia} from './protocolo.ts';
import express from 'express';

const porta = 3005; 
const app = express();

const pool = new pg.Pool(banco);

app.use(express.static('public'));

app.get('/anomalias', async (req, res) => {
    try {
        const resultado = await pool.query(`SELECT id, talhao_id AS "talhaoId", sensor_id AS "sensorId", tipo, unidade, media, nivel, acao, recebido_em AS "recebidoEm" FROM anomalias ORDER BY id DESC LIMIT 100`);
        res.json(resultado.rows);
    } catch (err) {
        console.error('Erro ao consultar anomalias:', err);
        res.status(500).json({ erro: 'Falha ao consultar o banco' });
    }
});

app.listen(porta, () => {
    console.log(`Servidor rodando na porta ${porta}`);
});