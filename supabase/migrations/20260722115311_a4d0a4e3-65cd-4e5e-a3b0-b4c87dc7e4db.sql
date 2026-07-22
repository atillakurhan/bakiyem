
ALTER TABLE public.transactions DROP CONSTRAINT IF EXISTS transactions_contact_id_fkey;
ALTER TABLE public.transactions
  ADD CONSTRAINT transactions_contact_id_fkey
  FOREIGN KEY (contact_id) REFERENCES public.contacts(id) ON DELETE CASCADE;

ALTER TABLE public.payments DROP CONSTRAINT IF EXISTS payments_transaction_id_fkey;
ALTER TABLE public.payments
  ADD CONSTRAINT payments_transaction_id_fkey
  FOREIGN KEY (transaction_id) REFERENCES public.transactions(id) ON DELETE CASCADE;
