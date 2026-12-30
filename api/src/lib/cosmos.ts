import { Container, CosmosClient } from "@azure/cosmos";

// Os containers são criados fora do app (az cli, ver README): a API só lê e grava itens.
// usuarios (pk /id), sessoes (pk /id, TTL por item) e dados (pk /usuarioId).

export class ConfigError extends Error {}

interface Containers {
  usuarios: Container;
  sessoes: Container;
  dados: Container;
}

let containers: Containers | undefined;

export function getContainers(): Containers {
  if (containers) return containers;
  const endpoint = process.env.COSMOS_ENDPOINT;
  const key = process.env.COSMOS_KEY;
  const nomeBanco = process.env.COSMOS_DATABASE || "gestorfinanceiro";
  if (!endpoint || !key) {
    throw new ConfigError("A API está sem COSMOS_ENDPOINT ou COSMOS_KEY configurados.");
  }
  const banco = new CosmosClient({ endpoint, key }).database(nomeBanco);
  containers = {
    usuarios: banco.container("usuarios"),
    sessoes: banco.container("sessoes"),
    dados: banco.container("dados"),
  };
  return containers;
}
