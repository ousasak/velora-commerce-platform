<?php

namespace App\Http\Requests\Admin;

class UpdateStoreActivityRequest extends StoreActivityRequest
{
    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        return $this->activityRules(isUpdate: true);
    }
}
