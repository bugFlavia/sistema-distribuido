import process from 'node:process';

try {
    process.loadEnvFile('.env');
} catch {

}

function ler(nome: string, padrao: string): string {
    return process.env[nome] || padrao;
}

const escuta = '0.0.0.0';

const enderecos = {
    sensores: ler('IP_SENSORES', 'localhost'),
    medias: ler('IP_MEDIAS', 'localhost'),
    gateway: ler('IP_GATEWAY', 'localhost'),
    anomalias: ler('IP_ANOMALIAS', 'localhost'),
    atuadores: ler('IP_ATUADORES', 'localhost'),
};

const brokers = `${ler('KAFKA_HOST', 'localhost')}:9092`;
const topicos = {
    anomalias: "anomalias",
}

const banco = {
    host: ler('BANCO_HOST', 'localhost'),
    port: Number(ler('BANCO_PORTA', '5433')),
    user: 'smartfarm',
    password: 'smartfarm',
    database: 'smartfarm',
};

export {escuta, enderecos, brokers, topicos, banco};
