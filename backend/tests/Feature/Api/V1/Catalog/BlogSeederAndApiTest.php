<?php

namespace Tests\Feature\Api\V1\Catalog;

use App\Models\Site\BlogPost;
use Database\Seeders\Catalog\BlogSeeder;
use Illuminate\Foundation\Testing\DatabaseMigrations;
use Tests\TestCase;

class BlogSeederAndApiTest extends TestCase
{
    use DatabaseMigrations;

    public function test_beauty_blog_seeder_is_idempotent_and_api_serves_published_only(): void
    {
        $this->seed(BlogSeeder::class);
        $firstCount = BlogPost::query()->count();
        $this->assertGreaterThanOrEqual(20, $firstCount);

        // Create an unrelated custom draft post (must NOT be exposed publicly or wiped by seeder)
        BlogPost::query()->create([
            'title' => 'Internal Draft Post',
            'slug' => 'internal-draft-post',
            'excerpt' => 'Draft only',
            'body' => '<p>Unpublished content</p>',
            'cover_image' => '/images/categories/beauty/skincare.jpg',
            'category' => 'Skincare',
            'is_published' => false,
            'published_at' => now(),
        ]);

        // Running seeder a second time updates safely without duplicates or deleting custom rows
        $this->seed(BlogSeeder::class);
        $this->assertSame($firstCount + 1, BlogPost::query()->count());

        $listing = $this->getJson('/api/v1/catalog/blog?per_page=10')
            ->assertOk();

        $this->assertSame($firstCount, (int) $listing->json('data.meta.total'));

        $firstSlug = (string) $listing->json('data.items.0.slug');
        $this->getJson("/api/v1/catalog/blog/{$firstSlug}")
            ->assertOk()
            ->assertJsonPath('data.post.slug', $firstSlug);

        // Draft post must return 404 publicly
        $this->getJson('/api/v1/catalog/blog/internal-draft-post')
            ->assertNotFound();

        // Unknown slug returns 404
        $this->getJson('/api/v1/catalog/blog/non-existent-beauty-post')
            ->assertNotFound();
    }
}
