import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import { createServer as createViteServer } from 'vite';
import { QUESTIONS_9Q, interpret9Q } from './src/data/questions9q.ts';
import type { AssessmentLog, AssessmentScores, MemberProfile, SeverityLevel, StatsOverview } from './src/types/assessment.ts';

interface StoredMember extends MemberProfile {
  password_hash: string;
  birth_date_masked: string;
}

interface StoredSheetsConfig {
  webhookUrl: string | null;
  lastSyncAt: string | null;
  lastSyncStatus: 'idle' | 'success' | 'error';
  lastSyncMessage: string | null;
}

interface DatabaseSchema {
  members: StoredMember[];
  assessments: AssessmentLog[];
  sheetsConfig: StoredSheetsConfig;
}

interface AuthenticatedRequest extends Request {
  authUser?: StoredMember;
  tokenJti?: string;
}

const PORT = 3000;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.resolve(DATA_DIR, 'database.json');
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours
const revokedTokens = new Set<string>();

function ensureDatabase(): DatabaseSchema {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_PATH)) {
    const initial: DatabaseSchema = {
      members: [],
      assessments: [],
      sheetsConfig: {
        webhookUrl: null,
        lastSyncAt: null,
        lastSyncStatus: 'idle',
        lastSyncMessage: null,
      },
    };
    fs.writeFileSync(DB_PATH, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
  try {
    const raw = fs.readFileSync(DB_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
    return {
      members: Array.isArray(parsed.members) ? parsed.members : [],
      assessments: Array.isArray(parsed.assessments) ? parsed.assessments : [],
      sheetsConfig: parsed.sheetsConfig ?? {
        webhookUrl: null,
        lastSyncAt: null,
        lastSyncStatus: 'idle',
        lastSyncMessage: null,
      },
    };
  } catch {
    const fallback: DatabaseSchema = {
      members: [],
      assessments: [],
      sheetsConfig: {
        webhookUrl: null,
        lastSyncAt: null,
        lastSyncStatus: 'idle',
        lastSyncMessage: null,
      },
    };
    fs.writeFileSync(DB_PATH, JSON.stringify(fallback, null, 2), 'utf8');
    return fallback;
  }
}

function saveDatabase(db: DatabaseSchema): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tempPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tempPath, DB_PATH);
}

function hashBirthDatePassword(birthDate: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(birthDate, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyBirthDatePassword(birthDate: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(birthDate, salt, 64);
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(derived, expectedBuf);
}

function createSessionToken(member: StoredMember): string {
  const payload = {
    sub: member.member_id,
    email: member.Email,
    jti: crypto.randomUUID(),
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${signature}`;
}

function verifySessionToken(token: string): { sub: string; email: string; jti: string; exp: number } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encodedPayload, sig] = parts;
  if (!encodedPayload || !sig) return null;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const decoded = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8')) as {
      sub: string;
      email: string;
      jti: string;
      exp: number;
    };
    if (!decoded.exp || decoded.exp < Date.now()) return null;
    if (!decoded.jti || revokedTokens.has(decoded.jti)) return null;
    return decoded;
  } catch {
    return null;
  }
}

function sanitizeMember(member: StoredMember): MemberProfile {
  return {
    member_id: member.member_id,
    Email: member.Email,
    Prefix: member.Prefix,
    first_name: member.first_name,
    last_name: member.last_name,
    created_at: member.created_at,
  };
}

function formatDateTimeNow(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const bangkok = new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Bangkok' }));
  return `${bangkok.getFullYear()}-${pad(bangkok.getMonth() + 1)}-${pad(bangkok.getDate())} ${pad(bangkok.getHours())}:${pad(bangkok.getMinutes())}:${pad(bangkok.getSeconds())}`;
}

function validateEmail(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed || trimmed.length > 120) return null;
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  return emailRegex.test(trimmed) ? trimmed : null;
}

function validateBirthDate8(raw: unknown): { valid: boolean; normalized?: string; error?: string } {
  if (typeof raw !== 'string') {
    return { valid: false, error: 'กรุณากรอกวันเดือนปีเกิดเป็นตัวเลข 8 หลัก (เช่น 29102534)' };
  }
  const trimmed = raw.trim();
  if (!/^\d{8}$/.test(trimmed)) {
    return { valid: false, error: 'วันเดือนปีเกิดต้องเป็นตัวเลข 8 หลักรูปแบบ ววดดปปปป (เช่น 29102534)' };
  }
  const day = Number.parseInt(trimmed.slice(0, 2), 10);
  const month = Number.parseInt(trimmed.slice(2, 4), 10);
  const year = Number.parseInt(trimmed.slice(4, 8), 10);

  if (month < 1 || month > 12) {
    return { valid: false, error: 'เดือนเกิดไม่ถูกต้อง (ต้องอยู่ระหว่าง 01–12)' };
  }
  const maxDaysInMonth = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
  if (day < 1 || day > maxDaysInMonth) {
    return { valid: false, error: 'วันที่เกิดไม่ถูกต้องสำหรับเดือนที่ระบุ' };
  }
  const isBuddhistYear = year >= 2440 && year <= 2575;
  const isGregorianYear = year >= 1900 && year <= 2030;
  if (!isBuddhistYear && !isGregorianYear) {
    return { valid: false, error: 'ปีเกิดไม่ถูกต้อง กรุณาระบุปี พ.ศ. 4 หลัก (เช่น 2534)' };
  }
  return { valid: true, normalized: trimmed };
}

function validateGoogleAppsScriptUrl(rawUrl: string): { valid: boolean; normalized?: string; error?: string } {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') {
      return { valid: false, error: 'URL ต้องขึ้นต้นด้วย https:// เท่านั้น' };
    }
    if (parsed.username || parsed.password || parsed.port) {
      return { valid: false, error: 'URL ต้องไม่มีข้อมูลรับรองหรือพอร์ตที่กำหนดเอง' };
    }
    const allowedHosts = ['script.google.com', 'script.googleusercontent.com'];
    if (!allowedHosts.includes(parsed.hostname.toLowerCase())) {
      return {
        valid: false,
        error: 'อนุญาตเฉพาะ URL ของ Google Apps Script (script.google.com) เท่านั้น',
      };
    }
    if (!parsed.pathname.includes('/macros/')) {
      return {
        valid: false,
        error: 'กรุณาใช้ Web App URL ที่ได้จากการ Deploy Google Apps Script (ลงท้ายด้วย /exec)',
      };
    }
    return { valid: true, normalized: parsed.toString() };
  } catch {
    return { valid: false, error: 'รูปแบบ URL ไม่ถูกต้อง' };
  }
}

function getEffectiveWebhookUrl(db: DatabaseSchema): string | null {
  const envUrl = process.env.GOOGLE_SHEETS_WEBHOOK_URL?.trim();
  if (envUrl) {
    const check = validateGoogleAppsScriptUrl(envUrl);
    if (check.valid && check.normalized) return check.normalized;
  }
  if (db.sheetsConfig.webhookUrl) {
    const check = validateGoogleAppsScriptUrl(db.sheetsConfig.webhookUrl);
    if (check.valid && check.normalized) return check.normalized;
  }
  return null;
}

function maskWebhookUrl(url: string | null): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    const segments = parsed.pathname.split('/').filter(Boolean);
    const tail = segments[segments.length - 1] || 'exec';
    return `${parsed.origin}/macros/s/••••••/${tail}`;
  } catch {
    return 'https://script.google.com/••••';
  }
}

function getServiceAccountConfig(): {
  spreadsheetId: string;
  clientEmail: string;
  privateKey: string;
} | null {
  const rawJson = process.env.GOOGLE_SERVICE_ACCOUNT_JSON?.trim();
  const spreadsheetId = process.env.GOOGLE_SPREADSHEET_ID?.trim();
  if (!rawJson || !spreadsheetId) return null;
  try {
    const parsed = JSON.parse(rawJson) as {
      client_email?: string;
      private_key?: string;
    };
    if (!parsed.client_email || !parsed.private_key) return null;
    return {
      spreadsheetId,
      clientEmail: parsed.client_email,
      privateKey: parsed.private_key.replace(/\\n/g, '\n'),
    };
  } catch {
    return null;
  }
}

function maskSpreadsheetId(id: string | null): string | null {
  if (!id) return null;
  if (id.length <= 10) return '••••••';
  return `${id.slice(0, 5)}••••${id.slice(-5)}`;
}

async function getServiceAccountAccessToken(cfg: {
  clientEmail: string;
  privateKey: string;
}): Promise<string> {
  const nowSec = Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).toString('base64url');
  const claim = Buffer.from(
    JSON.stringify({
      iss: cfg.clientEmail,
      scope: 'https://www.googleapis.com/auth/spreadsheets',
      aud: 'https://oauth2.googleapis.com/token',
      exp: nowSec + 3600,
      iat: nowSec,
    })
  ).toString('base64url');

  const signer = crypto.createSign('RSA-SHA256');
  signer.update(`${header}.${claim}`);
  const signature = signer.sign(cfg.privateKey, 'base64url');
  const assertion = `${header}.${claim}.${signature}`;

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  });
  const tokenJson = (await tokenRes.json()) as { access_token?: string; error_description?: string };
  if (!tokenRes.ok || !tokenJson.access_token) {
    throw new Error(tokenJson.error_description || 'ไม่สามารถขอสิทธิ์เข้าถึง Google Sheets API ได้');
  }
  return tokenJson.access_token;
}

async function ensureSheetTabWithHeader(
  spreadsheetId: string,
  accessToken: string,
  title: string,
  headers: string[]
): Promise<void> {
  const metaRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}?fields=sheets.properties.title`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (!metaRes.ok) {
    throw new Error(`ไม่สามารถเปิด Google Sheet ได้ (${metaRes.status})`);
  }
  const meta = (await metaRes.json()) as { sheets?: Array<{ properties?: { title?: string } }> };
  const exists = meta.sheets?.some((s) => s.properties?.title === title);

  if (!exists) {
    const addRes = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          requests: [{ addSheet: { properties: { title } } }],
        }),
      }
    );
    if (!addRes.ok) {
      throw new Error(`ไม่สามารถสร้างแท็บ ${title} ใน Google Sheet ได้`);
    }
  }

  const headRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(`${title}!A1:Z1`)}`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  const headData = (await headRes.json()) as { values?: string[][] };
  if (!headData.values || headData.values.length === 0) {
    await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(`${title}!A1`)}?valueInputOption=USER_ENTERED`,
      {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ values: [headers] }),
      }
    );
  }
}

async function appendRowsViaServiceAccount(
  sheetTitle: 'MEMBER' | 'ASSESSMENT_LOG',
  rows: Array<Array<string | number>>
): Promise<{ ok: boolean; message: string }> {
  const cfg = getServiceAccountConfig();
  if (!cfg) return { ok: false, message: 'ยังไม่ได้ตั้งค่า Service Account' };
  try {
    const accessToken = await getServiceAccountAccessToken(cfg);
    const headers =
      sheetTitle === 'MEMBER'
        ? ['member_id', 'Email', 'Prefix', 'first_name', 'last_name', 'birth_date_masked', 'created_at']
        : ['log_id', 'Email', 'date_time', 'q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'q7', 'q8', 'q9', 'total_score', 'result_text'];

    await ensureSheetTabWithHeader(cfg.spreadsheetId, accessToken, sheetTitle, headers);

    if (rows.length > 0) {
      const appendRes = await fetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(cfg.spreadsheetId)}/values/${encodeURIComponent(`${sheetTitle}!A1`)}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ values: rows }),
        }
      );
      if (!appendRes.ok) {
        return { ok: false, message: `ไม่สามารถบันทึกแถวลง ${sheetTitle} (${appendRes.status})` };
      }
    }
    return { ok: true, message: `ซิงค์ข้อมูลไปยัง Google Sheets (${sheetTitle}) สำเร็จ` };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'เชื่อมต่อ Google Sheets API ไม่สำเร็จ',
    };
  }
}

async function postToGoogleSheets(
  webhookUrl: string,
  payload: Record<string, unknown>
): Promise<{ ok: boolean; message: string }> {
  const check = validateGoogleAppsScriptUrl(webhookUrl);
  if (!check.valid || !check.normalized) {
    return { ok: false, message: check.error || 'Webhook URL ไม่ถูกต้อง' };
  }
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 9000);
    const response = await fetch(check.normalized, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      redirect: 'follow',
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (!response.ok) {
      return { ok: false, message: `Google Sheets ตอบกลับสถานะ ${response.status}` };
    }
    const text = (await response.text()).trim();
    if (!text.startsWith('{')) {
      return {
        ok: false,
        message:
          'Google Apps Script ยังไม่เปิดสิทธิ์ให้ทุกคนเข้าถึง กรุณาตั้งค่า Who has access เป็น "ทุกคน (Anyone)" แล้ว Deploy ใหม่',
      };
    }
    try {
      const json = JSON.parse(text) as { ok?: boolean; error?: string; message?: string };
      if (json.ok !== true) {
        return { ok: false, message: json.error || 'Google Apps Script ตอบกลับไม่สำเร็จ' };
      }
      return { ok: true, message: json.message || 'ซิงค์ข้อมูลไปยัง Google Sheets สำเร็จ' };
    } catch {
      return {
        ok: false,
        message: 'คำตอบจาก Google Apps Script ไม่ถูกต้อง กรุณาตรวจสอบโค้ด Code.gs และสิทธิ์การ Deploy',
      };
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'ไม่สามารถเชื่อมต่อ Google Sheets ได้';
    return { ok: false, message: `เชื่อมต่อ Google Sheets ไม่สำเร็จ: ${message}` };
  }
}

function buildSheetsStatus(db: DatabaseSchema) {
  const envUrl = process.env.GOOGLE_SHEETS_WEBHOOK_URL?.trim() || null;
  const effectiveWebhook = getEffectiveWebhookUrl(db);
  const serviceAcc = getServiceAccountConfig();
  const mode: 'apps_script' | 'service_account' | 'none' = serviceAcc
    ? 'service_account'
    : effectiveWebhook
      ? 'apps_script'
      : 'none';

  return {
    connected: mode !== 'none',
    mode,
    webhookUrlMasked: maskWebhookUrl(effectiveWebhook),
    spreadsheetIdMasked: maskSpreadsheetId(serviceAcc?.spreadsheetId || null),
    hasEnvWebhook: Boolean(envUrl),
    lastSyncAt: db.sheetsConfig.lastSyncAt,
    lastSyncStatus: db.sheetsConfig.lastSyncStatus,
    lastSyncMessage: db.sheetsConfig.lastSyncMessage,
  };
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'กรุณาเข้าสู่ระบบก่อนใช้งาน' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const decoded = verifySessionToken(token);
  if (!decoded) {
    res.status(401).json({ error: 'เซสชันหมดอายุหรือไม่ถูกต้อง กรุณาเข้าสู่ระบบใหม่อีกครั้ง' });
    return;
  }
  const db = ensureDatabase();
  const member = db.members.find((m) => m.member_id === decoded.sub && m.Email === decoded.email);
  if (!member) {
    res.status(401).json({ error: 'ไม่พบข้อมูลผู้ใช้งานในระบบ กรุณาเข้าสู่ระบบใหม่' });
    return;
  }
  req.authUser = member;
  req.tokenJti = decoded.jti;
  next();
}

function escapeCsvCell(value: string | number): string {
  let str = String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  // 1. Register Member (MEMBER table)
  app.post('/api/auth/register', async (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const email = validateEmail(body.Email);
    const prefix = typeof body.Prefix === 'string' ? body.Prefix.trim() : '';
    const firstName = typeof body.first_name === 'string' ? body.first_name.trim() : '';
    const lastName = typeof body.last_name === 'string' ? body.last_name.trim() : '';
    const birthCheck = validateBirthDate8(body.birth_date);

    if (!email) {
      res.status(400).json({ error: 'รูปแบบอีเมลไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง' });
      return;
    }
    if (!prefix || prefix.length > 30) {
      res.status(400).json({ error: 'กรุณาเลือกคำนำหน้าชื่อ' });
      return;
    }
    if (!firstName || firstName.length > 80) {
      res.status(400).json({ error: 'กรุณากรอกชื่อ (ไม่ระบุคำนำหน้า)' });
      return;
    }
    if (!lastName || lastName.length > 80) {
      res.status(400).json({ error: 'กรุณากรอกนามสกุล' });
      return;
    }
    if (!birthCheck.valid || !birthCheck.normalized) {
      res.status(400).json({ error: birthCheck.error || 'วันเดือนปีเกิดไม่ถูกต้อง' });
      return;
    }

    const db = ensureDatabase();
    const existing = db.members.find((m) => m.Email === email);
    if (existing) {
      res.status(409).json({ error: 'อีเมลนี้ได้ลงทะเบียนไว้แล้ว กรุณาเข้าสู่ระบบ' });
      return;
    }

    const createdAt = formatDateTimeNow();
    const newMember: StoredMember = {
      member_id: `MEM-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
      Email: email,
      Prefix: prefix,
      first_name: firstName,
      last_name: lastName,
      birth_date_masked: `****${birthCheck.normalized.slice(4)}`,
      password_hash: hashBirthDatePassword(birthCheck.normalized),
      created_at: createdAt,
    };

    db.members.push(newMember);

    let syncedToSheets = false;
    const serviceAcc = getServiceAccountConfig();
    const webhookUrl = getEffectiveWebhookUrl(db);
    if (serviceAcc) {
      const syncResult = await appendRowsViaServiceAccount('MEMBER', [
        [
          newMember.member_id,
          newMember.Email,
          newMember.Prefix,
          newMember.first_name,
          newMember.last_name,
          newMember.birth_date_masked,
          newMember.created_at,
        ],
      ]);
      syncedToSheets = syncResult.ok;
      db.sheetsConfig.lastSyncAt = formatDateTimeNow();
      db.sheetsConfig.lastSyncStatus = syncResult.ok ? 'success' : 'error';
      db.sheetsConfig.lastSyncMessage = syncResult.message;
    } else if (webhookUrl) {
      const syncResult = await postToGoogleSheets(webhookUrl, {
        action: 'appendMember',
        data: {
          member_id: newMember.member_id,
          Email: newMember.Email,
          Prefix: newMember.Prefix,
          first_name: newMember.first_name,
          last_name: newMember.last_name,
          birth_date_masked: newMember.birth_date_masked,
          created_at: newMember.created_at,
        },
      });
      syncedToSheets = syncResult.ok;
      db.sheetsConfig.lastSyncAt = formatDateTimeNow();
      db.sheetsConfig.lastSyncStatus = syncResult.ok ? 'success' : 'error';
      db.sheetsConfig.lastSyncMessage = syncResult.message;
    }

    saveDatabase(db);

    const token = createSessionToken(newMember);
    res.status(201).json({
      token,
      member: sanitizeMember(newMember),
      syncedToSheets,
    });
  });

  // 2. Login (Email + 8-digit birth_date password)
  app.post('/api/auth/login', (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const email = validateEmail(body.Email);
    const birthCheck = validateBirthDate8(body.birth_date);

    if (!email) {
      res.status(400).json({ error: 'กรุณากรอกอีเมลให้ถูกต้อง' });
      return;
    }
    if (!birthCheck.valid || !birthCheck.normalized) {
      res.status(400).json({ error: birthCheck.error || 'กรุณากรอกวันเดือนปีเกิด 8 หลักให้ถูกต้อง' });
      return;
    }

    const db = ensureDatabase();
    const member = db.members.find((m) => m.Email === email);
    if (!member || !verifyBirthDatePassword(birthCheck.normalized, member.password_hash)) {
      res.status(401).json({ error: 'อีเมลหรือรหัสผ่าน (วันเดือนปีเกิด 8 หลัก) ไม่ถูกต้อง' });
      return;
    }

    const token = createSessionToken(member);
    res.json({
      token,
      member: sanitizeMember(member),
    });
  });

  // 3. Get Current Authenticated Member
  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    res.json({ member: sanitizeMember(req.authUser!) });
  });

  // 4. Logout
  app.post('/api/auth/logout', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    if (req.tokenJti) {
      revokedTokens.add(req.tokenJti);
    }
    res.json({ ok: true });
  });

  // 5. Submit 9Q Assessment (Server-side validation + scoring + interpretation + Sheets sync)
  app.post('/api/assessments', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const scores: Partial<AssessmentScores> = {};

    for (const q of QUESTIONS_9Q) {
      const val = body[q.key];
      if (typeof val !== 'number' || !Number.isInteger(val) || val < 0 || val > 3) {
        res.status(400).json({
          error: `กรุณาตอบแบบประเมินให้ครบทั้ง 9 ข้อ (ข้อที่ ${q.number} ยังไม่สมบูรณ์)`,
        });
        return;
      }
      scores[q.key] = val;
    }

    const completeScores = scores as AssessmentScores;
    const totalScore =
      completeScores.q1 +
      completeScores.q2 +
      completeScores.q3 +
      completeScores.q4 +
      completeScores.q5 +
      completeScores.q6 +
      completeScores.q7 +
      completeScores.q8 +
      completeScores.q9;

    const interpretation = interpret9Q(totalScore, completeScores.q9);
    const dateTime = formatDateTimeNow();

    const newLog: AssessmentLog = {
      log_id: `LOG-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
      Email: req.authUser!.Email,
      date_time: dateTime,
      ...completeScores,
      total_score: totalScore,
      result_text: interpretation.resultText,
      severity_level: interpretation.level,
      needs_hotline: interpretation.needsHotline1323,
      synced_to_sheets: false,
    };

    const db = ensureDatabase();
    const serviceAcc = getServiceAccountConfig();
    const webhookUrl = getEffectiveWebhookUrl(db);
    if (serviceAcc) {
      const syncResult = await appendRowsViaServiceAccount('ASSESSMENT_LOG', [
        [
          newLog.log_id,
          newLog.Email,
          newLog.date_time,
          newLog.q1,
          newLog.q2,
          newLog.q3,
          newLog.q4,
          newLog.q5,
          newLog.q6,
          newLog.q7,
          newLog.q8,
          newLog.q9,
          newLog.total_score,
          newLog.result_text,
        ],
      ]);
      newLog.synced_to_sheets = syncResult.ok;
      db.sheetsConfig.lastSyncAt = formatDateTimeNow();
      db.sheetsConfig.lastSyncStatus = syncResult.ok ? 'success' : 'error';
      db.sheetsConfig.lastSyncMessage = syncResult.message;
    } else if (webhookUrl) {
      const syncResult = await postToGoogleSheets(webhookUrl, {
        action: 'appendAssessment',
        data: {
          log_id: newLog.log_id,
          Email: newLog.Email,
          date_time: newLog.date_time,
          q1: newLog.q1,
          q2: newLog.q2,
          q3: newLog.q3,
          q4: newLog.q4,
          q5: newLog.q5,
          q6: newLog.q6,
          q7: newLog.q7,
          q8: newLog.q8,
          q9: newLog.q9,
          total_score: newLog.total_score,
          result_text: newLog.result_text,
        },
      });
      newLog.synced_to_sheets = syncResult.ok;
      db.sheetsConfig.lastSyncAt = formatDateTimeNow();
      db.sheetsConfig.lastSyncStatus = syncResult.ok ? 'success' : 'error';
      db.sheetsConfig.lastSyncMessage = syncResult.message;
    }

    db.assessments.unshift(newLog);
    saveDatabase(db);

    res.status(201).json({ assessment: newLog });
  });

  // 6. Get Individual History (Strictly scoped to authenticated user's Email)
  app.get('/api/assessments/my', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const requestedEmail = typeof req.query.email === 'string' ? req.query.email.trim().toLowerCase() : '';
    if (requestedEmail && requestedEmail !== req.authUser!.Email) {
      res.status(403).json({
        error: 'เพื่อความปลอดภัยและความเป็นส่วนตัว ระบบอนุญาตให้เรียกดูเฉพาะประวัติของบัญชีที่เข้าสู่ระบบอยู่เท่านั้น',
      });
      return;
    }

    const db = ensureDatabase();
    const records = db.assessments.filter((item) => item.Email === req.authUser!.Email);
    res.json({ assessments: records });
  });

  // 7. Aggregated Anonymized Statistics Dashboard (No PII returned)
  app.get('/api/stats', (_req: Request, res: Response) => {
    const db = ensureDatabase();
    const totalAssessments = db.assessments.length;
    const totalMembers = db.members.length;

    const counts: Record<SeverityLevel, number> = {
      minimal: 0,
      mild: 0,
      moderate: 0,
      severe: 0,
    };

    let sumScore = 0;
    let atRiskCount = 0;
    const qSums: Record<keyof AssessmentScores, number> = {
      q1: 0, q2: 0, q3: 0, q4: 0, q5: 0, q6: 0, q7: 0, q8: 0, q9: 0,
    };

    for (const a of db.assessments) {
      sumScore += a.total_score;
      counts[a.severity_level] = (counts[a.severity_level] || 0) + 1;
      if (a.needs_hotline || a.total_score >= 13 || a.q9 > 0) {
        atRiskCount += 1;
      }
      for (const q of QUESTIONS_9Q) {
        qSums[q.key] += a[q.key] || 0;
      }
    }

    const averageScore = totalAssessments > 0 ? Number((sumScore / totalAssessments).toFixed(1)) : 0;
    const atRiskPercentage =
      totalAssessments > 0 ? Number(((atRiskCount / totalAssessments) * 100).toFixed(1)) : 0;

    const pct = (c: number) => (totalAssessments > 0 ? Number(((c / totalAssessments) * 100).toFixed(1)) : 0);

    const overview: StatsOverview = {
      totalAssessments,
      totalMembers,
      averageScore,
      atRiskCount,
      atRiskPercentage,
      levelDistribution: [
        {
          level: 'minimal',
          label: 'ไม่มีอาการ / น้อยมาก',
          range: '< 7 คะแนน',
          count: counts.minimal,
          percentage: pct(counts.minimal),
          color: '#16A34A',
        },
        {
          level: 'mild',
          label: 'ระดับน้อย',
          range: '7–12 คะแนน',
          count: counts.mild,
          percentage: pct(counts.mild),
          color: '#D97706',
        },
        {
          level: 'moderate',
          label: 'ระดับปานกลาง',
          range: '13–18 คะแนน',
          count: counts.moderate,
          percentage: pct(counts.moderate),
          color: '#EA580C',
        },
        {
          level: 'severe',
          label: 'ระดับรุนแรง',
          range: '≥ 19 คะแนน',
          count: counts.severe,
          percentage: pct(counts.severe),
          color: '#DC2626',
        },
      ],
      questionAverages: QUESTIONS_9Q.map((q) => ({
        key: q.key,
        index: q.number,
        shortTitle: q.shortTitle,
        average: totalAssessments > 0 ? Number((qSums[q.key] / totalAssessments).toFixed(2)) : 0,
      })),
    };

    res.json({ stats: overview });
  });

  // 8. Google Sheets Config Status & Management
  app.get('/api/sheets/config', (_req: Request, res: Response) => {
    const db = ensureDatabase();
    res.json({ status: buildSheetsStatus(db) });
  });

  app.post('/api/sheets/config', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const body = req.body as { webhookUrl?: unknown };
    const db = ensureDatabase();

    if (body.webhookUrl === null || body.webhookUrl === '') {
      db.sheetsConfig.webhookUrl = null;
      db.sheetsConfig.lastSyncStatus = 'idle';
      db.sheetsConfig.lastSyncMessage = 'ยกเลิกการเชื่อมต่อ Google Sheets แล้ว';
      saveDatabase(db);
      res.json({ status: buildSheetsStatus(db) });
      return;
    }

    if (typeof body.webhookUrl !== 'string') {
      res.status(400).json({ error: 'กรุณาระบุ Google Apps Script Web App URL' });
      return;
    }

    const check = validateGoogleAppsScriptUrl(body.webhookUrl);
    if (!check.valid || !check.normalized) {
      res.status(400).json({ error: check.error || 'URL ไม่ถูกต้อง' });
      return;
    }

    const testRes = await postToGoogleSheets(check.normalized, { action: 'test' });
    if (!testRes.ok) {
      db.sheetsConfig.lastSyncAt = formatDateTimeNow();
      db.sheetsConfig.lastSyncStatus = 'error';
      db.sheetsConfig.lastSyncMessage = testRes.message;
      saveDatabase(db);
      res.status(502).json({ error: testRes.message });
      return;
    }

    db.sheetsConfig.webhookUrl = check.normalized;
    db.sheetsConfig.lastSyncAt = formatDateTimeNow();
    db.sheetsConfig.lastSyncStatus = 'success';
    db.sheetsConfig.lastSyncMessage = testRes.message;
    saveDatabase(db);

    res.json({
      message: testRes.message,
      status: buildSheetsStatus(db),
    });
  });

  app.post('/api/sheets/sync-all', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const db = ensureDatabase();
    const serviceAcc = getServiceAccountConfig();
    const webhookUrl = getEffectiveWebhookUrl(db);
    if (!serviceAcc && !webhookUrl) {
      res.status(400).json({ error: 'ยังไม่ได้ตั้งค่า Google Sheets Web App URL' });
      return;
    }

    const myMember = db.members.find((m) => m.Email === req.authUser!.Email);
    const myAssessments = db.assessments.filter((a) => a.Email === req.authUser!.Email);

    let syncResult: { ok: boolean; message: string };

    if (serviceAcc) {
      const mRes = await appendRowsViaServiceAccount(
        'MEMBER',
        myMember
          ? [
              [
                myMember.member_id,
                myMember.Email,
                myMember.Prefix,
                myMember.first_name,
                myMember.last_name,
                myMember.birth_date_masked,
                myMember.created_at,
              ],
            ]
          : []
      );
      if (!mRes.ok) {
        syncResult = mRes;
      } else {
        syncResult = await appendRowsViaServiceAccount(
          'ASSESSMENT_LOG',
          myAssessments.map((a) => [
            a.log_id,
            a.Email,
            a.date_time,
            a.q1,
            a.q2,
            a.q3,
            a.q4,
            a.q5,
            a.q6,
            a.q7,
            a.q8,
            a.q9,
            a.total_score,
            a.result_text,
          ])
        );
      }
    } else {
      syncResult = await postToGoogleSheets(webhookUrl!, {
        action: 'syncAll',
        members: myMember
          ? [
              {
                member_id: myMember.member_id,
                Email: myMember.Email,
                Prefix: myMember.Prefix,
                first_name: myMember.first_name,
                last_name: myMember.last_name,
                birth_date_masked: myMember.birth_date_masked,
                created_at: myMember.created_at,
              },
            ]
          : [],
        assessments: myAssessments.map((a) => ({
          log_id: a.log_id,
          Email: a.Email,
          date_time: a.date_time,
          q1: a.q1,
          q2: a.q2,
          q3: a.q3,
          q4: a.q4,
          q5: a.q5,
          q6: a.q6,
          q7: a.q7,
          q8: a.q8,
          q9: a.q9,
          total_score: a.total_score,
          result_text: a.result_text,
        })),
      });
    }

    db.sheetsConfig.lastSyncAt = formatDateTimeNow();
    db.sheetsConfig.lastSyncStatus = syncResult.ok ? 'success' : 'error';
    db.sheetsConfig.lastSyncMessage = syncResult.message;

    if (syncResult.ok) {
      for (const a of db.assessments) {
        if (a.Email === req.authUser!.Email) {
          a.synced_to_sheets = true;
        }
      }
    }
    saveDatabase(db);

    if (!syncResult.ok) {
      res.status(502).json({ error: syncResult.message });
      return;
    }

    res.json({
      message: `ซิงค์ข้อมูลของคุณ (${myAssessments.length} รายการ) ขึ้น Google Sheets สำเร็จ`,
      status: buildSheetsStatus(db),
    });
  });

  // 9. Export CSV (Authenticated user's own ASSESSMENT_LOG)
  app.get('/api/export/csv', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = ensureDatabase();
    const myLogs = db.assessments.filter((a) => a.Email === req.authUser!.Email);
    const headers = [
      'log_id',
      'Email',
      'date_time',
      'q1',
      'q2',
      'q3',
      'q4',
      'q5',
      'q6',
      'q7',
      'q8',
      'q9',
      'total_score',
      'result_text',
    ];
    const rows = myLogs.map((a) =>
      [
        a.log_id,
        a.Email,
        a.date_time,
        a.q1,
        a.q2,
        a.q3,
        a.q4,
        a.q5,
        a.q6,
        a.q7,
        a.q8,
        a.q9,
        a.total_score,
        a.result_text,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
    const bom = '\uFEFF';
    const csvContent = `${bom}${headers.join(',')}\n${rows.join('\n')}`;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="mindcare_9q_assessment_log.csv"');
    res.send(csvContent);
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MindCare 9Q server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
