<?php

namespace App\Http\Controllers\Api\V1\Customer;

use App\Actions\Customer\SaveAddressAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Customer\StoreAddressRequest;
use App\Http\Requests\Customer\UpdateAddressRequest;
use App\Http\Resources\Customer\AddressResource;
use App\Models\Customer\Address;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AddressController extends Controller
{
    public function __construct(private readonly SaveAddressAction $saveAddress) {}

    public function index(Request $request): JsonResponse
    {
        $addresses = $request->user()
            ->addresses()
            ->latest('id')
            ->get();

        return ApiResponse::success([
            'items' => AddressResource::collection($addresses),
        ], 'Addresses retrieved');
    }

    public function store(StoreAddressRequest $request): JsonResponse
    {
        $address = $this->saveAddress->create($request->user(), $request->validated());

        return ApiResponse::success([
            'address' => new AddressResource($address),
        ], 'Address created', 201);
    }

    public function update(UpdateAddressRequest $request, Address $address): JsonResponse
    {
        $this->ensureOwned($request, $address);

        $address = $this->saveAddress->update($request->user(), $address, $request->validated());

        return ApiResponse::success([
            'address' => new AddressResource($address),
        ], 'Address updated');
    }

    public function destroy(Request $request, Address $address): JsonResponse
    {
        $this->ensureOwned($request, $address);

        $this->saveAddress->delete($request->user(), $address);

        return ApiResponse::success(null, 'Address deleted');
    }

    private function ensureOwned(Request $request, Address $address): void
    {
        if ((int) $address->user_id !== (int) $request->user()->id) {
            abort(404, 'Address not found.');
        }
    }
}
