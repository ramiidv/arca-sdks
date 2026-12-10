import {
  ArcaAuthError,
  ArcaResponseError,
  ArcaServiceError,
  ArcaSoapError,
  ArcaValidationError,
} from '@ramiidv/arca-common';
import { mockFetch, mockFetchWith, xmlResponse } from '@ramiidv/arca-common/testing';
import { describe, expect, it } from 'vitest';
import { HEADER_INFO, NS, envelope, fault, makeSire, sentBody } from './helpers.js';

const NUMERO = '2005000000000000000012345';

const CERT = (n: string) =>
  `<numeroCertificado>${n}</numeroCertificado><estado>ACTIVO</estado><version>1</version><impuesto>216</impuesto>` +
  '<regimen>831</regimen><fechaRetencion>2026-10-30T00:00:00-03:00</fechaRetencion><condicion>1</condicion>' +
  '<imposibilidadRetencion>false</imposibilidadRetencion><importeRetencion>2100.00</importeRetencion>' +
  '<importeBaseCalculo>20000</importeBaseCalculo><regimenExclusion>false</regimenExclusion>' +
  '<tipoComprobante>1</tipoComprobante><numeroComprobante>00003-00008497</numeroComprobante>' +
  '<importeComprobante>24200.00</importeComprobante><cuitRetenido>30500010912</cuitRetenido>';

const respuesta = (method: string, inner: string) =>
  envelope(`<tns:${method}Response>${inner}</tns:${method}Response>`, HEADER_INFO);

describe('consultarCertificado (por número)', () => {
  it('envía el request del XSD y decodifica el certificado (forma del manual)', async () => {
    const m = mockFetch(respuesta('consultarCertificadoPorNumero', `<certificado>${CERT(NUMERO)}</certificado>`));
    const cert = await makeSire(m).consultarCertificado(` ${NUMERO} `);
    expect(cert).toMatchObject({
      numeroCertificado: NUMERO,
      estado: 'ACTIVO',
      regimen: 831,
      imposibilidadRetencion: false,
      importeRetencion: 2100,
      importeBaseCalculo: 20000,
      numeroComprobante: '00003-00008497',
      cuitRetenido: '30500010912',
    });
    const req = sentBody(m.calls[0].body)['ser:consultarCertificadoPorNumero'] as Record<string, unknown>;
    expect(req['@_xmlns:ser']).toBe(NS);
    expect(Object.keys(req).filter((k) => !k.startsWith('@_'))).toEqual([
      'token',
      'sign',
      'cuitAgente',
      'numeroCertificado',
    ]);
    expect(m.calls[0].body).toContain(`<numeroCertificado>${NUMERO}</numeroCertificado>`);
  });

  it('acepta la forma del XSD (`certificados`)', async () => {
    const m = mockFetch(respuesta('consultarCertificadoPorNumero', `<certificados>${CERT(NUMERO)}</certificados>`));
    expect((await makeSire(m).consultarCertificado(NUMERO))?.numeroCertificado).toBe(NUMERO);
  });

  it('otro "no consta" no es "sin resultados": ArcaServiceError', async () => {
    const otro = fault('soapenv:Client', 'La CUIT 20267565393 no consta como agente de retención');
    const err = await makeSire(mockFetch(xmlResponse(otro, 500)))
      .consultarCertificado(NUMERO)
      .catch((e) => e);
    expect(err).toBeInstanceOf(ArcaServiceError);
  });

  it('nodos con atributos: un contenedor nil es "sin resultados" y uno con xsi:type se desenvuelve', async () => {
    const nil = respuesta(
      'consultarCertificadoPorNumero',
      '<certificados xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:nil="true"/>',
    );
    expect(await makeSire(mockFetch(nil)).consultarCertificado(NUMERO)).toBeNull();
    const tipado = respuesta(
      'consultarCertificadoPorNumero',
      `<certificados xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:type="tns:lista"><certificado>${CERT(NUMERO)}</certificado></certificados>`,
    );
    expect((await makeSire(mockFetch(tipado)).consultarCertificado(NUMERO))?.numeroCertificado).toBe(NUMERO);
  });

  it('"No consta" → null; respuesta vacía → null', async () => {
    const noConsta = fault('soapenv:Client', 'No consta en nuestras bases el Certificado informado');
    expect(await makeSire(mockFetch(xmlResponse(noConsta, 500))).consultarCertificado(NUMERO)).toBeNull();
    expect(
      await makeSire(mockFetch(respuesta('consultarCertificadoPorNumero', ''))).consultarCertificado(NUMERO),
    ).toBeNull();
  });

  it('valida el número (25 dígitos) antes de llamar', async () => {
    const m = mockFetch(respuesta('consultarCertificadoPorNumero', ''));
    const err = await makeSire(m)
      .consultarCertificado('0000000000012345')
      .catch((e) => e);
    expect(err).toBeInstanceOf(ArcaValidationError);
    expect(m.calls).toHaveLength(0);
  });

  it('si la respuesta trae dos certificados, devuelve el primero', async () => {
    const otro = '2005000000000000000012346';
    const m = mockFetch(
      respuesta(
        'consultarCertificadoPorNumero',
        `<certificados><certificado>${CERT(NUMERO)}</certificado><certificado>${CERT(otro)}</certificado></certificados>`,
      ),
    );
    expect((await makeSire(m).consultarCertificado(NUMERO))?.numeroCertificado).toBe(NUMERO);
  });

  it('token/sign rechazado → ArcaAuthError', async () => {
    const err = await makeSire(mockFetch(xmlResponse(fault('soapenv:Server', 'INVALID_SIGN'), 500)))
      .consultarCertificado(NUMERO)
      .catch((e) => e);
    expect(err).toBeInstanceOf(ArcaAuthError);
  });

  it('una respuesta que no decodifica → ArcaResponseError no incierto, con el método', async () => {
    const m = mockFetch(
      respuesta('consultarCertificadoPorNumero', `<certificado><importeRetencion>abc</importeRetencion></certificado>`),
    );
    const err = await makeSire(m)
      .consultarCertificado(NUMERO)
      .catch((e) => e);
    expect(err).toBeInstanceOf(ArcaResponseError);
    expect(err.uncertain).toBeFalsy();
    expect(err.message).toMatch(/^SIRE consultarCertificadoPorNumero: /);
  });

  it('"No consta" con soapenv:Server no es "sin resultados": ArcaSoapError', async () => {
    const noConsta = fault('soapenv:Server', 'No consta en nuestras bases el Certificado informado');
    const err = await makeSire(mockFetch(xmlResponse(noConsta, 500)))
      .consultarCertificado(NUMERO)
      .catch((e) => e);
    expect(err).toBeInstanceOf(ArcaSoapError);
  });

  it('pasa el signal al request; con el signal ya abortado no llama', async () => {
    const m = mockFetch(respuesta('consultarCertificadoPorNumero', ''));
    const controller = new AbortController();
    await makeSire(m).consultarCertificado(NUMERO, { signal: controller.signal });
    expect(m.calls[0].signal).toBeDefined();
    controller.abort();
    const sinLlamar = mockFetchWith(() => respuesta('consultarCertificadoPorNumero', ''));
    await expect(makeSire(sinLlamar).consultarCertificado(NUMERO, { signal: controller.signal })).rejects.toThrow();
    expect(sinLlamar.calls).toHaveLength(0);
  });
});

describe('consultarCertificados (por comprobante)', () => {
  const PARAMS = { periodo: 202610, tipoComprobante: 1, numeroComprobante: '00003-00008497' };

  it('envía periodo como texto y devuelve todos los certificados (`certificados > certificado`)', async () => {
    const otro = '2005000000000000000012346';
    const m = mockFetch(
      respuesta(
        'consultarCertificadoPorComprobante',
        `<certificados><certificado>${CERT(NUMERO)}</certificado><certificado>${CERT(otro)}</certificado></certificados>`,
      ),
    );
    const certs = await makeSire(m).consultarCertificados(PARAMS);
    expect(certs.map((c) => c.numeroCertificado)).toEqual([NUMERO, otro]);
    const req = sentBody(m.calls[0].body)['ser:consultarCertificadoPorComprobante'] as Record<string, unknown>;
    expect(Object.keys(req).filter((k) => !k.startsWith('@_'))).toEqual([
      'token',
      'sign',
      'cuitAgente',
      'periodo',
      'tipoComprobante',
      'numeroComprobante',
    ]);
    expect(m.calls[0].body).toContain('<periodo>202610</periodo>');
  });

  it('`certificados` repetido (XSD) y sin resultados', async () => {
    const m = mockFetch(
      respuesta(
        'consultarCertificadoPorComprobante',
        `<certificados>${CERT(NUMERO)}</certificados><certificados>${CERT('2')}</certificados>`,
      ),
    );
    expect(await makeSire(m).consultarCertificados(PARAMS)).toHaveLength(2);
    const noConsta = fault('soapenv:Client', 'No consta en nuestras bases el Certificado informado');
    expect(await makeSire(mockFetch(xmlResponse(noConsta, 500))).consultarCertificados(PARAMS)).toEqual([]);
  });

  it('valida periodo, tipo y número', async () => {
    const err = await makeSire(mockFetch(''))
      .consultarCertificados({ periodo: '202613', tipoComprobante: 0, numeroComprobante: ' ' })
      .catch((e) => e);
    expect(err).toBeInstanceOf(ArcaValidationError);
    expect(err.details.map((d: { field: string }) => d.field).sort()).toEqual([
      'numeroComprobante',
      'periodo',
      'tipoComprobante',
    ]);
  });

  it('otro error de negocio → ArcaServiceError; token inválido → ArcaAuthError; Server → ArcaSoapError', async () => {
    const neg = await makeSire(mockFetch(xmlResponse(fault('soapenv:Client', 'Periodo inválido'), 500)))
      .consultarCertificados(PARAMS)
      .catch((e) => e);
    expect(neg).toBeInstanceOf(ArcaServiceError);
    expect(neg.message).toBe('SIRE consultarCertificadoPorComprobante: Periodo inválido');

    const auth = await makeSire(mockFetch(xmlResponse(fault('soapenv:Server', 'INVALID_SIGN'), 500)))
      .consultarCertificados(PARAMS)
      .catch((e) => e);
    expect(auth).toBeInstanceOf(ArcaAuthError);

    const sys = await makeSire(mockFetch(xmlResponse(fault('soapenv:Server', 'Error interno'), 500)))
      .consultarCertificados(PARAMS)
      .catch((e) => e);
    expect(sys).toBeInstanceOf(ArcaSoapError);
  });

  it('"XML invalido" con soapenv:Server es un rechazo: ArcaServiceError', async () => {
    const xml = fault('soapenv:Server', 'XML invalido, no cumple el schema: periodo');
    const err = await makeSire(mockFetch(xmlResponse(xml, 500)))
      .consultarCertificados(PARAMS)
      .catch((e) => e);
    expect(err).toBeInstanceOf(ArcaServiceError);
  });

  it('valida el formato del número y la tabla de tipos como al emitir', async () => {
    const m = mockFetch('');
    const sire = makeSire(m);
    const campos = async (p: Parameters<typeof sire.consultarCertificados>[0]) => {
      const err = await sire.consultarCertificados(p).catch((e) => e);
      expect(err).toBeInstanceOf(ArcaValidationError);
      return err.details.map((d: { field: string }) => d.field);
    };
    expect(await campos({ ...PARAMS, numeroComprobante: '3-8497' })).toEqual(['numeroComprobante']);
    expect(await campos({ ...PARAMS, tipoComprobante: 7 })).toEqual(['tipoComprobante']);
    expect(await campos({ ...PARAMS, tipoComprobante: 6, numeroComprobante: '1234567890123' })).toEqual([
      'numeroComprobante',
    ]);
    expect(m.calls).toHaveLength(0);
  });

  it('en los tipos con coe (45, 46, 63) solo exige un número no vacío', async () => {
    const m = mockFetch(respuesta('consultarCertificadoPorComprobante', ''));
    await makeSire(m).consultarCertificados({
      periodo: 202610,
      tipoComprobante: 45,
      numeroComprobante: '330100000001',
    });
    expect(m.calls).toHaveLength(1);
  });

  it('es una consulta: un 503 se reintenta', async () => {
    const m = mockFetch(xmlResponse('', 503), respuesta('consultarCertificadoPorComprobante', ''));
    expect(await makeSire(m, { retries: 1 }).consultarCertificados(PARAMS)).toEqual([]);
    expect(m.calls).toHaveLength(2);
  });
});
