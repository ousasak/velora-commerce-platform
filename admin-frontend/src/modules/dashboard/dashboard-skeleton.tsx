"use client";

import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-7 w-52" />
          <Skeleton className="h-4 w-72" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-9 w-36" />
          <Skeleton className="h-9 w-24" />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Card key={index} className="overflow-hidden rounded-xl py-0 shadow-sm">
            <CardContent className="space-y-3 p-5 pb-0">
              <div className="flex items-start justify-between">
                <div className="space-y-2">
                  <Skeleton className="h-3.5 w-24" />
                  <Skeleton className="h-7 w-28" />
                  <Skeleton className="h-3.5 w-20" />
                </div>
                <Skeleton className="h-10 w-10 rounded-xl" />
              </div>
            </CardContent>
            <Skeleton className="mt-3 h-12 w-full rounded-none" />
          </Card>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {Array.from({ length: 5 }).map((_, index) => (
          <Card key={index} className="rounded-xl py-3.5 shadow-sm">
            <CardContent className="space-y-2 px-4">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-6 w-20" />
              <Skeleton className="h-3 w-28" />
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <Card className="rounded-xl py-5 shadow-sm xl:col-span-8">
          <CardHeader className="px-6">
            <Skeleton className="h-5 w-36" />
            <Skeleton className="h-3.5 w-48" />
          </CardHeader>
          <CardContent className="px-6">
            <Skeleton className="h-64 w-full rounded-lg" />
          </CardContent>
        </Card>
        <Card className="rounded-xl py-5 shadow-sm xl:col-span-4">
          <CardHeader className="px-6 pb-2">
            <Skeleton className="h-5 w-36" />
          </CardHeader>
          <CardContent className="px-6">
            <Skeleton className="h-44 w-full rounded-lg" />
          </CardContent>
        </Card>
      </div>

      <Card className="rounded-xl py-5 shadow-sm">
        <CardHeader className="px-6 pb-2">
          <Skeleton className="h-5 w-36" />
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 px-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-20 w-full rounded-lg" />
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
