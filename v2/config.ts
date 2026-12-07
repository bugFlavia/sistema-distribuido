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
};

export {escuta, enderecos};
