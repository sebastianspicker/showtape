import { execFileSync } from 'node:child_process';
import { lstatSync, readFileSync, readlinkSync } from 'node:fs';

const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z'])
  .toString('utf8')
  .split('\0')
  .filter(Boolean);

const forbiddenPaths = [
  /(^|\/)\.DS_Store$/,
  /(^|\/)Thumbs\.db$/i,
  /(^|\/)\.env(?!\.example$)/,
  /\.(?:pem|key|p8|p12|pfx|cer|crt|der|mobileprovision|jks|keystore)$/i,
  /(^|\/)(?:credentials|secrets|private)(?:\/|$)/i,
  /(^|\/)(?:node_modules|coverage|test-results|blob-report)(?:\/|$)/,
  /(^|\/)(?:\.next|dist|build|out)(?:\/|$)/,
  /^(?:\.codacy\.yaml|\.mcp\.json)$/,
  /(^|\/)(?:\.agent|\.agents|\.ai|\.claude|\.codacy|\.codex|\.codegraph|\.cursor|\.impeccable|\.kilo|\.prompts|\.serena)(?:\/|$)/,
  /^(?:agent-prompts|ai-prompts|prompt|prompts)(?:\/|$)/i,
  /^\.github\/(?:copilot-instructions\.md|prompts(?:\/|$))/i,
  /(^|\/)(?:AGENTS|CLAUDE|CODEX|GEMINI)\.md$/i,
  /^(?:tests|reports)\//,
  /^report\.json$/,
  /^(?:agent-instructions|instructions-for-agent)\.[^/]+$/i,
  /^(?:agent-(?:context|memory|notes|output|report)|AI_(?:AUDIT|NOTES|REPORT|SUMMARY))[^/]*$/i,
  /^(?:scratchpad|worklog|devlog)[^/]*$/i,
  /^(?:[^/]+[-_]ledger)\.md$/i,
  /^RELEASE_STATUS\.md$/,
  /(^|\/)docs\/(?:audit|fixes|archive|local|private|internal|status)(?:\/|$)/,
  /(^|\/)(?:diagnostics|support-report)[^/]*\.json$/i,
];

const pathFindings = files.filter((file) => forbiddenPaths.some((pattern) => pattern.test(file)));
const contentFindings = [];
const privateKeyMarker = /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/;
const privateKeyHeader = ['-----BEGIN', 'PRIVATE KEY-----'].join(' ');
const documentedPrivateKeyPlaceholder = new RegExp(
  `^APPLE_PRIVATE_KEY="${privateKeyHeader}\\\\n\\.\\.\\.\\\\n-----END PRIVATE KEY-----"$`,
  'm'
);

/** A link is published as its target text, so that text is what gets checked. */
function publishedContent(file) {
  const status = lstatSync(file);
  if (status.isSymbolicLink()) return readlinkSync(file);
  return status.isFile() ? readFileSync(file, 'utf8') : '';
}

const absoluteHomePath = /(?:\/Users\/|\/home\/)[A-Za-z0-9._-]+\//;
const staleRepositorySlug = /sebastianspicker\/setlist-to-playlist/i;
const actionReference = /^\s*(?:-\s*)?uses:\s*([^\s#]+)(?:\s+#.*)?$/gm;
const immutableActionVersion = /^[0-9a-f]{40}$/i;

for (const file of files) {
  let content;
  try {
    content = publishedContent(file);
  } catch (error) {
    // A file deleted in the working tree has no content to publish; anything else is unchecked.
    if (error.code !== 'ENOENT') contentFindings.push(`${file}: could not be read (${error.code})`);
    continue;
  }

  const withoutPlaceholder =
    file === '.env.example' ? content.replace(documentedPrivateKeyPlaceholder, '') : content;
  if (privateKeyMarker.test(withoutPlaceholder)) {
    contentFindings.push(`${file}: private-key marker`);
  }
  if (absoluteHomePath.test(content)) contentFindings.push(`${file}: absolute home path`);
  if (staleRepositorySlug.test(content)) {
    contentFindings.push(`${file}: stale repository identity`);
  }

  if (/^\.(?:npmrc|yarnrc)$/.test(file) && /(?:_authToken|_password|username)\s*=/i.test(content)) {
    contentFindings.push(`${file}: package-manager credential directive`);
  }

  if (/^\.github\/workflows\/[^/]+\.ya?ml$/.test(file)) {
    for (const match of content.matchAll(actionReference)) {
      const reference = match[1];
      const separator = reference.lastIndexOf('@');
      if (separator <= 0) continue;

      const action = reference.slice(0, separator);
      const version = reference.slice(separator + 1);
      if (action.includes('/') && !immutableActionVersion.test(version)) {
        contentFindings.push(`${file}: mutable GitHub Action reference ${reference}`);
      }
    }
  }
}

const findings = [
  ...pathFindings.map((file) => `${file}: forbidden public path`),
  ...contentFindings,
];

if (findings.length > 0) {
  console.error('Public-boundary check failed:');
  for (const finding of findings) console.error(`- ${finding}`);
  process.exit(1);
}

console.log(`Public-boundary check passed for ${files.length} publishable files.`);
