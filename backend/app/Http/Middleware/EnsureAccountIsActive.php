<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureAccountIsActive
{
    /**
     * Handle an incoming request.
     * Memastikan akun terautentikasi memiliki status is_active = true.
     */
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if ($user && ! $user->is_active) {
            return response()->json([
                'success' => false,
                'message' => 'Akun Anda berstatus nonaktif. Silakan hubungi Administrator.',
            ], Response::HTTP_FORBIDDEN);
        }

        return $next($request);
    }
}
