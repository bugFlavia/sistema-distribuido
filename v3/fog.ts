import {Conexao, type Mensagem, type Pedido} from './protocolo.ts';
import {brokers, topicos, enderecos} from './config.ts';
import {KafkaClient} from '@kafkats/client';
import {Buffer} from 'node:buffer';
import grpc from '@grpc/grpc-js';
import { loadSync } from '@grpc/proto-loader';

const enderecosGateway = enderecos.gateway.split(',').map(e => e.trim());
const portaGateway = 3001;
const enderecoServicoAnomalias = enderecos.anomalias;
const portaServicoAnomalias = 3003;

const anomaliasDef = loadSync('anomalias.proto')
const anomaliasProto = (grpc.loadPackageDefinition)(anomaliasDef).anomalias as any;

const client = new anomaliasProto.AnomaliasService(enderecoServicoAnomalias + ':' + portaServicoAnomalias, (grpc.credentials).createInsecure());
const kafkaClient = new KafkaClient({ clientId: 'fog', brokers: [brokers] });
const producer = kafkaClient.producer({ partitioner: 'murmur2'});

await kafkaClient.connect();
await kafkaClient.createTopics([{name: topicos.anomalias, numPartitions: 1, replicationFactor: 1}]);

for (const enderecoGateway of enderecosGateway) {
    const conexao = new Conexao(enderecoGateway, portaGateway);
    conexao.conectar((mensagem: Mensagem) => {
        if(!('mediasSensores' in mensagem)) return;
        console.log(`Mensagem recebida do gateway: ${JSON.stringify(mensagem)}`);
        for (const mediaSensor of mensagem.mediasSensores) {
            console.log(`Média do sensor ${mediaSensor.sensorId} (${mediaSensor.tipo}): ${mediaSensor.media} ${mediaSensor.unidade}`);
        }
        client.calcularAnomalia(mensagem, async (err: grpc.ServiceError | null, response: any) => {
            if (err) {
                console.error(`Erro ao calcular anomalias: ${err.message}`);
                return;
            }
            console.log(`Anomalias calculadas recebidas do serviço: ${JSON.stringify(response)}`);
            for (const anomalia of response.anomalias ?? []) {
                await producer.send(topicos.anomalias, [{
                    key: String(response.talhaoId),
                    value: Buffer.from(JSON.stringify({ talhaoId: response.talhaoId, ...anomalia }))
                }]);
                console.log(`Anomalia detectada no sensor ${anomalia.sensorId} (${anomalia.tipo}): ${anomalia.media} ${anomalia.unidade}`);
            }
        });
    })

    setInterval(() => {
        const pedido: Pedido = {pedido: 'leituras'};
        console.log(`Enviando pedido de leituras para o gateway ${enderecoGateway}: ${JSON.stringify(pedido)}`);
        conexao.enviar(pedido);
    }, 5000);
}
