<?php

namespace App\Http\Requests\Asset;

use App\Http\Requests\BaseApiRequest;
use Illuminate\Validation\Rule;

class UpdateAssetRequest extends BaseApiRequest
{
    /**
     * Prepare the data for validation.
     * Membersihkan whitespace pada kode aset dan nama.
     */
    protected function prepareForValidation(): void
    {
        $merge = [];

        if ($this->has('asset_code') && is_string($this->asset_code)) {
            $merge['asset_code'] = trim($this->asset_code);
        }

        if ($this->has('name') && is_string($this->name)) {
            $merge['name'] = trim($this->name);
        }

        if (!empty($merge)) {
            $this->merge($merge);
        }
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, \Illuminate\Contracts\Validation\ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $assetId = $this->route('id') ?? $this->route('asset');

        return [
            'asset_code' => [
                'required',
                'string',
                'max:50',
                Rule::unique('assets', 'asset_code')->ignore($assetId),
            ],
            'name' => ['required', 'string', 'max:150'],
            'category_id' => ['required', 'integer', 'exists:categories,id'],
            'location_id' => ['required', 'integer', 'exists:locations,id'],
            'person_id' => ['nullable', 'integer', 'exists:persons,id'],
            'status' => ['required', 'string', Rule::in(['baik', 'rusak_ringan', 'rusak_berat', 'maintenance', 'disimpan'])],
            'specifications' => ['nullable', 'array'],
            'specifications.*' => ['nullable'],
            'procurement_date' => ['nullable', 'date', 'date_format:Y-m-d', 'before_or_equal:today'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ];
    }

    /**
     * Get custom messages for validator errors.
     */
    public function messages(): array
    {
        return [
            'asset_code.required' => 'Kode aset wajib diisi.',
            'asset_code.max' => 'Kode aset maksimal 50 karakter.',
            'asset_code.unique' => 'Kode aset sudah digunakan oleh aset lain.',
            'name.required' => 'Nama aset wajib diisi.',
            'name.max' => 'Nama aset maksimal 150 karakter.',
            'category_id.required' => 'Kategori aset wajib dipilih.',
            'category_id.exists' => 'Kategori yang dipilih tidak valid atau tidak ditemukan.',
            'location_id.required' => 'Lokasi penempatan aset wajib dipilih.',
            'location_id.exists' => 'Lokasi yang dipilih tidak valid atau tidak ditemukan.',
            'person_id.exists' => 'Penanggung jawab (PIC) yang dipilih tidak valid atau tidak ditemukan.',
            'status.required' => 'Status kondisi aset wajib diisi.',
            'status.in' => 'Status kondisi aset harus salah satu dari: baik, rusak_ringan, rusak_berat, maintenance, disimpan.',
            'specifications.array' => 'Spesifikasi harus berformat JSON object / array valid.',
            'procurement_date.date' => 'Format tanggal pengadaan tidak valid.',
            'procurement_date.date_format' => 'Format tanggal pengadaan harus YYYY-MM-DD.',
            'procurement_date.before_or_equal' => 'Tanggal pengadaan tidak boleh melebihi tanggal hari ini.',
            'notes.max' => 'Catatan aset maksimal 1000 karakter.',
        ];
    }
}
