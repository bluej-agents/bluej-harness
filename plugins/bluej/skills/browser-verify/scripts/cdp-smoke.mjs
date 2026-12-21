#!/usr/bin/env node
/**
 * BlueJ Cross-Platform Zero-Dependency CDP Smoke Runner (Node.js v20+ ESM)
 *
 * Channel B2 fallback for browser-verify when Antigravity's built-in browser
 * subagent and Chrome DevTools MCP are unavailable or host-blocked.
 *
 * Features:
 *   - Zero external npm dependencies (built-in RFC6455 client over node:net)
 *   - Auto-discovers Chrome/Chromium/Edge on macOS, Windows, and Linux
 *   - Supports --cdp-ws <ws-url> for deterministic mock testing or pre-launched Chrome
 *   - Fail-closed: exits 1 on console.error, uncaught exception, failed network
 *     request, assertion failure, horizontal overflow, or missing browser binary
 *
 * Usage:
 *   node plugins/bluej/skills/browser-verify/scripts/cdp-smoke.mjs \
 *     --url <http-url> --steps <steps.json> --out-dir <dir> \
 *     [--viewport 1280x800] [--chrome <binary>] [--cdp-ws <ws-url>] [--timeout-ms 20000]
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export function parseArgs(argv) {
  const opts = {
    url: '',
    stepsPath: '',
    outDir: '',
    viewport: { width: 1280, height: 800 },
    chromeBin: '',
    cdpWs: '',
    timeoutMs: 20000,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const next = argv[i + 1];
    if (arg === '--url') {
      if (!next) throw new Error('--url requires a value');
      opts.url = next;
      i += 1;
    } else if (arg === '--steps') {
      if (!next) throw new Error('--steps requires a JSON file path');
      opts.stepsPath = next;
      i += 1;
    } else if (arg === '--out-dir') {
      if (!next) throw new Error('--out-dir requires a directory path');
      opts.outDir = next;
      i += 1;
    } else if (arg === '--viewport') {
      if (!next || !/^\d+x\d+$/.test(next)) {
        throw new Error('--viewport must match <width>x<height>, e.g. 1280x800');
      }
      const [w, h] = next.split('x').map(Number);
      opts.viewport = { width: w, height: h };
      i += 1;
    } else if (arg === '--chrome') {
      if (!next) throw new Error('--chrome requires a binary path');
      opts.chromeBin = next;
      i += 1;
    } else if (arg === '--cdp-ws') {
      if (!next) throw new Error('--cdp-ws requires a ws:// URL');
      opts.cdpWs = next;
      i += 1;
    } else if (arg === '--timeout-ms') {
      const parsed = Number(next);
      if (!Number.isFinite(parsed) || parsed <= 0) {
        throw new Error('--timeout-ms requires a positive number');
      }
      opts.timeoutMs = parsed;
      i += 1;
    } else if (arg === '--help' || arg === '-h') {
      console.log(
        'Usage: node cdp-smoke.mjs --url <url> --steps <steps.json> --out-dir <dir> [--viewport 1280x800] [--chrome <bin>] [--cdp-ws <ws-url>]',
      );
      process.exit(0);
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }

  if (!opts.url) {
    throw new Error('Missing required --url argument');
  }
  if (!opts.stepsPath) {
    throw new Error('Missing required --steps argument');
  }
  if (!opts.outDir) {
    throw new Error('Missing required --out-dir argument');
  }

  return opts;
}

export function discoverBrowserBinary(explicitBin) {
  if (explicitBin) {
    if (fs.existsSync(explicitBin)) return explicitBin;
    return null;
  }

  const candidates = [];
  if (process.platform === 'darwin') {
    candidates.push(
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/Applications/Chromium.app/Contents/MacOS/Chromium',
      '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    );
  } else if (process.platform === 'win32') {
    const roots = [
      process.env.PROGRAMFILES,
      process.env['PROGRAMFILES(X86)'],
      process.env.LOCALAPPDATA,
    ].filter(Boolean);
    for (const root of roots) {
      candidates.push(
        path.join(root, 'Google', 'Chrome', 'Application', 'chrome.exe'),
        path.join(root, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
        path.join(root, 'Chromium', 'Application', 'chrome.exe'),
      );
    }
  } else {
    candidates.push(
      '/usr/bin/google-chrome',
      '/usr/bin/google-chrome-stable',
      '/usr/bin/chromium',
      '/usr/bin/chromium-browser',
      '/usr/bin/microsoft-edge',
    );
  }

  for (const bin of candidates) {
    if (fs.existsSync(bin)) return bin;
  }
  return null;
}

export function encodeClientFrame(opcode, payloadBuffer) {
  const len = payloadBuffer.length;
  const maskKey = crypto.randomBytes(4);
  let header;

  if (len < 126) {
    header = Buffer.alloc(2);
    header[0] = 0x80 | opcode;
    header[1] = 0x80 | len;
  } else if (len < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x80 | opcode;
    header[1] = 0x80 | 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x80 | opcode;
    header[1] = 0x80 | 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }

  const masked = Buffer.alloc(len);
  for (let i = 0; i < len; i += 1) {
    masked[i] = payloadBuffer[i] ^ maskKey[i % 4];
  }

  return Buffer.concat([header, maskKey, masked]);
}

export class MinimalWsClient {
  constructor(socket, initialBuffer) {
    this.socket = socket;
    this.buffer = initialBuffer ?? Buffer.alloc(0);
    this.fragments = [];
    this.messageHandlers = [];
    this.closeHandlers = [];

    this.socket.on('data', (chunk) => {
      this.buffer = Buffer.concat([this.buffer, chunk]);
      this.drainFrames();
    });
    this.socket.on('close', () => {
      for (const fn of this.closeHandlers) fn();
    });
    this.socket.on('error', () => {
      for (const fn of this.closeHandlers) fn();
    });
  }

  static connect(wsUrl, timeoutMs) {
    const parsed = new URL(wsUrl);
    if (parsed.protocol !== 'ws:') {
      return Promise.reject(new Error(`Unsupported WebSocket protocol: ${parsed.protocol}`));
    }
    const host = parsed.hostname;
    const port = Number(parsed.port || 80);
    const reqPath = `${parsed.pathname}${parsed.search}`;
    const wsKey = crypto.randomBytes(16).toString('base64');

    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        socket.destroy();
        reject(new Error(`Timed out connecting to CDP WebSocket ${wsUrl}`));
      }, timeoutMs);

      const socket = net.createConnection({ host, port });
      let headerBuf = Buffer.alloc(0);
      let upgraded = false;

      socket.on('error', (err) => {
        clearTimeout(timer);
        if (!upgraded) reject(err);
      });

      socket.on('connect', () => {
        const req = [
          `GET ${reqPath} HTTP/1.1`,
          `Host: ${host}:${port}`,
          'Upgrade: websocket',
          'Connection: Upgrade',
          `Sec-WebSocket-Key: ${wsKey}`,
          'Sec-WebSocket-Version: 13',
          '',
          '',
        ].join('\r\n');
        socket.write(req);
      });

      const onData = (chunk) => {
        headerBuf = Buffer.concat([headerBuf, chunk]);
        const idx = headerBuf.indexOf('\r\n\r\n');
        if (idx === -1) return;

        const head = headerBuf.subarray(0, idx).toString('utf8');
        const rest = headerBuf.subarray(idx + 4);
        socket.off('data', onData);
        clearTimeout(timer);

        if (!head.startsWith('HTTP/1.1 101')) {
          socket.destroy();
          reject(new Error(`CDP WebSocket upgrade failed: ${head.split('\r\n')[0]}`));
          return;
        }
        upgraded = true;
        const client = new MinimalWsClient(socket, rest);
        client.drainFrames();
        resolve(client);
      };

      socket.on('data', onData);
    });
  }

  onMessage(fn) {
    this.messageHandlers.push(fn);
  }

  onClose(fn) {
    this.closeHandlers.push(fn);
  }

  sendText(text) {
    if (!this.socket.destroyed) {
      this.socket.write(encodeClientFrame(0x01, Buffer.from(text, 'utf8')));
    }
  }

  close() {
    if (!this.socket.destroyed) {
      this.socket.write(encodeClientFrame(0x08, Buffer.alloc(0)));
      this.socket.end();
    }
  }

  drainFrames() {
    while (this.buffer.length >= 2) {
      const b0 = this.buffer[0];
      const b1 = this.buffer[1];
      const fin = (b0 & 0x80) !== 0;
      const opcode = b0 & 0x0f;
      const masked = (b1 & 0x80) !== 0;
      let payloadLen = b1 & 0x7f;
      let cursor = 2;

      if (payloadLen === 126) {
        if (this.buffer.length < cursor + 2) return;
        payloadLen = this.buffer.readUInt16BE(cursor);
        cursor += 2;
      } else if (payloadLen === 127) {
        if (this.buffer.length < cursor + 8) return;
        payloadLen = Number(this.buffer.readBigUInt64BE(cursor));
        cursor += 8;
      }

      let maskKey = null;
      if (masked) {
        if (this.buffer.length < cursor + 4) return;
        maskKey = this.buffer.subarray(cursor, cursor + 4);
        cursor += 4;
      }

      if (this.buffer.length < cursor + payloadLen) return;
      const payload = Buffer.from(this.buffer.subarray(cursor, cursor + payloadLen));
      if (maskKey) {
        for (let i = 0; i < payload.length; i += 1) {
          payload[i] ^= maskKey[i % 4];
        }
      }
      this.buffer = this.buffer.subarray(cursor + payloadLen);

      if (opcode === 0x08) {
        this.socket.end();
        return;
      }
      if (opcode === 0x09) {
        // Reply to server Ping with masked Pong.
        this.socket.write(encodeClientFrame(0x0a, payload));
        continue;
      }
      if (opcode === 0x0a) {
        continue;
      }

      if (opcode === 0x01 || opcode === 0x00) {
        this.fragments.push(payload);
        if (fin) {
          const text = Buffer.concat(this.fragments).toString('utf8');
          this.fragments = [];
          for (const fn of this.messageHandlers) fn(text);
        }
      }
    }
  }
}

export class CdpSession {
  constructor(wsClient, timeoutMs) {
    this.ws = wsClient;
    this.timeoutMs = timeoutMs;
    this.nextId = 1;
    this.pending = new Map();
    this.eventListeners = new Map();

    this.ws.onMessage((raw) => {
      let msg;
      try {
        msg = JSON.parse(raw);
      } catch {
        return;
      }
      if (typeof msg.id === 'number') {
        const entry = this.pending.get(msg.id);
        if (entry) {
          this.pending.delete(msg.id);
          clearTimeout(entry.timer);
          if (msg.error) {
            entry.reject(new Error(`CDP error (${msg.error.code}): ${msg.error.message}`));
          } else {
            entry.resolve(msg.result ?? {});
          }
        }
      } else if (typeof msg.method === 'string') {
        const listeners = this.eventListeners.get(msg.method);
        if (listeners) {
          for (const fn of [...listeners]) fn(msg.params ?? {});
        }
      }
    });

    this.ws.onClose(() => {
      for (const [, entry] of this.pending) {
        clearTimeout(entry.timer);
        entry.reject(new Error('CDP WebSocket closed unexpectedly'));
      }
      this.pending.clear();
    });
  }

  on(method, fn) {
    if (!this.eventListeners.has(method)) {
      this.eventListeners.set(method, new Set());
    }
    this.eventListeners.get(method).add(fn);
  }

  once(method, timeoutMs = this.timeoutMs) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.eventListeners.get(method)?.delete(handler);
        reject(new Error(`Timed out waiting for CDP event ${method}`));
      }, timeoutMs);
      const handler = (params) => {
        clearTimeout(timer);
        this.eventListeners.get(method)?.delete(handler);
        resolve(params);
      };
      this.on(method, handler);
    });
  }

  send(method, params = {}) {
    const id = this.nextId;
    this.nextId += 1;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`CDP command timed out: ${method}`));
      }, this.timeoutMs);
      this.pending.set(id, { resolve, reject, timer });
      this.ws.sendText(JSON.stringify({ id, method, params }));
    });
  }

  close() {
    this.ws.close();
  }
}

function httpGetJson(url, timeoutMs) {
  return new Promise((resolve, reject) => {
    const req = http.get(url, (res) => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => {
        body += chunk;
      });
      res.on('end', () => {
        try {
          resolve(JSON.parse(body));
        } catch (err) {
          reject(err);
        }
      });
    });
    req.setTimeout(timeoutMs, () => {
      req.destroy(new Error(`HTTP GET timed out: ${url}`));
    });
    req.on('error', reject);
  });
}

async function launchChromeAndGetPageWs(chromeBin, timeoutMs) {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bluej-cdp-profile-'));
  const args = [
    '--headless=new',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    '--remote-debugging-port=0',
    `--user-data-dir=${userDataDir}`,
    'about:blank',
  ];

  const child = spawn(chromeBin, args, { stdio: ['ignore', 'ignore', 'pipe'] });
  const cleanup = () => {
    try {
      child.kill('SIGTERM');
    } catch {
      // ignore
    }
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true });
    } catch {
      // ignore
    }
  };

  let stderrText = '';
  try {
    const port = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error(`Timed out waiting for Chrome DevTools port. stderr: ${stderrText}`));
      }, timeoutMs);

      child.on('error', (err) => {
        clearTimeout(timer);
        reject(new Error(`Failed to launch Chrome binary: ${err.message}`));
      });
      child.on('exit', (code) => {
        clearTimeout(timer);
        reject(new Error(`Chrome exited prematurely with code ${code}. stderr: ${stderrText}`));
      });
      child.stderr.on('data', (chunk) => {
        stderrText += chunk.toString('utf8');
        const match = /DevTools listening on ws:\/\/(?:\[[^\]]+\]|[^:]+):(\d+)\//.exec(stderrText);
        if (match) {
          clearTimeout(timer);
          resolve(Number(match[1]));
        }
      });
    });

    let pageWs = '';
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      try {
        const targets = await httpGetJson(`http://127.0.0.1:${port}/json/list`, 2000);
        const page = Array.isArray(targets)
          ? targets.find((t) => t.type === 'page' && t.webSocketDebuggerUrl)
          : null;
        if (page) {
          pageWs = page.webSocketDebuggerUrl;
          break;
        }
      } catch {
        // Retry until DevTools JSON endpoint responds
      }
      await new Promise((r) => setTimeout(r, 100));
    }

    if (!pageWs) {
      throw new Error('Launched Chrome but could not locate a page WebSocket target');
    }

    return { wsUrl: pageWs, cleanup };
  } catch (err) {
    cleanup();
    throw err;
  }
}

export function validateScreenshotFileName(name, outDir) {
  if (typeof name !== 'string' || !name.trim()) {
    throw new Error('Screenshot step requires a non-empty basename "name"');
  }
  if (
    name.includes('/') ||
    name.includes('\\') ||
    name.includes('..') ||
    path.basename(name) !== name
  ) {
    throw new Error(`Invalid screenshot filename "${name}": basename only (no path escape)`);
  }
  const target = path.resolve(outDir, name);
  const rel = path.relative(path.resolve(outDir), target);
  if (rel.startsWith('..') || path.isAbsolute(rel)) {
    throw new Error(`Invalid screenshot target "${name}": escapes --out-dir`);
  }
  return target;
}

async function runStep(cdp, step, outDir, screenshots) {
  const action = step?.action;
  if (action === 'wait') {
    const ms = Number(step.ms ?? 100);
    await new Promise((r) => setTimeout(r, ms));
    return { action, ms, ok: true };
  }

  if (action === 'viewport') {
    const width = Number(step.width);
    const height = Number(step.height);
    const deviceScaleFactor = Number(step.deviceScaleFactor ?? 2);
    const mobile = Boolean(step.mobile ?? width <= 500);
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor,
      mobile,
    });
    return { action, width, height, mobile, ok: true };
  }

  if (action === 'click') {
    const selector = String(step.selector ?? '');
    const res = await cdp.send('Runtime.evaluate', {
      expression: `(() => {
        const __bluejAction = "click";
        const el = document.querySelector(${JSON.stringify(selector)});
        if (!el) return { ok: false, reason: "Element not found: " + ${JSON.stringify(selector)} };
        el.scrollIntoView({ block: "center", inline: "center" });
        const rect = el.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return { ok: false, reason: "Element has zero bounding box" };
        return { ok: true, x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
      })()`,
      returnByValue: true,
    });
    const val = res?.result?.value;
    if (!val || !val.ok) {
      throw new Error(`click failed for "${selector}": ${val?.reason ?? 'unknown error'}`);
    }
    await cdp.send('Input.dispatchMouseEvent', {
      type: 'mouseMoved',
      x: val.x,
      y: val.y,
      button: 'left',
      clickCount: 0,
    });
    await cdp.send('Input.dispatchMouseEvent', {
      type: 'mousePressed',
      x: val.x,
      y: val.y,
      button: 'left',
      clickCount: 1,
    });
    await cdp.send('Input.dispatchMouseEvent', {
      type: 'mouseReleased',
      x: val.x,
      y: val.y,
      button: 'left',
      clickCount: 1,
    });
    return { action, selector, ok: true };
  }

  if (action === 'assertText') {
    const allowedKeys = new Set(['action', 'selector', 'equals', 'includes']);
    const unknownKeys = Object.keys(step).filter((k) => !allowedKeys.has(k));
    if (unknownKeys.length > 0) {
      throw new Error(
        `assertText failed: unsupported key(s) ${unknownKeys.join(', ')} (use "equals" or "includes")`,
      );
    }
    if (step.equals === undefined && step.includes === undefined) {
      throw new Error('assertText failed: step must specify "equals" or "includes"');
    }
    const selector = String(step.selector ?? '');
    const res = await cdp.send('Runtime.evaluate', {
      expression: `(() => {
        const el = document.querySelector(${JSON.stringify(selector)});
        if (!el) return { found: false, text: "" };
        return { found: true, text: (el.textContent || "").trim() };
      })()`,
      returnByValue: true,
    });
    const val = res?.result?.value;
    if (!val?.found) {
      throw new Error(`assertText failed: element not found "${selector}"`);
    }
    const text = String(val.text ?? '');
    if (step.equals !== undefined && text !== String(step.equals)) {
      throw new Error(`assertText failed for "${selector}": expected "${step.equals}", got "${text}"`);
    }
    if (step.includes !== undefined && !text.includes(String(step.includes))) {
      throw new Error(`assertText failed for "${selector}": expected text to include "${step.includes}", got "${text}"`);
    }
    return { action, selector, text, ok: true };
  }

  if (action === 'assertAttr') {
    const allowedKeys = new Set(['action', 'selector', 'attr', 'equals']);
    const unknownKeys = Object.keys(step).filter((k) => !allowedKeys.has(k));
    if (unknownKeys.length > 0) {
      throw new Error(
        `assertAttr failed: unsupported key(s) ${unknownKeys.join(', ')} (use "selector", "attr", and "equals")`,
      );
    }
    if (step.equals === undefined) {
      throw new Error('assertAttr failed: step must specify "equals"');
    }
    const selector = String(step.selector ?? '');
    const attr = String(step.attr ?? '');
    const res = await cdp.send('Runtime.evaluate', {
      expression: `(() => {
        const el = document.querySelector(${JSON.stringify(selector)});
        if (!el) return { found: false, value: null };
        return { found: true, value: el.getAttribute(${JSON.stringify(attr)}) };
      })()`,
      returnByValue: true,
    });
    const val = res?.result?.value;
    if (!val?.found) {
      throw new Error(`assertAttr failed: element not found "${selector}"`);
    }
    if (val.value !== step.equals) {
      throw new Error(`assertAttr failed for "${selector}"[${attr}]: expected "${step.equals}", got "${val.value}"`);
    }
    return { action, selector, attr, value: val.value, ok: true };
  }

  if (action === 'assertNoHorizontalOverflow') {
    const res = await cdp.send('Runtime.evaluate', {
      expression: `(() => {
        const doc = document.documentElement;
        const scrollWidth = doc.scrollWidth;
        const clientWidth = doc.clientWidth;
        return { scrollWidth, clientWidth, overflow: scrollWidth > clientWidth + 1 };
      })()`,
      returnByValue: true,
    });
    const val = res?.result?.value;
    if (!val || val.overflow) {
      throw new Error(
        `assertNoHorizontalOverflow failed: scrollWidth=${val?.scrollWidth} > clientWidth=${val?.clientWidth}`,
      );
    }
    return { action, scrollWidth: val.scrollWidth, clientWidth: val.clientWidth, ok: true };
  }

  if (action === 'eval') {
    const expression = String(step.expression ?? '');
    const res = await cdp.send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    if (res?.exceptionDetails) {
      throw new Error(`eval threw exception: ${res.exceptionDetails.text}`);
    }
    return { action, value: res?.result?.value, ok: true };
  }

  if (action === 'screenshot') {
    const outPath = validateScreenshotFileName(step.name, outDir);
    const res = await cdp.send('Page.captureScreenshot', {
      format: 'png',
      fromSurface: true,
    });
    if (!res?.data) {
      throw new Error(`screenshot failed for "${step.name}": empty PNG data`);
    }
    fs.writeFileSync(outPath, Buffer.from(res.data, 'base64'));
    screenshots.push(outPath);
    return { action, file: outPath, ok: true };
  }

  throw new Error(`Unsupported step action: "${String(action)}"`);
}

export async function runSmokeWithClient({
  wsClient,
  url,
  viewport,
  steps,
  outDir,
  timeoutMs = 20000,
}) {
  fs.mkdirSync(outDir, { recursive: true });

  const evidence = {
    kind: 'BROWSER_VERIFY_EVIDENCE',
    channel: 'cdp-smoke',
    url,
    viewport: `${viewport.width}x${viewport.height}`,
    ok: false,
    stepsPassed: 0,
    stepResults: [],
    consoleErrors: [],
    pageErrors: [],
    networkErrors: [],
    screenshots: [],
    error: null,
  };

  const cdp = new CdpSession(wsClient, timeoutMs);
  try {
    cdp.on('Runtime.consoleAPICalled', (params) => {
      if (params.type === 'error') {
        const text = (params.args ?? [])
          .map((a) => a.value ?? a.description ?? '')
          .join(' ')
          .trim();
        evidence.consoleErrors.push(text || 'console.error');
      }
    });

    cdp.on('Runtime.exceptionThrown', (params) => {
      const desc =
        params.exceptionDetails?.exception?.description ??
        params.exceptionDetails?.text ??
        'Uncaught page exception';
      evidence.pageErrors.push(desc);
    });

    cdp.on('Log.entryAdded', (params) => {
      if (params.entry?.level === 'error') {
        evidence.consoleErrors.push(params.entry.text ?? 'Browser log error');
      }
    });

    cdp.on('Network.loadingFailed', (params) => {
      if (!params.canceled) {
        evidence.networkErrors.push(params.errorText ?? 'Network request failed');
      }
    });

    cdp.on('Network.responseReceived', (params) => {
      const status = Number(params.response?.status ?? 0);
      if (status >= 400) {
        evidence.networkErrors.push(`HTTP ${status} ${params.response?.url ?? ''}`.trim());
      }
    });

    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Log.enable');
    await cdp.send('Network.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: viewport.width,
      height: viewport.height,
      deviceScaleFactor: 2,
      mobile: viewport.width <= 500,
    });

    const loadPromise = cdp.once('Page.loadEventFired', timeoutMs);
    loadPromise.catch(() => {});
    const navRes = await cdp.send('Page.navigate', { url });
    if (navRes?.errorText) {
      throw new Error(`Navigation failed: ${navRes.errorText}`);
    }
    await loadPromise;

    for (const step of steps) {
      const result = await runStep(cdp, step, outDir, evidence.screenshots);
      evidence.stepResults.push(result);
      evidence.stepsPassed += 1;
    }

    const totalRuntimeErrors =
      evidence.consoleErrors.length +
      evidence.pageErrors.length +
      evidence.networkErrors.length;

    if (totalRuntimeErrors > 0) {
      evidence.ok = false;
      evidence.error = `Runtime errors detected (console=${evidence.consoleErrors.length}, page=${evidence.pageErrors.length}, network=${evidence.networkErrors.length})`;
    } else {
      evidence.ok = true;
    }
  } catch (err) {
    evidence.ok = false;
    evidence.error = err instanceof Error ? err.message : String(err);
  } finally {
    cdp.close();
  }

  return evidence;
}

async function main() {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (err) {
    console.error(`Usage error: ${err.message}`);
    process.exit(2);
  }

  let steps;
  try {
    steps = JSON.parse(fs.readFileSync(opts.stepsPath, 'utf8'));
    if (!Array.isArray(steps)) {
      throw new Error('Steps file must be a JSON array');
    }
  } catch (err) {
    console.error(`Invalid --steps JSON: ${err.message}`);
    process.exit(2);
  }

  let chromeHandle = null;
  let evidence;

  try {
    let wsUrl = opts.cdpWs;
    if (!wsUrl) {
      const bin = discoverBrowserBinary(opts.chromeBin);
      if (!bin) {
        throw new Error(
          opts.chromeBin
            ? `Specified Chrome binary not found: ${opts.chromeBin}`
            : 'No Chrome/Chromium/Edge binary found; pass --chrome <binary> or --cdp-ws <ws-url>',
        );
      }
      chromeHandle = await launchChromeAndGetPageWs(bin, opts.timeoutMs);
      wsUrl = chromeHandle.wsUrl;
    }

    const wsClient = await MinimalWsClient.connect(wsUrl, opts.timeoutMs);
    evidence = await runSmokeWithClient({
      wsClient,
      url: opts.url,
      viewport: opts.viewport,
      steps,
      outDir: opts.outDir,
      timeoutMs: opts.timeoutMs,
    });
  } catch (err) {
    evidence = {
      channel: 'cdp-smoke',
      url: opts.url,
      viewport: `${opts.viewport.width}x${opts.viewport.height}`,
      ok: false,
      stepsPassed: 0,
      stepResults: [],
      consoleErrors: [],
      pageErrors: [],
      networkErrors: [],
      screenshots: [],
      error: err instanceof Error ? err.message : String(err),
    };
  } finally {
    if (chromeHandle) chromeHandle.cleanup();
  }

  console.log(JSON.stringify(evidence, null, 2));
  process.exit(evidence.ok ? 0 : 1);
}

const isCliEntry =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCliEntry) {
  main();
}
