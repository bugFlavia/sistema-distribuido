import {KafkaClient} from '@kafkats/client';
import pg from 'pg';
import {brokers, topicos, banco} from './config.ts';
import type {Anomalia} from './protocolo.ts';


const pool = new pg.Pool(banco);

async function insertAnomalia(anomalia: Anomalia & { talhaoId: number }): Promise<void> {
    await pool.query(
        'INSERT INTO anomalias (talhao_id, sensor_id, tipo, unidade, media, nivel, acao) VALUES ($1, $2, $3, $4, $5, $6, $7)',
        [anomalia.talhaoId, anomalia.sensorId, anomalia.tipo, anomalia.unidade, anomalia.media, anomalia.nivel ?? null, anomalia.acao ?? null]
    );
}

const client = new KafkaClient({ clientId: 'ingestao', brokers: [brokers] });

const consumidor = client.consumer({ groupId: `anomalias`, autoOffsetReset: 'earliest' });

try{
    await pool.query('SELECT 1');
    console.log(`Conectado ao banco ${banco.host}:${banco.port}`);
    await client.connect()
    await consumidor.runEach(topicos.anomalias, async (mensagem, contexto) => {
        if (!mensagem.value) return;
        const anomalia: Anomalia & { talhaoId: number } = JSON.parse(mensagem.value.toString());
        await insertAnomalia(anomalia);
        console.log(`Anomalia gravada (${contexto.topic}): talhão ${anomalia.talhaoId}, sensor ${anomalia.sensorId} (${anomalia.tipo}) = ${anomalia.media} ${anomalia.unidade} [${anomalia.nivel ?? '?'}: ${anomalia.acao ?? '-'}]`);
    })
} finally{
    await client.disconnect()
    await pool.end()
}
