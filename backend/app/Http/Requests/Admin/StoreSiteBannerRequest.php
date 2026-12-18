<?php

namespace App\Http\Requests\Admin;

class StoreSiteBannerRequest extends SiteBannerRequest
{
    public function rules(): array
    {
        return $this->bannerRules();
    }
}
