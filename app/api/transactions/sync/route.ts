import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { getServerSession } from '@/lib/auth';
import { formatSupabaseApiError, getServerSupabaseClient } from '@/lib/supabase';
import type { TransactionRow } from '@/lib/types';
import { validateAndNormalizeTransaction } from '@/lib/validation';

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type SyncOpType = 'CREATE' | 'UPDATE' | 'DELETE';

interface IncomingSyncOperation {
  operationId: string;
  type: SyncOpType;
  transactionId: string;
  payload?: unknown;
  baseUpdatedAt?: string;
}

export interface SyncOperationOutcome {
  operationId: string;
  transactionId: string;
  status: 'SYNCED' | 'CONFLICT' | 'VALIDATION_ERROR' | 'ERROR';
  idempotent?: boolean;
  reason?: 'NOT_FOUND' | 'STALE_VERSION';
  error?: string;
  transaction?: TransactionRow | null;
  serverTransaction?: TransactionRow | null;
}

function isMissingSyncTableError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { code?: string; message?: string };
  return (
    e.code === '42P01' ||
    e.code === 'PGRST205' ||
    Boolean(e.message?.toLowerCase().includes('sync_operations'))
  );
}

async function findExistingOperation(operationId: string): Promise<{
  found: boolean;
  resultTransaction?: TransactionRow | null;
}> {
  const supabase = getServerSupabaseClient();
  const { data, error } = await supabase
    .from('sync_operations')
    .select('operation_id, result_transaction')
    .eq('operation_id', operationId)
    .maybeSingle();

  if (error) {
    if (isMissingSyncTableError(error)) {
      return { found: false };
    }
    throw error;
  }

  if (!data) {
    return { found: false };
  }

  return {
    found: true,
    resultTransaction: (data.result_transaction as TransactionRow | null) ?? null,
  };
}

async function recordSyncOperation(params: {
  operationId: string;
  userId: string;
  type: SyncOpType;
  transactionId: string;
  resultTransaction: TransactionRow | null;
}) {
  const supabase = getServerSupabaseClient();
  const { error } = await supabase.from('sync_operations').upsert(
    {
      operation_id: params.operationId,
      user_id: params.userId,
      operation_type: params.type,
      transaction_id: params.transactionId,
      result_transaction: params.resultTransaction,
    },
    { onConflict: 'operation_id' }
  );

  if (error && !isMissingSyncTableError(error)) {
    console.warn('Gagal mencatat sync_operations:', error.message);
  }
}

function isVersionConflict(
  serverUpdatedAt: string,
  baseUpdatedAt?: string
): boolean {
  if (!baseUpdatedAt) return false;
  const serverMs = new Date(serverUpdatedAt).getTime();
  const baseMs = new Date(baseUpdatedAt).getTime();
  if (!Number.isFinite(serverMs) || !Number.isFinite(baseMs)) {
    return serverUpdatedAt !== baseUpdatedAt;
  }
  return serverMs !== baseMs;
}

export async function POST(request: NextRequest) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json(
      { error: 'Sesi berakhir. Silakan login kembali.' },
      { status: 401 }
    );
  }

  let body: { operations?: unknown };
  try {
    body = (await request.json()) as { operations?: unknown };
  } catch {
    return NextResponse.json(
      { error: 'Format JSON tidak valid.' },
      { status: 400 }
    );
  }

  if (!Array.isArray(body.operations) || body.operations.length === 0) {
    return NextResponse.json(
      { error: 'Daftar operasi sinkronisasi tidak boleh kosong.' },
      { status: 400 }
    );
  }

  if (body.operations.length > 50) {
    return NextResponse.json(
      { error: 'Maksimal 50 operasi per batch sinkronisasi.' },
      { status: 400 }
    );
  }

  const supabase = getServerSupabaseClient();
  const results: SyncOperationOutcome[] = [];

  for (const rawOp of body.operations) {
    if (!rawOp || typeof rawOp !== 'object') {
      results.push({
        operationId: '',
        transactionId: '',
        status: 'VALIDATION_ERROR',
        error: 'Operasi sinkronisasi tidak valid.',
      });
      continue;
    }

    const op = rawOp as Partial<IncomingSyncOperation>;
    const operationId = typeof op.operationId === 'string' ? op.operationId.trim() : '';
    const transactionId =
      typeof op.transactionId === 'string' ? op.transactionId.trim() : '';
    const type = op.type;

    if (
      !UUID_RE.test(operationId) ||
      !UUID_RE.test(transactionId) ||
      (type !== 'CREATE' && type !== 'UPDATE' && type !== 'DELETE')
    ) {
      results.push({
        operationId,
        transactionId,
        status: 'VALIDATION_ERROR',
        error: 'Identitas operasi atau tipe sinkronisasi tidak valid.',
      });
      continue;
    }

    try {
      // 1. Cek idempotency berdasarkan operationId
      const existingOp = await findExistingOperation(operationId);
      if (existingOp.found) {
        results.push({
          operationId,
          transactionId,
          status: 'SYNCED',
          idempotent: true,
          transaction: existingOp.resultTransaction ?? null,
        });
        continue;
      }

      // 2. Proses operasi sesuai jenisnya
      if (type === 'CREATE') {
        const validation = validateAndNormalizeTransaction(op.payload);
        if (!validation.ok || !validation.data) {
          results.push({
            operationId,
            transactionId,
            status: 'VALIDATION_ERROR',
            error: validation.error || 'Data transaksi tidak valid.',
          });
          continue;
        }

        const { data: inserted, error: insertError } = await supabase
          .from('transactions')
          .insert({
            id: transactionId,
            ...validation.data,
          })
          .select()
          .single();

        if (insertError) {
          // Primary key conflict (23505) artinya CREATE dengan UUID sama sudah masuk sebelumnya
          if (insertError.code === '23505') {
            const { data: alreadyExists } = await supabase
              .from('transactions')
              .select('*')
              .eq('id', transactionId)
              .maybeSingle();

            if (alreadyExists) {
              const row = alreadyExists as TransactionRow;
              await recordSyncOperation({
                operationId,
                userId: session.id,
                type,
                transactionId,
                resultTransaction: row,
              });
              results.push({
                operationId,
                transactionId,
                status: 'SYNCED',
                idempotent: true,
                transaction: row,
              });
              continue;
            }
          }

          const formatted = formatSupabaseApiError(insertError);
          results.push({
            operationId,
            transactionId,
            status: formatted.status === 400 ? 'VALIDATION_ERROR' : 'ERROR',
            error: formatted.message,
          });
          continue;
        }

        const createdRow = inserted as TransactionRow;
        await recordSyncOperation({
          operationId,
          userId: session.id,
          type,
          transactionId,
          resultTransaction: createdRow,
        });

        results.push({
          operationId,
          transactionId,
          status: 'SYNCED',
          transaction: createdRow,
        });
        continue;
      }

      if (type === 'UPDATE') {
        const validation = validateAndNormalizeTransaction(op.payload);
        if (!validation.ok || !validation.data) {
          results.push({
            operationId,
            transactionId,
            status: 'VALIDATION_ERROR',
            error: validation.error || 'Data transaksi tidak valid.',
          });
          continue;
        }

        const { data: existingRow, error: fetchError } = await supabase
          .from('transactions')
          .select('*')
          .eq('id', transactionId)
          .maybeSingle();

        if (fetchError) {
          const formatted = formatSupabaseApiError(fetchError);
          results.push({
            operationId,
            transactionId,
            status: 'ERROR',
            error: formatted.message,
          });
          continue;
        }

        if (!existingRow) {
          results.push({
            operationId,
            transactionId,
            status: 'CONFLICT',
            reason: 'NOT_FOUND',
            error: 'Transaksi tidak ditemukan di server (kemungkinan sudah dihapus).',
            serverTransaction: null,
          });
          continue;
        }

        const serverRow = existingRow as TransactionRow;
        if (isVersionConflict(serverRow.updated_at, op.baseUpdatedAt)) {
          results.push({
            operationId,
            transactionId,
            status: 'CONFLICT',
            reason: 'STALE_VERSION',
            error: 'Transaksi di server telah diperbarui lebih baru oleh sesi lain.',
            serverTransaction: serverRow,
          });
          continue;
        }

        const { data: updated, error: updateError } = await supabase
          .from('transactions')
          .update(validation.data)
          .eq('id', transactionId)
          .eq('updated_at', serverRow.updated_at)
          .select()
          .maybeSingle();

        if (updateError) {
          const formatted = formatSupabaseApiError(updateError);
          results.push({
            operationId,
            transactionId,
            status: formatted.status === 400 ? 'VALIDATION_ERROR' : 'ERROR',
            error: formatted.message,
          });
          continue;
        }

        if (!updated) {
          // Concurrent update terjadi tepat saat eksekusi
          const { data: latestRow } = await supabase
            .from('transactions')
            .select('*')
            .eq('id', transactionId)
            .maybeSingle();

          results.push({
            operationId,
            transactionId,
            status: 'CONFLICT',
            reason: latestRow ? 'STALE_VERSION' : 'NOT_FOUND',
            error: latestRow
              ? 'Transaksi di server berubah saat sinkronisasi.'
              : 'Transaksi sudah dihapus di server.',
            serverTransaction: (latestRow as TransactionRow | null) ?? null,
          });
          continue;
        }

        const updatedRow = updated as TransactionRow;
        await recordSyncOperation({
          operationId,
          userId: session.id,
          type,
          transactionId,
          resultTransaction: updatedRow,
        });

        results.push({
          operationId,
          transactionId,
          status: 'SYNCED',
          transaction: updatedRow,
        });
        continue;
      }

      // DELETE
      const { data: existingRow, error: fetchError } = await supabase
        .from('transactions')
        .select('*')
        .eq('id', transactionId)
        .maybeSingle();

      if (fetchError) {
        const formatted = formatSupabaseApiError(fetchError);
        results.push({
          operationId,
          transactionId,
          status: 'ERROR',
          error: formatted.message,
        });
        continue;
      }

      if (!existingRow) {
        await recordSyncOperation({
          operationId,
          userId: session.id,
          type,
          transactionId,
          resultTransaction: null,
        });

        results.push({
          operationId,
          transactionId,
          status: 'SYNCED',
          idempotent: true,
          transaction: null,
        });
        continue;
      }

      const serverRow = existingRow as TransactionRow;
      if (isVersionConflict(serverRow.updated_at, op.baseUpdatedAt)) {
        results.push({
          operationId,
          transactionId,
          status: 'CONFLICT',
          reason: 'STALE_VERSION',
          error: 'Transaksi di server diubah lebih baru sebelum dihapus.',
          serverTransaction: serverRow,
        });
        continue;
      }

      const { error: deleteError } = await supabase
        .from('transactions')
        .delete()
        .eq('id', transactionId);

      if (deleteError) {
        const formatted = formatSupabaseApiError(deleteError);
        results.push({
          operationId,
          transactionId,
          status: 'ERROR',
          error: formatted.message,
        });
        continue;
      }

      await recordSyncOperation({
        operationId,
        userId: session.id,
        type,
        transactionId,
        resultTransaction: null,
      });

      results.push({
        operationId,
        transactionId,
        status: 'SYNCED',
        transaction: null,
      });
    } catch (err) {
      const formatted = formatSupabaseApiError(err);
      results.push({
        operationId,
        transactionId,
        status: 'ERROR',
        error: formatted.message,
      });
    }
  }

  return NextResponse.json({ results });
}

