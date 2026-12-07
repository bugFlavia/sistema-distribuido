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
    gateway: ler('IP_GATEWAY', 'localhost'),
    servico: ler('IP_SERVICO', 'localhost'),
};

export {escuta, enderecos};
