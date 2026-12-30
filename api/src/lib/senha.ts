import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

// A senha nunca é guardada: só o hash scrypt com sal próprio, no formato
// scrypt$N$r$p$sal$hash (base64), para os parâmetros poderem subir no futuro sem migração.

const N = 32768;
const R = 8;
const P = 1;
const TAMANHO = 64;
const MEMORIA_MAXIMA = 128 * 1024 * 1024;

function derivar(senha: string, sal: Buffer, n: number, r: number, p: number, tamanho: number): Promise<Buffer> {
  return new Promise((resolver, rejeitar) => {
    scrypt(senha.normalize("NFKC"), sal, tamanho, { N: n, r, p, maxmem: MEMORIA_MAXIMA }, (erro, chave) =>
      erro ? rejeitar(erro) : resolver(chave),
    );
  });
}

export async function gerarHash(senha: string): Promise<string> {
  const sal = randomBytes(16);
  const hash = await derivar(senha, sal, N, R, P, TAMANHO);
  return ["scrypt", N, R, P, sal.toString("base64"), hash.toString("base64")].join("$");
}

export async function conferirSenha(senha: string, guardado: string): Promise<boolean> {
  const partes = guardado.split("$");
  if (partes.length !== 6 || partes[0] !== "scrypt") return false;
  const [, n, r, p, sal, hash] = partes;
  const esperado = Buffer.from(hash, "base64");
  const obtido = await derivar(senha, Buffer.from(sal, "base64"), Number(n), Number(r), Number(p), esperado.length);
  return obtido.length === esperado.length && timingSafeEqual(obtido, esperado);
}

/** Hash de uma senha qualquer, para o login de usuário inexistente custar o mesmo tempo. */
let hashFalso: Promise<string> | undefined;
export function hashParaComparacaoFalsa(): Promise<string> {
  hashFalso ??= gerarHash(randomBytes(16).toString("hex"));
  return hashFalso;
}
