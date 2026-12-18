<?php

namespace Tests\Unit\Enums;

use App\Enums\Auth\RoleSlug;
use App\Enums\Order\OrderStatus;
use App\Enums\Order\PaymentStatus;
use App\Enums\Site\SiteBannerAlignment;
use App\Enums\Site\SiteMediaKind;
use App\Rules\SafePublicMediaUrl;
use PHPUnit\Framework\TestCase;

class BackendEnumsTest extends TestCase
{
    public function test_role_slug_groups_contain_expected_roles(): void
    {
        $this->assertSame(['super-admin', 'admin', 'staff'], RoleSlug::staffSlugs());
        $this->assertSame(['admin', 'super-admin'], RoleSlug::siteManagementSlugs());
        $this->assertSame('customer', RoleSlug::Customer->value);
    }

    public function test_order_and_payment_enums_expose_valid_values(): void
    {
        $this->assertContains('cancelled', OrderStatus::cancelledValues());
        $this->assertContains('refunded', OrderStatus::cancelledValues());
        $this->assertContains('delivered', OrderStatus::adminEditableValues());
        $this->assertContains('partially_refunded', PaymentStatus::values());
        $this->assertSame(['left', 'center', 'right'], SiteBannerAlignment::values());
        $this->assertSame('video', SiteMediaKind::BannerVideo->resourceType());
        $this->assertSame('image', SiteMediaKind::Logo->resourceType());
    }

    public function test_safe_public_media_url_validates_https_and_relative_paths(): void
    {
        $this->assertTrue(SafePublicMediaUrl::isSafeRelativePath('/images/logo.png'));
        $this->assertFalse(SafePublicMediaUrl::isSafeRelativePath('//evil.example/logo.png'));
        $this->assertTrue(SafePublicMediaUrl::isSafeHttpsUrl('https://cdn.example.test/img.webp'));
        $this->assertFalse(SafePublicMediaUrl::isSafeHttpsUrl('http://cdn.example.test/img.webp'));
    }
}
