<?php

namespace App\Http\Requests\Person;

use App\Http\Requests\BaseApiRequest;
use Illuminate\Validation\Rule;

class UpdatePersonRequest extends BaseApiRequest
{
    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, \Illuminate\Contracts\Validation\ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $personId = $this->route('id') ?? $this->route('person');

        return [
            'name' => ['sometimes', 'required', 'string', 'max:150'],
            'nip' => [
                'nullable',
                'string',
                'max:50',
                Rule::unique('persons', 'nip')->ignore($personId),
            ],
            'department' => ['nullable', 'string', 'max:100'],
            'email' => ['nullable', 'email', 'max:100'],
            'phone' => ['nullable', 'string', 'max:30'],
            'is_active' => ['nullable', 'boolean'],
        ];
    }

    /**
     * Get custom messages for validator errors.
     */
    public function messages(): array
    {
        return [
            'name.required' => 'Nama penanggung jawab (PIC) wajib diisi.',
            'name.max' => 'Nama maksimal 150 karakter.',
            'nip.max' => 'NIP maksimal 50 karakter.',
            'nip.unique' => 'NIP sudah digunakan karyawan lain.',
            'email.email' => 'Format email tidak valid.',
            'email.max' => 'Email maksimal 100 karakter.',
            'phone.max' => 'Nomor telepon maksimal 30 karakter.',
            'is_active.boolean' => 'Status aktif harus berupa boolean.',
        ];
    }
}
