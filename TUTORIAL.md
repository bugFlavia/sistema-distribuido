# Smart Farm v3: como rodar e testar

Passo a passo para subir a v3 nos computadores do laboratório (Linux), local ou distribuído.
Todos os comandos partem da raiz do projeto, salvo indicação.

## 0. Preparar a máquina (fazer em TODAS as máquinas)

### 0.1 Entrar como root

```bash
su root
```

Digite a senha de root. O prompt passa a terminar em `#`.

### 0.2 Verificar o status do firewall

O Linux Mint do laboratório usa o `ufw` (primeiro comando). O `firewalld` fica como alternativa para outras distribuições:

```bash
ufw status
```

```bash
systemctl status firewalld
```

Se aparecer `Status: active` (ufw) ou `active (running)` (firewalld), o firewall está ligado e vai bloquear as portas do projeto.

### 0.3 Desabilitar o firewall

```bash
ufw disable
```

```bash
systemctl stop firewalld
```

Confira de novo com o comando do passo 0.2: deve mostrar `inactive`.

### 0.4 Descobrir o IP da máquina

O `ifconfig` não vem instalado em várias distribuições Linux atuais. Use um destes, na ordem, até um funcionar:

```bash
hostname -I
```

Mostra só os IPs, separados por espaço. Use o primeiro.

```bash
ip -4 addr show
```

Procure a linha `inet` da placa de rede (nomes como `eth0`, `enp0s3`, `ens33` ou `wlan0`). O IP é o número antes da barra: em `inet 192.168.0.10/24`, o IP é `192.168.0.10`.

```bash
ip route get 1.1.1.1
```

Mostra o IP que a máquina usa para sair para a rede, depois da palavra `src`. Útil quando há várias placas e você não sabe qual é a certa.

```bash
nmcli device show | grep IP4.ADDRESS
```

Alternativa em máquinas com NetworkManager.

Ignore estes endereços, que não servem para outras máquinas acessarem:

- `127.0.0.1`: é a própria máquina (`localhost`).
- `172.17.0.1` ou placa `docker0`: é a rede interna do Docker.

Anote o IP de cada máquina. Todas precisam estar na mesma rede; normalmente os três primeiros números são iguais (por exemplo, `192.168.0.10` e `192.168.0.20`).

Para confirmar que uma máquina enxerga a outra:

```bash
ping -c 3 192.168.0.20
```

Se aparecer `3 received`, há rede entre as duas. Se der `100% packet loss`, confira o IP e se estão na mesma rede (algumas redes de laboratório bloqueiam `ping`; nesse caso use o teste com `nc` do passo 4.5).

### 0.5 Permitir que o usuário aluno use o Docker sem sudo

No Linux Mint do laboratório o Docker só funciona com `sudo`. Para o usuário `aluno` rodar `docker` direto, adicione-o ao grupo `docker` (ainda como root):

```bash
gpasswd -a aluno docker
```

Deve aparecer `Adding user aluno to group docker`. Volte para o usuário aluno:

```bash
exit
```

A permissão só vale numa sessão nova. Faça logout e login de novo na máquina, ou, para valer só no terminal atual:

```bash
newgrp docker
```

Confira com o usuário aluno, sem `sudo`:

```bash
groups
docker ps
```

`groups` deve listar `docker`, e `docker ps` deve mostrar a tabela de containers (mesmo vazia), sem `permission denied`.

Se o grupo `docker` não existir (`group 'docker' does not exist`), crie antes e repita o `gpasswd`:

```bash
groupadd docker
```

Observação: quem está no grupo `docker` tem, na prática, poder de root na máquina. Num computador de laboratório para o trabalho isso é aceitável; não faça em máquina pessoal sem precisar.

### 0.6 Conferir Node e Docker

Com o usuário aluno:

```bash
node -v
docker --version
```

Daqui em diante, rode tudo com o usuário aluno. Só os comandos de firewall e o `gpasswd` precisam de root.

## 1. Baixar dependências (precisa de internet)

Em todas as máquinas que rodam algum processo Node:

```bash
cd v3
npm ci
```

Só na máquina que vai hospedar o Kafka e o banco (faça com antecedência, o download é grande):

```bash
docker pull apache/kafka:4.3.1
docker pull postgres:17-alpine
```

O projeto usa a porta 5433 para o banco do Docker (`BANCO_PORTA=5433`), justamente para não colidir com um PostgreSQL já instalado na 5432. Confira que a 5433 está livre:

```bash
ss -ltn | grep 5433
```

Não deve aparecer nenhuma linha.

## 2. Quem é quem

| Processo | Arquivo | Porta | É cliente de |
|---|---|---|---|
| Servidor de sensores | `servidor-sensores.ts` | 3000 | ninguém |
| Serviço de médias | `servico-medias.ts` | 3002 | ninguém |
| Atuadores | `atuadores.ts` | 3004 | ninguém |
| Kafka (intermediário) | `docker-compose.yml` | 9092 | ninguém |
| Serviço de anomalias | `servico-anomalias.ts` | 3003 | atuadores |
| Gateway | `gateway.ts` | 3001 | sensores e serviço de médias |
| Banco (persistência) | `docker-compose.yml` | 5432 (ou 5433) | ninguém |
| Fog | `fog.ts` | — | gateway, serviço de anomalias e Kafka |
| Ingestão | `ingestao.ts` | — | Kafka e banco |
| APIs e dashboard | `api.ts` e `public/index.html` | 3005 | banco |

Regras:

- Servidor não precisa saber o IP de ninguém; cliente precisa do IP do servidor que ele chama.
- Servidor sobe antes do cliente.

## 3. Teste local (tudo em uma máquina)

Não precisa de `.env`: sem ele, tudo usa `localhost` e o banco na porta 5433. Suba o Docker com `BANCO_PORTA=5433 docker compose up -d` (ou crie o `.env` com `BANCO_PORTA=5433`).

### 3.1 Subir o Kafka e o banco

```bash
cd v3
BANCO_PORTA=5433 docker compose up -d
docker compose ps
```

Os containers `kafka-smart-farm` e `banco-smart-farm` devem aparecer como `Up`. Na primeira vez, o banco cria a tabela `anomalias` sozinho (arquivo `banco.sql`).

### 3.2 Subir os processos

Abra um terminal para cada comando, todos dentro de `v3`, nesta ordem:

```bash
node servidor-sensores.ts
```

```bash
node servico-medias.ts
```

```bash
node atuadores.ts
```

```bash
node servico-anomalias.ts
```

```bash
node gateway.ts
```

```bash
node fog.ts
```

```bash
node ingestao.ts
```

```bash
node api.ts
```

### 3.3 Conferir

Espere uns 10 segundos. No terminal do fog devem aparecer linhas `Anomalia detectada no sensor ...`, e no da ingestão, `Anomalia gravada ...`.

Abra o dashboard no navegador: <http://localhost:3005/>. A tabela se atualiza sozinha a cada 5 segundos.

Para ver as mensagens no Kafka:

```bash
docker exec kafka-smart-farm /opt/kafka/bin/kafka-console-consumer.sh --bootstrap-server localhost:9092 --topic anomalias --from-beginning --timeout-ms 6000
```

Para ver o que foi gravado no banco:

```bash
docker exec banco-smart-farm psql -U smartfarm -d smartfarm -c "SELECT * FROM anomalias ORDER BY id DESC LIMIT 10"
```

## 4. Teste distribuído (várias máquinas)

### 4.1 Decidir quem roda onde

Exemplo com três máquinas. Troque os IPs pelos que você anotou no passo 0.4.

| Máquina | Roda | IP (exemplo) |
|---|---|---|
| A (edge) | sensores, serviço de médias, gateway | 192.168.0.10 |
| B (fog) | atuadores, serviço de anomalias, fog, Kafka e banco (Docker) | 192.168.0.20 |
| C (cloud) | ingestão e APIs | 192.168.0.30 |

### 4.2 Preencher o `.env` de cada máquina

Os IPs não são mais editados nos `.ts`: cada máquina tem um arquivo `v3/.env`. Os servidores já escutam em `0.0.0.0`.

```bash
cd v3
cp .env.exemplo .env
```

Abra o `.env` e preencha só as seções dos processos que rodam nesta máquina (o `.env.exemplo` é separado por processo). O que ficar `localhost` vale para processos na mesma máquina. A ordem de preenchimento está no `EXECUCAO.md`.

No exemplo acima:

- Máquina A (sensores, médias, gateway): nada a preencher, todos se falam por `localhost`.
- Máquina B (Docker, atuadores, anomalias, fog):
  ```
  KAFKA_HOST=192.168.0.20
  BANCO_PORTA=5433
  IP_GATEWAY=192.168.0.10
  ```
- Máquina C (ingestão e API):
  ```
  KAFKA_HOST=192.168.0.20
  BANCO_HOST=192.168.0.20
  BANCO_PORTA=5433
  ```

Mudou o `.env`? Reinicie o processo.

### 4.3 Subir o Kafka e o banco

Na máquina do Docker (B), dentro de `v3`, com o `.env` já preenchido:

```bash
docker compose up -d
docker compose ps
```

O `docker compose` lê o `KAFKA_HOST` e o `BANCO_PORTA` do mesmo `.env`. O `KAFKA_HOST` tem que ser o IP da própria máquina: se ficar `localhost`, os clientes de outras máquinas conectam no Kafka e falham em seguida.

Se o Kafka já estava no ar com outro endereço, recrie os containers:

```bash
docker compose down
docker compose up -d
```

### 4.4 Subir na ordem, testando a rede antes de cada cliente

Todos os comandos `node` dentro de `v3`.

1. Máquina A:
   ```bash
   node servidor-sensores.ts
   ```
   ```bash
   node servico-medias.ts
   ```
   ```bash
   node gateway.ts
   ```
2. Máquina B:
   ```bash
   node atuadores.ts
   ```
   ```bash
   node servico-anomalias.ts
   ```
3. Máquina B, antes do fog, confirme que enxerga o gateway na A:
   ```bash
   nc -vz 192.168.0.10 3001
   ```
   Se responder `succeeded` (ou `open`), suba o fog:
   ```bash
   node fog.ts
   ```
4. Máquina C, antes da ingestão, confirme que enxerga o Kafka e o banco na B:
   ```bash
   nc -vz 192.168.0.20 9092
   nc -vz 192.168.0.20 5432
   ```
   Se os dois responderem `succeeded` (ou `open`), suba a ingestão e a API:
   ```bash
   node ingestao.ts
   ```
   ```bash
   node api.ts
   ```
5. Em qualquer máquina da rede (inclusive uma que não roda nada do projeto), abra no navegador o endereço da máquina da API:
   ```
   http://192.168.0.30:3005/
   ```
   A máquina que só abre o navegador não precisa de Node, Docker nem do projeto.

Se o `nc` falhar, o problema é de rede (firewall, IP ou servidor parado); não adianta subir o cliente.

### 4.5 Conferir

Igual ao passo 3.3: o fog mostra as anomalias, a ingestão mostra `Anomalia gravada ...`, o dashboard mostra a tabela, e os comandos `docker exec` (na máquina B) mostram as mensagens no Kafka e as linhas no banco.

Se o dashboard abrir mas mostrar `Não foi possível consultar a API`, a página chegou e o problema está entre a API e o banco: confira `BANCO_HOST` e `BANCO_PORTA` no `.env` da máquina da API.

## 5. Se der erro

| Mensagem | Causa | O que fazer |
|---|---|---|
| `ECONNREFUSED 127.0.0.1:porta` | o `.env` do cliente ainda aponta para `localhost` | preencher o IP no `.env` (passo 4.2) e reiniciar |
| `ECONNREFUSED <ip>:porta` | servidor parado nessa máquina | subir o servidor |
| `ETIMEDOUT` ou trava sem resposta | firewall, IP errado ou redes diferentes | passos 0.2, 0.3 e 0.4 |
| `14 UNAVAILABLE: No connection established` | é o gRPC relatando uma das três acima | ler o trecho depois de `Last error:` |
| `Socket não está conectado` | cliente subiu antes do servidor | reiniciar o gateway e depois o fog |
| Fog conecta no Kafka e falha logo depois | Kafka anunciando `localhost` | `KAFKA_HOST` no `.env` da máquina do Docker (passo 4.3) |
| `port is already allocated` no `docker compose up` | outro container usando a 9092 | `docker ps` e `docker stop <nome>` |
| `no configuration file provided` | `docker compose` fora da pasta `v3` | `cd v3` |

O gateway e o fog não reconectam o socket sozinhos: se reiniciar o servidor de sensores, reinicie o gateway; se reiniciar o gateway, reinicie o fog. Os serviços gRPC podem ser reiniciados sem mexer nos clientes.

## 6. Ao terminar

Parar os processos Node com `Ctrl+C` em cada terminal e derrubar o Kafka:

```bash
cd v3
docker compose down
```

Religar o firewall (como root), usando o mesmo que foi desabilitado no passo 0.3:

```bash
ufw enable
```

```bash
systemctl start firewalld
```
