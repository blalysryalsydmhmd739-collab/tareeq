-- Restrict admin role exclusively to blalysryalsydmhmd739@gmail.com

UPDATE public.users
SET role = 'user'
WHERE role = 'admin'
  AND LOWER(email) <> 'blalysryalsydmhmd739@gmail.com';

UPDATE public.users
SET role = 'admin'
WHERE LOWER(email) = 'blalysryalsydmhmd739@gmail.com';
