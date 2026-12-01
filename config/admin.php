<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Default Admin IT Credentials
    |--------------------------------------------------------------------------
    |
    | Konfigurasi akun Admin IT awal untuk inisialisasi sistem (UserSeeder).
    | Nilai diambil dari environment (.env) untuk menjaga keamanan kredensial.
    |
    */

    'name' => env('ADMIN_NAME', 'Administrator IT'),

    'email' => env('ADMIN_EMAIL'),

    'password' => env('ADMIN_PASSWORD'),

];
