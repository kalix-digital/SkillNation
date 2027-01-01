import type { PoolClient } from 'pg';
import { readAs } from '@/lib/db';
import type { Order, OrderRefusalCode, OrderState, ProviderStatus } from '../domain/order';
import type {
  CreateResult,
  OrderRepository,
  Refusal,
  VerificationRecord,
} from '../ports/order-repository';

type OrderRow = {
  reference: string;
  course_id: string | null;
  credit_package_id: string | null;
  credit_credits: number | null;
  credit_package_name: string | null;
  quiz_link_id: string | null;
  state: OrderState;
  /** A bigint arrives as a string, so it is converted rather than concatenated. */
  amount_minor: string | number;
  currency: string;
  commission_bps: number;
  expires_at: Date;
  created_at: Date;
  checkout_url: string | null;
  provider_reference: string | null;
  provider_status: ProviderStatus | null;
  method: string | null;
  paid_at: Date | null;
};

type PgError = Error & { code?: string; detail?: string };

const REFUSALS: Record<string, OrderRefusalCode> = {
  unauthenticated: 'unauthenticated',
  invalid_idempotency_key: 'invalid_input',
  not_found: 'not_found',
  already_entitled: 'already_entitled',
  course_is_free: 'course_is_free',
  not_purchasable: 'not_purchasable',
  self_purchase: 'self_purchase',
  order_expired: 'order_expired',
  order_not_payable: 'order_not_payable',
  amount_mismatch: 'amount_mismatch',
};

/** Translates a function's raise into a refusal, and returns null for anything else. */
function refusal(error: unknown): Refusal | null {
  const pg = error as PgError;
  if (pg?.code === 'P0002') return { refused: 'not_found' };
  const message = typeof pg?.message === 'string' ? pg.message.trim() : '';
  const code = REFUSALS[message];
  if (!code) return null;
  return { refused: code, detail: pg.detail };
}

function toOrder(row: OrderRow): Order {
  return {
    reference: row.reference,
    courseId: row.course_id,
    creditPackageId: row.credit_package_id,
    creditPackageName: row.credit_package_name,
    creditCredits: row.credit_credits === null ? null : Number(row.credit_credits),
    quizLinkId: row.quiz_link_id ?? null,
    state: row.state,
    amountMinor: Number(row.amount_minor),
    currency: row.currency,
    commissionBps: row.commission_bps,
    expiresAt: row.expires_at.toISOString(),
    createdAt: row.created_at.toISOString(),
    checkoutUrl: row.checkout_url,
    providerReference: row.provider_reference,
    providerStatus: row.provider_status,
    method: row.method,
    paidAt: row.paid_at ? row.paid_at.toISOString() : null,
  };
}

/**
 * Runs one guarded function as the caller and maps its refusal. The table is closed to direct DML
 * (SN-ORD-001 §4.6/S7), so this is the only write path and every refusal arrives as a raise.
 */
async function guarded<T>(
  accountId: string,
  run: (client: PoolClient) => Promise<T>,
): Promise<T | Refusal> {
  try {
    return await readAs('authenticated', run, accountId);
  } catch (error) {
    const mapped = refusal(error);
    if (mapped) return mapped;
    throw error;
  }
}

export const postgresOrderRepository: OrderRepository = {
  async create(accountId, courseId, idempotencyKey, correlationId): Promise<CreateResult> {
    const result = await guarded<CreateResult>(accountId, async (client) => {
      // The function answers the existing live row for a repeated key too; this read tells the route
      // whether to answer 200 or 201 (SN-ORD-001 §4.2).
      const existing = await client.query(
        `select 1 from orders.orders
         where account_id = $1 and idempotency_key = $2
           and state in ('created', 'pending') and expires_at > now()`,
        [accountId, idempotencyKey],
      );

      const created = await client.query<OrderRow>(
        `select * from orders.create_order($1, $2, $3)`,
        [courseId, idempotencyKey, correlationId],
      );
      const row = created.rows[0];
      if (!row) throw new Error('create_order returned no row');
      return { order: toOrder(row), reused: existing.rowCount !== null && existing.rowCount > 0 };
    });
    return result;
  },

  async createCreditOrder(accountId, packageId, idempotencyKey, correlationId): Promise<CreateResult> {
    const result = await guarded<CreateResult>(accountId, async (client) => {
      const existing = await client.query(
        `select 1 from orders.orders
         where account_id = $1 and idempotency_key = $2
           and state in ('created', 'pending') and expires_at > now()`,
        [accountId, idempotencyKey],
      );

      const created = await client.query<OrderRow>(
        `select * from orders.create_credit_order($1, $2, $3)`,
        [packageId, idempotencyKey, correlationId],
      );
      const row = created.rows[0];
      if (!row) throw new Error('create_credit_order returned no row');
      return { order: toOrder(row), reused: existing.rowCount !== null && existing.rowCount > 0 };
    });
    return result;
  },

  async createQuizOrder(accountId, linkId, idempotencyKey, correlationId): Promise<CreateResult> {
    const result = await guarded<CreateResult>(accountId, async (client) => {
      const existing = await client.query(
        `select 1 from orders.orders
         where account_id = $1 and idempotency_key = $2
           and state in ('created', 'pending') and expires_at > now()`,
        [accountId, idempotencyKey],
      );

      const created = await client.query<OrderRow>(
        `select * from orders.create_quiz_order($1, $2, $3)`,
        [linkId, idempotencyKey, correlationId],
      );
      const row = created.rows[0];
      if (!row) throw new Error('create_quiz_order returned no row');
      return { order: toOrder(row), reused: existing.rowCount !== null && existing.rowCount > 0 };
    });
    return result;
  },

  async read(accountId, reference): Promise<Order | Refusal> {
    return guarded(accountId, async (client) => {
      const result = await client.query<OrderRow>(`select * from orders.read_order($1)`, [reference]);
      const row = result.rows[0];
      if (!row) throw new Error('read_order returned no row');
      return toOrder(row);
    });
  },

  async readForVerify(accountId, reference): Promise<Order | Refusal> {
    return guarded(accountId, async (client) => {
      const result = await client.query<OrderRow>(`select * from orders.order_for_verify($1)`, [
        reference,
      ]);
      const row = result.rows[0];
      if (!row) throw new Error('order_for_verify returned no row');
      return toOrder(row);
    });
  },

  async list(accountId): Promise<Order[]> {
    return readAs(
      'authenticated',
      async (client) => {
        const result = await client.query<OrderRow>(`select * from orders.list_orders()`);
        return result.rows.map(toOrder);
      },
      accountId,
    );
  },

  async listAll(accountId): Promise<Order[]> {
    // The staff policy, not this query, decides what is visible; the bound keeps a wide console read
    // from turning into an unbounded page.
    return readAs(
      'authenticated',
      async (client) => {
        const result = await client.query<OrderRow>(
          `select * from orders.orders order by created_at desc limit 200`,
        );
        return result.rows.map(toOrder);
      },
      accountId,
    );
  },

  async readAny(accountId, reference): Promise<Order | Refusal> {
    // `orders.admin_read` (20261204190000) is the staff read; unlike `read_order` it stores no lazy
    // expiry, because looking at an order must not change it.
    return guarded(accountId, async (client) => {
      const result = await client.query<OrderRow>(`select * from orders.admin_read($1)`, [reference]);
      const row = result.rows[0];
      if (!row) throw new Error('admin_read returned no row');
      return toOrder(row);
    });
  },

  async courseTitle(courseId): Promise<string | null> {
    if (!courseId) return null;
    return readAs('anon', async (client) => {
      const result = await client.query<{ title: string }>(
        `select title from catalogue.courses where id = $1`,
        [courseId],
      );
      return result.rows[0]?.title ?? null;
    });
  },

  async recordInitialised(accountId, reference, providerReference, checkoutUrl) {
    return guarded(accountId, async (client) => {
      const result = await client.query<OrderRow>(
        `select * from orders.record_initialised($1, $2, $3)`,
        [reference, providerReference, checkoutUrl],
      );
      const row = result.rows[0];
      if (!row) throw new Error('record_initialised returned no row');
      return toOrder(row);
    });
  },

  async recordVerification(
    accountId: string,
    reference: string,
    record: VerificationRecord,
  ): Promise<Order | Refusal> {
    return guarded(accountId, async (client) => {
      const result = await client.query<OrderRow>(
        `select * from orders.record_verification($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          reference,
          record.providerReference,
          record.providerStatus,
          record.amountMinor,
          record.currency,
          record.method,
          record.paidAt,
          record.correlationId,
        ],
      );
      const row = result.rows[0];
      if (!row) throw new Error('record_verification returned no row');
      return toOrder(row);
    });
  },
};
