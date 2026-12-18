<?php

namespace App\Actions\Admin\Coupon;

use App\Models\Admin\AdminActivityLog;
use App\Models\Auth\User;
use App\Models\Order\Coupon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Manages coupon lifecycle safely while preserving historical order discounts.
 */
class SaveCouponAction
{
    /**
     * @param  array<string, mixed>  $data
     */
    public function create(array $data, User $admin, ?string $ipAddress = null): Coupon
    {
        $data['code'] = strtoupper(trim((string) $data['code']));
        $data['is_active'] = $data['is_active'] ?? true;
        $data['usage_count'] = 0;

        return DB::transaction(function () use ($data, $admin, $ipAddress): Coupon {
            $coupon = Coupon::query()->create($data);

            AdminActivityLog::query()->create([
                'user_id' => $admin->id,
                'action' => 'coupon.created',
                'subject_type' => Coupon::class,
                'subject_id' => $coupon->id,
                'properties' => [
                    'code' => $coupon->code,
                    'type' => $coupon->type,
                    'value' => (float) $coupon->value,
                ],
                'ip_address' => $ipAddress,
            ]);

            return $coupon->loadCount(['usages', 'orders']);
        });
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function update(Coupon $coupon, array $data, User $admin, ?string $ipAddress = null): Coupon
    {
        if (array_key_exists('code', $data)) {
            $data['code'] = strtoupper(trim((string) $data['code']));
        }

        return DB::transaction(function () use ($coupon, $data, $admin, $ipAddress): Coupon {
            /** @var Coupon $locked */
            $locked = Coupon::query()
                ->where('id', $coupon->id)
                ->lockForUpdate()
                ->firstOrFail();

            $locked->update($data);

            AdminActivityLog::query()->create([
                'user_id' => $admin->id,
                'action' => 'coupon.updated',
                'subject_type' => Coupon::class,
                'subject_id' => $locked->id,
                'properties' => [
                    'code' => $locked->code,
                    'is_active' => (bool) $locked->is_active,
                ],
                'ip_address' => $ipAddress,
            ]);

            return $locked->fresh()->loadCount(['usages', 'orders']);
        });
    }

    public function delete(Coupon $coupon, User $admin, ?string $ipAddress = null): void
    {
        DB::transaction(function () use ($coupon, $admin, $ipAddress): void {
            /** @var Coupon $locked */
            $locked = Coupon::query()
                ->where('id', $coupon->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($locked->orders()->exists() || $locked->usages()->exists() || (int) $locked->usage_count > 0) {
                throw ValidationException::withMessages([
                    'coupon' => ['Coupons with usage or order history cannot be deleted. Deactivate the coupon instead.'],
                ]);
            }

            AdminActivityLog::query()->create([
                'user_id' => $admin->id,
                'action' => 'coupon.deleted',
                'subject_type' => Coupon::class,
                'subject_id' => $locked->id,
                'properties' => [
                    'code' => $locked->code,
                ],
                'ip_address' => $ipAddress,
            ]);

            $locked->delete();
        });
    }
}
