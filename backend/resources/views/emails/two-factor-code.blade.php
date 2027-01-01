<!DOCTYPE html>
<html lang="en">
<body>
    <p>Your {{ config('app.name') }} verification code is:</p>
    <p style="font-size: 24px; font-weight: bold; letter-spacing: 4px;">{{ $code }}</p>
    <p>The code expires in 10 minutes and can be used once.</p>
</body>
</html>