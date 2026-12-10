import { readFileSync } from 'node:fs';
import type { Schema } from '@ramiidv/arca-common/schema';
import { checkSchemaAgainstXsd, loadXsdTypes } from '@ramiidv/arca-common/testing';
import { describe, expect, it } from 'vitest';
import {
  CERTIFICADO,
  CERTIFICADO_ANULACION,
  CERTIFICADO_CONSULTADO,
  CERTIFICADO_RESULT,
  CONSULTA_POR_COMPROBANTE,
  CONSULTA_POR_NUMERO,
} from '../src/schemas.js';

const wsdl = (file: string) => readFileSync(new URL(`../wsdl/${file}`, import.meta.url), 'utf8');
const types = loadXsdTypes(wsdl('sire-c2005.wsdl'), wsdl('sire-c2005.C2005_schema.xsd'));

describe('contrato con el XSD oficial de SIRE (C2005)', () => {
  it.each<[string, Schema, string, 'request' | 'response']>([
    ['certificado (emitir)', CERTIFICADO, 'certificado', 'request'],
    ['certificadoAnulacion (anular)', CERTIFICADO_ANULACION, 'certificadoAnulacion', 'request'],
    ['emitirResponse', CERTIFICADO_RESULT, 'emitirResponse', 'response'],
    ['anularResponse', CERTIFICADO_RESULT, 'anularResponse', 'response'],
  ])('%s', (_, schema, type, direction) => {
    expect(checkSchemaAgainstXsd(schema, type, types, { direction })).toEqual([]);
  });

  // Las consultas: token, sign y cuitAgente los agrega el cliente.
  it.each<[string, Schema, string]>([
    ['consultarCertificadoPorNumero', CONSULTA_POR_NUMERO, 'consultarCertificadoPorNumero'],
    ['consultarCertificadoPorComprobante', CONSULTA_POR_COMPROBANTE, 'consultarCertificadoPorComprobante'],
  ])('%s (request)', (_, schema, type) => {
    expect(
      checkSchemaAgainstXsd(schema, type, types, { direction: 'request', ignore: ['token', 'sign', 'cuitAgente'] }),
    ).toEqual([]);
  });

  it('certificado consultado (response): el XSD más los datos que el manual muestra en la respuesta', () => {
    const problems = checkSchemaAgainstXsd(CERTIFICADO_CONSULTADO, 'certificado', types, { direction: 'response' });
    expect(problems.map((p) => p.split(':')[0])).toEqual(
      ['numeroCertificado', 'formulario', 'cuitAgenteRetencion', 'estado', 'fechaConsulta'].map(
        (f) => `certificado.${f}`,
      ),
    );
  });
});
