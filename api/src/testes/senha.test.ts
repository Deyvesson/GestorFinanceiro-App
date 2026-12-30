import assert from "node:assert/strict";
import { test } from "node:test";
import { conferirSenha, gerarHash } from "../lib/senha";

test("o hash confere com a senha certa e recusa a errada", async () => {
  const hash = await gerarHash("minha senha boa");
  assert.match(hash, /^scrypt\$32768\$8\$1\$/);
  assert.equal(hash.includes("minha senha boa"), false);
  assert.equal(await conferirSenha("minha senha boa", hash), true);
  assert.equal(await conferirSenha("minha senha boA", hash), false);
});

test("dois hashes da mesma senha são diferentes (sal próprio)", async () => {
  assert.notEqual(await gerarHash("igual"), await gerarHash("igual"));
});

test("hash malformado nunca confere", async () => {
  assert.equal(await conferirSenha("x", "md5$abc"), false);
});
