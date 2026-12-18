<?php

namespace App\Actions\Customer;

use App\Models\Auth\User;
use App\Models\Customer\Address;
use Illuminate\Support\Facades\DB;

/**
 * Persists customer shipping/billing addresses while maintaining default address invariants.
 */
class SaveAddressAction
{
    /**
     * @param  array<string, mixed>  $data
     */
    public function create(User $user, array $data): Address
    {
        $makeDefault = (bool) ($data['is_default'] ?? false);

        return DB::transaction(function () use ($user, $data, $makeDefault): Address {
            if ($makeDefault || $user->addresses()->count() === 0) {
                $user->addresses()->update(['is_default' => false]);
                $data['is_default'] = true;
            }

            return $user->addresses()->create($data);
        });
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function update(User $user, Address $address, array $data): Address
    {
        return DB::transaction(function () use ($user, $address, $data): Address {
            if (array_key_exists('is_default', $data) && $data['is_default']) {
                $user->addresses()->update(['is_default' => false]);
            }

            $address->update($data);

            return $address->fresh();
        });
    }

    public function delete(User $user, Address $address): void
    {
        DB::transaction(function () use ($user, $address): void {
            $wasDefault = $address->is_default;
            $address->delete();

            if ($wasDefault) {
                $next = $user->addresses()->latest('id')->first();
                if ($next) {
                    $next->update(['is_default' => true]);
                }
            }
        });
    }
}
