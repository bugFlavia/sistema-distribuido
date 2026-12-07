import { type Comando, type Confirmacao } from './protocolo.ts';
import grpc, { Server, ServerCredentials } from '@grpc/grpc-js';
import type { ServerUnaryCall, sendUnaryData } from '@grpc/grpc-js';
import { loadSync } from '@grpc/proto-loader';
import { escuta } from './config.ts';

const portaAtuadores = 3004;
const enderecoAtuadores: string = escuta;
const atuadoresDef = loadSync('atuadores.proto')
const atuadoresProto = (grpc.loadPackageDefinition)(atuadoresDef).atuadores as any;

const server = new Server();
server.addService(atuadoresProto.AtuadoresService.service, {
    acionar: (call: ServerUnaryCall<Comando, Confirmacao>, callback: sendUnaryData<Confirmacao>) => {
        const comando = call.request;
        console.log(`Atuador acionado: ${comando.acao} para o sensor ${comando.sensorId}`);
        callback(null, { sucesso: true, message: 'Atuador acionado com sucesso' });
    }
});

server.bindAsync(`${enderecoAtuadores}:${portaAtuadores}`, ServerCredentials.createInsecure(), (err, port) => {
    if (err) {
        console.error('Falha ao subir o servidor:', err.message);
        process.exit(1);
    }
    console.log(`Servidor rodando na porta ${port}`);
});