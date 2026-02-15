import { Pool } from 'pg';
import { Coupon } from '../domain/coupon.js';
import { CouponRepository } from './interfaces.js';

export class PostgresCouponRepository implements CouponRepository {
  constructor(private pool: Pool) {}

  async create(coupon: Coupon): Promise<void> {
    await this.pool.query(
      'INSERT INTO coupons (code, percent, expires_at, used) VALUES ($1, $2, $3, $4)',
      [coupon.code, coupon.percent, coupon.expiresAt, coupon.used]
    );
  }

  async findByCode(code: string): Promise<Coupon | null> {
    const result = await this.pool.query(
      'SELECT code, percent, expires_at, used FROM coupons WHERE code = $1',
      [code]
    );
    if (result.rows.length === 0) return null;
    const row = result.rows[0];
    return {
      code: row.code,
      percent: row.percent,
      expiresAt: new Date(row.expires_at),
      used: row.used,
    };
  }

  async markUsed(code: string): Promise<void> {
    await this.pool.query(
      'UPDATE coupons SET used = TRUE WHERE code = $1',
      [code]
    );
  }
}
