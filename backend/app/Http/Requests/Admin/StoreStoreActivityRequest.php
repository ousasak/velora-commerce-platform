<?php

namespace App\Http\Requests\Admin;

class StoreStoreActivityRequest extends StoreActivityRequest
{
    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        return $this->activityRules(isUpdate: false);
    }
}
