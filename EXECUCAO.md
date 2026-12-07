# Execução distribuída: ordem dos IPs

Antes de começar, em todas as máquinas: firewall desligado e `npm ci` na pasta `v3` (ver `TUTORIAL.md`, passos 0 e 1).
Todos os comandos rodam dentro de `v3`. Para descobrir o IP de uma máquina: `hostname -I`.

Os IPs ficam no arquivo `v3/.env` de cada máquina; nenhum `.ts` é editado. Para criar o `.env`:

```bash
cp .env.exemplo .env
```

Em cada máquina, preencha só as linhas dos processos que rodam nela (o `.env.exemplo` é separado por processo). O que ficar como `localhost` vale para processos na mesma máquina.

Anote os IPs aqui conforme for subindo:

| Variável | IP |
|---|---|
| KAFKA_HOST / BANCO_HOST (Docker) | |
| IP_ATUADORES | |
| IP_MEDIAS | |
| IP_ANOMALIAS | |
| IP_SENSORES | |
| IP_GATEWAY | |
| IP da API | |

---

## 0. Conferir portas ocupadas

Rode em cada máquina antes de subir qualquer coisa:

```bash
ss -ltnp | grep -E ':(3000|3001|3002|3003|3004|3005|5433|9092)\b'
```

Nenhuma linha = todas livres. Se aparecer alguma, a porta está em uso:

| Porta | Usada por |
|---|---|
| 3000 | servidor-sensores.ts |
| 3001 | gateway.ts |
| 3002 | servico-medias.ts |
| 3003 | servico-anomalias.ts |
| 3004 | atuadores.ts |
| 3005 | api.ts |
| 5433 | banco (Docker) |
| 9092 | Kafka (Docker) |

Para ver quem está ocupando (a coluna `users:` do `ss` mostra o nome e o `pid`; se vier vazia, rode como root):

```bash
sudo ss -ltnp | grep ':9092'
```

Se for um container Docker esquecido:

```bash
docker ps
docker stop <nome do container>
```

Se for um `node` de um teste anterior:

```bash
pkill -f 'node .*\.ts'
```

Se for outro programa da máquina, encerre pelo `pid` mostrado no `ss`:

```bash
sudo kill <pid>
```

Rode o primeiro comando de novo e confira que não aparece mais nada.

## 1. Kafka e banco (Docker)

`.env` da máquina do Docker:

```
KAFKA_HOST=<IP desta máquina>
BANCO_PORTA=5433
```

```bash
docker compose up -d
```

Anote o IP: vai em `KAFKA_HOST` e `BANCO_HOST` no `.env` do fog, da ingestão e da API.

## 2. Atuadores

Nada no `.env`.

```bash
node atuadores.ts
```

Anote o IP: vai em `IP_ATUADORES` no `.env` do serviço de anomalias.

## 3. Serviço de médias

Nada no `.env`.

```bash
node servico-medias.ts
```

Anote o IP: vai em `IP_MEDIAS` no `.env` do gateway.

## 4. Serviço de anomalias

`.env`:

```
IP_ATUADORES=<IP do passo 2>
```

```bash
node servico-anomalias.ts
```

Anote o IP: vai em `IP_ANOMALIAS` no `.env` do fog.

## 5. Servidor de sensores

Nada no `.env`.

```bash
node servidor-sensores.ts
```

Anote o IP: vai em `IP_SENSORES` no `.env` do gateway.

## 6. Gateway

`.env`:

```
IP_MEDIAS=<IP do passo 3>
IP_SENSORES=<IP do passo 5>
```

```bash
node gateway.ts
```

Anote o IP: vai em `IP_GATEWAY` no `.env` do fog.

## 7. Fog

`.env`:

```
IP_GATEWAY=<IP do passo 6>
IP_ANOMALIAS=<IP do passo 4>
KAFKA_HOST=<IP do passo 1>
```

```bash
node fog.ts
```

## 8. Ingestão

`.env`:

```
KAFKA_HOST=<IP do passo 1>
BANCO_HOST=<IP do passo 1>
BANCO_PORTA=5433
```

```bash
node ingestao.ts
```

## 9. API

`.env`:

```
BANCO_HOST=<IP do passo 1>
BANCO_PORTA=5433
```

```bash
node api.ts
```

Anote o IP da máquina da API.

## 10. Dashboard

Em qualquer máquina da rede, no navegador:

```
http://<IP da API>:3005/
```

---

Observações:

- Vários processos na mesma máquina dividem o mesmo `.env`: junte as linhas deles.
- Mudou o `.env`? Reinicie o processo (`Ctrl+C` e rode de novo).
- Na máquina do Docker, `KAFKA_HOST` é o IP dela mesma; nas outras, é o IP da máquina do Docker. Mesmo nome, mesmo valor.
- Se reiniciar o servidor de sensores, reinicie o gateway; se reiniciar o gateway, reinicie o fog.
