/**
 * Ejemplo: consultar certificados C2005 emitidos por el agente.
 *
 *   npx tsx examples/consultar-certificados.ts <numeroCertificado>
 *   npx tsx examples/consultar-certificados.ts <periodo AAAAMM> <tipoComprobante> <numeroComprobante>
 */
import { readFileSync } from 'node:fs';
import { ArcaSire } from '@ramiidv/arca-sire';

async function main() {
  const [a, b, c] = process.argv.slice(2);
  const uso = 'Uso: consultar-certificados.ts <numeroCertificado> | <periodo> <tipo> <numero>';
  if (!a || (b !== undefined && c === undefined)) throw new Error(uso);

  const sire = new ArcaSire({
    cert: readFileSync('./certs/certificado.crt', 'utf-8'),
    key: readFileSync('./certs/clave.key', 'utf-8'),
    cuit: '20123456786',
    production: false,
  });

  if (b === undefined || c === undefined) {
    const cert = await sire.consultarCertificado(a);
    console.log(cert ?? 'No consta el certificado');
    return;
  }

  const certs = await sire.consultarCertificados({
    periodo: a,
    tipoComprobante: Number(b),
    numeroComprobante: c,
  });
  console.log(`${certs.length} certificado(s)`);
  for (const cert of certs) console.log(cert.numeroCertificado, cert.estado, cert.importeRetencion);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
