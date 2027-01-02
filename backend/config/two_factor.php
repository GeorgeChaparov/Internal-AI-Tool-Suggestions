<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Require Two-Factor Authentication
    |--------------------------------------------------------------------------
    |
    | When enabled, users without an active 2FA method cannot complete login.
    | After the password step they land in a restricted session that only
    | permits viewing their profile, logging out, and setting up 2FA.
    |
    */

    'required' => env('TWO_FACTOR_REQUIRED', false),

];