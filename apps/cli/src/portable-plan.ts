import { createHash, type Hash } from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';
import { matchCaseReferences, validatePlanBundle } from '@stagehand/plan-schema';
import type { PlanFileLoadResult } from '@stagehand/plan-engine';
import { strFromU8, unzipSync } from 'fflate';

const maxArchiveBytes = 10 * 1024 * 1024;
const maxExpandedBytes = 32 * 1024 * 1024;
const maxEntries = 1000;

/*
Creates a safe archive validation failure.
---
Inputs: A descriptive message for the operator.
---
Output: A plan-loading result that prevents execution.
*/
function invalidArchive(message: string): PlanFileLoadResult {
  return { valid: false, issues: [{ path: '/archive', keyword: 'invalidArchive', message }] };
}

/*
Checks whether an archive entry is a portable relative file path.
---
Inputs: The entry name supplied by the ZIP reader.
---
Output: Whether the name is safe and unambiguous.
*/
function isSafePath(path: string): boolean {
  return path.length > 0 && !path.includes('\\') && !path.startsWith('/')
    && !/^[A-Za-z][A-Za-z0-9+.-]*:/.test(path)
    && path.split('/').every((segment) => segment !== '' && segment !== '.' && segment !== '..');
}

/*
Adds a labelled source record to the existing plan fingerprint format.
---
Inputs: The hash, record label, and original entry bytes.
---
Output: Updates the supplied hash.
*/
function addFingerprintRecord(hash: Hash, label: string, bytes: Uint8Array): void {
  for (const value of [Buffer.from(label, 'utf8'), bytes]) {
    const prefix = Buffer.alloc(8);
    prefix.writeBigUInt64BE(BigInt(value.byteLength));
    hash.update(prefix);
    hash.update(value);
  }
}

/*
Loads a portable editor ZIP without extracting its entries to disk.
---
Inputs: A path to the archive.
---
Output: A validated plan and ordered cases or a safe loading issue.
*/
export async function loadPortablePlan(path: string): Promise<PlanFileLoadResult> {
  let bytes: Buffer;
  try {
    const metadata = await stat(path);
    if (!metadata.isFile() || metadata.size > maxArchiveBytes) {
      return invalidArchive('The ZIP must be a file no larger than 10 MiB.');
    }
    bytes = await readFile(path);
    if (bytes.byteLength > maxArchiveBytes) {
      return invalidArchive('The ZIP must be no larger than 10 MiB.');
    }
  } catch {
    return invalidArchive('Could not read the ZIP archive.');
  }
  const paths = new Set<string>();
  let expandedSize = 0;
  let entries: Record<string, Uint8Array>;
  try {
    entries = unzipSync(bytes, { filter: (entry) => {
      if (!isSafePath(entry.name) || paths.has(entry.name) || paths.size >= maxEntries) {
        throw new Error('Invalid entry path or count.');
      }
      paths.add(entry.name);
      expandedSize += entry.originalSize;
      if (expandedSize > maxExpandedBytes) {
        throw new Error('Archive exceeds expanded size limit.');
      }
      return true;
    } });
  } catch {
    return invalidArchive('The ZIP is invalid, contains unsafe or duplicate paths, or exceeds the archive limits.');
  }
  const planBytes = entries['plan.json'];
  if (planBytes === undefined) {
    return invalidArchive('The ZIP must contain plan.json at its root.');
  }
  let plan: unknown;
  try {
    plan = JSON.parse(strFromU8(planBytes));
  } catch {
    return invalidArchive('Archive entry plan.json is not valid JSON.');
  }
  const casePaths = Object.keys(entries).filter((name) => name !== 'plan.json');
  const matches = matchCaseReferences(plan, casePaths);
  if (!matches.valid) {
    return { valid: false, issues: matches.issues };
  }
  const matchedPaths = new Set(matches.matches.map((match) => match.filePath));
  if (casePaths.some((name) => !matchedPaths.has(name))) {
    return invalidArchive('The ZIP contains an entry not referenced by plan.json.');
  }
  const cases: Extract<PlanFileLoadResult, { valid: true }>['cases'] = [];
  const hash = createHash('sha256');
  addFingerprintRecord(hash, 'plan', planBytes);
  for (const match of matches.matches) {
    const caseBytes = entries[match.filePath];
    if (caseBytes === undefined) {
      return invalidArchive('A referenced case is missing from the ZIP.');
    }
    let value: unknown;
    try {
      value = JSON.parse(strFromU8(caseBytes));
    } catch {
      return invalidArchive(`Archive entry "${match.filePath}" is not valid JSON.`);
    }
    cases.push({ caseIndex: match.caseIndex, reference: match.reference, normalizedPath: match.normalizedPath, value });
    addFingerprintRecord(hash, match.normalizedPath, caseBytes);
  }
  const validation = validatePlanBundle(plan, cases.map((item) => item.value));
  if (!validation.valid) {
    return { valid: false, issues: validation.issues };
  }
  return { valid: true, plan, cases, fingerprint: { algorithm: 'sha256-v1', digest: hash.digest('hex') } };
}
