import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  MinimalWsClient,
  runSmokeWithClient,
} from '../../plugins/bluej/skills/browser-verify/scripts/cdp-smoke.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..', '..');
const CDP_SMOKE_PATH = path.join(
  REPO_ROOT,
  'plugins',
  'bluej',
  'skills',
  'browser-verify',
  'scripts',
  'cdp-smoke.mjs',
);
const BROWSER_SKILL_PATH = path.join(
  REPO_ROOT,
  'plugins',
  'bluej',
  'skills',
  'browser-verify',
  'SKILL.md',
);
const AGENTS_DIR = path.join(REPO_ROOT, 'plugins', 'bluej', 'agents');

// Tiny 1x1 transparent PNG encoded as base64 for mock Page.captureScreenshot responses.
const TINY_PNG_B64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

function encodeWsTextFrame(text) {
  const payload = Buffer.from(text, 'utf8');
  const len = payload.length;
  if (len < 126) {
    return Buffer.concat([Buffer.from([0x81, len]), payload]);
  }
  if (len < 65536) {
    const header = Buffer.alloc(4);
    header[0] = 0x81;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
    return Buffer.concat([header, payload]);
  }
  const header = Buffer.alloc(10);
  header[0] = 0x81;
  header[1] = 127;
  header.writeBigUInt64BE(BigInt(len), 2);
  return Buffer.concat([header, payload]);
}

function decodeWsFrames(buffer) {
  const messages = [];
  let offset = 0;

  while (offset + 2 <= buffer.length) {
    const b0 = buffer[offset];
    const b1 = buffer[offset + 1];
    const opcode = b0 & 0x0f;
    const masked = (b1 & 0x80) !== 0;
    let payloadLen = b1 & 0x7f;
    let cursor = offset + 2;

    if (payloadLen === 126) {
      if (cursor + 2 > buffer.length) break;
      payloadLen = buffer.readUInt16BE(cursor);
      cursor += 2;
    } else if (payloadLen === 127) {
      if (cursor + 8 > buffer.length) break;
      payloadLen = Number(buffer.readBigUInt64BE(cursor));
      cursor += 8;
    }

    let maskKey = null;
    if (masked) {
      if (cursor + 4 > buffer.length) break;
      maskKey = buffer.subarray(cursor, cursor + 4);
      cursor += 4;
    }

    if (cursor + payloadLen > buffer.length) break;
    const rawPayload = Buffer.from(buffer.subarray(cursor, cursor + payloadLen));
    if (maskKey) {
      for (let i = 0; i < rawPayload.length; i += 1) {
        rawPayload[i] ^= maskKey[i % 4];
      }
    }

    if (opcode === 0x01) {
      messages.push({ opcode, text: rawPayload.toString('utf8') });
    } else if (opcode === 0x08) {
      messages.push({ opcode, text: '' });
    }

    offset = cursor + payloadLen;
  }

  return { messages, remaining: buffer.subarray(offset) };
}

/**
 * In-memory RFC6455 transport exercising MinimalWsClient + CdpSession frame
 * encoding/masking/decoding with zero TCP sockets (100% sandbox-safe).
 */
function createInMemoryCdpClient(options = {}) {
  const {
    emitConsoleErrorOnNavigate = false,
    domText = 'READY WAVE 1',
    domAttr = 'player_turn',
    hasHorizontalOverflow = false,
  } = options;

  const receivedMethods = [];
  const fakeSocket = new EventEmitter();
  fakeSocket.destroyed = false;
  let recvBuf = Buffer.alloc(0);

  const sendToClient = (obj) => {
    if (!fakeSocket.destroyed) {
      const frame = encodeWsTextFrame(JSON.stringify(obj));
      // Deliberately split frame into 2 chunks to exercise reassembly.
      const mid = Math.max(1, Math.floor(frame.length / 2));
      queueMicrotask(() => {
        if (!fakeSocket.destroyed) fakeSocket.emit('data', frame.subarray(0, mid));
        if (!fakeSocket.destroyed) fakeSocket.emit('data', frame.subarray(mid));
      });
    }
  };

  fakeSocket.write = (chunk) => {
    recvBuf = Buffer.concat([recvBuf, Buffer.from(chunk)]);
    const { messages, remaining } = decodeWsFrames(recvBuf);
    recvBuf = remaining;

    for (const msg of messages) {
      if (msg.opcode === 0x08) {
        fakeSocket.end();
        continue;
      }
      const reqMsg = JSON.parse(msg.text);
      receivedMethods.push(reqMsg.method);

      if (reqMsg.method === 'Page.navigate') {
        sendToClient({ id: reqMsg.id, result: { frameId: 'frame-1' } });
        if (emitConsoleErrorOnNavigate) {
          sendToClient({
            method: 'Runtime.consoleAPICalled',
            params: {
              type: 'error',
              args: [{ value: 'Uncaught ReferenceError: mockBoom is not defined' }],
            },
          });
        }
        sendToClient({ method: 'Page.loadEventFired', params: { timestamp: 1 } });
        continue;
      }

      if (reqMsg.method === 'Page.captureScreenshot') {
        sendToClient({ id: reqMsg.id, result: { data: TINY_PNG_B64 } });
        continue;
      }

      if (reqMsg.method === 'Runtime.evaluate') {
        const expr = String(reqMsg.params?.expression ?? '');
        let value = { ok: true };
        if (expr.includes('__bluejAction = "click"') || expr.includes('getBoundingClientRect')) {
          value = { ok: true, x: 120, y: 80 };
        } else if (expr.includes('textContent')) {
          value = { found: true, text: domText };
        } else if (expr.includes('getAttribute')) {
          value = { found: true, value: domAttr };
        } else if (expr.includes('scrollWidth')) {
          value = {
            scrollWidth: hasHorizontalOverflow ? 480 : 390,
            clientWidth: 390,
            overflow: hasHorizontalOverflow,
          };
        }
        sendToClient({ id: reqMsg.id, result: { result: { type: 'object', value } } });
        continue;
      }

      sendToClient({ id: reqMsg.id, result: {} });
    }
    return true;
  };

  fakeSocket.end = () => {
    if (!fakeSocket.destroyed) {
      fakeSocket.destroyed = true;
      fakeSocket.emit('close');
    }
  };

  return {
    wsClient: new MinimalWsClient(fakeSocket),
    receivedMethods,
  };
}

function parseSimpleFrontmatter(raw) {
  const normalized = raw.replace(/\r\n/g, '\n');
  assert.ok(normalized.startsWith('---\n'), 'Expected YAML frontmatter');
  const end = normalized.indexOf('\n---\n', 4);
  assert.ok(end > 0, 'Expected closing frontmatter delimiter');
  const fm = {};
  for (const line of normalized.slice(4, end).split('\n')) {
    const match = /^([A-Za-z0-9_-]+)\s*:\s*(.*)$/.exec(line.trim());
    if (match) {
      fm[match[1]] = match[2].trim();
    }
  }
  return fm;
}

test('Slice 1: specialist subagent team enforces 3-tier least-privilege tool boundaries', () => {
  const reviewerPath = path.join(AGENTS_DIR, 'bluej-diff-reviewer.md');
  const playtesterPath = path.join(AGENTS_DIR, 'bluej-playtester.md');
  const auditorPath = path.join(AGENTS_DIR, 'bluej-readonly-auditor.md');
  const implementerPath = path.join(AGENTS_DIR, 'bluej-scoped-implementer.md');

  assert.equal(fs.existsSync(reviewerPath), true, 'Missing bluej-diff-reviewer.md');
  assert.equal(fs.existsSync(playtesterPath), true, 'Missing bluej-playtester.md');
  assert.equal(fs.existsSync(auditorPath), true, 'Missing bluej-readonly-auditor.md');
  assert.equal(fs.existsSync(implementerPath), true, 'Missing bluej-scoped-implementer.md');

  const reviewer = parseSimpleFrontmatter(fs.readFileSync(reviewerPath, 'utf8'));
  assert.equal(reviewer.name, 'bluej-diff-reviewer');
  assert.equal(reviewer.subagent, 'true');
  assert.equal(reviewer.mainAgent, 'false');
  assert.equal(reviewer.tools, '[read_file]');

  const playtester = parseSimpleFrontmatter(fs.readFileSync(playtesterPath, 'utf8'));
  assert.equal(playtester.name, 'bluej-playtester');
  assert.equal(playtester.subagent, 'true');
  assert.equal(playtester.mainAgent, 'false');
  assert.equal(playtester.tools, '[read_file, run_command]');
  assert.ok(!playtester.tools.includes('write_file'), 'playtester must not grant write_file');
  assert.ok(!playtester.tools.includes('edit_file'), 'playtester must not grant edit_file');

  const auditorBody = fs.readFileSync(auditorPath, 'utf8');
  assert.match(auditorBody, /accessibility|a11y/i, 'auditor should cover accessibility auditing');
});

test('Slice 1: browser-verify SKILL.md documents dual-channel Fail-Closed flow within budget', () => {
  const raw = fs.readFileSync(BROWSER_SKILL_PATH, 'utf8');
  assert.ok(Buffer.byteLength(raw, 'utf8') <= 10 * 1024, 'SKILL.md must stay <= 10 KB');
  assert.match(raw, /Channel A/i);
  assert.match(raw, /Channel B/i);
  assert.match(raw, /cdp-smoke\.mjs/);
  assert.match(raw, /Chrome DevTools MCP/i);
  assert.match(raw, /fail-closed/i);
});

test('Slice 1: cdp-smoke happy path runs full RFC6455 steps and writes PNG screenshot', async () => {
  assert.equal(fs.existsSync(CDP_SMOKE_PATH), true, 'Missing cdp-smoke.mjs');
  const { wsClient, receivedMethods } = createInMemoryCdpClient({
    domText: 'READY WAVE 1',
    domAttr: 'player_turn',
  });
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bluej-cdp-pass-'));

  try {
    const report = await runSmokeWithClient({
      wsClient,
      url: 'http://127.0.0.1:5173/?seed=42',
      viewport: { width: 1280, height: 800 },
      outDir: tmpDir,
      steps: [
        { action: 'viewport', width: 390, height: 844 },
        { action: 'click', selector: '[data-cell="2-2"]' },
        { action: 'assertText', selector: '[data-testid="hud-phase"]', includes: 'WAVE 1' },
        { action: 'assertAttr', selector: '[data-testid="hud-phase"]', attr: 'data-phase', equals: 'player_turn' },
        { action: 'assertNoHorizontalOverflow' },
        { action: 'screenshot', name: 'mobile-check.png' },
      ],
    });

    assert.equal(report.ok, true, `Unexpected failure: ${report.error}`);
    assert.equal(report.kind, 'BROWSER_VERIFY_EVIDENCE');
    assert.equal(report.channel, 'cdp-smoke');
    assert.equal(report.stepsPassed, 6);
    assert.equal(report.consoleErrors.length, 0);
    assert.equal(report.pageErrors.length, 0);
    assert.equal(report.networkErrors.length, 0);
    assert.equal(report.screenshots.length, 1);

    const shotFile = path.join(tmpDir, 'mobile-check.png');
    assert.equal(fs.existsSync(shotFile), true, 'Screenshot file must be written');
    assert.ok(fs.statSync(shotFile).size > 20, 'PNG screenshot must be non-empty');
    assert.ok(receivedMethods.includes('Page.navigate'));
    assert.ok(receivedMethods.includes('Emulation.setDeviceMetricsOverride'));
    assert.ok(receivedMethods.includes('Input.dispatchMouseEvent'));
    assert.ok(receivedMethods.includes('Page.captureScreenshot'));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Slice 1: cdp-smoke fails with ok=false when page emits console.error', async () => {
  const { wsClient } = createInMemoryCdpClient({ emitConsoleErrorOnNavigate: true });
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bluej-cdp-err-'));

  try {
    const report = await runSmokeWithClient({
      wsClient,
      url: 'http://127.0.0.1:5173/?seed=42',
      viewport: { width: 1280, height: 800 },
      outDir: tmpDir,
      steps: [{ action: 'wait', ms: 5 }],
    });

    assert.equal(report.ok, false);
    assert.ok(report.consoleErrors.length >= 1);
    assert.match(report.consoleErrors[0], /mockBoom/);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Slice 1: cdp-smoke fails on horizontal overflow, assertion mismatch, and path traversal screenshot names', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bluej-cdp-edge-'));

  try {
    const overflowRun = await runSmokeWithClient({
      wsClient: createInMemoryCdpClient({ hasHorizontalOverflow: true }).wsClient,
      url: 'http://127.0.0.1:5173/?seed=42',
      viewport: { width: 390, height: 844 },
      outDir: tmpDir,
      steps: [{ action: 'assertNoHorizontalOverflow' }],
    });
    assert.equal(overflowRun.ok, false);
    assert.match(overflowRun.error, /overflow|scrollWidth/i);

    const textMismatchRun = await runSmokeWithClient({
      wsClient: createInMemoryCdpClient({ domText: 'WRONG TEXT' }).wsClient,
      url: 'http://127.0.0.1:5173/?seed=42',
      viewport: { width: 1280, height: 800 },
      outDir: tmpDir,
      steps: [{ action: 'assertText', selector: '#hud', includes: 'WAVE 1' }],
    });
    assert.equal(textMismatchRun.ok, false);
    assert.match(textMismatchRun.error, /assertText failed/i);

    const traversalRun = await runSmokeWithClient({
      wsClient: createInMemoryCdpClient().wsClient,
      url: 'http://127.0.0.1:5173/?seed=42',
      viewport: { width: 1280, height: 800 },
      outDir: tmpDir,
      steps: [{ action: 'screenshot', name: '../escape.png' }],
    });
    assert.equal(traversalRun.ok, false);
    assert.match(traversalRun.error, /escape|basename|invalid/i);

    const noopContainsRun = await runSmokeWithClient({
      wsClient: createInMemoryCdpClient({ domText: 'WRONG TEXT' }).wsClient,
      url: 'http://127.0.0.1:5173/?seed=42',
      viewport: { width: 1280, height: 800 },
      outDir: tmpDir,
      steps: [{ action: 'assertText', selector: '#hud', contains: 'WAVE 1' }],
    });
    assert.equal(noopContainsRun.ok, false, 'assertText with unsupported "contains" key must fail closed');
    assert.match(noopContainsRun.error, /equals|includes|unsupported/i);

    const noopAttrRun = await runSmokeWithClient({
      wsClient: createInMemoryCdpClient({ domAttr: 'zh' }).wsClient,
      url: 'http://127.0.0.1:5173/?seed=42',
      viewport: { width: 1280, height: 800 },
      outDir: tmpDir,
      steps: [{ action: 'assertAttr', selector: '.game-shell', attr: 'data-locale' }],
    });
    assert.equal(noopAttrRun.ok, false, 'assertAttr without "equals" must fail closed');
    assert.match(noopAttrRun.error, /equals/i);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Slice 1: cdp-smoke.mjs CLI fails closed on missing binary (exit 1) and invalid args (exit 2)', () => {
  const procArgs = spawnSync(process.execPath, [CDP_SMOKE_PATH], { encoding: 'utf8' });
  assert.equal(procArgs.status, 2, 'Missing --url should exit 2');

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bluej-cdp-nobin-'));
  try {
    const stepsPath = path.join(tmpDir, 'steps.json');
    fs.writeFileSync(stepsPath, JSON.stringify([]), 'utf8');
    const procNoBin = spawnSync(
      process.execPath,
      [
        CDP_SMOKE_PATH,
        '--url',
        'http://127.0.0.1:5173/',
        '--steps',
        stepsPath,
        '--out-dir',
        tmpDir,
        '--chrome',
        'nonexistent-chrome-bin-bluej',
      ],
      { encoding: 'utf8' },
    );
    assert.equal(procNoBin.status, 1, 'Missing Chrome binary must fail-closed with exit 1');
    const report = JSON.parse(procNoBin.stdout);
    assert.equal(report.ok, false);
    assert.match(report.error, /chrome|browser|launch/i);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
