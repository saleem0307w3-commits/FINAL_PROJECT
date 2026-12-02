ALTER TABLE public.accounts
  ALTER COLUMN default_currency SET DEFAULT 'PKR';

UPDATE public.accounts
  SET default_currency = 'PKR'
  WHERE default_currency = 'USD';

ALTER TABLE public.deals
  ALTER COLUMN currency SET DEFAULT 'PKR';
