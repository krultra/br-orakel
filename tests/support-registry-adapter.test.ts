import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { DatasetSupportRegistryAdapter, DemoAwareSupportRegistryAdapter, FallbackSupportRegistryAdapter, MockSupportRegistryAdapter, SupportRegistryError } from '../src/data/support-registry-adapter.js';
import type { SupportRegistryAdapter } from '../src/domain/adapters.js';

test('støtteregisteret leser syntetiske CSV-filer og mapper dato og beløp', async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'br-orakel-support-'));
  const writeCsv = (filename: string, content: string) => writeFile(path.join(directory, filename), Buffer.from(`\ufeff${content}`, 'utf16le'));
  try {
    await writeCsv('stoettetildeling_2020_2025.csv', 'Støttetiltaksnummer;Organisasjonsnummer støttemottaker;Navn støttemottaker;Navn støttegiver;Tildelingsdato;Tildelt beløp;Tildelt beløp valuta;Støtteinstrument;Formål;Primærrettslig grunnlag;Næring;Region;Status;Tilknyttet støtteordning\n1001;999999999;Test AS;Testgiver;2025-03-18;1.234,50;NOK;Tilskudd;Utvikling;Lov;Handel;Oslo;Aktiv;2001\n');
    await writeCsv('stoetteordning_2020_2025.csv', 'Støttetiltaksnummer;Norsk navn støtteordning;Nettadresse støtteordning\n2001;Testordning;https://example.test\n');
    const result = await new DatasetSupportRegistryAdapter({ rawPath: directory }).listForOrganization('999 999 999');
    assert.equal(result.awards.length, 1);
    assert.equal(result.awards[0]?.awardDate, '2025-03-18');
    assert.equal(result.awards[0]?.amount, 1234.5);
    assert.equal(result.awards[0]?.schemeName, 'Testordning');
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('støtteregisterets mockadapter holder støttedata adskilt fra rapporteringsplikter', async () => {
  const result = await new MockSupportRegistryAdapter().listForOrganization('938497257');
  assert.equal(result.sourceType, 'mock');
  assert.equal(result.awards.length, 2);
  assert.equal(result.awards[0]?.trustLevel, 'OFFICIAL');
  assert.equal(result.awards[0]?.organizationNumber, '938497257');
});

test('støtteregisteret faller tilbake til mockdata når lokal provider ikke er tilgjengelig', async () => {
  const unavailable: SupportRegistryAdapter = {
    listForOrganization: async () => { throw new SupportRegistryError('ikke tilgjengelig', 'data/raw'); },
  };
  const result = await new FallbackSupportRegistryAdapter(unavailable, new MockSupportRegistryAdapter()).listForOrganization('986954244');
  assert.equal(result.sourceType, 'mock');
  assert.equal(result.awards.length, 1);
});

test('demoorganisasjonen bruker støtte-mockdata også når datasettet er tilgjengelig', async () => {
  const primary: SupportRegistryAdapter = {
    listForOrganization: async (organizationNumber) => ({
      organizationNumber,
      awards: [],
      sourceUrl: 'https://example.test',
      sourceType: 'dataset',
      retrievedAt: new Date().toISOString(),
      coverageNote: 'test',
    }),
  };
  const adapter = new DemoAwareSupportRegistryAdapter(primary, new MockSupportRegistryAdapter());

  const demo = await adapter.listForOrganization('999 999 999');
  assert.equal(demo.sourceType, 'mock');
  assert.equal(demo.awards.length, 4);
  assert.equal(demo.awards.every((award) => award.organizationNumber === '999999999'), true);

  const real = await adapter.listForOrganization('938497257');
  assert.equal(real.sourceType, 'dataset');
  assert.equal(real.awards.length, 0);
});
