import 'server-only';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { TransactionFilters } from './types';

export interface SupabaseStatus {
  configured: boolean;
  hasUrl: boolean;
  hasSecretKey: boolean;
  hasPublishableKey: boolean;
  reason?: string;
}

function isValidHttpUrl(value: string | undefined): value is string {
  if (!value) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function getSupabaseConfigStatus(): SupabaseStatus {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const secretKey = process.env.SUPABASE_SECRET_KEY?.trim();
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();

  const hasUrl = isValidHttpUrl(url);
  const hasSecretKey = Boolean(secretKey);
  const hasPublishableKey = Boolean(publishableKey);

  if (!hasUrl) {
    return {
      configured: false,
      hasUrl,
      hasSecretKey,
      hasPublishableKey,
      reason:
        'NEXT_PUBLIC_SUPABASE_URL belum diisi di .env.local. Silakan isi Project URL Supabase Anda.',
    };
  }

  if (!hasSecretKey) {
    return {
      configured: false,
      hasUrl,
      hasSecretKey,
      hasPublishableKey,
      reason: 'SUPABASE_SECRET_KEY belum diisi di .env.local.',
    };
  }

  return {
    configured: true,
    hasUrl,
    hasSecretKey,
    hasPublishableKey,
  };
}

let cachedClient: SupabaseClient | null = null;
let cachedKeySignature = '';

let cachedAuthClient: SupabaseClient | null = null;
let cachedAuthKeySignature = '';

export function getServerSupabaseClient(): SupabaseClient {
  const status = getSupabaseConfigStatus();
  if (!status.configured) {
    throw new Error(status.reason || 'Konfigurasi Supabase belum lengkap.');
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!.trim();
  const key = process.env.SUPABASE_SECRET_KEY!.trim();
  const signature = `${url}|${key}`;

  if (!cachedClient || cachedKeySignature !== signature) {
    cachedClient = createClient(url, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
    cachedKeySignature = signature;
  }

  return cachedClient;
}

export function getAuthSupabaseClient(): SupabaseClient {
  const status = getSupabaseConfigStatus();
  if (!status.hasUrl) {
    throw new Error(
      status.reason || 'NEXT_PUBLIC_SUPABASE_URL belum diisi di .env.local.'
    );
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!.trim();
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
  const secretKey = process.env.SUPABASE_SECRET_KEY?.trim();
  const key = publishableKey || secretKey;

  if (!key) {
    throw new Error(
      'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY atau SUPABASE_SECRET_KEY wajib diisi.'
    );
  }

  const signature = `${url}|${key}`;
  if (!cachedAuthClient || cachedAuthKeySignature !== signature) {
    cachedAuthClient = createClient(url, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
    cachedAuthKeySignature = signature;
  }

  return cachedAuthClient;
}

export function formatSupabaseApiError(err: unknown): {
  status: number;
  code: string;
  message: string;
} {
  const status = getSupabaseConfigStatus();
  if (!status.configured) {
    return {
      status: 503,
      code: 'SUPABASE_NOT_CONFIGURED',
      message: status.reason || 'Konfigurasi Supabase belum lengkap.',
    };
  }

  if (err && typeof err === 'object') {
    const e = err as { code?: string; message?: string; details?: string };
    if (
      e.code === '42P01' ||
      e.code === 'PGRST205' ||
      (e.message && e.message.toLowerCase().includes('could not find the table'))
    ) {
      return {
        status: 503,
        code: 'SCHEMA_MISSING',
        message:
          'Tabel "transactions" belum ditemukan di Supabase. Jalankan file supabase/schema.sql pada SQL Editor Supabase Anda.',
      };
    }

    if (e.code === '42501') {
      return {
        status: 403,
        code: 'PERMISSION_DENIED',
        message:
          'Role service_role belum memiliki izin ke tabel "transactions". Jalankan SQL ini di SQL Editor Supabase: GRANT USAGE ON SCHEMA public TO service_role; GRANT ALL PRIVILEGES ON TABLE public.transactions TO service_role;',
      };
    }

    if (e.code === '23514') {
      return {
        status: 400,
        code: 'VALIDATION_ERROR',
        message:
          e.message ||
          'Data melanggar aturan validasi database (periksa harga, status, atau detail transfer).',
      };
    }

    return {
      status: 500,
      code: e.code || 'SUPABASE_ERROR',
      message: e.message || 'Terjadi kesalahan saat mengakses database Supabase.',
    };
  }

  return {
    status: 500,
    code: 'UNKNOWN_ERROR',
    message: 'Terjadi kesalahan server yang tidak terduga.',
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function applyTransactionFilters<T extends { eq: any; gte: any; lte: any; or: any }>(
  query: T,
  filters: TransactionFilters
): T {
  let q = query;

  if (filters.tanggal && filters.tanggal !== 'ALL') {
    q = q.eq('tanggal', filters.tanggal);
  } else {
    if (filters.start_date) {
      q = q.gte('tanggal', filters.start_date);
    }
    if (filters.end_date) {
      q = q.lte('tanggal', filters.end_date);
    }
  }

  if (filters.status === 'KELUAR' || filters.status === 'MASUK') {
    q = q.eq('status', filters.status);
  }

  if (
    filters.metode_pembayaran === 'TUNAI' ||
    filters.metode_pembayaran === 'TRANSFER'
  ) {
    q = q.eq('metode_pembayaran', filters.metode_pembayaran);
  }

  if (filters.search && filters.search.trim() !== '') {
    const safeTerm = filters.search
      .trim()
      .replace(/[%_,()]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (safeTerm) {
      const pattern = `%${safeTerm}%`;
      q = q.or(
        `nama_barang.ilike.${pattern},alamat.ilike.${pattern},pengirim_transfer.ilike.${pattern},bank_transfer.ilike.${pattern},catatan.ilike.${pattern}`
      );
    }
  }

  return q;
}

