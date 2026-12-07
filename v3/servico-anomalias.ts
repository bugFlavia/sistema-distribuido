import { type Anomalia, type Analise, type MediaTalhao, type Confirmacao, type Comando } from './protocolo.ts';
import grpc, { Server, ServerCredentials, } from '@grpc/grpc-js';
import type { ServerUnaryCall, sendUnaryData } from '@grpc/grpc-js';
import { loadSync } from '@grpc/proto-loader';
import { escuta, enderecos } from './config.ts';

const portaServicoAnomalias = 3003;
const enderecoServicoAnomalias: string = escuta;
const anomaliasDef = loadSync('anomalias.proto')
const portaAtuadores = 3004;
const enderecoAtuadores: string = enderecos.atuadores;
const anomaliasProto = (grpc.loadPackageDefinition)(anomaliasDef).anomalias as any;

const atuadoresDef = loadSync('atuadores.proto')
const atuadoresProto = (grpc.loadPackageDefinition)(atuadoresDef).atuadores as any;

const client = new atuadoresProto.AtuadoresService(enderecoAtuadores + ':' + portaAtuadores, (grpc.credentials).createInsecure());

const limites: { [tipo: string]: { min: number; max: number } } = {
    'Umidade': { min: 50, max: 70 },
    'Temperatura': { min: 29, max: 35 },
    'Luminosidade': { min: 35, max: 65 }
};

const acoes: { [tipo: string]: { baixo: string; alto: string } } = {
    'Umidade': { baixo: 'Ligar irrigação', alto: 'Desligar irrigação' },
    'Temperatura': { baixo: 'Ligar aquecimento', alto: 'Desligar aquecimento' },
    'Luminosidade': { baixo: 'Ligar iluminação', alto: 'Desligar iluminação' }
};

function detectarAnomalias(mediaTalhao: MediaTalhao): Anomalia[] {
    const anomalias: Anomalia[] = [];
    for (const mediaSensor of mediaTalhao.mediasSensores ?? []) {
        const limite = limites[mediaSensor.tipo];
        if (!limite) continue;
        if (mediaSensor.media < limite.min || mediaSensor.media > limite.max) {
            const nivel = mediaSensor.media < limite.min ? 'baixa' : 'alta';
            anomalias.push({
                sensorId: mediaSensor.sensorId,
                tipo: mediaSensor.tipo,
                unidade: mediaSensor.unidade,
                media: mediaSensor.media,
                nivel,
                acao: nivel === 'baixa' ? acoes[mediaSensor.tipo]!.baixo : acoes[mediaSensor.tipo]!.alto
            });
        }
    }
    return anomalias;
}

function acionarAtuadores(analise: Analise): void {
    for (const anomalia of analise.anomalias ?? []) {
        const comando: Comando = {
            talhaoId: analise.talhaoId,
            sensorId: anomalia.sensorId,
            tipo: anomalia.tipo,
            unidade: anomalia.unidade,
            media: anomalia.media,
            acao: anomalia.acao
        };
        client.acionar(comando, (err: grpc.ServiceError | null, response: Confirmacao) => {
            if (err) {
                console.error(`Erro ao acionar atuador (${comando.acao}) ${err.message}`);
                return;
            }
            console.log(`Atuador confirmou ação (${comando.acao}) para o sensor ${comando.sensorId}: ${response.sucesso}`);
        });
    }
}

const server = new Server();
server.addService(anomaliasProto.AnomaliasService.service, {
    calcularAnomalia: (call: ServerUnaryCall<MediaTalhao, Analise>, callback: sendUnaryData<Analise>) => {
        const mediaTalhao = call.request;
        const analise: Analise = {
            talhaoId: mediaTalhao.talhaoId,
            anomalias: detectarAnomalias(mediaTalhao)
        };
        acionarAtuadores(analise);
        callback(null, analise);
    }

});

server.bindAsync(`${enderecoServicoAnomalias}:${portaServicoAnomalias}`, ServerCredentials.createInsecure(), (err, port) => {
    if (err) {
        console.error('Falha ao subir o servidor:', err.message);
        process.exit(1);
    }
    console.log(`Servidor rodando na porta ${port}`);
});
