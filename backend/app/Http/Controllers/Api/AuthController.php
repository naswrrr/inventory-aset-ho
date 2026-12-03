<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\LoginRequest;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Symfony\Component\HttpFoundation\Response;

class AuthController extends Controller
{
    /**
     * Handle Admin IT Login request.
     */
    public function login(LoginRequest $request): JsonResponse
    {
        $validated = $request->validated();

        $user = User::where('email', $validated['email'])->first();

        // 1. Periksa apakah user ada dan password cocok
        if (! $user || ! Hash::check($validated['password'], $user->password)) {
            return response()->json([
                'message' => 'Email atau password salah.',
            ], Response::HTTP_UNAUTHORIZED);
        }

        // 2. Periksa status keaktifan akun
        if (! $user->is_active) {
            return response()->json([
                'message' => 'Akun Anda berstatus nonaktif. Silakan hubungi Administrator.',
            ], Response::HTTP_FORBIDDEN);
        }

        // 3. Terbitkan token Sanctum (berlaku 8 jam)
        $expiresAt = now()->addHours(8);
        $token = $user->createToken('admin-it-token', ['*'], $expiresAt);

        return response()->json([
            'message' => 'Login berhasil.',
            'access_token' => $token->plainTextToken,
            'token_type' => 'Bearer',
            'expires_at' => $expiresAt->toIso8601String(),
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'is_active' => (bool) $user->is_active,
            ],
        ], Response::HTTP_OK);
    }

    /**
     * Get authenticated Admin IT profile.
     */
    public function me(Request $request): JsonResponse
    {
        $user = $request->user();

        return response()->json([
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'is_active' => (bool) $user->is_active,
                'created_at' => $user->created_at,
            ],
        ], Response::HTTP_OK);
    }

    /**
     * Handle Admin IT Logout request.
     * Menghapus hanya token Sanctum yang sedang aktif digunakan.
     */
    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()->delete();

        return response()->json([
            'message' => 'Logout berhasil.',
        ], Response::HTTP_OK);
    }
}
