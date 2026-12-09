<?php

namespace App\Http\Requests\ScanHistory;

use App\Http\Requests\BaseApiRequest;

class StoreScanHistoryRequest extends BaseApiRequest
{
    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, \Illuminate\Contracts\Validation\ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'asset_id' => ['nullable', 'integer', 'exists:assets,id', 'required_without:qr_token'],
            'qr_token' => ['nullable', 'string', 'required_without:asset_id'],
        ];
    }

    /**
     * Get custom messages for validator errors.
     */
    public function messages(): array
    {
        return [
            'asset_id.exists' => 'Aset tidak ditemukan.',
            'asset_id.required_without' => 'ID aset atau QR token wajib dikirim.',
            'qr_token.required_without' => 'ID aset atau QR token wajib dikirim.',
        ];
    }
}
