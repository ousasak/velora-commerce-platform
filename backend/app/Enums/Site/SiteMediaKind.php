<?php

namespace App\Enums\Site;

enum SiteMediaKind: string
{
    case Logo = 'logo';
    case Favicon = 'favicon';
    case BannerImage = 'banner_image';
    case BannerVideo = 'banner_video';
    case Poster = 'poster';
    case ActivityImage = 'activity_image';

    /**
     * @return list<string>
     */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }

    public function resourceType(): string
    {
        return $this === self::BannerVideo ? 'video' : 'image';
    }

    public function fileRules(): array
    {
        return match ($this) {
            self::Logo => ['required', 'file', 'max:5120', 'mimes:jpg,jpeg,png,webp,svg'],
            self::Favicon, self::BannerImage, self::Poster, self::ActivityImage => ['required', 'file', 'max:5120', 'mimes:jpg,jpeg,png,webp'],
            self::BannerVideo => ['required', 'file', 'max:15360', 'mimes:mp4,webm'],
        };
    }
}
