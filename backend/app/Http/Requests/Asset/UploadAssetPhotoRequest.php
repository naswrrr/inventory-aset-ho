<?php

namespace App\Http\Requests\Asset;

use App\Http\Requests\BaseApiRequest;

class UploadAssetPhotoRequest extends BaseApiRequest
{
    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, \Illuminate\Contracts\Validation\ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'photo' => [
                'required',
                'file',
                'image',
                'mimes:jpeg,jpg,png,webp',
                'max:5120', // Maksimal 5 MB (5120 KB)
            ],
            'caption' => ['nullable', 'string', 'max:150'],
            'is_primary' => ['nullable', 'boolean'],
        ];
    }

    /**
     * Get custom messages for validator errors.
     */
    public function messages(): array
    {
        return [
            'photo.required' => 'Berkas foto aset wajib diunggah.',
            'photo.file' => 'Berkas yang diunggah harus berupa file yang valid.',
            'photo.image' => 'Berkas harus berupa gambar.',
            'photo.mimes' => 'Format gambar yang diizinkan hanya: JPEG, JPG, PNG, atau WEBP.',
            'photo.max' => 'Ukuran berkas foto maksimal 5 MB.',
            'caption.max' => 'Keterangan foto maksimal 150 karakter.',
            'is_primary.boolean' => 'Nilai is_primary harus berupa boolean (true/false atau 1/0).',
        ];
    }
}
