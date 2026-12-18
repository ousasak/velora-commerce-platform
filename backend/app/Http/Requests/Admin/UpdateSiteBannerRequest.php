<?php

namespace App\Http\Requests\Admin;

class UpdateSiteBannerRequest extends SiteBannerRequest
{
    public function rules(): array
    {
        return $this->bannerRules();
    }
}
