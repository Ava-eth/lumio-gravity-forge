DROP POLICY IF EXISTS "Users can update their own marketplace listings" ON public.marketplace_items;
CREATE POLICY "Allow updates to marketplace items"
ON public.marketplace_items
FOR UPDATE
USING (true)
WITH CHECK (true);

DROP POLICY IF EXISTS "Users can delete their own marketplace listings" ON public.marketplace_items;
CREATE POLICY "Allow deletes to marketplace items"
ON public.marketplace_items
FOR DELETE
USING (true);