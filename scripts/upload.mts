// Envia um arquivo local para o Cloudflare R2 e imprime a URL pública.
// Uso: npm run upload -- <arquivo> [chave no bucket]
import "dotenv/config";
import { readFile } from "node:fs/promises";
import { basename, extname } from "node:path";
import { AwsClient } from "aws4fetch";
import { z } from "zod";

const env = z
  .object({
    R2_ACCOUNT_ID: z.string().min(1),
    R2_ACCESS_KEY_ID: z.string().min(1),
    R2_SECRET_ACCESS_KEY: z.string().min(1),
    R2_BUCKET: z.string().min(1),
    R2_PUBLIC_URL: z.url().optional(),
  })
  .parse(process.env);

const TIPOS: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".pdf": "application/pdf",
};

const [arquivo, chaveArg] = process.argv.slice(2);
if (!arquivo) {
  console.error("Uso: npm run upload -- <arquivo> [chave no bucket]");
  process.exit(1);
}

// A chave pode ter pastas (projetos/capa.png): codifica cada trecho, mantém as barras.
const chave = (chaveArg ?? basename(arquivo)).replace(/^\/+/, "");
const caminho = chave.split("/").map(encodeURIComponent).join("/");

const r2 = new AwsClient({
  accessKeyId: env.R2_ACCESS_KEY_ID,
  secretAccessKey: env.R2_SECRET_ACCESS_KEY,
  retries: 2,
});

// ponytail: arquivo inteiro em memória; troque por multipart se passar de algumas centenas de MB.
const resposta = await r2.fetch(
  `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${env.R2_BUCKET}/${caminho}`,
  {
    method: "PUT",
    body: await readFile(arquivo),
    headers: {
      "Content-Type":
        TIPOS[extname(arquivo).toLowerCase()] ?? "application/octet-stream",
    },
  },
);

if (!resposta.ok) {
  console.error(`Falha no upload (${resposta.status}):`, await resposta.text());
  process.exit(1);
}

console.log(
  env.R2_PUBLIC_URL
    ? `${env.R2_PUBLIC_URL.replace(/\/+$/, "")}/${caminho}`
    : `Enviado como "${chave}". Defina R2_PUBLIC_URL para receber a URL pública.`,
);
