<?php

namespace Database\Seeders;

use App\Models\Role;
use App\Models\User;
use Illuminate\Database\Seeder;

class UserSeeder extends Seeder
{
    public function run(): void
    {
        $users = [
            ['name' => 'Иван Иванов', 'email' => 'ivan@admin.local', 'role' => 'owner'],
            ['name' => 'Елена Петрова', 'email' => 'elena@frontend.local', 'role' => 'frontend'],
            ['name' => 'Петър Георгиев', 'email' => 'petar@backend.local', 'role' => 'backend'],
        ];

        foreach ($users as $user) {
            User::updateOrCreate(
                ['email' => $user['email']],
                [
                    'name' => $user['name'],
                    'password' => 'password',
                    'role_id' => Role::where('name', $user['role'])->sole()->id,
                    'is_active' => true,
                    'two_factor_method' => null,
                ]
            );
        }
    }
}